FILE STRUCTURE 
smart-home-security-ai/
├── public/
│   ├── models/
│   │   ├── tiny_face_detector_model-weights_manifest.json
│   │   ├── tiny_face_detector_model-shard1
│   │   ├── face_landmark_68_model-weights_manifest.json
│   │   ├── face_landmark_68_model-shard1
│   │   ├── face_recognition_model-weights_manifest.json
│   │   └── face_recognition_model-shard1
│   └── index.html
│
├── src/
│   ├── components/
│   │   ├── CameraFeed.js
│   │   ├── Dashboard.js
│   │   └── RegisterFace.js
│   │
│   ├── utils/
│   │   └── faceUtils.js
│   │
│   ├── App.js
│   ├── App.css
│   └── index.js
│
├── .gitignore
└── package.json
