const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const env = require('../config/env');
const User = require('../models/User');
const Otp = require('../models/Otp');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { signToken, publicUser } = require('../utils/token');
const { sendMail } = require('../services/mailService');
const tpl = require('../services/emailTemplates');
const { normalizeEmail, validateEmail, hasMxRecords } = require('../utils/emailValidation');
const { consumeOtpRequest } = require('../utils/otpRequestLimit');
const { normalizeIndianMobile, isValidIndianMobile } = require('../utils/indianMobile');

const sha = (v) => crypto.createHash('sha256').update(String(v)).digest('hex');
const normEmail = normalizeEmail;
const normUsername = (v) => String(v || '').trim().toLowerCase();
const normPhone10 = (v) => {
  const digits = String(v || '').replace(/\D/g, '');
  return /^\d{10}$/.test(digits) ? digits : (digits.length > 10 ? digits.slice(-10) : '');
};
const limitOtpRequest = (email, req) =>
  consumeOtpRequest(email, req.ip || req.socket?.remoteAddress || 'unknown');

function dobFromRequest(body) {
  if (body.dateOfBirth) {
    const d = new Date(body.dateOfBirth);
    if (isNaN(d)) return null;
    return d;
  }
  const y = Number(body.dobYear), m = Number(body.dobMonth), d = Number(body.dobDay);
  if (!y || !m || !d) return null;
  const dob = new Date(y, m - 1, d);
  if (dob.getFullYear() !== y || dob.getMonth() !== m - 1 || dob.getDate() !== d) return null;
  return dob;
}
function isAdult(dob) {
  if (!dob) return false;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  if (now.getMonth() < dob.getMonth() || (now.getMonth() === dob.getMonth() && now.getDate() < dob.getDate())) age--;
  return age >= 18;
}

async function issueOtp(user, purpose) {
  const otp = String(crypto.randomInt(100000, 1000000));
  await Otp.deleteMany({ email: user.email, purpose });
  await Otp.create({
    email: user.email,
    otpHash: sha(otp),
    purpose,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  });
  const mail = tpl.otpEmail(user.name, otp, purpose);
  const status = await sendMail({
    eventType: 'otp',
    to: user.email,
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
    meta: { email: user.email, purpose },
  });
  if (!env.emailConfigured()) console.log(`\n[DEV OTP] ${purpose} code for ${user.email}: ${otp}\n`);
  // In local dev without an email provider the OTP is returned for testing.
  const devOtp = !env.emailConfigured() && env.NODE_ENV !== 'production' ? otp : undefined;
  return { status, devOtp };
}

