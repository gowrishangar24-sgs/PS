const mongoose = require('mongoose');
const Vehicle = require('../models/Vehicle');
const Bid = require('../models/Bid');
const UserBidQuota = require('../models/UserBidQuota');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { escapeRegex, maskName, maskReg } = require('../utils/format');
const { settleVehicle } = require('../services/auctionService');
const { processUploadedFiles } = require('../middleware/upload');
const { emitVehicleUpdate } = require('../services/socketService');

const isAdmin = (u) => u && ['admin1', 'admin2'].includes(u.role);
const validId = (id) => mongoose.isValidObjectId(id);

function serialize(v, user) {
  const o = v.toObject ? v.toObject() : { ...v };
  if (isAdmin(user)) {
    o.uniqueBidderCount = (o.uniqueBidders || []).length;
    o.reserveMet = o.reservePrice ? o.currentHighestBid >= o.reservePrice : true;
  }
  if (!isAdmin(user)) {
    delete o.currentHighestBid;
    delete o.bidCount;
    delete o.reservePrice;
    delete o.uniqueBidderCount;
    delete o.uniqueBidders;
    delete o.highestBidderId;
    delete o.highestBidderName;
    delete o.reserveMet;
    delete o.isHighestBidder;
    delete o.isLeading;
    delete o.leadingBidderMasked;
    delete o.leaderName;
    delete o.winnerId;
  }
  return o;
}
exports.serialize = serialize;

function parseList(val) {
  if (val === undefined || val === null) return [];
  if (Array.isArray(val)) return val.map(String).map((s) => s.trim()).filter(Boolean);
  const s = String(val).trim();
  if (!s) return [];
  if (s.startsWith('[')) {
    try {
      return parseList(JSON.parse(s));
    } catch (e) {
      /* fall through */
    }
  }
  return s.split(/[\n,]+/).map((x) => x.trim()).filter(Boolean);
}

function parseManifest(val, uploaded) {
  if (!val) return [];
  let manifest = val;
  if (typeof manifest === 'string') {
    try { manifest = JSON.parse(manifest); } catch { manifest = []; }
  }
  if (!Array.isArray(manifest)) return [];
  return manifest.map((entry) => {
    if (typeof entry === 'string') {
      const match = entry.match(/^__upload_(\d+)$/);
      if (match) return uploaded[Number(match[1])] || null;
    }
    return typeof entry === 'string' && entry.trim() ? entry.trim() : null;
  }).filter(Boolean);
}

const bool = (v) => v === true || v === 'true' || v === '1' || v === 'on';

exports.list = asyncHandler(async (req, res) => {
  const { status, fuel, damageCategory, search } = req.query;
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 12, 1), 100);
  const q = {};
  if (status && status !== 'all') q.status = status;
  if (fuel) q.fuelType = new RegExp(`^${escapeRegex(fuel)}$`, 'i');
  if (damageCategory) q.damageCategory = damageCategory;
  if (search) {
    const rx = new RegExp(escapeRegex(search.trim()), 'i');
    q.$or = [{ title: rx }, { make: rx }, { model: rx }, { location: rx }];
  }
  const [items, total] = await Promise.all([
    Vehicle.find(q).sort({ status: 1, auctionEndsAt: 1, createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Vehicle.countDocuments(q),
  ]);
  res.json({ items: items.map((v) => serialize(v, req.user)), total, page, pages: Math.max(Math.ceil(total / limit), 1) });
});

exports.featured = asyncHandler(async (req, res) => {
  const items = await Vehicle.find({ status: 'live', auctionEndsAt: { $gt: new Date() } })
    .sort({ isFeatured: -1, createdAt: -1 })
    .limit(10);
  res.json({ items: items.map((v) => serialize(v, req.user)) });
});

exports.getOne = asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) throw new ApiError(404, 'Vehicle not found.');
  const v = await Vehicle.findById(req.params.id);
  if (!v) throw new ApiError(404, 'Vehicle not found.');
  res.json({ vehicle: serialize(v, req.user), serverTime: new Date().toISOString() });
});

exports.adminGet = asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) throw new ApiError(404, 'Vehicle not found.');
  const v = await Vehicle.findById(req.params.id);
  if (!v) throw new ApiError(404, 'Vehicle not found.');
  res.json({ vehicle: v.toObject(), serverTime: new Date().toISOString() });
});

