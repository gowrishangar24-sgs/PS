const mongoose = require('mongoose');
const env = require('../config/env');
const Vehicle = require('../models/Vehicle');
const Bid = require('../models/Bid');
const UserBidQuota = require('../models/UserBidQuota');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendMail } = require('../services/mailService');
const tpl = require('../services/emailTemplates');
const { serialize } = require('./vehicleController');
const { emitVehicleUpdate } = require('../services/socketService');

const MAX = env.MAX_BIDS_PER_USER; // 3

async function ensureQuota(vehicleId, userId) {
  try {
    await UserBidQuota.updateOne({ vehicleId, userId }, { $setOnInsert: { attemptsUsed: 0 } }, { upsert: true });
  } catch (err) {
    if (err.code !== 11000) throw err; // concurrent upsert lost the race: the doc exists, fine
  }
}

const releaseSlot = (vehicleId, userId) =>
  UserBidQuota.updateOne({ vehicleId, userId, attemptsUsed: { $gt: 0 } }, { $inc: { attemptsUsed: -1 } });

exports.placeBid = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const user = req.user;
  if (user.role !== 'user') throw new ApiError(403, 'Admin accounts cannot place bids.');
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, 'Vehicle not found.');

  let bids = Array.isArray(req.body.bids) ? req.body.bids : (req.body.amount !== undefined ? [req.body.amount] : []);
  if (!bids.length) throw new ApiError(400, 'Please enter at least one bid amount.');
  if (bids.length > MAX) throw new ApiError(400, 'Submit no more than 3 bid amounts at a time.');
  bids = bids.map((amount) => Math.round(Number(amount)));
  if (bids.some((amount) => !Number.isFinite(amount) || amount <= 0)) {
    throw new ApiError(400, 'Every bid must be a valid positive number.');
  }

  const snapshot = await Vehicle.findById(id);
  if (!snapshot) throw new ApiError(404, 'Vehicle not found.');
  if (snapshot.status !== 'live' || snapshot.auctionEndsAt <= new Date()) {
    throw new ApiError(409, 'This auction has ended.');
  }
  const ownHighest = await Bid.findOne({
    vehicleId: id,
    userId: user._id,
    round: snapshot.round,
  }).sort({ amount: -1 }).select('amount');
  const firstMin = ownHighest
    ? ownHighest.amount + snapshot.minIncrement
    : snapshot.initialBid;
  if (bids[0] < firstMin) throw new ApiError(400, `Bid 1 must be at least ₹${firstMin.toLocaleString('en-IN')}.`, { minAllowed: firstMin });
  for (let i = 1; i < bids.length; i += 1) {
    const required = bids[i - 1] + snapshot.minIncrement;
    if (bids[i] < required) {
      throw new ApiError(400, `Bid ${i + 1} must be at least ₹${required.toLocaleString('en-IN')}.`, { minAllowed: required });
    }
  }

  await ensureQuota(id, user._id);
  const slotCount = bids.length;
  const quota = await UserBidQuota.findOneAndUpdate(
    { vehicleId: id, userId: user._id, attemptsUsed: { $lte: MAX - slotCount } },
    { $inc: { attemptsUsed: slotCount } },
    { new: true }
  );
  if (!quota) {
    const existing = await UserBidQuota.findOne({ vehicleId: id, userId: user._id });
    const remaining = existing ? Math.max(MAX - existing.attemptsUsed, 0) : MAX;
    throw new ApiError(403, remaining === 1 ? 'Only 1 bid slot remaining for this vehicle.' : `Only ${remaining} bid slots remaining for this vehicle.`);
  }

  const startAttempt = quota.attemptsUsed - slotCount + 1;
  const highestBid = bids[bids.length - 1];
  let updatedVehicle;
  try {
    updatedVehicle = await Vehicle.findOneAndUpdate(
      {
        _id: id,
        status: 'live',
        auctionEndsAt: { $gt: new Date() },
      },
      {
        $inc: { bidCount: slotCount },
        $addToSet: { uniqueBidders: user._id },
      },
      { new: true }
    );
  } catch (err) {
    await UserBidQuota.updateOne({ vehicleId: id, userId: user._id }, { $inc: { attemptsUsed: -slotCount } });
    throw err;
  }

  if (!updatedVehicle) {
    await UserBidQuota.updateOne({ vehicleId: id, userId: user._id }, { $inc: { attemptsUsed: -slotCount } });
    throw new ApiError(
      409,
      'This auction has just ended. Your bid attempt was not used.',
      { attemptsUsed: Math.max(quota.attemptsUsed - slotCount, 0) }
    );
  }

  await Vehicle.findOneAndUpdate(
    {
      _id: id,
      $or: [
        { currentHighestBid: { $lt: highestBid } },
        { currentHighestBid: null },
        { highestBidderId: null },
      ],
    },
    {
      $set: {
        currentHighestBid: highestBid,
        highestBidderId: user._id,
        highestBidderName: user.name,
      },
    },
    { new: true }
  );

  const bidDocuments = bids.map((amount, idx) => ({
    vehicleId: id,
    userId: user._id,
    round: snapshot.round,
    attemptNumber: startAttempt + idx,
    amount,
    previousHighestBid: idx === 0
      ? (snapshot.bidCount === 0 ? 0 : snapshot.currentHighestBid)
      : bids[idx - 1],
    emailStatus: 'pending',
  }));
  let placedBids;
  try {
    placedBids = await Bid.insertMany(bidDocuments);
  } catch (err) {
    await Vehicle.updateOne(
      { _id: id, highestBidderId: user._id, currentHighestBid: highestBid },
      {
        $set: { currentHighestBid: snapshot.currentHighestBid, highestBidderId: snapshot.highestBidderId, highestBidderName: snapshot.highestBidderName },
        $inc: { bidCount: -slotCount },
      }
    );
    await UserBidQuota.updateOne({ vehicleId: id, userId: user._id }, { $inc: { attemptsUsed: -slotCount } });
    throw err;
  }

  const allBidsForCustomerVehicle = await Bid.find({
    vehicleId: id,
    userId: user._id,
    round: snapshot.round,
  }).sort({ attemptNumber: 1 });
  const newBidIds = placedBids.map((bid) => bid._id);
  const mail = tpl.combinedBidsEmail({
    user,
    vehicle: updatedVehicle,
    allBidsForCustomerVehicle,
    attemptsUsed: quota.attemptsUsed,
    newBidIds,
  });
  sendMail({
    eventType: 'bid_placed',
    to: env.adminEmails(),
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
    meta: {
      vehicleId: String(id),
      vehicle: updatedVehicle.title,
      userId: String(user._id),
      customer: user.email,
      attemptsUsed: quota.attemptsUsed,
      includedBids: placedBids.map((bid) => ({
        attemptNumber: bid.attemptNumber,
        amount: bid.amount,
        previousHighestBid: bid.previousHighestBid,
        bidId: String(bid._id),
      })),
    },
  })
    .then((status) => Bid.updateMany(
      { _id: { $in: newBidIds } },
      { $set: { emailStatus: status } }
    ))
    .catch((e) => console.error('[combined bid email]', e.message));

  emitVehicleUpdate(id, {
    status: updatedVehicle.status,
    auctionEndsAt: updatedVehicle.auctionEndsAt,
  });
  res.status(201).json({
    message: quota.attemptsUsed >= MAX ? 'Final bids placed. You have used all 3 bid slots.' : `${slotCount} bid${slotCount === 1 ? '' : 's'} placed successfully.`,
    placedBids: placedBids.map((bid) => ({ id: String(bid._id), attemptNumber: bid.attemptNumber, amount: bid.amount, createdAt: bid.createdAt })),
    attemptsUsed: quota.attemptsUsed,
    remaining: MAX - quota.attemptsUsed,
    attemptsRemaining: MAX - quota.attemptsUsed,
    vehicle: serialize(updatedVehicle, user),
  });
});

