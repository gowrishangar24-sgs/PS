const jwt = require('jsonwebtoken');
const env = require('../config/env');

exports.signToken = (user) =>
  jwt.sign({ sub: String(user._id), role: user.role }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });

exports.publicUser = (u) => ({
  id: String(u._id),
  name: u.name,
  email: u.email,
  phone: u.phone,
  role: u.role,
  isVerified: u.isVerified,
  watchlist: (u.watchlist || []).map(String),
  lastLoginAt: u.lastLoginAt,
});
