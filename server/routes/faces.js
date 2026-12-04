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

// Supported image extensions
const VALID_IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.bmp']);

// Helper to calculate file SHA256
function getFileChecksum(filePath) {
  try {
    const fileBuffer = fs.readFileSync(filePath);
    return crypto.createHash('sha256').update(fileBuffer).digest('hex');
  } catch (err) {
    return null;
  }
}

// Recursively find images in directory
function scanImagesRecursive(dirPath, rootPath = dirPath) {
  let results = [];
  if (!fs.existsSync(dirPath)) return results;

  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      if (entry.isDirectory()) {
        results = results.concat(scanImagesRecursive(fullPath, rootPath));
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (VALID_IMAGE_EXTS.has(ext)) {
          const relPath = path.relative(rootPath, fullPath).replace(/\\/g, '/');
          const relDir = path.dirname(relPath);

          // Infer person name from folder name or file prefix
          let inferredName = '';
          if (relDir && relDir !== '.') {
            const parts = relDir.split('/');
            inferredName = parts[parts.length - 1]; // Folder name
          } else {
            // E.g., Rahul_1.jpg -> Rahul
            inferredName = entry.name.replace(/\.[^/.]+$/, '').replace(/[_\-\d]+$/, '').trim();
          }

          results.push({
            fileName: entry.name,
            fullPath,
            relPath,
            inferredName: inferredName || 'Unknown',
            fileSize: fs.statSync(fullPath).size,
            mtime: fs.statSync(fullPath).mtime.toISOString(),
          });
        }
      }
    }
  } catch (err) {
    console.error('Error scanning folder:', err);
  }
  return results;
}

