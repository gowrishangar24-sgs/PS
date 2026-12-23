const mongoose = require('mongoose');
const { Schema } = mongoose;

const siteConfigSchema = new Schema(
  {
    key: { type: String, default: 'main', unique: true },
    hero: {
      line1: String,
      line2: String,
      line3: String,
      subtitle: String,
      tagline: String,
    },
    banners: [{
      _id: false,
      image: String,
      line1: String,
      line2: String,
      line3: String,
      subtitle: String,
      tagline: String,
    }],
    stats: [{ _id: false, value: String, label: String }],
    bank: {
      bankName: String,
      accountName: String,
      accountNumber: String,
      ifsc: String,
      accountType: String,
    },
    contact: { phone: String, email: String, address: String },
    buyerFeePercent: { type: Number, min: 0, max: 20, default: 2 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SiteConfig', siteConfigSchema);
