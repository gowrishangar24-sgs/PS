const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');

const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const env = require('./src/config/env');
const connectDB = require('./src/config/db');
const User = require('./src/models/User');
const Vehicle = require('./src/models/Vehicle');
const Bid = require('./src/models/Bid');
const UserBidQuota = require('./src/models/UserBidQuota');
const { ensureAdmins, ensureSiteConfig } = require('./src/utils/bootstrap');

const hours = (h) => new Date(Date.now() + h * 3600 * 1000);

const vehicles = [
  {
    title: 'HYUNDAI CRETA 1.6 SX (O)', make: 'Hyundai', model: 'Creta 1.6 SX (O)', year: 2019, fuelType: 'Diesel', transmission: 'Manual',
    regNumberMasked: 'TN 38 XX XXXX', damageCategory: 'Accidental', location: 'Coimbatore, Tamil Nadu',
    damageDescription: 'Front-end collision. Bumper, bonnet and right headlamp damaged. Airbags not deployed. Engine starts; radiator needs replacement.',
    initialBid: 245000, minIncrement: 5000, reservePrice: 260000, minBiddersForQuorum: 1, auctionEndsAt: hours(30), isFeatured: true, postedByAdmin: 'admin1',
  },
  {
    title: 'MARUTI CIAZ ZXI+', make: 'Maruti Suzuki', model: 'Ciaz ZXI+', year: 2018, fuelType: 'Petrol', transmission: 'Manual',
    regNumberMasked: 'TN 09 XX XXXX', damageCategory: 'Accidental', location: 'Chennai, Tamil Nadu',
    damageDescription: 'Side impact on driver side. Both driver doors dented, B-pillar bent. Interior intact. Suspension to be checked.',
    initialBid: 180000, minIncrement: 5000, reservePrice: 195000, minBiddersForQuorum: 1, auctionEndsAt: hours(52), isFeatured: true, postedByAdmin: 'admin1',
  },
  {
    title: 'HONDA CITY VX', make: 'Honda', model: 'City VX', year: 2017, fuelType: 'Petrol', transmission: 'CVT',
    regNumberMasked: 'TN 66 XX XXXX', damageCategory: 'Total Loss', location: 'Coimbatore, Tamil Nadu',
    damageDescription: 'Severe front collision, declared total loss by insurer. Bonnet crushed, radiator support and engine mounts damaged. Sold as-is for parts or rebuild.',
    initialBid: 120000, minIncrement: 3000, reservePrice: 135000, minBiddersForQuorum: 1, auctionEndsAt: hours(76), isFeatured: true, postedByAdmin: 'admin2',
  },
  {
    title: 'TATA HARRIER XZ+', make: 'Tata', model: 'Harrier XZ+', year: 2020, fuelType: 'Diesel', transmission: 'Automatic',
    regNumberMasked: 'TN 69 XX XXXX', damageCategory: 'Damaged', location: 'Madurai, Tamil Nadu',
    damageDescription: 'Rear-end damage. Tailgate, rear bumper and tail lamps need replacement. Chassis straight. Low mileage, single owner.',
    initialBid: 620000, minIncrement: 10000, reservePrice: 680000, minBiddersForQuorum: 1, auctionEndsAt: hours(100), isFeatured: true, postedByAdmin: 'admin2',
  },
  {
    title: 'VOLKSWAGEN POLO GT TSI', make: 'Volkswagen', model: 'Polo GT TSI', year: 2016, fuelType: 'Petrol', transmission: 'Manual',
    regNumberMasked: 'TN 37 XX XXXX', damageCategory: 'Accidental', location: 'Tiruppur, Tamil Nadu',
    damageDescription: 'Collision with divider. Front-left wheel arch and suspension damaged, alloy wheel bent. Engine and gearbox working.',
    initialBid: 150000, minIncrement: 5000, reservePrice: 160000, minBiddersForQuorum: 1, auctionEndsAt: hours(124), isFeatured: true, postedByAdmin: 'admin1',
  },
  {
    title: 'MAHINDRA XUV500 W8', make: 'Mahindra', model: 'XUV500 W8', year: 2017, fuelType: 'Diesel', transmission: 'Manual',
    regNumberMasked: 'TN 33 XX XXXX', damageCategory: 'Flood', location: 'Erode, Tamil Nadu',
    damageDescription: 'Flood-affected: water level reached dashboard. Electricals, ECU and interior need full inspection. Engine not tested.',
    initialBid: 210000, minIncrement: 5000, reservePrice: 225000, minBiddersForQuorum: 1, auctionEndsAt: hours(18), isFeatured: false, postedByAdmin: 'admin2',
  },
  {
    title: 'TOYOTA ETIOS VX', make: 'Toyota', model: 'Etios VX', year: 2015, fuelType: 'Petrol', transmission: 'Manual',
    regNumberMasked: 'TN 28 XX XXXX', damageCategory: 'Damaged', location: 'Salem, Tamil Nadu',
    damageDescription: 'Hail and minor collision damage. Roof, bonnet and windshield affected. Mechanically sound.',
    initialBid: 95000, minIncrement: 2000, reservePrice: 0, minBiddersForQuorum: 1, auctionEndsAt: hours(40), isFeatured: false, postedByAdmin: 'admin1',
  },
  {
    title: 'RENAULT DUSTER RXZ', make: 'Renault', model: 'Duster RXZ', year: 2016, fuelType: 'Diesel', transmission: 'Manual',
    regNumberMasked: 'TN 11 XX XXXX', damageCategory: 'Accidental', location: 'Chennai, Tamil Nadu',
    damageDescription: 'Auction completed. Front impact damage, sold to highest bidder.',
    initialBid: 170000, minIncrement: 5000, reservePrice: 175000, minBiddersForQuorum: 1,
    auctionEndsAt: new Date(Date.now() - 48 * 3600 * 1000), isFeatured: false, postedByAdmin: 'admin2',
    status: 'sold', currentHighestBid: 198000, bidCount: 4, highestBidderName: 'Demo Customer', soldPrice: 198000,
    settledAt: new Date(Date.now() - 48 * 3600 * 1000), settlementReason: 'Sold to the highest bidder.',
  },
];

