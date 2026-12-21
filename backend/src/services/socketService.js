let ioInstance = null;

function setIO(io) {
  ioInstance = io;
}

function getIO() {
  return ioInstance;
}

function emitVehicleUpdate(vehicleId, payload) {
  if (!ioInstance) return;
  ioInstance.to(`vehicle:${vehicleId}`).emit('vehicle:bid_update', payload);
}

module.exports = { setIO, getIO, emitVehicleUpdate };
