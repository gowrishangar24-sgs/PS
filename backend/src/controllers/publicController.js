const mongoose = require('mongoose');
const env = require('../config/env');
const SiteConfig = require('../models/SiteConfig');
const Inquiry = require('../models/Inquiry');
const Vehicle = require('../models/Vehicle');
const defaults = require('../config/defaultSiteConfig');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendMail } = require('../services/mailService');
const tpl = require('../services/emailTemplates');

exports.siteConfig = asyncHandler(async (req, res) => {
  const cfg = await SiteConfig.findOne({ key: 'main' }).lean();
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  if (!cfg) return res.json({ config: defaults });
  const banners = Array.isArray(cfg.banners) && cfg.banners.length
    ? cfg.banners
    : defaults.banners.map((banner, index) => {
      const hero = cfg.hero || {};
      if (index !== 0) return banner;
      return {
        ...banner,
        line1: hero.line1 || banner.line1,
        line2: hero.line2 || banner.line2,
        line3: hero.line3 || banner.line3,
        subtitle: hero.subtitle || banner.subtitle,
        tagline: hero.tagline || banner.tagline,
      };
    });
  res.json({ config: { ...defaults, ...cfg, banners } });
});

exports.createInquiry = asyncHandler(async (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const phone = String(req.body.phone || '').trim();
  const message = String(req.body.message || '').trim();
  if (name.length < 2) throw new ApiError(400, 'Please enter your name.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError(400, 'Please enter a valid email address.');
  if (message.length < 5) throw new ApiError(400, 'Please tell us how we can help.');

  let vehicle = null;
  let vehicleId = null;
  if (req.body.vehicleId && mongoose.isValidObjectId(req.body.vehicleId)) {
    vehicle = await Vehicle.findById(req.body.vehicleId).select('title');
    vehicleId = vehicle ? vehicle._id : null;
  }
  const inq = await Inquiry.create({ name, email, phone, message: message.slice(0, 2000), vehicleId });

  const mail = tpl.inquiryEmail(inq, vehicle);
  sendMail({
    eventType: 'inquiry',
    to: env.adminEmails(),
    subject: mail.subject,
    html: mail.html,
    meta: { inquiryId: String(inq._id), email },
  }).catch((e) => console.error('[inquiry email]', e.message));

  res.status(201).json({ message: 'Thank you! Our team will contact you shortly.' });
});
