const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: parseInt(process.env.PORT || '5000', 10),
  MONGODB_URI: process.env.MONGODB_URI || '',
  JWT_SECRET: process.env.JWT_SECRET || 'dev-only-change-me',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:5173',
  MAIL_USER: (process.env.MAIL_USER || '').trim(),
  // Gmail displays app passwords with spaces; strip them.
  MAIL_PASS: (process.env.MAIL_PASS || '').replace(/\s+/g, ''),
  MAIL_FROM_NAME: process.env.MAIL_FROM_NAME || 'Planet Salvages',
  BREVO_API_KEY: (process.env.BREVO_API_KEY || '').trim(),
  BREVO_SENDER_EMAIL: (process.env.BREVO_SENDER_EMAIL || '').trim(),
  ADMIN1_EMAIL: (process.env.ADMIN1_EMAIL || 'admin1@planetsalvages.com').toLowerCase().trim(),
  ADMIN1_PASSWORD: process.env.ADMIN1_PASSWORD || 'Admin1@12345',
  ADMIN2_EMAIL: (process.env.ADMIN2_EMAIL || 'admin2@planetsalvages.com').toLowerCase().trim(),
  ADMIN2_PASSWORD: process.env.ADMIN2_PASSWORD || 'Admin2@12345',
  DEMO_USER_EMAIL: (process.env.DEMO_USER_EMAIL || 'demo@planetsalvages.com').toLowerCase().trim(),
  DEMO_USER_PASSWORD: process.env.DEMO_USER_PASSWORD || 'Demo@12345',
  MAX_BIDS_PER_USER: 3,
  adminEmails() {
    return [...new Set([this.ADMIN1_EMAIL, this.ADMIN2_EMAIL])];
  },
  smtpConfigured() {
    return Boolean(this.MAIL_USER && this.MAIL_PASS);
  },
  emailConfigured() {
    return Boolean(this.BREVO_API_KEY || this.smtpConfigured());
  },
};

module.exports = env;
