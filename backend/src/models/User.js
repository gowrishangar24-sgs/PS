const mongoose = require('mongoose');
const { Schema } = mongoose;
const { normalizeIndianMobile, isValidIndianMobile } = require('../utils/indianMobile');

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true, default: '' },
    username: { type: String, trim: true, lowercase: true, unique: true, sparse: true, default: undefined },
    dateOfBirth: { type: Date, default: null },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['user', 'admin1', 'admin2'], default: 'user' },
    isVerified: { type: Boolean, default: false },
    watchlist: [{ type: Schema.Types.ObjectId, ref: 'Vehicle' }],
    lastLoginAt: Date,
  },
  { timestamps: true }
);

userSchema.pre('validate', function normalizePhone(next) {
  if (this.phone) {
    const mobile = normalizeIndianMobile(this.phone);
    if (isValidIndianMobile(mobile)) this.phone = mobile;
  }
  if (this.username) this.username = String(this.username).trim().toLowerCase();
  next();
});

module.exports = mongoose.model('User', userSchema);