exports.myBidsForVehicle = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, 'Vehicle not found.');
  const vehicle = await Vehicle.findById(id).select('round');
  if (!vehicle) throw new ApiError(404, 'Vehicle not found.');
  const [quota, bids] = await Promise.all([
    UserBidQuota.findOne({ vehicleId: id, userId: req.user._id }),
    Bid.find({ vehicleId: id, userId: req.user._id, round: vehicle.round })
      .sort({ attemptNumber: 1 })
      .select('_id attemptNumber amount createdAt'),
  ]);
  const used = quota ? quota.attemptsUsed : 0;
  res.json({ max: MAX, attemptsUsed: used, attemptsRemaining: MAX - used, bids });
});

exports.myHistory = asyncHandler(async (req, res) => {
  const bids = await Bid.find({ userId: req.user._id })
    .sort({ createdAt: -1 })
    .limit(200)
    .populate('vehicleId', 'title regNumberMasked images');
  const items = bids.map((b) => {
    const v = b.vehicleId;
    return {
      _id: b._id,
      attemptNumber: b.attemptNumber,
      amount: b.amount,
      createdAt: b.createdAt,
      vehicle: v
        ? {
            _id: v._id,
            title: v.title,
            regNumberMasked: v.regNumberMasked,
            images: v.images,
          }
        : null,
    };
  });
  res.json({ items });
});

