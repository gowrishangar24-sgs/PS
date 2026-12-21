const rateLimit = require('express-rate-limit');

const make = (windowMs, max, message) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message },
  });

exports.authLimiter = make(15 * 60 * 1000, 40, 'Too many attempts. Please try again in a few minutes.');
exports.bidLimiter = make(60 * 1000, 20, 'You are bidding too fast. Please wait a moment.');
exports.publicLimiter = make(15 * 60 * 1000, 30, 'Too many requests. Please try again later.');