// GET /api/faces/profiles
router.get('/profiles', (req, res) => {
  try {
    const profiles = db.getFaceProfiles(req.homeId);
    res.json({
      success: true,
      profiles,
      count: profiles.length,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch face profiles.' });
  }
});

// POST /api/faces/register-descriptor (Manual capture from webcam)
router.post('/register-descriptor', (req, res) => {
  try {
    const { memberId, personName, category, descriptor, sourceImage } = req.body;

    if (!descriptor || !Array.isArray(descriptor) || descriptor.length !== 128) {
      return res.status(400).json({ success: false, error: 'Valid 128-dimensional face descriptor is required.' });
    }

    let targetMemberId = memberId;
    let targetName = personName || 'Authorized Member';

    // Auto-create member if not provided
    if (!targetMemberId) {
      const existing = db.findMemberByName(req.homeId, targetName);
      if (existing) {
        targetMemberId = existing.id;
        if (!existing.profilePhoto && sourceImage) {
          db.updateMember(req.homeId, existing.id, { profilePhoto: sourceImage });
        }
      } else {
        const newMember = db.createMember({
          homeId: req.homeId,
          name: targetName,
          role: category === 'family' ? 'Family Member' : category === 'friends' ? 'Resident' : 'Authorized Person',
          status: 'INSIDE',
          profilePhoto: sourceImage || '',
        });
        targetMemberId = newMember.id;
      }
    } else if (sourceImage) {
      const existing = db.findMemberById(req.homeId, targetMemberId);
      if (existing && !existing.profilePhoto) {
        db.updateMember(req.homeId, existing.id, { profilePhoto: sourceImage });
      }
    }

    const profile = db.createFaceProfile({
      homeId: req.homeId,
      memberId: targetMemberId,
      personName: targetName,
      category: category || 'family',
      embedding: descriptor,
      sourceImage: sourceImage || '',
      sourcePath: 'manual-face-registration',
    });

    // Keep disk index cache in sync
    const allProfiles = db.getFaceProfiles(req.homeId);
    const indexFilePath = path.join(config.FACE_INDEX_DIR, `index_${req.homeId}.json`);
    fs.writeFileSync(indexFilePath, JSON.stringify(allProfiles, null, 2), 'utf-8');

    if (io) {
      io.to(`home_${req.homeId}`).emit('FACE_INDEX_UPDATED');
      io.to(`home_${req.homeId}`).emit('DASHBOARD_UPDATE');
    }

    res.status(201).json({ success: true, profile });
  } catch (err) {
    console.error('Error registering descriptor:', err);
    res.status(500).json({ success: false, error: 'Failed to register face descriptor.' });
  }
});

// POST /api/faces/scan-folder
router.post('/scan-folder', (req, res) => {
  try {
    const { folderPath } = req.body;
    const targetDir = folderPath ? path.resolve(folderPath) : config.DEFAULT_GALLERY_DIR;

    if (!fs.existsSync(targetDir)) {
      return res.status(400).json({
        success: false,
        error: `Folder path does not exist: ${targetDir}`,
      });
    }

    if (folderPath) {
      db.updateSettings(req.homeId, { galleryFolderPath: targetDir });
    }

    const images = scanImagesRecursive(targetDir);
    const existingProfiles = db.getFaceProfiles(req.homeId);

    // Group images by inferred name
    const peopleMap = {};
    const imagesWithStatus = images.map((img) => {
      const checksum = getFileChecksum(img.fullPath);
      const isIndexed = existingProfiles.some(
        (p) => p.sourceChecksum === checksum || p.sourcePath === img.relPath
      );

      if (!peopleMap[img.inferredName]) {
        peopleMap[img.inferredName] = 0;
      }
      peopleMap[img.inferredName]++;

      return {
        ...img,
        checksum,
        isIndexed,
        // Relative API URL for serving image to browser for client-side face-api extraction
        streamUrl: `/api/media/gallery-file?path=${encodeURIComponent(img.fullPath)}`,
      };
    });

    res.json({
      success: true,
      folderPath: targetDir,
      totalImages: images.length,
      peopleCount: Object.keys(peopleMap).length,
      people: Object.keys(peopleMap),
      indexedCount: imagesWithStatus.filter((i) => i.isIndexed).length,
      unindexedCount: imagesWithStatus.filter((i) => !i.isIndexed).length,
      images: imagesWithStatus,
    });
  } catch (err) {
    console.error('Error scanning folder:', err);
    res.status(500).json({ success: false, error: 'Failed to scan gallery folder.' });
  }
});

// POST /api/faces/sync-batch (Receives extracted descriptors from client)
router.post('/sync-batch', (req, res) => {
  try {
    const { items } = req.body; // Array of { name, descriptor, sourcePath, checksum, photoUrl }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, error: 'Items array is required.' });
    }

    const existingProfiles = db.getFaceProfiles(req.homeId);
    let addedCount = 0;
    let skippedCount = 0;

    for (const item of items) {
      const { name, descriptor, sourcePath, checksum, photoUrl } = item;
      if (!name || !descriptor || descriptor.length !== 128) {
        skippedCount++;
        continue;
      }

      // Check if duplicate embedding already exists for same path/checksum
      const duplicate = existingProfiles.find(
        (p) => (checksum && p.sourceChecksum === checksum) || (sourcePath && p.sourcePath === sourcePath)
      );

      if (duplicate) {
        skippedCount++;
        continue;
      }

      // Find or create member
      let member = db.findMemberByName(req.homeId, name);
      if (!member) {
        member = db.createMember({
          homeId: req.homeId,
          name: name.trim(),
          role: 'Family Member',
          status: 'INSIDE',
          profilePhoto: photoUrl || '',
        });
      }

      db.createFaceProfile({
        homeId: req.homeId,
        memberId: member.id,
        personName: member.name,
        category: 'family',
        embedding: descriptor,
        sourceChecksum: checksum || null,
        sourcePath: sourcePath || '',
        sourceImage: photoUrl || '',
      });

      addedCount++;
    }

    // Persist searchable index cache to disk
    const allProfiles = db.getFaceProfiles(req.homeId);
    const indexFilePath = path.join(config.FACE_INDEX_DIR, `index_${req.homeId}.json`);
    fs.writeFileSync(indexFilePath, JSON.stringify(allProfiles, null, 2), 'utf-8');

    if (io) {
      io.to(`home_${req.homeId}`).emit('FACE_INDEX_UPDATED');
      io.to(`home_${req.homeId}`).emit('DASHBOARD_UPDATE');
    }

    res.json({
      success: true,
      addedCount,
      skippedCount,
      totalProfiles: allProfiles.length,
    });
  } catch (err) {
    console.error('Error syncing batch:', err);
    res.status(500).json({ success: false, error: 'Failed to sync descriptors batch.' });
  }
});

// POST /api/faces/rebuild-index
router.post('/rebuild-index', (req, res) => {
  try {
    const allProfiles = db.getFaceProfiles(req.homeId);
    const indexFilePath = path.join(config.FACE_INDEX_DIR, `index_${req.homeId}.json`);
    fs.writeFileSync(indexFilePath, JSON.stringify(allProfiles, null, 2), 'utf-8');

    if (io) {
      io.to(`home_${req.homeId}`).emit('FACE_INDEX_UPDATED');
    }

    res.json({
      success: true,
      totalProfiles: allProfiles.length,
      message: 'Face index rebuilt and cached successfully.',
    });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to rebuild face index.' });
  }
});

// DELETE /api/faces/profiles/:id
router.delete('/profiles/:id', (req, res) => {
  try {
    const deleted = db.deleteFaceProfile(req.homeId, req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, error: 'Face profile not found.' });
    }

    if (io) {
      io.to(`home_${req.homeId}`).emit('FACE_INDEX_UPDATED');
    }

    res.json({ success: true, message: 'Face profile deleted.' });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to delete face profile.' });
  }
});

export default router;