exports.activity = asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) throw new ApiError(404, 'Vehicle not found.');
  const v = await Vehicle.findById(req.params.id).select('status auctionEndsAt');
  if (!v) throw new ApiError(404, 'Vehicle not found.');
  res.json({
    status: v.status,
    auctionEndsAt: v.auctionEndsAt,
  });
});

function readFields(b) {
  const out = {};
  ['title', 'make', 'model', 'variant', 'owners', 'state', 'city', 'contactName', 'contactPhone', 'fuelType', 'transmission', 'damageCategory', 'damageDescription', 'location'].forEach((k) => {
    if (b[k] !== undefined) out[k] = String(b[k]).trim();
  });
  if (b.city !== undefined || b.state !== undefined) {
    const city = String(b.city || '').trim();
    const state = String(b.state || '').trim();
    if (city || state) out.location = [city, state].filter(Boolean).join(', ');
  }
  if (b.regNumberMasked !== undefined) out.regNumberMasked = maskReg(b.regNumberMasked);
  ['year', 'initialBid', 'minIncrement', 'reservePrice', 'minBiddersForQuorum'].forEach((k) => {
    if (b[k] !== undefined && b[k] !== '') out[k] = Number(b[k]);
  });
  if (b.isFeatured !== undefined) out.isFeatured = bool(b.isFeatured);
  if (b.inspection !== undefined) {
    let inspection = b.inspection;
    if (typeof inspection === 'string') {
      try { inspection = JSON.parse(inspection); } catch { inspection = null; }
    }
    if (inspection && typeof inspection === 'object') {
      out.inspection = {};
      ['keyAvailable', 'engineStatus', 'rcStatus', 'primaryImpact'].forEach((k) => {
        if (inspection[k] !== undefined) out.inspection[k] = inspection[k];
      });
      if (inspection.odometerKm !== undefined && inspection.odometerKm !== '') out.inspection.odometerKm = Number(inspection.odometerKm);
    }
  }
  return out;
}

function resolveEnd(b) {
  if (b.auctionEndsAt) return new Date(b.auctionEndsAt);
  if (b.durationHours) return new Date(Date.now() + Number(b.durationHours) * 3600 * 1000);
  return null;
}

exports.create = asyncHandler(async (req, res) => {
  const b = req.body;
  const fields = readFields(b);
  if (!fields.title) throw new ApiError(400, 'Vehicle title is required.');
  if (!(fields.initialBid > 0)) throw new ApiError(400, 'Initial bid must be greater than 0.');
  const end = resolveEnd(b) || new Date(Date.now() + 72 * 3600 * 1000);
  if (isNaN(end) || end <= new Date()) throw new ApiError(400, 'Auction end time must be in the future.');

  const uploaded = await processUploadedFiles(req.files || []);
  const manifest = parseManifest(b.imageManifest, uploaded);
  const coverIndex = Number(b.coverIndex);
  const images = manifest.length ? manifest : [...parseList(b.imageUrls), ...uploaded];
  if (Number.isInteger(coverIndex) && coverIndex >= 0 && coverIndex < images.length) {
    const [cover] = images.splice(coverIndex, 1);
    images.unshift(cover);
  }
  const vehicle = await Vehicle.create({
    ...fields,
    images,
    auctionEndsAt: end,
    status: 'live',
    postedByAdmin: req.user.role, // 'admin1' | 'admin2'
  });
  res.status(201).json({ vehicle: serialize(vehicle, req.user) });
});

exports.update = asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) throw new ApiError(404, 'Vehicle not found.');
  const v = await Vehicle.findById(req.params.id);
  if (!v) throw new ApiError(404, 'Vehicle not found.');
  const b = req.body;
  const fields = readFields(b);

  if (v.bidCount > 0) {
    // Bidding terms are locked once bids exist
    delete fields.initialBid;
    delete fields.minIncrement;
  }
  if (fields.initialBid !== undefined && !(fields.initialBid > 0)) throw new ApiError(400, 'Initial bid must be greater than 0.');
  Object.assign(v, fields);

  const end = resolveEnd(b);
  if (end) {
    if (isNaN(end)) throw new ApiError(400, 'Invalid auction end time.');
    v.auctionEndsAt = end;
  }

  const uploaded = await processUploadedFiles(req.files || []);
  if (b.imageManifest !== undefined || b.imageUrls !== undefined || uploaded.length) {
    const manifest = b.imageManifest !== undefined ? parseManifest(b.imageManifest, uploaded) : [...(b.imageUrls !== undefined ? parseList(b.imageUrls) : v.images), ...uploaded];
    const coverIndex = Number(b.coverIndex);
    if (Number.isInteger(coverIndex) && coverIndex >= 0 && coverIndex < manifest.length) {
      const [cover] = manifest.splice(coverIndex, 1);
      manifest.unshift(cover);
    }
    v.images = manifest;
  }
  await v.save();
  res.json({ vehicle: serialize(v, req.user) });
});