exports.adminBids = asyncHandler(async (req, res) => {
  const { vehicleId, userId, attempt } = req.query;
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(parseInt(req.query.limit, 10) || 25, 100);
  const q = {};
  if (vehicleId && mongoose.isValidObjectId(vehicleId)) q.vehicleId = vehicleId;
  if (userId && mongoose.isValidObjectId(userId)) q.userId = userId;
  const attemptNumber = [1, 2, 3].includes(Number(attempt)) ? Number(attempt) : null;
  if (attemptNumber) q.attemptNumber = attemptNumber;

  let items;
  let total;
  if (attemptNumber) {
    const matching = await Bid.find(q).select('vehicleId userId round').lean();
    const pairKeys = [...new Set(matching.map((bid) => `${bid.userId}_${bid.vehicleId}_${bid.round || 1}`))];
    total = await Bid.countDocuments(q);
    if (!pairKeys.length) {
      items = [];
    } else {
      const pairQuery = pairKeys.map((key) => {
        const [u, v, r] = key.split('_');
        return { userId: u, vehicleId: v, round: Number(r) };
      });
      items = await Bid.find({ $or: pairQuery })
        .sort({ createdAt: -1 })
        .populate('userId', 'name username email phone')
        .populate('vehicleId', 'title regNumberMasked status');
    }
  } else {
    [items, total] = await Promise.all([
      Bid.find(q)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('userId', 'name username email phone')
        .populate('vehicleId', 'title regNumberMasked status'),
      Bid.countDocuments(q),
    ]);
  }
  const quotaPairs = await Promise.all(items.map((bid) => UserBidQuota.findOne({
    vehicleId: bid.vehicleId?._id || bid.vehicleId,
    userId: bid.userId?._id || bid.userId,
  }).select('attemptsUsed')));
  const quotaByPair = new Map();
  items.forEach((bid, index) => {
    const vehicleId = String(bid.vehicleId?._id || bid.vehicleId);
    const userId = String(bid.userId?._id || bid.userId);
    quotaByPair.set(`${userId}_${vehicleId}`, quotaPairs[index]?.attemptsUsed || 0);
  });
  const responseItems = items.map((bid) => {
    const vehicleId = String(bid.vehicleId?._id || bid.vehicleId);
    const userId = String(bid.userId?._id || bid.userId);
    return { ...bid.toObject(), attemptsUsed: quotaByPair.get(`${userId}_${vehicleId}`) || 0 };
  });
  res.json({ items: responseItems, total, totalBids: total, page, pages: Math.max(Math.ceil(total / limit), 1) });
});

exports.adminQuotas = asyncHandler(async (req, res) => {
  const q = {};
  if (req.query.vehicleId && mongoose.isValidObjectId(req.query.vehicleId)) q.vehicleId = req.query.vehicleId;
  const items = await UserBidQuota.find(q)
    .sort({ updatedAt: -1 })
    .limit(300)
    .populate('userId', 'name email phone')
    .populate('vehicleId', 'title regNumberMasked status');
  res.json({ max: MAX, items });
});
