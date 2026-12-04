# FaceGuard AI — Smart Home Security & Family Activity Monitoring

A multi-tenant AI home security and family occupancy monitoring platform built with **React 19**, **Node.js / Express**, **Socket.IO**, and in-browser **face-api.js** face recognition.

## Key Features

- **Multi-Tenant Authentication & Isolation**:
  - `bcryptjs` password hashing and `jsonwebtoken` authentication with `jti`-based token revocation on logout.
  - Strict `homeId` data scoping across REST endpoints, authenticated WebSocket (`Socket.IO`) rooms, and authenticated media/evidence endpoints (`/api/media/evidence/:filename`, `/api/media/uploads/:filename`, `/api/media/gallery-file`).
- **In-Browser Neural Face Recognition (`face-api.js`)**:
  - Client-side `TinyFaceDetector` + `FaceLandmark68Net` + `FaceRecognitionNet` extracting 128-d face embeddings.
  - Three-tier match classification (`strong`, `possible`, `unknown`), watermarked JPEG evidence snapshots, and configurable cooldown alert debouncing.
  - 128-d face vector enrollment during Sign Up, Add Member, Member Profile, and Local Gallery Sync (with SHA-256 checksum deduplication).
- **Entry/Exit State Machine & Live Dashboard**:
  - Zone-aware (`entrance` vs `interior`) state transitions (`OUTSIDE` ↔ `INSIDE`) with cooldown guards and chronological member activity timelines.
  - Real-time dashboard KPIs, live presence lists, and stranger alert modals pushed over authenticated Socket.IO rooms.

## Tech Stack

- **Frontend**: React 19, Vite, Socket.IO Client, `face-api.js`, `react-webcam`, Lucide Icons, custom CSS
- **Backend**: Node.js, Express 5, Socket.IO, `bcryptjs`, `jsonwebtoken`, JSON-backed persistent store (`data/db.json`)

## Getting Started

### Prerequisites
- Node.js 20+ and npm

### 1. Install Dependencies
```bash
npm install
```

### 2. Start the Backend Server (Port 5000)
```bash
npm run server
```

### 3. Start the Frontend Dev Server (Port 5173)
```bash
npm run dev
```

Open `http://localhost:5173` and create an account (including optional 128-d webcam/photo face enrollment) via the **Create Account** tab.

## Verification & Checks

```bash
npm run lint
npm run build
node scripts/test-api.js
```
