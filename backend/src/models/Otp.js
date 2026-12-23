const mongoose = require('mongoose');
const { Schema } = mongoose;

const pendingSignupSchema = new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  phone: { type: String, required: true, trim: true },
  passwordHash: { type: String, required: true },
  username: { type: String, required: true, lowercase: true, trim: true },
  dateOfBirth: { type: Date, required: true },
}, { _id: false });

const otpSchema = new Schema({
  email: { type: String, required: true, lowercase: true, trim: true, index: true },
  otpHash: { type: String, required: true },
  purpose: { type: String, enum: ['register', 'login', 'reset'], required: true },
  pendingSignup: { type: pendingSignupSchema, default: undefined },
  expiresAt: { type: Date, required: true },
  attempts: { type: Number, default: 0 },
  // TTL index: MongoDB removes OTP documents 600 seconds (10 min) after creation
  createdAt: { type: Date, default: Date.now, expires: 600 },
});

module.exports = mongoose.model('Otp', otpSchema);
