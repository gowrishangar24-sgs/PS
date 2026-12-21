const mongoose = require('mongoose');
const { Schema } = mongoose;

const vehicleSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    make: { type: String, trim: true, default: '' },
    model: { type: String, trim: true, default: '' },
    variant: { type: String, trim: true, default: '' },
    owners: { type: String, enum: ['1st', '2nd', '3rd', '4th', '4+', ''], default: '' },
    state: { type: String, trim: true, default: '' },
    city: { type: String, trim: true, default: '' },
    contactName: { type: String, trim: true, default: '' },
    contactPhone: { type: String, trim: true, default: '' },
    year: Number,
    fuelType: { type: String, enum: ['CNG & Hybrids', 'Diesel', 'Electric', 'LPG', 'Petrol', 'CNG', 'Hybrid'], trim: true, default: 'Petrol' },
    transmission: { type: String, enum: ['Manual', 'Automatic', 'CVT', 'AMT'], trim: true, default: 'Manual' },
    regNumberMasked: { type: String, trim: true, default: '' },
    damageCategory: { type: String, enum: ['Accidental', 'Flood', 'Total Loss', 'Damaged'], default: 'Accidental' },
    damageDescription: { type: String, default: '' },
    location: { type: String, default: '' },
    images: [String],
    inspection: {
      keyAvailable: { type: String, enum: ['Yes', 'No', 'Unknown'], default: 'Unknown' },
      engineStatus: { type: String, enum: ['Starts', 'Cranks', 'No', 'Unknown'], default: 'Unknown' },
      rcStatus: { type: String, enum: ['Original RC', 'Insurance Salvage', 'NOC Pending', 'Duplicate RC', 'Unknown'], default: 'Unknown' },
      primaryImpact: { type: String, enum: ['Front', 'Rear', 'Side', 'Rollover', 'Flood', 'Total Loss', 'Multiple', 'Unknown'], default: 'Unknown' },
      odometerKm: { type: Number, min: 0, default: null },
    },
    initialBid: { type: Number, required: true, min: 1 },
    minIncrement: { type: Number, default: 1000, min: 1 },
    reservePrice: { type: Number, default: 0 },
    currentHighestBid: { type: Number, default: 0 },
    highestBidderId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    highestBidderName: { type: String, default: '' },
    bidCount: { type: Number, default: 0 },
    minBiddersForQuorum: { type: Number, default: 1, min: 1 },
    uniqueBidders: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    auctionEndsAt: { type: Date, required: true },
    status: { type: String, enum: ['live', 'sold', 'unsold', 'expired', 'closed'], default: 'live' },
    postedByAdmin: { type: String, enum: ['admin1', 'admin2'], required: true },
    isFeatured: { type: Boolean, default: false },
    // Auction round increments on every relist so per-round bid history stays intact
    round: { type: Number, default: 1 },
    winnerId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    soldPrice: { type: Number, default: 0 },
    settledAt: Date,
    settlementReason: { type: String, default: '' },
  },
  { timestamps: true }
);

vehicleSchema.index({ status: 1, auctionEndsAt: 1 });
vehicleSchema.index({ isFeatured: -1, createdAt: -1 });

module.exports = mongoose.model('Vehicle', vehicleSchema);
