import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { db } from '../db.js';
import { authenticate } from '../middleware/auth.js';
import { config } from '../config.js';
import { io } from '../socket.js';

const router = express.Router();
router.use(authenticate);

// In-memory cooldown tracking per home & eventType
const lastAlertTimestamps = new Map();

// Helper to save base64 screenshot
function saveBase64Image(dataUrl, folder, prefix = 'snap') {
  try {
    const matches = dataUrl.match(/^data:([A-Za-z-+/]+);base64,(.+)$/);
    if (!matches || matches.length !== 3) return null;

    const ext = matches[1].split('/')[1] || 'jpg';
    const buffer = Buffer.from(matches[2], 'base64');
    const fileName = `${prefix}_${crypto.randomUUID()}.${ext}`;
    const filePath = path.join(folder, fileName);

    fs.writeFileSync(filePath, buffer);
    return `/api/media/evidence/${fileName}`;
  } catch (err) {
    console.error('Failed to save base64 screenshot:', err);
    return null;
  }
}

// GET /api/security/events
router.get('/events', (req, res) => {
  try {
    const { eventType, personId, cameraId, startDate, endDate, minConfidence } = req.query;
    const events = db.getSecurityEvents(req.homeId, {
      eventType,
      personId,
      cameraId,
      startDate,
      endDate,
      minConfidence,
    });

    res.json({
      success: true,
      count: events.length,
      events,
    });
  } catch (err) {
    console.error('Error fetching security events:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch security events.' });
  }
});

// GET /api/security/events/:id
router.get('/events/:id', (req, res) => {
  try {
    const event = db.data.securityEvents.find(
      (e) => e.homeId === req.homeId && e.id === req.params.id
    );
    if (!event) {
      return res.status(404).json({ success: false, error: 'Security event not found.' });
    }
    res.json({ success: true, event });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch security event details.' });
  }
});

// POST /api/security/events (Log security event from live camera feed)
router.post('/events', (req, res) => {
  try {
    const {
      eventType,
      cameraId,
      cameraName,
      confidence,
      matchedPersonId,
      matchedPersonName,
      screenshotBase64,
      videoBase64,
      metadata,
    } = req.body;

    const settings = db.getSettings(req.homeId);
    const cooldownSec =
      eventType === 'STRANGER_DETECTED'
        ? settings.strangerCooldownSeconds || 30
        : settings.entryExitCooldownSeconds || 30;

    // Cooldown check
    const cooldownKey = `${req.homeId}_${eventType}_${matchedPersonId || 'unknown'}`;
    const now = Date.now();
    const lastTime = lastAlertTimestamps.get(cooldownKey) || 0;

    if (now - lastTime < cooldownSec * 1000) {
      return res.json({
        success: true,
        skippedCooldown: true,
        message: 'Event debounced within cooldown window.',
      });
    }

    lastAlertTimestamps.set(cooldownKey, now);

    // Save screenshot if provided
    let screenshotPath = '';
    if (screenshotBase64) {
      screenshotPath = saveBase64Image(screenshotBase64, config.SCREENSHOTS_DIR, 'stranger') || '';
    }

    // Save video if provided
    let videoPath = '';
    if (videoBase64) {
      videoPath = saveBase64Image(videoBase64, config.VIDEOS_DIR, 'video') || '';
    }

    const event = db.createSecurityEvent({
      homeId: req.homeId,
      eventType: eventType || 'STRANGER_DETECTED',
      cameraId: cameraId || 'cam_main_entrance',
      cameraName: cameraName || 'Main Entrance Door',
      confidence: confidence !== undefined ? parseFloat(confidence) : 0,
      matchedPersonId: matchedPersonId || null,
      matchedPersonName: matchedPersonName || (eventType === 'STRANGER_DETECTED' ? 'Unknown Person' : 'Member'),
      screenshotPath,
      videoPath,
      metadata: metadata || {},
    });

    // Handle Entry/Exit status changes for members
    if (matchedPersonId && (eventType === 'MEMBER_ENTERED' || eventType === 'MEMBER_EXITED')) {
      const newStatus = eventType === 'MEMBER_ENTERED' ? 'INSIDE' : 'OUTSIDE';
      const updatedMember = db.updateMember(req.homeId, matchedPersonId, {
        status: newStatus,
        lastSeen: new Date().toISOString(),
        lastLocation: cameraName || 'Entrance',
      });

      // Record activity timeline
      db.createMemberActivity({
        homeId: req.homeId,
        memberId: matchedPersonId,
        memberName: matchedPersonName,
        eventType: newStatus === 'INSIDE' ? 'ENTERED' : 'EXITED',
        location: cameraName || 'Main Entrance Door',
        cameraId: cameraId || 'cam_main_entrance',
      });

      if (io) {
        io.to(`home_${req.homeId}`).emit('MEMBER_STATUS_CHANGED', {
          member: updatedMember,
          event,
        });
      }
    }

    // Create Notification if Stranger
    if (eventType === 'STRANGER_DETECTED') {
      const notif = db.createNotification({
        homeId: req.homeId,
        title: '🚨 Unknown Person Detected',
        message: `Stranger detected at ${cameraName || 'Main Entrance'}`,
        type: 'stranger_alert',
        metadata: {
          eventId: event.id,
          screenshotPath,
          cameraName,
          confidence,
        },
      });

      if (io) {
        io.to(`home_${req.homeId}`).emit('STRANGER_ALERT', {
          event,
          notification: notif,
        });
      }
    }

    if (io) {
      io.to(`home_${req.homeId}`).emit('NEW_SECURITY_EVENT', event);
      io.to(`home_${req.homeId}`).emit('DASHBOARD_UPDATE');
    }

    res.status(201).json({ success: true, event });
  } catch (err) {
    console.error('Error recording security event:', err);
    res.status(500).json({ success: false, error: 'Failed to record security event.' });
  }
});

// GET /api/security/alerts
router.get('/alerts', (req, res) => {
  try {
    const notifications = db.getNotifications(req.homeId);
    res.json({ success: true, notifications });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch alerts.' });
  }
});

// POST /api/security/alerts/dismiss
router.post('/alerts/dismiss', (req, res) => {
  try {
    db.dismissAllNotifications(req.homeId);
    res.json({ success: true, message: 'All alerts marked as read.' });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to dismiss alerts.' });
  }
});

// GET /api/home/status
router.get('/status', (req, res) => {
  try {
    const members = db.getMembers(req.homeId);
    const cameras = db.getCameras(req.homeId);
    const events = db.getSecurityEvents(req.homeId);
    const notifications = db.getNotifications(req.homeId);

    const insideMembers = members.filter((m) => m.status === 'INSIDE');
    const outsideMembers = members.filter((m) => m.status === 'OUTSIDE');
    const unreadAlerts = notifications.filter((n) => !n.read);
    const onlineCameras = cameras.filter((c) => c.status === 'online');

    res.json({
      success: true,
      stats: {
        totalMembers: members.length,
        insideCount: insideMembers.length,
        outsideCount: outsideMembers.length,
        alertsCount: unreadAlerts.length,
        camerasOnline: `${onlineCameras.length}/${cameras.length}`,
      },
      membersInside: insideMembers,
      membersOutside: outsideMembers,
      recentEvents: events.slice(0, 10),
      cameras,
    });
  } catch (err) {
    console.error('Error fetching home status:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch home status.' });
  }
});

export default router;
