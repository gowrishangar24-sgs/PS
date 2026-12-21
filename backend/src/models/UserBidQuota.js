const mongoose = require('mongoose');
const { Schema } = mongoose;

const quotaSchema = new Schema(
  {
    vehicleId: { type: Schema.Types.ObjectId, ref: 'Vehicle', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    attemptsUsed: { type: Number, default: 0, min: 0, max: 3 },
  },
  { timestamps: true }
);

quotaSchema.index({ vehicleId: 1, userId: 1 }, { unique: true });

module.exports = mongoose.model('UserBidQuota', quotaSchema);
