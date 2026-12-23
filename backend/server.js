// Prefer IPv4 first so MongoDB Atlas SRV / DNS lookups are reliable on all networks.
const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');

const env = require('./src/config/env');
const { isAllowedOrigin } = require('./src/config/cors');
const connectDB = require('./src/config/db');
const app = require('./src/app');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const { setIO } = require('./src/services/socketService');
const { ensureAdmins, ensureSiteConfig } = require('./src/utils/bootstrap');
const { startJobs } = require('./src/jobs/auctionJobs');

process.on('unhandledRejection', (reason) => {
  console.error('[unhandledRejection]', reason);
});
process.on('uncaughtException', (err) => {
  console.error('[uncaughtException]', err);
});

(async () => {
  try {
    await connectDB();
    await ensureAdmins();
    await ensureSiteConfig();
    startJobs();
    const server = http.createServer(app);
    const io = new Server(server, {
      cors: {
        origin: (origin, callback) => callback(null, isAllowedOrigin(origin)),
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
        credentials: true,
      },
    });
    setIO(io);
    io.on('connection', (socket) => {
      socket.on('joinVehicleRoom', (vehicleId) => {
        if (!mongoose.isValidObjectId(String(vehicleId))) return;
        socket.join(`vehicle:${vehicleId}`);
      });
      socket.on('leaveVehicleRoom', (vehicleId) => {
        if (!mongoose.isValidObjectId(String(vehicleId))) return;
        socket.leave(`vehicle:${vehicleId}`);
      });
    });
    server.listen(env.PORT, () => {
      console.log(`Planet Salvage API running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
})();
