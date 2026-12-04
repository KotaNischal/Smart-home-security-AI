import { useEffect, useRef, useState } from 'react';
import Webcam from 'react-webcam';
import * as faceapi from 'face-api.js';
import { loadFaceData, saveFaceData } from '../utils/faceStorage';

export default function RegisterFace() {
    const webcamRef = useRef(null);
    const [loaded, setLoaded] = useState(false);
    const [name, setName] = useState('');
    const [category, setCategory] = useState('family');
    const [msg, setMsg] = useState({ text: '', type: '' });
    const [registering, setRegistering] = useState(false);

    useEffect(() => {
        const loadModels = async () => {
            const MODEL_URL = '/models';
            await faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL);
            await faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL);
            await faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL);
            setLoaded(true);
        };
        loadModels();
    }, []);

    const registerFace = async () => {
        if (!name.trim()) {
            setMsg({ text: '⚠️ Please enter a name first!', type: 'warning' });
            return;
        }

        setRegistering(true);
        setMsg({ text: '', type: '' });

        try {
            const video = webcamRef.current.video;
            const detection = await faceapi
                .detectSingleFace(video, new faceapi.TinyFaceDetectorOptions())
                .withFaceLandmarks()
                .withFaceDescriptor();

            if (!detection) {
                setMsg({ text: '❌ No face detected — make sure your face is clearly visible.', type: 'error' });
                setRegistering(false);
                return;
            }

            const faceDB = loadFaceData();
            faceDB.push({
                name: name.trim(),
                category,
                descriptor: Array.from(detection.descriptor),
                registeredAt: new Date().toISOString(),
            });
            saveFaceData(faceDB);

            setMsg({ text: `✅ Registered "${name.trim()}" as ${category}`, type: 'success' });
            setName('');
        } catch (error) {
            setMsg({ text: '❌ Error during face detection. Please try again.', type: 'error' });
            console.error(error);
        }

        setRegistering(false);
    };

    // Load registered faces for display
    const registeredFaces = loadFaceData();

    return (
        <div className="page-container">
            <div className="page-header">
                <h2>➕ Register Face</h2>
                <p className="subtitle">Add family, friends, or neighbors to the recognition database</p>
            </div>

            <div style={{ textAlign: 'center' }}>
                {!loaded ? (
                    <span className="status-badge loading">
                        <span className="spinner"></span> Loading AI Models...
                    </span>
                ) : (
                    <span className="status-badge loaded">✅ Models Ready</span>
                )}
            </div>

            <div className="webcam-card">
                <Webcam
                    ref={webcamRef}
                    audio={false}
                    style={{ width: '100%', display: 'block' }}
                    videoConstraints={{ facingMode: 'user', width: 640, height: 480 }}
                />
                <div className="webcam-label">
                    <span className="live-dot">LIVE</span>
                    <span className="fps-info">Registration Mode</span>
                </div>
            </div>

            <div className="form-group">
                <input
                    type="text"
                    className="input-field"
                    placeholder="Enter person's name..."
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && loaded && registerFace()}
                />
                <select
                    className="select-field"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                >
                    <option value="family">👨‍👩‍👧 Family</option>
                    <option value="friends">🤝 Friends</option>
                    <option value="neighbors">🏘️ Neighbors</option>
                </select>
            </div>

            <button
                className="btn btn-primary btn-block"
                onClick={registerFace}
                disabled={!loaded || registering}
            >
                {registering ? '⏳ Scanning...' : '📸 Register Face'}
            </button>

            {msg.text && <div className={`msg ${msg.type}`}>{msg.text}</div>}

            {registeredFaces.length > 0 && (
                <div className="registered-faces">
                    <h3>📋 Registered Faces ({registeredFaces.length})</h3>
                    <div>
                        {registeredFaces.map((face, i) => (
                            <span className="face-chip" key={i}>
                                <span className={`chip-dot ${face.category}`}></span>
                                {face.name}
                            </span>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
