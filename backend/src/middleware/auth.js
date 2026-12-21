const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const readToken = (req) => {
  const h = req.headers.authorization || '';
  return h.startsWith('Bearer ') ? h.slice(7) : null;
};

exports.verifyToken = asyncHandler(async (req, res, next) => {
  const token = readToken(req);
  if (!token) throw new ApiError(401, 'Please sign in to continue.');
  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET);
  } catch (e) {
    throw new ApiError(401, 'Your session has expired. Please sign in again.');
  }
  const user = await User.findById(payload.sub).select('-passwordHash');
  if (!user) throw new ApiError(401, 'Account not found. Please sign in again.');
  req.user = user;
  next();
});

// Attaches req.user when a valid token is present, otherwise continues anonymously
exports.optionalAuth = asyncHandler(async (req, res, next) => {
  const token = readToken(req);
  if (token) {
    try {
      const payload = jwt.verify(token, env.JWT_SECRET);
      req.user = await User.findById(payload.sub).select('-passwordHash');
    } catch (e) {
      /* ignore invalid token for public routes */
    }
  }
  next();
});

exports.requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new ApiError(403, 'You do not have permission to access this resource.'));
  }
  next();
};

exports.ADMIN_ROLES = ['admin1', 'admin2'];
