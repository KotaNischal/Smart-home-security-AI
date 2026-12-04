import http from 'http';
import express from 'express';
import cors from 'cors';
import { config } from '../server/config.js';
import { initSocket } from '../server/socket.js';
import authRoutes from '../server/routes/auth.js';
import memberRoutes from '../server/routes/members.js';
import faceRoutes from '../server/routes/faces.js';
import securityRoutes from '../server/routes/security.js';
import mediaRoutes from '../server/routes/media.js';
import settingsRoutes from '../server/routes/settings.js';

const app = express();
const server = http.createServer(app);
initSocket(server);

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

app.use('/api/auth', authRoutes);
app.use('/api/home', memberRoutes);
app.use('/api/faces', faceRoutes);
app.use('/api/security', securityRoutes);
app.use('/api/media', mediaRoutes);
app.use('/api/settings', settingsRoutes);

const TEST_PORT = 5055;
server.listen(TEST_PORT, async () => {
  console.log(`[Test Server] Running on http://localhost:${TEST_PORT}`);

  try {
    const baseUrl = `http://localhost:${TEST_PORT}/api`;

    // 1. Test Login with seeded user
    console.log('\n--- 1. Testing Login ---');
    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@homeguard.io', password: 'admin123' }),
    });
    const loginData = await loginRes.json();
    console.log('Login status:', loginRes.status, 'success:', loginData.success, 'user:', loginData.user?.name);
    if (!loginData.token) throw new Error('No token returned from login');

    const token = loginData.token;
    const authHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    };

    // 2. Test Get Session
    console.log('\n--- 2. Testing Auth /me ---');
    const meRes = await fetch(`${baseUrl}/auth/me`, { headers: authHeaders });
    const meData = await meRes.json();
    console.log('Me status:', meRes.status, 'home:', meData.home?.name);

    // 3. Test Members List
    console.log('\n--- 3. Testing Members List ---');
    const membersRes = await fetch(`${baseUrl}/home/members`, { headers: authHeaders });
    const membersData = await membersRes.json();
    console.log('Members count:', membersData.members?.length);

    // 4. Test Create Member
    console.log('\n--- 4. Testing Create Member ---');
    const newMemberRes = await fetch(`${baseUrl}/home/members`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ name: 'Vikram', role: 'Guest', status: 'OUTSIDE' }),
    });
    const newMemberData = await newMemberRes.json();
    console.log('Created member:', newMemberData.member?.name, 'id:', newMemberData.member?.id);

    // 5. Test Scan Folder
    console.log('\n--- 5. Testing Face Gallery Scan ---');
    const scanRes = await fetch(`${baseUrl}/faces/scan-folder`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ folderPath: config.DEFAULT_GALLERY_DIR }),
    });
    const scanData = await scanRes.json();
    console.log('Gallery scan total images:', scanData.totalImages, 'people:', scanData.people);

    // 6. Test Sync Batch Descriptors
    console.log('\n--- 6. Testing Sync Batch Descriptors ---');
    const dummyDescriptor = Array.from({ length: 128 }, (_, i) => Math.sin(i));
    const syncRes = await fetch(`${baseUrl}/faces/sync-batch`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        items: [
          {
            name: 'Rahul',
            descriptor: dummyDescriptor,
            sourcePath: 'Rahul/Rahul_01.png',
            checksum: 'dummy_hash_001',
          },
        ],
      }),
    });
    const syncData = await syncRes.json();
    console.log('Sync batch added:', syncData.addedCount, 'totalProfiles:', syncData.totalProfiles);

    // 7. Test Security Event Logging (Stranger & Member Entry)
    console.log('\n--- 7. Testing Security Event Logging ---');
    const eventRes = await fetch(`${baseUrl}/security/events`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        eventType: 'STRANGER_DETECTED',
        cameraId: 'cam_main_entrance',
        cameraName: 'Main Entrance Door',
        confidence: 0.35,
        screenshotBase64:
          'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        metadata: { source: 'automated_test' },
      }),
    });
    const eventData = await eventRes.json();
    console.log('Logged stranger event:', eventData.event?.id, 'screenshot:', eventData.event?.screenshotPath);

    // 8. Test Home Status
    console.log('\n--- 8. Testing Home Status ---');
    const statusRes = await fetch(`${baseUrl}/security/status`, { headers: authHeaders });
    const statusData = await statusRes.json();
    console.log('Home stats:', statusData.stats);

    // 9. Test Settings Update
    console.log('\n--- 9. Testing Settings Update ---');
    const settingsRes = await fetch(`${baseUrl}/settings`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({ faceMatchThreshold: 0.8, strangerCooldownSeconds: 45 }),
    });
    const settingsData = await settingsRes.json();
    console.log('Updated settings threshold:', settingsData.settings?.faceMatchThreshold);

    // 10. Test Authenticated & Home-Scoped Evidence Access
    console.log('\n--- 10. Testing Evidence Access Isolation ---');
    const evidencePath = eventData.event?.screenshotPath;
    if (!evidencePath) throw new Error('No screenshotPath returned for stranger event');
    const evidenceUrl = `http://localhost:${TEST_PORT}${evidencePath}`;

    const unauthEvidenceRes = await fetch(evidenceUrl);
    if (unauthEvidenceRes.status !== 401) {
      throw new Error(`Expected 401 for unauthenticated evidence fetch, got ${unauthEvidenceRes.status}`);
    }
    console.log('Unauthenticated evidence fetch blocked:', unauthEvidenceRes.status);

    const ownerEvidenceRes = await fetch(evidenceUrl, { headers: { Authorization: `Bearer ${token}` } });
    if (ownerEvidenceRes.status !== 200) {
      throw new Error(`Expected 200 for owner evidence fetch, got ${ownerEvidenceRes.status}`);
    }
    console.log('Owner evidence fetch allowed:', ownerEvidenceRes.status);

    // Signup second tenant (with 128-d face embedding) and ensure cross-tenant isolation
    const tenantBEmail = `tenant_b_${Date.now()}@example.com`;
    const signupBRes = await fetch(`${baseUrl}/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Tenant B',
        email: tenantBEmail,
        password: 'password123',
        homeName: 'Home B',
        faceDescriptor: dummyDescriptor,
      }),
    });
    const signupBData = await signupBRes.json();
    if (!signupBData.token || !signupBData.faceRegistered) {
      throw new Error('Failed to create second tenant with face descriptor');
    }
    console.log('Signup with 128-d faceDescriptor verified:', signupBData.faceRegistered);

    const crossTenantRes = await fetch(evidenceUrl, {
      headers: { Authorization: `Bearer ${signupBData.token}` },
    });
    if (crossTenantRes.status !== 403) {
      throw new Error(`Expected 403 for cross-tenant evidence fetch, got ${crossTenantRes.status}`);
    }
    console.log('Cross-tenant evidence fetch blocked:', crossTenantRes.status);

    // 11. Test JWT Revocation on Logout
    console.log('\n--- 11. Testing JWT Revocation on Logout ---');
    const logoutRes = await fetch(`${baseUrl}/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${signupBData.token}` },
    });
    if (logoutRes.status !== 200) throw new Error('Logout failed');

    const afterLogoutMe = await fetch(`${baseUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${signupBData.token}` },
    });
    if (afterLogoutMe.status !== 401) {
      throw new Error(`Expected 401 after logout, got ${afterLogoutMe.status}`);
    }
    console.log('Revoked token rejected after logout:', afterLogoutMe.status);

    console.log('\n=============================================');
    console.log('✅ ALL BACKEND & SECURITY API TESTS PASSED!');
    console.log('=============================================\n');

    server.close();
    process.exit(0);
  } catch (err) {
    console.error('\n❌ API TEST FAILED:', err);
    server.close();
    process.exit(1);
  }
});
