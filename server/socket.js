import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { config } from './config.js';
import { db } from './db.js';

export let io = null;

export function initSocket(server) {
  io = new Server(server, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) {
      return next(new Error('Authentication token required.'));
    }
    try {
      if (db.isTokenRevoked(token)) {
        return next(new Error('Token has been revoked.'));
      }
      const decoded = jwt.verify(token, config.JWT_SECRET);
      socket.data.userId = decoded.userId;
      socket.data.homeId = decoded.homeId;
      next();
    } catch {
      next(new Error('Invalid or expired token.'));
    }
  });

  io.on('connection', (socket) => {
    // Automatically join the authenticated user's home room
    if (socket.data.homeId) {
      socket.join(`home_${socket.data.homeId}`);
    }

    // Only permit joining the authenticated user's own home room
    socket.on('JOIN_HOME', (homeId) => {
      if (homeId && homeId === socket.data.homeId) {
        socket.join(`home_${homeId}`);
      }
    });

    socket.on('LEAVE_HOME', (homeId) => {
      if (homeId && homeId === socket.data.homeId) {
        socket.leave(`home_${homeId}`);
      }
    });

    socket.on('disconnect', () => {
      // Clean disconnect
    });
  });

  return io;
}
