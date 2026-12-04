import http from 'http';
import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { initSocket } from './socket.js';
import authRoutes from './routes/auth.js';
import memberRoutes from './routes/members.js';
import faceRoutes from './routes/faces.js';
import securityRoutes from './routes/security.js';
import mediaRoutes from './routes/media.js';
import settingsRoutes from './routes/settings.js';

const app = express();
const server = http.createServer(app);

// Initialize Socket.IO
initSocket(server);

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Health Check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString(), system: 'HomeGuard AI' });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/home', memberRoutes);
app.use('/api/faces', faceRoutes);
app.use('/api/security', securityRoutes);
app.use('/api/media', mediaRoutes);
app.use('/api/settings', settingsRoutes);

// Error handling middleware
app.use((err, req, res, _next) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({ success: false, error: 'Internal server error occurred.' });
});

// Start Server
const PORT = config.PORT;
server.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(`🛡️  HomeGuard AI Security Server running on port ${PORT}`);
  console.log(`📍 REST API: http://localhost:${PORT}/api`);
  console.log(`⚡ WebSocket: ws://localhost:${PORT}`);
  console.log(`💾 Data Path: ${config.DATA_DIR}`);
  console.log(`=======================================================`);
});
