# FaceGuard AI — Project Memory

## Active Architecture & Standing Decisions
- **Stack**: Node.js + Express (Port 5000) backend, Socket.IO real-time bus, persistent JSON relational database in `data/db.json`, React 19 + Vite frontend (Port 5173).
- **Authentication**: JWT token with `bcryptjs` password hashing, home-scoped data isolation (`req.homeId`).
- **Face Recognition**: `face-api.js` (TinyFaceDetector + FaceLandmark68 + FaceRecognition) extracts 128D descriptors.
- **Biometric Database**: Scans local gallery directories (`POST /api/faces/scan-folder`), extracts descriptors once, caches in `data/face-index/index_{homeId}.json`.
- **Classification Tiers**: Confirmed Match ($\ge 85\%$), Possible Match ($70\% - 84\%$), Stranger ($< 70\%$).
- **Evidence Pipeline**: Auto-screenshot captured from canvas on stranger detection with configurable debounce cooldown (default 30s), saved to `data/evidence/screenshots/`.
- **Entry/Exit State Machine**: Tracks member presence transitions (`OUTSIDE` ↔ `INSIDE`) based on entrance-designated camera events with debounce cooldowns.
