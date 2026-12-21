const mongoose = require('mongoose');
const { Schema } = mongoose;

const otpSchema = new Schema({
  email: { type: String, required: true, lowercase: true, trim: true, index: true },
  otpHash: { type: String, required: true },
  purpose: { type: String, enum: ['register', 'login', 'reset'], required: true },
  expiresAt: { type: Date, required: true },
  attempts: { type: Number, default: 0 },
  // TTL index: MongoDB removes OTP documents 600 seconds (10 min) after creation
  createdAt: { type: Date, default: Date.now, expires: 600 },
});

module.exports = mongoose.model('Otp', otpSchema);
