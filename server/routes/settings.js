import express from 'express';
import { db } from '../db.js';
import { authenticate } from '../middleware/auth.js';
import { io } from '../socket.js';

const router = express.Router();
router.use(authenticate);

// GET /api/settings
router.get('/', (req, res) => {
  try {
    const settings = db.getSettings(req.homeId);
    const cameras = db.getCameras(req.homeId);
    res.json({
      success: true,
      settings,
      cameras,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch settings.' });
  }
});

// PUT /api/settings
router.put('/', (req, res) => {
  try {
    const {
      faceMatchThreshold,
      strangerCooldownSeconds,
      entryExitCooldownSeconds,
      recordEventVideos,
      videoBufferBeforeSec,
      videoBufferAfterSec,
      galleryFolderPath,
      cameras,
    } = req.body;

    const updates = {};
    if (faceMatchThreshold !== undefined) updates.faceMatchThreshold = parseFloat(faceMatchThreshold);
    if (strangerCooldownSeconds !== undefined) updates.strangerCooldownSeconds = parseInt(strangerCooldownSeconds, 10);
    if (entryExitCooldownSeconds !== undefined) updates.entryExitCooldownSeconds = parseInt(entryExitCooldownSeconds, 10);
    if (recordEventVideos !== undefined) updates.recordEventVideos = Boolean(recordEventVideos);
    if (videoBufferBeforeSec !== undefined) updates.videoBufferBeforeSec = parseInt(videoBufferBeforeSec, 10);
    if (videoBufferAfterSec !== undefined) updates.videoBufferAfterSec = parseInt(videoBufferAfterSec, 10);
    if (galleryFolderPath !== undefined) updates.galleryFolderPath = galleryFolderPath;

    const updatedSettings = db.updateSettings(req.homeId, updates);

    // Update cameras if provided
    if (Array.isArray(cameras)) {
      cameras.forEach((cam) => {
        if (cam.id) {
          db.updateCamera(req.homeId, cam.id, {
            name: cam.name,
            location: cam.location,
            zone: cam.zone,
            status: cam.status,
          });
        }
      });
    }

    if (io) {
      io.to(`home_${req.homeId}`).emit('SETTINGS_UPDATED', updatedSettings);
    }

    res.json({
      success: true,
      settings: updatedSettings,
      cameras: db.getCameras(req.homeId),
    });
  } catch (err) {
    console.error('Error updating settings:', err);
    res.status(500).json({ success: false, error: 'Failed to update settings.' });
  }
});

export default router;
