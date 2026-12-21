import { io } from 'socket.io-client';

const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const serverOrigin = apiUrl.replace(/\/api\/?$/, '').replace(/\/$/, '');

export const socket = io(serverOrigin, { autoConnect: false, withCredentials: true });

export function joinVehicleRoom(vehicleId) {
  socket.emit('joinVehicleRoom', vehicleId);
}

export function leaveVehicleRoom(vehicleId) {
  socket.emit('leaveVehicleRoom', vehicleId);
}