exports.remove = asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) throw new ApiError(404, 'Vehicle not found.');
  const v = await Vehicle.findByIdAndDelete(req.params.id);
  if (!v) throw new ApiError(404, 'Vehicle not found.');
  await Promise.all([
    Bid.deleteMany({ vehicleId: v._id }),
    UserBidQuota.deleteMany({ vehicleId: v._id }),
    User.updateMany({ watchlist: v._id }, { $pull: { watchlist: v._id } }),
  ]);
  emitVehicleUpdate(v._id, {
    status: 'deleted',
    auctionEndsAt: v.auctionEndsAt,
  });
  res.status(200).json({ deletedId: String(v._id), message: 'Vehicle deleted.' });
});

// Manual close. With { settle: true } the normal settlement rules (quorum / reserve) are applied now.
exports.close = asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) throw new ApiError(404, 'Vehicle not found.');
  const v = await Vehicle.findById(req.params.id);
  if (!v) throw new ApiError(404, 'Vehicle not found.');
  if (v.status !== 'live') throw new ApiError(409, 'Only live auctions can be closed.');

  if (bool(req.body.settle)) {
    const settled = await settleVehicle(v, { force: true });
    if (!settled) throw new ApiError(409, 'The auction changed while closing. Please refresh and try again.');
    return res.json({ vehicle: serialize(settled, req.user), message: `Auction settled as ${settled.status}.` });
  }
  const closed = await Vehicle.findOneAndUpdate(
    { _id: v._id, status: 'live' },
    { $set: { status: 'closed', settledAt: new Date(), settlementReason: 'Closed manually by admin.', auctionEndsAt: new Date() } },
    { new: true }
  );
  if (!closed) throw new ApiError(409, 'The auction changed while closing. Please refresh and try again.');
  emitVehicleUpdate(closed._id, { status: closed.status, auctionEndsAt: closed.auctionEndsAt });
  res.json({ vehicle: serialize(closed, req.user), message: 'Auction closed.' });
});

// Relist a finished vehicle: resets bidding and gives every user a fresh 3-bid allowance.
exports.relist = asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) throw new ApiError(404, 'Vehicle not found.');
  const hours = Number(req.body.durationHours) || 72;
  const v = await Vehicle.findOneAndUpdate(
    { _id: req.params.id, status: { $ne: 'live' } },
    {
      $set: {
        status: 'live',
        auctionEndsAt: new Date(Date.now() + hours * 3600 * 1000),
        currentHighestBid: 0,
        highestBidderId: null,
        highestBidderName: '',
        bidCount: 0,
        uniqueBidders: [],
        winnerId: null,
        soldPrice: 0,
        settledAt: null,
        settlementReason: '',
      },
      $inc: { round: 1 },
    },
    { new: true }
  );
  if (!v) throw new ApiError(409, 'Only non-live vehicles can be relisted.');
  await UserBidQuota.updateMany({ vehicleId: v._id }, { $set: { attemptsUsed: 0 } });
  res.json({ vehicle: serialize(v, req.user), message: 'Vehicle relisted.' });
});

exports.toggleWatchlist = asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) throw new ApiError(404, 'Vehicle not found.');
  if (!(await Vehicle.exists({ _id: req.params.id }))) throw new ApiError(404, 'Vehicle not found.');
  const user = await User.findById(req.user._id);
  const has = user.watchlist.some((x) => String(x) === req.params.id);
  if (has) user.watchlist.pull(req.params.id);
  else user.watchlist.addToSet(req.params.id);
  await user.save();
  res.json({ watching: !has, watchlist: user.watchlist.map(String) });
});
