const cron = require('node-cron');
const Otp = require('../models/Otp');
const { sweepExpired } = require('../services/auctionService');

let sweeping = false;

exports.startJobs = () => {
  // 1 + 2. Every minute: close expired auctions, apply quorum / reserve rules,
  //        roll back holds on unsold lots, email winner + both admins.
  cron.schedule('* * * * *', async () => {
    if (sweeping) return;
    sweeping = true;
    try {
      const n = await sweepExpired();
      if (n) console.log(`[cron] settled ${n} auction(s)`);
    } catch (err) {
      console.error('[cron:sweep]', err.message);
    } finally {
      sweeping = false;
    }
  });

  // 3. Expired OTP cleanup (in addition to the MongoDB TTL index)
  cron.schedule('*/10 * * * *', async () => {
    try {
      const r = await Otp.deleteMany({ expiresAt: { $lt: new Date() } });
      if (r.deletedCount) console.log(`[cron] removed ${r.deletedCount} expired OTP(s)`);
    } catch (err) {
      console.error('[cron:otp]', err.message);
    }
  });

  console.log('Cron jobs scheduled (auction sweep every minute, OTP cleanup every 10 min)');
};
