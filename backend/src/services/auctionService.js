const env = require('../config/env');
const Vehicle = require('../models/Vehicle');
const User = require('../models/User');
const { sendMail } = require('./mailService');
const tpl = require('./emailTemplates');
const { emitVehicleUpdate } = require('./socketService');

/**
 * Settles one live vehicle. Safe to call concurrently: the final write is a
 * conditional findOneAndUpdate, so only one caller can ever settle a vehicle.
 */
async function settleVehicle(v, { force = false } = {}) {
  const now = new Date();
  const quorum = v.minBiddersForQuorum || 1;
  const uniqueCount = (v.uniqueBidders || []).length;
  const reserve = v.reservePrice || 0;

  let status;
  let reason;
  if (v.bidCount === 0) {
    status = 'expired';
    reason = 'Auction ended with no bids.';
  } else if (uniqueCount < quorum) {
    status = 'unsold';
    reason = `Quorum not met (${uniqueCount} of ${quorum} required bidders).`;
  } else if (v.currentHighestBid < reserve) {
    status = 'unsold';
    reason = 'Reserve price was not met.';
  } else {
    status = 'sold';
    reason = 'Sold to the highest bidder.';
  }

  const filter = { _id: v._id, status: 'live', bidCount: v.bidCount };
  if (!force) filter.auctionEndsAt = { $lte: now };

  const $set = { status, settledAt: now, settlementReason: reason };
  if (force) $set.auctionEndsAt = now;
  if (status === 'sold') {
    $set.winnerId = v.highestBidderId;
    $set.soldPrice = v.currentHighestBid;
  } else {
    // Roll back the hold: no winner is reserved for an unsold / expired vehicle
    $set.highestBidderId = null;
    $set.highestBidderName = '';
    $set.winnerId = null;
    $set.soldPrice = 0;
  }

  const settled = await Vehicle.findOneAndUpdate(filter, { $set }, { new: true });
  if (!settled) return null; // someone else settled it, or a bid slipped in
  emitVehicleUpdate(settled._id, {
    status: settled.status,
    auctionEndsAt: settled.auctionEndsAt,
  });

  // Notifications (never throw)
  try {
    const winner = status === 'sold' ? await User.findById(v.highestBidderId).select('name email phone') : null;
    const adminMail = tpl.settlementEmail({ vehicle: settled, status, reason, winner, forWinner: false });
    await sendMail({
      eventType: 'auction_settled',
      to: env.adminEmails(),
      subject: adminMail.subject,
      html: adminMail.html,
      meta: { vehicleId: String(settled._id), status, reason },
    });
    if (winner) {
      const winMail = tpl.settlementEmail({ vehicle: settled, status, reason, winner, forWinner: true });
      await sendMail({
        eventType: 'auction_settled',
        to: winner.email,
        subject: winMail.subject,
        html: winMail.html,
        meta: { vehicleId: String(settled._id), status, winnerId: String(winner._id) },
      });
    }
  } catch (err) {
    console.error('[settle notify]', err.message);
  }
  return settled;
}

async function sweepExpired() {
  const due = await Vehicle.find({ status: 'live', auctionEndsAt: { $lte: new Date() } });
  let count = 0;
  for (const v of due) {
    const res = await settleVehicle(v);
    if (res) count += 1;
  }
  return count;
}

module.exports = { settleVehicle, sweepExpired };
