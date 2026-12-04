import express from 'express';
import { db } from '../db.js';
import { authenticate } from '../middleware/auth.js';
import { io } from '../socket.js';

const router = express.Router();

// All member routes require authentication
router.use(authenticate);

// GET /api/home/members
router.get('/members', (req, res) => {
  try {
    const members = db.getMembers(req.homeId);
    const faceProfiles = db.getFaceProfiles(req.homeId);

    // Attach face profile count to each member
    const enriched = members.map((m) => {
      const faces = faceProfiles.filter((f) => f.memberId === m.id);
      return {
        ...m,
        faceCount: faces.length,
        hasEmbeddings: faces.length > 0,
      };
    });

    res.json({ success: true, members: enriched });
  } catch (err) {
    console.error('Error fetching members:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch home members.' });
  }
});

// POST /api/home/members
router.post('/members', (req, res) => {
  try {
    const { name, role, status, profilePhoto } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, error: 'Member name is required.' });
    }

    const member = db.createMember({
      homeId: req.homeId,
      name: name.trim(),
      role: role || 'Family Member',
      status: status || 'OUTSIDE',
      profilePhoto: profilePhoto || '',
    });

    if (io) {
      io.to(`home_${req.homeId}`).emit('MEMBER_CREATED', member);
      io.to(`home_${req.homeId}`).emit('DASHBOARD_UPDATE');
    }

    res.status(201).json({ success: true, member });
  } catch (err) {
    console.error('Error creating member:', err);
    res.status(500).json({ success: false, error: 'Failed to create member.' });
  }
});

// GET /api/home/members/:id
router.get('/members/:id', (req, res) => {
  try {
    const member = db.findMemberById(req.homeId, req.params.id);
    if (!member) {
      return res.status(404).json({ success: false, error: 'Member not found.' });
    }

    const faceProfiles = db.getFaceProfiles(req.homeId).filter((f) => f.memberId === member.id);
    const recentActivity = db.getMemberActivity(req.homeId, member.id).slice(0, 50);

    res.json({
      success: true,
      member: {
        ...member,
        faceProfiles,
        faceCount: faceProfiles.length,
      },
      recentActivity,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch member details.' });
  }
});

// PUT /api/home/members/:id
router.put('/members/:id', (req, res) => {
  try {
    const { name, role, status, profilePhoto, lastLocation } = req.body;
    const existing = db.findMemberById(req.homeId, req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Member not found.' });
    }

    const prevStatus = existing.status;
    const updates = {};
    if (name) updates.name = name.trim();
    if (role) updates.role = role;
    if (status) updates.status = status;
    if (profilePhoto !== undefined) updates.profilePhoto = profilePhoto;
    if (lastLocation) updates.lastLocation = lastLocation;
    updates.lastSeen = new Date().toISOString();

    const updated = db.updateMember(req.homeId, req.params.id, updates);

    // If status changed manually, log activity
    if (status && status !== prevStatus) {
      db.createMemberActivity({
        homeId: req.homeId,
        memberId: updated.id,
        memberName: updated.name,
        eventType: status === 'INSIDE' ? 'ENTERED' : 'EXITED',
        location: lastLocation || 'Manual Update',
        cameraId: 'manual',
      });
    }

    if (io) {
      io.to(`home_${req.homeId}`).emit('MEMBER_UPDATED', updated);
      io.to(`home_${req.homeId}`).emit('DASHBOARD_UPDATE');
    }

    res.json({ success: true, member: updated });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to update member.' });
  }
});

// DELETE /api/home/members/:id
router.delete('/members/:id', (req, res) => {
  try {
    const deleted = db.deleteMember(req.homeId, req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, error: 'Member not found.' });
    }

    if (io) {
      io.to(`home_${req.homeId}`).emit('MEMBER_DELETED', { id: req.params.id });
      io.to(`home_${req.homeId}`).emit('DASHBOARD_UPDATE');
    }

    res.json({ success: true, message: 'Member and associated face profiles deleted.' });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to delete member.' });
  }
});

// GET /api/home/members/:id/activity
router.get('/members/:id/activity', (req, res) => {
  try {
    const { eventType, cameraId, startDate, endDate } = req.query;
    const activities = db.getMemberActivity(req.homeId, req.params.id, {
      eventType,
      cameraId,
      startDate,
      endDate,
    });
    res.json({ success: true, activities });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch member activity.' });
  }
});

export default router;
