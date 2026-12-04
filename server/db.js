import fs from 'fs';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { config } from './config.js';

// Ensure data directories exist
[
  config.DATA_DIR,
  config.EVIDENCE_DIR,
  config.SCREENSHOTS_DIR,
  config.VIDEOS_DIR,
  config.UPLOADS_DIR,
  config.DEFAULT_GALLERY_DIR,
  config.FACE_INDEX_DIR,
].forEach((dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

class Database {
  constructor() {
    this.filePath = config.DB_PATH;
    this.data = {
      users: [],
      homes: [],
      members: [],
      faceProfiles: [],
      securityEvents: [],
      memberActivity: [],
      notifications: [],
      cameras: [],
      settings: {},
      revokedTokens: [],
    };
    this.isDirty = false;
    this.init();
  }

  init() {
    if (fs.existsSync(this.filePath)) {
      try {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        this.data = JSON.parse(raw);
        // Ensure all collections exist
        ['users', 'homes', 'members', 'faceProfiles', 'securityEvents', 'memberActivity', 'notifications', 'cameras', 'revokedTokens'].forEach(
          (k) => {
            if (!this.data[k]) this.data[k] = [];
          }
        );
        if (!this.data.settings) this.data.settings = {};
        console.log(`[Database] Loaded ${this.data.users.length} users, ${this.data.members.length} members, ${this.data.securityEvents.length} events from disk.`);
        return;
      } catch (err) {
        console.error('[Database] Failed to parse database file, reinitializing with defaults.', err);
      }
    }
    if (process.env.NODE_ENV !== 'production') {
      this.seedDefaults();
    }
    this.saveImmediate();
  }

  seedDefaults() {
    const salt = bcrypt.genSaltSync(10);
    const defaultPasswordHash = bcrypt.hashSync('admin123', salt);

    const defaultHomeId = 'home_main_01';
    const defaultOwnerId = 'user_admin_01';

    const defaultHome = {
      id: defaultHomeId,
      ownerId: defaultOwnerId,
      name: 'Reddy Residence',
      address: 'Smart Villa 12, Cyber Valley',
      createdAt: new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString(),
    };

    const defaultUser = {
      id: defaultOwnerId,
      name: 'Suneeth Reddy',
      email: 'admin@homeguard.io',
      passwordHash: defaultPasswordHash,
      profilePhoto: '/api/media/placeholder/owner.png',
      homeId: defaultHomeId,
      role: 'Owner',
      createdAt: defaultHome.createdAt,
    };

    const defaultCameras = [
      {
        id: 'cam_main_entrance',
        homeId: defaultHomeId,
        name: 'Main Entrance Door',
        location: 'Front Porch',
        zone: 'entrance',
        streamUrl: 'webcam:0',
        status: 'online',
        lastActive: new Date().toISOString(),
      },
      {
        id: 'cam_living_room',
        homeId: defaultHomeId,
        name: 'Living Room Central',
        location: 'Living Area',
        zone: 'interior',
        streamUrl: 'simulated:1',
        status: 'online',
        lastActive: new Date().toISOString(),
      },
      {
        id: 'cam_backyard',
        homeId: defaultHomeId,
        name: 'Backyard & Garden',
        location: 'Garden Path',
        zone: 'perimeter',
        streamUrl: 'simulated:2',
        status: 'online',
        lastActive: new Date().toISOString(),
      },
    ];

    const defaultMembers = [
      {
        id: 'member_rahul',
        homeId: defaultHomeId,
        name: 'Rahul',
        role: 'Family Member',
        status: 'INSIDE',
        profilePhoto: '',
        lastSeen: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
        lastLocation: 'Main Entrance Door',
        createdAt: defaultHome.createdAt,
      },
      {
        id: 'member_kiran',
        homeId: defaultHomeId,
        name: 'Kiran',
        role: 'Family Member',
        status: 'INSIDE',
        profilePhoto: '',
        lastSeen: new Date(Date.now() - 35 * 60 * 1000).toISOString(),
        lastLocation: 'Living Room Central',
        createdAt: defaultHome.createdAt,
      },
      {
        id: 'member_priya',
        homeId: defaultHomeId,
        name: 'Priya',
        role: 'Family Member',
        status: 'INSIDE',
        profilePhoto: '',
        lastSeen: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
        lastLocation: 'Main Entrance Door',
        createdAt: defaultHome.createdAt,
      },
      {
        id: 'member_arjun',
        homeId: defaultHomeId,
        name: 'Arjun',
        role: 'Resident',
        status: 'OUTSIDE',
        profilePhoto: '',
        lastSeen: new Date(Date.now() - 5 * 3600 * 1000).toISOString(),
        lastLocation: 'Main Entrance Door',
        createdAt: defaultHome.createdAt,
      },
      {
        id: 'member_neha',
        homeId: defaultHomeId,
        name: 'Neha',
        role: 'Authorized Person',
        status: 'OUTSIDE',
        profilePhoto: '',
        lastSeen: new Date(Date.now() - 24 * 3600 * 1000).toISOString(),
        lastLocation: 'Main Entrance Door',
        createdAt: defaultHome.createdAt,
      },
    ];

    const defaultEvents = [
      {
        id: 'evt_sample_01',
        homeId: defaultHomeId,
        eventType: 'STRANGER_DETECTED',
        detectedAt: new Date(Date.now() - 8 * 60 * 1000).toISOString(),
        screenshotPath: '',
        videoPath: '',
        cameraId: 'cam_main_entrance',
        cameraName: 'Main Entrance Door',
        confidence: 0.42,
        matchedPersonId: null,
        matchedPersonName: 'Unknown Person',
        metadata: {
          note: 'Unrecognized individual approaching entrance porch.',
          zone: 'entrance',
        },
      },
      {
        id: 'evt_sample_02',
        homeId: defaultHomeId,
        eventType: 'MEMBER_ENTERED',
        detectedAt: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
        screenshotPath: '',
        videoPath: '',
        cameraId: 'cam_main_entrance',
        cameraName: 'Main Entrance Door',
        confidence: 0.94,
        matchedPersonId: 'member_rahul',
        matchedPersonName: 'Rahul',
        metadata: {
          direction: 'inward',
          prevStatus: 'OUTSIDE',
          newStatus: 'INSIDE',
        },
      },
      {
        id: 'evt_sample_03',
        homeId: defaultHomeId,
        eventType: 'MEMBER_ENTERED',
        detectedAt: new Date(Date.now() - 35 * 60 * 1000).toISOString(),
        screenshotPath: '',
        videoPath: '',
        cameraId: 'cam_main_entrance',
        cameraName: 'Main Entrance Door',
        confidence: 0.91,
        matchedPersonId: 'member_kiran',
        matchedPersonName: 'Kiran',
        metadata: {
          direction: 'inward',
          prevStatus: 'OUTSIDE',
          newStatus: 'INSIDE',
        },
      },
      {
        id: 'evt_sample_04',
        homeId: defaultHomeId,
        eventType: 'MEMBER_EXITED',
        detectedAt: new Date(Date.now() - 5 * 3600 * 1000).toISOString(),
        screenshotPath: '',
        videoPath: '',
        cameraId: 'cam_main_entrance',
        cameraName: 'Main Entrance Door',
        confidence: 0.96,
        matchedPersonId: 'member_arjun',
        matchedPersonName: 'Arjun',
        metadata: {
          direction: 'outward',
          prevStatus: 'INSIDE',
          newStatus: 'OUTSIDE',
        },
      },
    ];

    const defaultActivity = [
      {
        id: 'act_01',
        homeId: defaultHomeId,
        memberId: 'member_kiran',
        memberName: 'Kiran',
        eventType: 'ENTERED',
        timestamp: new Date(Date.now() - 8 * 3600 * 1000).toISOString(),
        cameraId: 'cam_main_entrance',
        location: 'Main Entrance Door',
      },
      {
        id: 'act_02',
        homeId: defaultHomeId,
        memberId: 'member_kiran',
        memberName: 'Kiran',
        eventType: 'DETECTED',
        timestamp: new Date(Date.now() - 6 * 3600 * 1000).toISOString(),
        cameraId: 'cam_living_room',
        location: 'Living Room Central',
      },
      {
        id: 'act_03',
        homeId: defaultHomeId,
        memberId: 'member_kiran',
        memberName: 'Kiran',
        eventType: 'EXITED',
        timestamp: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
        cameraId: 'cam_main_entrance',
        location: 'Main Entrance Door',
      },
      {
        id: 'act_04',
        homeId: defaultHomeId,
        memberId: 'member_kiran',
        memberName: 'Kiran',
        eventType: 'ENTERED',
        timestamp: new Date(Date.now() - 35 * 60 * 1000).toISOString(),
        cameraId: 'cam_main_entrance',
        location: 'Main Entrance Door',
      },
      {
        id: 'act_05',
        homeId: defaultHomeId,
        memberId: 'member_rahul',
        memberName: 'Rahul',
        eventType: 'ENTERED',
        timestamp: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
        cameraId: 'cam_main_entrance',
        location: 'Main Entrance Door',
      },
    ];

    const defaultNotifications = [
      {
        id: 'notif_01',
        homeId: defaultHomeId,
        title: 'Stranger Alert',
        message: 'Unknown person detected at Main Entrance Door',
        type: 'warning',
        read: false,
        createdAt: new Date(Date.now() - 8 * 60 * 1000).toISOString(),
        metadata: {
          eventId: 'evt_sample_01',
        },
      },
    ];

    const defaultSettings = {
      [defaultHomeId]: {
        faceMatchThreshold: config.FACE_MATCH_THRESHOLD,
        strangerCooldownSeconds: config.STRANGER_ALERT_COOLDOWN,
        entryExitCooldownSeconds: config.ENTRY_EXIT_COOLDOWN,
        recordEventVideos: true,
        videoBufferBeforeSec: config.EVENT_VIDEO_BEFORE_SECONDS,
        videoBufferAfterSec: config.EVENT_VIDEO_AFTER_SECONDS,
        galleryFolderPath: config.DEFAULT_GALLERY_DIR,
      },
    };

    this.data = {
      users: [defaultUser],
      homes: [defaultHome],
      members: defaultMembers,
      faceProfiles: [],
      securityEvents: defaultEvents,
      memberActivity: defaultActivity,
      notifications: defaultNotifications,
      cameras: defaultCameras,
      settings: defaultSettings,
    };

    console.log('[Database] Seeded initial demo data with owner:', defaultUser.email);
  }

  saveImmediate() {
    try {
      const tempPath = `${this.filePath}.tmp.${Date.now()}`;
      fs.writeFileSync(tempPath, JSON.stringify(this.data, null, 2), 'utf-8');
      fs.renameSync(tempPath, this.filePath);
      this.isDirty = false;
    } catch (err) {
      console.error('[Database] Failed to write DB to disk:', err);
    }
  }

  scheduleSave() {
    if (this.isDirty) return;
    this.isDirty = true;
    setTimeout(() => {
      this.saveImmediate();
    }, 500);
  }

  // --- Users ---
  findUserByEmail(email) {
    return this.data.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  }

  findUserById(id) {
    return this.data.users.find((u) => u.id === id);
  }

  createUser(userData) {
    const newUser = {
      id: `user_${crypto.randomUUID().slice(0, 8)}`,
      createdAt: new Date().toISOString(),
      ...userData,
    };
    this.data.users.push(newUser);
    this.scheduleSave();
    return newUser;
  }

  // --- Homes ---
  findHomeById(id) {
    return this.data.homes.find((h) => h.id === id);
  }

  createHome(homeData) {
    const newHome = {
      id: `home_${crypto.randomUUID().slice(0, 8)}`,
      createdAt: new Date().toISOString(),
      ...homeData,
    };
    this.data.homes.push(newHome);
    this.scheduleSave();
    return newHome;
  }

  // --- Members ---
  getMembers(homeId) {
    return this.data.members.filter((m) => m.homeId === homeId);
  }

  findMemberById(homeId, id) {
    return this.data.members.find((m) => m.homeId === homeId && m.id === id);
  }

  findMemberByName(homeId, name) {
    return this.data.members.find(
      (m) => m.homeId === homeId && m.name.trim().toLowerCase() === name.trim().toLowerCase()
    );
  }

  createMember(memberData) {
    const newMember = {
      id: `member_${crypto.randomUUID().slice(0, 8)}`,
      role: 'Family Member',
      status: 'OUTSIDE',
      profilePhoto: '',
      lastSeen: new Date().toISOString(),
      lastLocation: 'Unknown',
      createdAt: new Date().toISOString(),
      ...memberData,
    };
    this.data.members.push(newMember);
    this.scheduleSave();
    return newMember;
  }

  updateMember(homeId, id, updates) {
    const member = this.findMemberById(homeId, id);
    if (!member) return null;
    Object.assign(member, updates);
    this.scheduleSave();
    return member;
  }

  deleteMember(homeId, id) {
    const index = this.data.members.findIndex((m) => m.homeId === homeId && m.id === id);
    if (index === -1) return false;
    this.data.members.splice(index, 1);
    // Cascade delete linked face profiles
    this.data.faceProfiles = this.data.faceProfiles.filter((f) => f.memberId !== id);
    this.scheduleSave();
    return true;
  }

  // --- Face Profiles & Vector Index ---
  getFaceProfiles(homeId) {
    return this.data.faceProfiles.filter((f) => f.homeId === homeId);
  }

  createFaceProfile(profileData) {
    const newProfile = {
      id: `face_${crypto.randomUUID().slice(0, 8)}`,
      createdAt: new Date().toISOString(),
      ...profileData,
    };
    this.data.faceProfiles.push(newProfile);
    this.scheduleSave();
    return newProfile;
  }

  deleteFaceProfile(homeId, id) {
    const index = this.data.faceProfiles.findIndex((f) => f.homeId === homeId && f.id === id);
    if (index === -1) return false;
    this.data.faceProfiles.splice(index, 1);
    this.scheduleSave();
    return true;
  }

  // --- Security Events ---
  getSecurityEvents(homeId, filters = {}) {
    let events = this.data.securityEvents.filter((e) => e.homeId === homeId);

    if (filters.eventType && filters.eventType !== 'ALL') {
      events = events.filter((e) => e.eventType === filters.eventType);
    }
    if (filters.personId) {
      if (filters.personId === 'UNKNOWN') {
        events = events.filter((e) => !e.matchedPersonId || e.eventType === 'STRANGER_DETECTED');
      } else {
        events = events.filter((e) => e.matchedPersonId === filters.personId);
      }
    }
    if (filters.cameraId) {
      events = events.filter((e) => e.cameraId === filters.cameraId);
    }
    if (filters.startDate) {
      events = events.filter((e) => new Date(e.detectedAt) >= new Date(filters.startDate));
    }
    if (filters.endDate) {
      events = events.filter((e) => new Date(e.detectedAt) <= new Date(filters.endDate));
    }
    if (filters.minConfidence) {
      events = events.filter((e) => e.confidence >= parseFloat(filters.minConfidence));
    }

    // Sort descending by time
    return events.sort((a, b) => new Date(b.detectedAt) - new Date(a.detectedAt));
  }

  createSecurityEvent(eventData) {
    const newEvent = {
      id: `evt_${crypto.randomUUID().slice(0, 8)}`,
      detectedAt: new Date().toISOString(),
      ...eventData,
    };
    this.data.securityEvents.unshift(newEvent);
    // Limit stored events to 1000
    if (this.data.securityEvents.length > 1000) {
      this.data.securityEvents = this.data.securityEvents.slice(0, 1000);
    }
    this.scheduleSave();
    return newEvent;
  }

  // --- Member Activity ---
  getMemberActivity(homeId, memberId, filters = {}) {
    let activities = this.data.memberActivity.filter(
      (a) => a.homeId === homeId && (memberId ? a.memberId === memberId : true)
    );

    if (filters.eventType && filters.eventType !== 'ALL') {
      activities = activities.filter((a) => a.eventType === filters.eventType);
    }
    if (filters.cameraId) {
      activities = activities.filter((a) => a.cameraId === filters.cameraId);
    }
    if (filters.startDate) {
      activities = activities.filter((a) => new Date(a.timestamp) >= new Date(filters.startDate));
    }
    if (filters.endDate) {
      activities = activities.filter((a) => new Date(a.timestamp) <= new Date(filters.endDate));
    }

    return activities.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  }

  createMemberActivity(activityData) {
    const newActivity = {
      id: `act_${crypto.randomUUID().slice(0, 8)}`,
      timestamp: new Date().toISOString(),
      ...activityData,
    };
    this.data.memberActivity.unshift(newActivity);
    if (this.data.memberActivity.length > 2000) {
      this.data.memberActivity = this.data.memberActivity.slice(0, 2000);
    }
    this.scheduleSave();
    return newActivity;
  }

  // --- Notifications ---
  getNotifications(homeId) {
    return this.data.notifications
      .filter((n) => n.homeId === homeId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  createNotification(notifData) {
    const newNotif = {
      id: `notif_${crypto.randomUUID().slice(0, 8)}`,
      read: false,
      createdAt: new Date().toISOString(),
      ...notifData,
    };
    this.data.notifications.unshift(newNotif);
    if (this.data.notifications.length > 200) {
      this.data.notifications = this.data.notifications.slice(0, 200);
    }
    this.scheduleSave();
    return newNotif;
  }

  dismissAllNotifications(homeId) {
    this.data.notifications
      .filter((n) => n.homeId === homeId)
      .forEach((n) => (n.read = true));
    this.scheduleSave();
  }

  // --- Cameras ---
  getCameras(homeId) {
    return this.data.cameras.filter((c) => c.homeId === homeId);
  }

  updateCamera(homeId, id, updates) {
    const camera = this.data.cameras.find((c) => c.homeId === homeId && c.id === id);
    if (!camera) return null;
    Object.assign(camera, updates);
    this.scheduleSave();
    return camera;
  }

  // --- Settings ---
  getSettings(homeId) {
    if (!this.data.settings[homeId]) {
      this.data.settings[homeId] = {
        faceMatchThreshold: config.FACE_MATCH_THRESHOLD,
        strangerCooldownSeconds: config.STRANGER_ALERT_COOLDOWN,
        entryExitCooldownSeconds: config.ENTRY_EXIT_COOLDOWN,
        recordEventVideos: true,
        videoBufferBeforeSec: config.EVENT_VIDEO_BEFORE_SECONDS,
        videoBufferAfterSec: config.EVENT_VIDEO_AFTER_SECONDS,
        galleryFolderPath: config.DEFAULT_GALLERY_DIR,
      };
      this.scheduleSave();
    }
    return this.data.settings[homeId];
  }

  updateSettings(homeId, newSettings) {
    if (!this.data.settings[homeId]) {
      this.data.settings[homeId] = {};
    }
    Object.assign(this.data.settings[homeId], newSettings);
    this.scheduleSave();
    return this.data.settings[homeId];
  }

  // --- Token Revocation ---
  _pruneExpiredTokens() {
    const now = Date.now();
    this.data.revokedTokens = (this.data.revokedTokens || []).filter((t) => t.exp > now);
  }

  revokeToken(token, expMs) {
    this._pruneExpiredTokens();
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    if (!this.data.revokedTokens.some((t) => t.hash === tokenHash)) {
      this.data.revokedTokens.push({ hash: tokenHash, exp: expMs || Date.now() + 7 * 24 * 3600 * 1000 });
      this.scheduleSave();
    }
  }

  isTokenRevoked(token) {
    this._pruneExpiredTokens();
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    return this.data.revokedTokens.some((t) => t.hash === tokenHash);
  }
}

export const db = new Database();
