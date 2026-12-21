const mongoose = require('mongoose');
const { Schema } = mongoose;

const bidSchema = new Schema(
  {
    vehicleId: { type: Schema.Types.ObjectId, ref: 'Vehicle', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    round: { type: Number, default: 1 },
    attemptNumber: { type: Number, enum: [1, 2, 3], required: true },
    amount: { type: Number, required: true },
    previousHighestBid: { type: Number, default: 0 },
    emailStatus: { type: String, enum: ['pending', 'sent', 'failed', 'pending_smtp'], default: 'pending' },
  },
  { timestamps: true }
);

// A user can only ever hold one record per attempt slot per auction round
bidSchema.index({ vehicleId: 1, userId: 1, round: 1, attemptNumber: 1 }, { unique: true });

module.exports = mongoose.model('Bid', bidSchema);
