const mongoose = require('mongoose');
const User = require('../models/User');
const Vehicle = require('../models/Vehicle');
const Bid = require('../models/Bid');
const Inquiry = require('../models/Inquiry');
const EmailLog = require('../models/EmailLog');
const SiteConfig = require('../models/SiteConfig');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { escapeRegex } = require('../utils/format');
const defaults = require('../config/defaultSiteConfig');
const { processUploadedFiles } = require('../middleware/upload');

exports.stats = asyncHandler(async (req, res) => {
  const now = new Date();
  const utcToday = new Date(now.getTime() + (5.5 * 60 * 60 * 1000));
  utcToday.setUTCHours(0, 0, 0, 0);
  const startOfDay = new Date(utcToday.getTime() - (5.5 * 60 * 60 * 1000));
  const [users, vehiclesByStatus, bids, bidsToday, newInquiries, emailsByStatus, finalBids, liveCount, bidVolume] = await Promise.all([
    User.countDocuments({ role: 'user' }),
    Vehicle.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Bid.countDocuments(),
    Bid.countDocuments({ createdAt: { $gte: startOfDay } }),
    Inquiry.countDocuments({ status: 'new' }),
    EmailLog.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Bid.countDocuments({ attemptNumber: 3 }),
    Vehicle.countDocuments({ status: 'live', auctionEndsAt: { $gt: now } }),
    Vehicle.aggregate([
      { $match: { status: { $in: ['live', 'sold'] } } },
      { $group: { _id: null, total: { $sum: '$currentHighestBid' } } },
    ]),
  ]);
  const toMap = (arr) => arr.reduce((m, x) => ({ ...m, [x._id]: x.count }), {});
  const vehicles = toMap(vehiclesByStatus);
  res.json({
    users,
    bids,
    bidsToday,
    finalBids,
    newInquiries,
    vehicles: toMap(vehiclesByStatus),
    emails: toMap(emailsByStatus),
    liveAuctions: liveCount,
    soldOrPending: { sold: vehicles.sold || 0, pendingSettlement: (vehicles.expired || 0) + (vehicles.unsold || 0) },
    totalBidVolume: bidVolume[0]?.total || 0,
  });
});

exports.users = asyncHandler(async (req, res) => {
  const q = { role: 'user' };
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(req.query.search.trim()), 'i');
    q.$or = [{ name: rx }, { email: rx }, { phone: rx }];
  }
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(parseInt(req.query.limit, 10) || 25, 100);
  const [users, total] = await Promise.all([
    User.find(q).select('-passwordHash').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    User.countDocuments(q),
  ]);
  const counts = await Bid.aggregate([
    { $match: { userId: { $in: users.map((u) => u._id) } } },
    { $group: { _id: '$userId', bids: { $sum: 1 } } },
  ]);
  const map = counts.reduce((m, c) => ({ ...m, [String(c._id)]: c.bids }), {});
  res.json({
    items: users.map((u) => ({ ...u, bidsCount: map[String(u._id)] || 0 })),
    total,
    page,
    pages: Math.max(Math.ceil(total / limit), 1),
  });
});

exports.emailLogs = asyncHandler(async (req, res) => {
  const q = {};
  if (req.query.eventType) q.eventType = req.query.eventType;
  if (req.query.status) q.status = req.query.status;
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(parseInt(req.query.limit, 10) || 25, 100);
  const [items, total] = await Promise.all([
    EmailLog.find(q).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    EmailLog.countDocuments(q),
  ]);
  res.json({ items, total, page, pages: Math.max(Math.ceil(total / limit), 1) });
});

