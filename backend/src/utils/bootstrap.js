const bcrypt = require('bcryptjs');
const env = require('../config/env');
const User = require('../models/User');
const SiteConfig = require('../models/SiteConfig');
const defaults = require('../config/defaultSiteConfig');

async function upsertAdmin(role, name, email, password) {
  const existing = await User.findOne({ role });
  const passwordHash = await bcrypt.hash(password, 10);
  if (!existing) {
    await User.create({ name, email, phone: '', passwordHash, role, isVerified: true });
    console.log(`Seeded ${role}: ${email}`);
    return;
  }
  // Keep the admin in sync with .env (email / password changes take effect on restart)
  const changed = existing.email !== email || !(await bcrypt.compare(password, existing.passwordHash));
  if (changed) {
    existing.email = email;
    existing.passwordHash = passwordHash;
    await existing.save();
    console.log(`Updated ${role} credentials from .env`);
  }
}

exports.ensureAdmins = async () => {
  await upsertAdmin('admin1', 'Admin One', env.ADMIN1_EMAIL, env.ADMIN1_PASSWORD);
  await upsertAdmin('admin2', 'Admin Two', env.ADMIN2_EMAIL, env.ADMIN2_PASSWORD);
};

exports.ensureSiteConfig = async (reset = false) => {
  if (reset) await SiteConfig.deleteMany({ key: 'main' });
  const cfg = await SiteConfig.findOne({ key: 'main' });
  if (!cfg) await SiteConfig.create(defaults);
};
