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
  res.json({ config: cfg || defaults });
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
