import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

export const config = {
  PORT: process.env.PORT || 5000,
  JWT_SECRET: process.env.JWT_SECRET || 'home-guard-super-secret-key-2026',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  DATA_DIR: path.resolve(rootDir, 'data'),
  DB_PATH: path.resolve(rootDir, 'data', 'db.json'),
  EVIDENCE_DIR: path.resolve(rootDir, 'data', 'evidence'),
  SCREENSHOTS_DIR: path.resolve(rootDir, 'data', 'evidence', 'screenshots'),
  VIDEOS_DIR: path.resolve(rootDir, 'data', 'evidence', 'videos'),
  UPLOADS_DIR: path.resolve(rootDir, 'data', 'uploads'),
  DEFAULT_GALLERY_DIR: path.resolve(rootDir, 'data', 'gallery'),
  FACE_INDEX_DIR: path.resolve(rootDir, 'data', 'face-index'),
  
  // Security & AI Defaults
  FACE_MATCH_THRESHOLD: parseFloat(process.env.FACE_MATCH_THRESHOLD || '0.75'), // Cosine similarity or (1 - distance)
  STRANGER_ALERT_COOLDOWN: parseInt(process.env.STRANGER_ALERT_COOLDOWN || '30', 10), // Seconds
  ENTRY_EXIT_COOLDOWN: parseInt(process.env.ENTRY_EXIT_COOLDOWN || '30', 10), // Seconds
  EVENT_VIDEO_BEFORE_SECONDS: parseInt(process.env.EVENT_VIDEO_BEFORE_SECONDS || '5', 10),
  EVENT_VIDEO_AFTER_SECONDS: parseInt(process.env.EVENT_VIDEO_AFTER_SECONDS || '10', 10),
};
