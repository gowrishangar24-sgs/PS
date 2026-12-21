const mongoose = require('mongoose');
const { Schema } = mongoose;

const emailLogSchema = new Schema(
  {
    eventType: { type: String, enum: ['otp', 'user_login', 'bid_placed', 'auction_settled', 'inquiry'], required: true },
    recipients: [String],
    subject: String,
    payloadSnapshot: Schema.Types.Mixed,
    status: { type: String, enum: ['sent', 'failed', 'pending_smtp'], required: true },
    errorMessage: { type: String, default: '' },
  },
  { timestamps: true }
);

emailLogSchema.index({ createdAt: -1 });

module.exports = mongoose.model('EmailLog', emailLogSchema);
