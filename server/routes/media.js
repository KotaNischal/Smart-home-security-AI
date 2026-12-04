import express from 'express';
import fs from 'fs';
import path from 'path';
import { config } from '../config.js';
import { db } from '../db.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();
const VALID_IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.bmp']);

function isWithinDir(targetPath, baseDir) {
  const resolvedTarget = path.resolve(targetPath);
  const resolvedBase = path.resolve(baseDir);
  return resolvedTarget === resolvedBase || resolvedTarget.startsWith(resolvedBase + path.sep);
}

// Serve Evidence Screenshots / Videos (Authenticated & Home-Scoped)
router.get('/evidence/:filename', authenticate, (req, res) => {
  const filename = path.basename(req.params.filename);
  const mediaUrl = `/api/media/evidence/${filename}`;
  const ownsEvidence = db.data.securityEvents.some(
    (e) => e.homeId === req.homeId && (e.screenshotPath === mediaUrl || e.videoPath === mediaUrl)
  );
  if (!ownsEvidence) {
    return res.status(403).json({ success: false, error: 'Access denied to this evidence file.' });
  }

  const isVideo = filename.endsWith('.mp4') || filename.endsWith('.webm');
  const dir = isVideo ? config.VIDEOS_DIR : config.SCREENSHOTS_DIR;
  const filePath = path.join(dir, filename);

  if (!isWithinDir(filePath, dir) || !fs.existsSync(filePath)) {
    return res.status(404).send('Evidence file not found.');
  }

  res.sendFile(filePath);
});

// Serve User/Member Uploads (Authenticated & Home-Scoped)
router.get('/uploads/:filename', authenticate, (req, res) => {
  const filename = path.basename(req.params.filename);
  const mediaUrl = `/api/media/uploads/${filename}`;
  const ownsUpload =
    db.data.users.some((u) => u.homeId === req.homeId && u.profilePhoto === mediaUrl) ||
    db.data.members.some((m) => m.homeId === req.homeId && m.profilePhoto === mediaUrl) ||
    db.data.faceProfiles.some((f) => f.homeId === req.homeId && f.sourceImage === mediaUrl);

  if (!ownsUpload) {
    return res.status(403).json({ success: false, error: 'Access denied to this upload.' });
  }

  const filePath = path.join(config.UPLOADS_DIR, filename);

  if (!isWithinDir(filePath, config.UPLOADS_DIR) || !fs.existsSync(filePath)) {
    return res.status(404).send('Upload file not found.');
  }

  res.sendFile(filePath);
});

// Serve Gallery Files for client-side face descriptor extraction (Authenticated & Scoped)
router.get('/gallery-file', authenticate, (req, res) => {
  const requestedPath = req.query.path;
  if (!requestedPath) {
    return res.status(400).send('Path is required.');
  }

  const resolved = path.resolve(requestedPath);
  const settings = db.getSettings(req.homeId);
  const allowedDirs = [config.DEFAULT_GALLERY_DIR];
  if (settings?.galleryFolderPath) {
    allowedDirs.push(settings.galleryFolderPath);
  }

  const isAllowedDir = allowedDirs.some((dir) => isWithinDir(resolved, dir));
  const ext = path.extname(resolved).toLowerCase();
  if (!isAllowedDir || !VALID_IMAGE_EXTS.has(ext)) {
    return res.status(403).send('Access denied to requested gallery path.');
  }

  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
    return res.status(404).send('Gallery file not found.');
  }

  res.sendFile(resolved);
});

// Placeholder Avatar Generator (SVG)
router.get('/placeholder/:name', (req, res) => {
  const name = req.params.name.replace(/\.[^/.]+$/, '');
  const initial = (name[0] || 'U').toUpperCase();

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
    <defs>
      <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#6c63ff"/>
        <stop offset="100%" stop-color="#00d4aa"/>
      </linearGradient>
    </defs>
    <rect width="128" height="128" rx="64" fill="url(#grad)"/>
    <text x="50%" y="55%" text-anchor="middle" dominant-baseline="middle" fill="#ffffff" font-family="Inter, sans-serif" font-size="52" font-weight="bold">${initial}</text>
  </svg>`;

  res.setHeader('Content-Type', 'image/svg+xml');
  res.send(svg);
});

export default router;
