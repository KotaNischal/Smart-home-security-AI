import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { db } from '../db.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

// Helper to generate JWT token
function generateToken(user) {
  return jwt.sign(
    { userId: user.id, homeId: user.homeId, email: user.email, jti: crypto.randomUUID() },
    config.JWT_SECRET,
    { expiresIn: config.JWT_EXPIRES_IN }
  );
}

// Strip sensitive fields
function sanitizeUser(user) {
  const { passwordHash: _passwordHash, ...safe } = user;
  return safe;
}

// POST /api/auth/signup
router.post('/signup', (req, res) => {
  try {
    const { name, email, password, homeName, profilePhoto, faceDescriptor } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, error: 'Name, email, and password are required.' });
    }

    if (password.length < 6) {
      return res.status(400).json({ success: false, error: 'Password must be at least 6 characters long.' });
    }

    const existing = db.findUserByEmail(email);
    if (existing) {
      return res.status(409).json({ success: false, error: 'An account with this email already exists.' });
    }

    // Create Home
    const home = db.createHome({
      name: homeName || `${name}'s Residence`,
      address: '',
    });

    // Create default cameras for new home
    db.data.cameras.push(
      {
        id: `cam_entrance_${home.id}`,
        homeId: home.id,
        name: 'Main Entrance Door',
        location: 'Front Porch',
        zone: 'entrance',
        streamUrl: 'webcam:0',
        status: 'online',
        lastActive: new Date().toISOString(),
      },
      {
        id: `cam_living_${home.id}`,
        homeId: home.id,
        name: 'Living Room',
        location: 'Living Area',
        zone: 'interior',
        streamUrl: 'simulated:1',
        status: 'online',
        lastActive: new Date().toISOString(),
      }
    );
    db.scheduleSave();

    // Hash password
    const salt = bcrypt.genSaltSync(10);
    const passwordHash = bcrypt.hashSync(password, salt);

    // Create User
    const user = db.createUser({
      name,
      email: email.toLowerCase(),
      passwordHash,
      profilePhoto: profilePhoto || '',
      homeId: home.id,
      role: 'Owner',
    });

    // Update Home owner
    home.ownerId = user.id;
    db.scheduleSave();

    // Also register user as a HomeMember
    const ownerMember = db.createMember({
      homeId: home.id,
      name: user.name,
      role: 'Owner',
      status: 'INSIDE',
      profilePhoto: user.profilePhoto,
      lastSeen: new Date().toISOString(),
      lastLocation: 'Main Entrance Door',
    });

    // Save 128-d face embedding if provided during registration
    let faceProfile = null;
    if (Array.isArray(faceDescriptor) && faceDescriptor.length === 128) {
      faceProfile = db.createFaceProfile({
        homeId: home.id,
        memberId: ownerMember.id,
        personName: user.name,
        category: 'family',
        embedding: faceDescriptor,
        sourceImage: user.profilePhoto || '',
        sourcePath: 'signup-face-capture',
      });
      const indexFilePath = path.join(config.FACE_INDEX_DIR, `index_${home.id}.json`);
      fs.writeFileSync(indexFilePath, JSON.stringify(db.getFaceProfiles(home.id), null, 2), 'utf-8');
    }

    const token = generateToken(user);
    res.status(201).json({
      success: true,
      token,
      user: sanitizeUser(user),
      home,
      member: ownerMember,
      faceRegistered: !!faceProfile,
    });
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({ success: false, error: 'Internal server error during registration.' });
  }
});

// POST /api/auth/login
router.post('/login', (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, error: 'Email and password are required.' });
    }

    const user = db.findUserByEmail(email);
    if (!user) {
      return res.status(401).json({ success: false, error: 'Invalid email or password.' });
    }

    const isMatch = bcrypt.compareSync(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ success: false, error: 'Invalid email or password.' });
    }

    const home = db.findHomeById(user.homeId);
    const token = generateToken(user);

    res.json({
      success: true,
      token,
      user: sanitizeUser(user),
      home,
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ success: false, error: 'Internal server error during login.' });
  }
});

// GET /api/auth/me
router.get('/me', authenticate, (req, res) => {
  try {
    const home = db.findHomeById(req.user.homeId);
    res.json({
      success: true,
      user: sanitizeUser(req.user),
      home,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch session.' });
  }
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      const decoded = jwt.verify(token, config.JWT_SECRET);
      const expMs = decoded.exp ? decoded.exp * 1000 : Date.now() + 7 * 24 * 3600 * 1000;
      db.revokeToken(token, expMs);
    } catch {
      // Ignore already-invalid/expired tokens during logout
    }
  }
  res.json({ success: true, message: 'Logged out successfully.' });
});

export default router;