(async () => {
  try {
    await connectDB();
    await ensureAdmins();
    await ensureSiteConfig(true);

    const demo = await User.findOneAndUpdate(
      { email: env.DEMO_USER_EMAIL },
      {
        $set: {
          name: 'Demo Customer',
          phone: '9876543210',
          passwordHash: await bcrypt.hash(env.DEMO_USER_PASSWORD, 10),
          role: 'user',
          isVerified: true,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    for (const vehicle of vehicles) {
      const data = vehicle.status === 'sold'
        ? { ...vehicle, highestBidderId: demo._id, winnerId: demo._id }
        : vehicle;
      await Vehicle.findOneAndUpdate(
        { title: data.title },
        {
          $set: {
            ...data,
            inspection: data.inspection || {
              keyAvailable: data.damageCategory === 'Flood' ? 'Unknown' : 'Yes',
              engineStatus: data.damageCategory === 'Flood' ? 'Unknown' : 'Starts',
              rcStatus: 'Original RC',
              primaryImpact: data.damageCategory === 'Flood' ? 'Flood' : data.damageCategory === 'Damaged' ? 'Rear' : 'Front',
              odometerKm: data.year ? Math.max(30000, (2026 - data.year) * 18000) : null,
            },
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    }

    console.log('\n========== Planet Salvage seed complete ==========');
    console.log(`Vehicles seeded : ${vehicles.length}`);
    console.log(`Admin 1  (/admin-1/login) : ${env.ADMIN1_EMAIL}  /  ${env.ADMIN1_PASSWORD}`);
    console.log(`Admin 2  (/admin-2/login) : ${env.ADMIN2_EMAIL}  /  ${env.ADMIN2_PASSWORD}`);
    console.log(`Demo customer (/login)    : ${env.DEMO_USER_EMAIL}  /  ${env.DEMO_USER_PASSWORD}`);
    console.log('==================================================\n');
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