exports.updateSiteConfig = asyncHandler(async (req, res) => {
  const b = req.body || {};
  const $set = {};
  const copy = (group, keys) => {
    if (b[group] && typeof b[group] === 'object') {
      keys.forEach((k) => {
        if (b[group][k] !== undefined) $set[`${group}.${k}`] = String(b[group][k]).trim();
      });
    }
  };
  copy('hero', ['line1', 'line2', 'line3', 'subtitle', 'tagline']);
  copy('bank', ['bankName', 'accountName', 'accountNumber', 'ifsc', 'accountType']);
  copy('contact', ['phone', 'email', 'address']);
  if (Array.isArray(b.stats)) {
    $set.stats = b.stats.slice(0, 4).map((s) => ({ value: String(s.value || '').trim(), label: String(s.label || '').trim() }));
  }
  if (b.buyerFeePercent !== undefined) {
    const fee = Number(b.buyerFeePercent);
    if (!Number.isFinite(fee) || fee < 0 || fee > 20) throw new ApiError(400, 'Buyer fee must be between 0 and 20 percent.');
    $set.buyerFeePercent = fee;
  }
  const cfg = await SiteConfig.findOneAndUpdate({ key: 'main' }, { $set }, { new: true, upsert: true });
  res.json({ config: cfg });
});

exports.updateHeroBanners = asyncHandler(async (req, res) => {
  let banners;
  let fileIndexes;
  try {
    banners = typeof req.body.banners === 'string' ? JSON.parse(req.body.banners) : req.body.banners;
    fileIndexes = typeof req.body.fileIndexes === 'string' ? JSON.parse(req.body.fileIndexes) : (req.body.fileIndexes || []);
  } catch {
    throw new ApiError(400, 'Invalid banner data.');
  }
  if (!Array.isArray(banners) || banners.length < 1 || banners.length > 5) {
    throw new ApiError(400, 'Add between 1 and 5 homepage banners.');
  }
  if (!Array.isArray(fileIndexes) || fileIndexes.length !== (req.files || []).length) {
    throw new ApiError(400, 'Invalid banner image uploads.');
  }
  const uploadedIndexSet = new Set();
  fileIndexes.forEach((index) => {
    if (!Number.isInteger(index) || index < 0 || index >= banners.length || uploadedIndexSet.has(index)) {
      throw new ApiError(400, 'Invalid banner image upload index.');
    }
    uploadedIndexSet.add(index);
  });

  const currentConfig = await SiteConfig.findOne({ key: 'main' }).lean();
  const currentBanners = Array.isArray(currentConfig?.banners) && currentConfig.banners.length
    ? currentConfig.banners
    : defaults.banners;
  const normalized = banners.map((item, index) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new ApiError(400, `Banner ${index + 1} is invalid.`);
    }
    const banner = {
      image: String(item.image || '').trim() || currentBanners[index]?.image || defaults.banners[index % defaults.banners.length].image,
      line1: String(item.line1 || '').trim(),
      line2: String(item.line2 || '').trim(),
      line3: String(item.line3 || '').trim(),
      subtitle: String(item.subtitle || '').trim(),
      tagline: String(item.tagline || '').trim(),
    };
    if (!banner.line1) throw new ApiError(400, `Banner ${index + 1} needs a headline.`);
    if (!uploadedIndexSet.has(index) && !isValidBannerImageUrl(banner.image)) {
      throw new ApiError(400, `Banner ${index + 1} needs a valid HTTP(S) image URL.`);
    }
    return banner;
  });

  const uploadedUrls = await processUploadedFiles(req.files || []);
  fileIndexes.forEach((index, uploadIndex) => {
    normalized[index].image = uploadedUrls[uploadIndex];
  });
  const config = await SiteConfig.findOneAndUpdate(
    { key: 'main' },
    { $set: { banners: normalized } },
    { new: true, upsert: true }
  );
  res.json({ config });
});

function isValidBannerImageUrl(value) {
  if (/^\/(?:images|uploads)\//i.test(value) && !value.split('/').includes('..')) return true;
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

exports.inquiries = asyncHandler(async (req, res) => {
  const q = {};
  if (req.query.status) q.status = req.query.status;
  const items = await Inquiry.find(q).sort({ createdAt: -1 }).limit(200).populate('vehicleId', 'title');
  res.json({ items });
});

exports.updateInquiry = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(404, 'Inquiry not found.');
  if (!['new', 'contacted', 'closed'].includes(req.body.status)) throw new ApiError(400, 'Invalid status.');
  const inq = await Inquiry.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true });
  if (!inq) throw new ApiError(404, 'Inquiry not found.');
  res.json({ inquiry: inq });
});