async function issuePendingSignupOtp(pendingSignup) {
  const otp = String(crypto.randomInt(100000, 1000000));
  const now = new Date();
  const record = await Otp.findOneAndUpdate(
    { email: pendingSignup.email, purpose: 'register' },
    {
      $set: {
        email: pendingSignup.email,
        otpHash: sha(otp),
        purpose: 'register',
        pendingSignup,
        attempts: 0,
        createdAt: now,
        expiresAt: new Date(now.getTime() + 10 * 60 * 1000),
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  const mail = tpl.otpEmail(pendingSignup.name, otp, 'register');
  const status = await sendMail({
    eventType: 'otp',
    to: pendingSignup.email,
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
    meta: { email: pendingSignup.email, purpose: 'register' },
  });
  const devOtp = !env.emailConfigured() && env.NODE_ENV !== 'production' ? otp : undefined;
  if (status === 'failed' || (status === 'pending_smtp' && env.NODE_ENV === 'production')) {
    await Otp.deleteOne({ _id: record._id });
    throw new ApiError(502, 'Unable to send the verification code right now. Please try again later.');
  }
  return { status, devOtp };
}

function redirectForRole(role) {
  if (role === 'admin1') return '/admin-1/dashboard';
  if (role === 'admin2') return '/admin-2/dashboard';
  return '/';
}

function completeLogin(user, req) {
  user.lastLoginAt = new Date();
  user.save().catch((e) => console.error('[lastLogin]', e.message));
  const token = signToken(user);

  if (user.role === 'user') {
    // Alert both admins asynchronously; never block the login response
    const mail = tpl.loginAlertEmail({
      user,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
      at: new Date(),
    });
    sendMail({
      eventType: 'user_login',
      to: env.adminEmails(),
      subject: mail.subject,
      html: mail.html,
      meta: { userId: String(user._id), email: user.email, ip: req.ip },
    }).catch((e) => console.error('[login alert]', e.message));
  }
  return { token, user: publicUser(user), redirectTo: redirectForRole(user.role) };
}

exports.register = asyncHandler(async (req, res) => {
  const name = String(req.body.name || '').trim();
  const contact = String(req.body.contact || '').trim();
  const email = normEmail(req.body.email || (contact.includes('@') ? contact : ''));
  const phone = normalizeIndianMobile(req.body.phone);
  const password = String(req.body.password || '');
  const username = normUsername(req.body.username);
  const dob = dobFromRequest(req.body);

  if (name.length < 2) throw new ApiError(400, 'Please enter your full name.');
  const emailValidation = validateEmail(email);
  if (!emailValidation.valid) throw new ApiError(400, emailValidation.error);
  if (!await hasMxRecords(email.split('@')[1])) {
    throw new ApiError(400, 'This email domain cannot receive mail. Please check the address.');
  }
  if (password.length < 8) throw new ApiError(400, 'Password must be at least 8 characters.');
  if (!username || !/^[a-z0-9._]{3,24}$/.test(username)) throw new ApiError(400, 'Username must be 3–24 characters using lowercase letters, numbers, dots or underscores.');
  if (!dob || !isAdult(dob)) throw new ApiError(400, 'You must be at least 18 years old to register.');
  if (!isValidIndianMobile(phone)) throw new ApiError(400, 'Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.');
  if (env.adminEmails().includes(email)) throw new ApiError(409, 'This email is reserved. Please use a different one.');

  const existingUser = await User.findOne({ email });
  if (existingUser?.isVerified) {
    throw new ApiError(409, 'An account with this email already exists. Please sign in.');
  }
  if (existingUser) {
    throw new ApiError(409, 'An unverified account with this email already exists. Verify its code or request a new one.');
  }
  if (await User.findOne({ username })) throw new ApiError(409, 'This username is already in use. Please choose another.');
  if (await Otp.findOne({ email: { $ne: email }, purpose: 'register', 'pendingSignup.username': username })) {
    throw new ApiError(409, 'This username is already being used by a pending signup. Please choose another.');
  }

  limitOtpRequest(email, req);
  const passwordHash = await bcrypt.hash(password, 10);
  const { status, devOtp } = await issuePendingSignupOtp({
    name,
    email,
    phone,
    username,
    dateOfBirth: dob,
    passwordHash,
  });
  res.status(201).json({
    message: 'We sent a 6-digit code to your email. Enter it to complete your registration.',
    email,
    emailStatus: status,
    devOtp,
  });
});

exports.verifyOtp = asyncHandler(async (req, res) => {
  const email = normEmail(req.body.email);
  const purpose = req.body.purpose === 'login' ? 'login' : 'register';
  const code = String(req.body.otp || '').trim();
  if (!/^\d{6}$/.test(code)) throw new ApiError(400, 'Enter the 6-digit code.');

  const record = await Otp.findOne({ email, purpose }).sort({ createdAt: -1 });
  if (!record || record.expiresAt < new Date()) throw new ApiError(400, 'This code has expired. Please request a new one.');
  if (record.attempts >= 5) {
    await record.deleteOne();
    throw new ApiError(429, 'Too many wrong attempts. Please request a new code.');
  }
  if (record.otpHash !== sha(code)) {
    record.attempts += 1;
    if (record.attempts >= 5) {
      await record.deleteOne();
      throw new ApiError(429, 'Too many wrong attempts. Please request a new code.');
    }
    await record.save();
    throw new ApiError(400, 'Incorrect code. Please try again.');
  }

  if (purpose === 'register' && record.pendingSignup) {
    let user;
    try {
      user = await User.create({
        ...record.pendingSignup.toObject(),
        isVerified: true,
        role: 'user',
      });
    } catch (err) {
      if (err?.code === 11000) {
        throw new ApiError(409, err.keyPattern?.username
          ? 'This username is already in use. Please choose another.'
          : 'An account with this email already exists. Please sign in.');
      }
      throw err;
    }
    await record.deleteOne();
    return res.json(completeLogin(user, req));
  }

  const user = await User.findOne({ email });
  if (!user) throw new ApiError(404, 'Account not found.');
  await record.deleteOne();
  if (!user.isVerified) user.isVerified = true;
  res.json(completeLogin(user, req));
});

exports.resendOtp = asyncHandler(async (req, res) => {
  const email = normEmail(req.body.email);
  const purpose = req.body.purpose === 'login' ? 'login' : 'register';
  const user = await User.findOne({ email, role: 'user' });
  const pendingSignup = purpose === 'register'
    ? await Otp.findOne({ email, purpose: 'register', pendingSignup: { $exists: true } })
    : null;
  let devOtp;
  if (pendingSignup) {
    limitOtpRequest(email, req);
    devOtp = (await issuePendingSignupOtp(pendingSignup.pendingSignup.toObject())).devOtp;
  } else if (user && (purpose === 'login' || !user.isVerified)) {
    limitOtpRequest(user.email, req);
    devOtp = (await issueOtp(user, purpose)).devOtp;
  }
  // Same response whether or not the account exists (no account enumeration)
  res.json({ message: 'If this email is registered, a new code has been sent.', devOtp });
});

exports.login = asyncHandler(async (req, res) => {
  const identifier = String(req.body.identifier || req.body.email || '').trim();
  const email = normEmail(identifier.includes('@') ? identifier : '');
  const username = normUsername(identifier);
  const phone = normPhone10(identifier);
  const password = String(req.body.password || '');
  let user = null;
  if (email) user = await User.findOne({ email, role: { $in: ['user', 'admin1', 'admin2'] } });
  if (!user && username) user = await User.findOne({ username, role: { $in: ['user', 'admin1', 'admin2'] } });
  if (!user && phone) {
    const candidates = await User.find({ role: { $in: ['user', 'admin1', 'admin2'] }, phone: { $exists: true, $ne: '' } }).select('+phone');
    user = candidates.find((u) => normPhone10(u.phone) === phone) || null;
  }
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new ApiError(401, 'Invalid email, username, mobile number, or password.');
  }
  if (user.role === 'user' && !user.isVerified) {
    limitOtpRequest(user.email, req);
    const { devOtp } = await issueOtp(user, 'register');
    throw new ApiError(403, 'Please verify your email first. We sent you a new code.', {
      needsVerification: true,
      email,
      devOtp,
    });
  }
  res.json(completeLogin(user, req));
});

exports.requestLoginOtp = asyncHandler(async (req, res) => {
  const identifier = String(req.body.email || req.body.identifier || '').trim();
  const email = normEmail(identifier.includes('@') ? identifier : '');
  const username = normUsername(identifier);
  const phone = normPhone10(identifier);
  let user = email ? await User.findOne({ email, role: { $in: ['user', 'admin1', 'admin2'] }, isVerified: true }) : null;
  if (!user && username) user = await User.findOne({ username, role: { $in: ['user', 'admin1', 'admin2'] }, isVerified: true });
  if (!user && phone) {
    const candidates = await User.find({ role: { $in: ['user', 'admin1', 'admin2'] }, isVerified: true, phone: { $exists: true, $ne: '' } });
    user = candidates.find((u) => normPhone10(u.phone) === phone) || null;
  }
  let devOtp;
  if (user) {
    limitOtpRequest(user.email, req);
    devOtp = (await issueOtp(user, 'login')).devOtp;
  }
  res.json({ message: 'If this account is registered, a login code has been sent.', devOtp });
});

exports.verifyLoginOtp = asyncHandler(async (req, res) => {
  const email = normEmail(req.body.email);
  const code = String(req.body.otp || '').trim();
  if (!/^\d{6}$/.test(code)) throw new ApiError(400, 'Enter the 6-digit code.');
  const record = await Otp.findOne({ email, purpose: 'login' }).sort({ createdAt: -1 });
  if (!record || record.expiresAt < new Date()) throw new ApiError(400, 'This code has expired. Please request a new one.');
  if (record.attempts >= 5) {
    await record.deleteOne();
    throw new ApiError(429, 'Too many wrong attempts. Please request a new code.');
  }
  if (record.otpHash !== sha(code)) {
    record.attempts += 1;
    if (record.attempts >= 5) {
      await record.deleteOne();
      throw new ApiError(429, 'Too many wrong attempts. Please request a new code.');
    }
    await record.save();
    throw new ApiError(400, 'Incorrect code. Please try again.');
  }
  const user = await User.findOne({ email, role: { $in: ['user', 'admin1', 'admin2'] }, isVerified: true });
  if (!user) throw new ApiError(404, 'Account not found.');
  await record.deleteOne();
  res.json(completeLogin(user, req));
});

exports.forgotPassword = asyncHandler(async (req, res) => {
  const validation = validateEmail(req.body.email || req.body.identifier);
  if (!validation.valid) throw new ApiError(400, validation.error);
  const email = validation.email;
  if (!await hasMxRecords(email.split('@')[1])) {
    throw new ApiError(400, 'This email domain cannot receive mail. Please check the address.');
  }
  limitOtpRequest(email, req);

  const user = await User.findOne({ email, role: { $in: ['user', 'admin1', 'admin2'] } });
  if (!user) throw new ApiError(404, 'No registered account found with this email address.');

  const result = await issueOtp(user, 'reset');
  if (result.status === 'failed' || (result.status === 'pending_smtp' && env.NODE_ENV === 'production')) {
    await Otp.deleteMany({ email: user.email, purpose: 'reset' });
    throw new ApiError(502, 'Unable to send the password reset code right now. Please try again later.');
  }
  res.json({
    message: 'A 6-digit reset code has been sent.',
    email: user.email,
    devOtp: result.devOtp,
  });
});

exports.resetPassword = asyncHandler(async (req, res) => {
  const email = normEmail(req.body.email);
  const code = String(req.body.otp || '').trim();
  const password = String(req.body.password || '');
  const emailValidation = validateEmail(email);
  if (!emailValidation.valid) throw new ApiError(400, emailValidation.error);
  if (!/^\d{6}$/.test(code)) throw new ApiError(400, 'Enter the 6-digit code.');
  if (password.length < 8) throw new ApiError(400, 'Password must be at least 8 characters.');
  const record = await Otp.findOne({ email, purpose: 'reset' }).sort({ createdAt: -1 });
  if (!record || record.expiresAt < new Date()) throw new ApiError(400, 'This code has expired. Please request a new one.');
  if (record.attempts >= 5) {
    await record.deleteOne();
    throw new ApiError(429, 'Too many wrong attempts. Please request a new code.');
  }
  if (record.otpHash !== sha(code)) {
    record.attempts += 1;
    if (record.attempts >= 5) {
      await record.deleteOne();
      throw new ApiError(429, 'Too many wrong attempts. Please request a new code.');
    }
    await record.save();
    throw new ApiError(400, 'Incorrect code. Please try again.');
  }
  const user = await User.findOne({ email, role: { $in: ['user', 'admin1', 'admin2'] } });
  if (!user) throw new ApiError(404, 'Account not found.');
  user.passwordHash = await bcrypt.hash(password, 10);
  await user.save();
  await record.deleteOne();
  res.json({ message: 'Password reset successfully. You can now log in.' });
});

exports.me = asyncHandler(async (req, res) => {
  res.json({ user: publicUser(req.user) });
});
