import { useEffect, useRef, useState, useCallback } from 'react';
import Webcam from 'react-webcam';
import * as faceapi from 'face-api.js';
import { api } from '../utils/api';
import { useSocket } from '../context/useSocket';
import { findBestMatch, captureVideoSnapshot } from '../utils/faceMatching';
import { evaluateMemberStateTransition } from '../utils/stateMachine';
import { AuthImage } from './AuthMedia';
import {
  Camera,
  AlertTriangle,
  RefreshCw,
  Sliders,
  Zap,
  Clock,
  UserCheck,
} from 'lucide-react';

export default function LiveDetect() {
  const webcamRef = useRef(null);
  const canvasRef = useRef(null);

  const { socket, setActiveStrangerAlert, triggerMatchedPersonPopup } = useSocket();

  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [faceProfiles, setFaceProfiles] = useState([]);
  const [memberStatusMap, setMemberStatusMap] = useState({});
  const [scanning, setScanning] = useState(false);
  const [lastScanTime, setLastScanTime] = useState(null);
  const [detectedFaces, setDetectedFaces] = useState([]);
  const [cameras, setCameras] = useState([]);
  const [activeCamera, setActiveCamera] = useState({
    id: 'cam_main_entrance',
    name: 'Main Entrance Door',
    zone: 'entrance',
  });

  // Settings
  const [threshold, setThreshold] = useState(0.75);
  const [cooldownSec, setCooldownSec] = useState(30);
  const [strangerCooldownRemaining, setStrangerCooldownRemaining] = useState(0);
  const [alertBanner, setAlertBanner] = useState(null);

  // Load AI Models
  useEffect(() => {
    let isMounted = true;
    const loadModels = async () => {
      try {
        const MODEL_URL = '/models';
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
          faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
        ]);
        if (isMounted) {
          setModelsLoaded(true);
        }
      } catch (err) {
        console.error('Failed to load face-api models:', err);
      }
    };
    loadModels();
    return () => {
      isMounted = false;
    };
  }, []);

  // Fetch Face Profiles, Member Statuses & Settings
  const loadFaceProfiles = useCallback(async () => {
    try {
      const [facesRes, settingsRes, membersRes] = await Promise.all([
        api.faces.getProfiles(),
        api.settings.get(),
        api.members.getAll(),
      ]);

      if (facesRes.success) {
        setFaceProfiles(facesRes.profiles || []);
      }
      if (membersRes.success) {
        const statusMap = {};
        (membersRes.members || []).forEach((m) => {
          statusMap[m.id] = m.status || 'OUTSIDE';
        });
        setMemberStatusMap(statusMap);
      }
      if (settingsRes.success) {
        if (settingsRes.settings?.faceMatchThreshold) {
          setThreshold(settingsRes.settings.faceMatchThreshold);
        }
        if (settingsRes.settings?.strangerCooldownSeconds) {
          setCooldownSec(settingsRes.settings.strangerCooldownSeconds);
        }
        if (settingsRes.cameras && settingsRes.cameras.length > 0) {
          setCameras(settingsRes.cameras);
          setActiveCamera(settingsRes.cameras[0]);
        }
      }
    } catch (err) {
      console.warn('Could not fetch face profiles/settings:', err);
    }
  }, []);

  useEffect(() => {
    loadFaceProfiles();

    if (socket) {
      const handleIndexUpdate = () => loadFaceProfiles();
      const handleMemberStatus = ({ member }) => {
        if (member?.id) {
          setMemberStatusMap((prev) => ({ ...prev, [member.id]: member.status }));
        }
      };
      socket.on('FACE_INDEX_UPDATED', handleIndexUpdate);
      socket.on('SETTINGS_UPDATED', handleIndexUpdate);
      socket.on('MEMBER_STATUS_CHANGED', handleMemberStatus);
      return () => {
        socket.off('FACE_INDEX_UPDATED', handleIndexUpdate);
        socket.off('SETTINGS_UPDATED', handleIndexUpdate);
        socket.off('MEMBER_STATUS_CHANGED', handleMemberStatus);
      };
    }
  }, [socket, loadFaceProfiles]);

  // Cooldown countdown timer
  useEffect(() => {
    if (strangerCooldownRemaining <= 0) return;
    const timer = setInterval(() => {
      setStrangerCooldownRemaining((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [strangerCooldownRemaining]);

  // Main Face Detection & Recognition Pipeline
  const processCameraFrame = useCallback(async () => {
    if (!webcamRef.current || !modelsLoaded || scanning) return;

    const video = webcamRef.current.video;
    if (!video || video.readyState !== 4) return;

    setScanning(true);

    try {
      const options = new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 });
      const detections = await faceapi
        .detectAllFaces(video, options)
        .withFaceLandmarks()
        .withFaceDescriptors();

      const canvas = canvasRef.current;
      if (canvas) {
        const displaySize = { width: video.videoWidth || 640, height: video.videoHeight || 480 };
        faceapi.matchDimensions(canvas, displaySize);
        const resizedDetections = faceapi.resizeResults(detections, displaySize);

        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const matchedResults = [];

        for (let i = 0; i < resizedDetections.length; i++) {
          const det = resizedDetections[i];
          const queryDescriptor = det.descriptor;
          const match = findBestMatch(queryDescriptor, faceProfiles, threshold);
          matchedResults.push(match);

          const box = det.detection.box;

          // Box Colors: Confirmed = Green, Possible = Yellow, Stranger = Red
          let strokeColor = '#ff4757'; // Stranger
          let boxLabel = `🚨 STRANGER (${Math.round(match.confidence * 100)}%)`;

          if (match.tier === 'strong') {
            strokeColor = '#00d4aa';
            boxLabel = `🟢 ${match.name} (${Math.round(match.confidence * 100)}%)`;
          } else if (match.tier === 'possible') {
            strokeColor = '#ffa502';
            boxLabel = `⚠️ ${match.name}? (${Math.round(match.confidence * 100)}%)`;
          }

          // Draw Bounding Box
          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = 3;
          ctx.strokeRect(box.x, box.y, box.width, box.height);

          // Draw Label Tag
          ctx.fillStyle = strokeColor;
          ctx.font = 'bold 13px Inter, sans-serif';
          const textWidth = ctx.measureText(boxLabel).width;
          ctx.fillRect(box.x, Math.max(0, box.y - 24), textWidth + 12, 24);

          ctx.fillStyle = '#0a0a0f';
          ctx.fillText(boxLabel, box.x + 6, Math.max(16, box.y - 7));
        }

        setDetectedFaces(matchedResults);
        setLastScanTime(new Date());

        // Handle Stranger Detection
        const strangerFound = matchedResults.find((r) => r.tier === 'unknown');
        if (strangerFound) {
          setAlertBanner({
            type: 'stranger',
            title: 'Unknown Person in Frame',
            time: new Date().toLocaleTimeString(),
          });

          // Check if cooldown expired to capture screenshot and log event
          if (strangerCooldownRemaining === 0) {
            const snapshotBase64 = captureVideoSnapshot(video, 'STRANGER DETECTED');
            if (snapshotBase64) {
              setStrangerCooldownRemaining(cooldownSec);
              try {
                const res = await api.security.logEvent({
                  eventType: 'STRANGER_DETECTED',
                  cameraId: activeCamera.id,
                  cameraName: activeCamera.name,
                  confidence: strangerFound.confidence,
                  matchedPersonId: null,
                  matchedPersonName: 'Unknown Person',
                  screenshotBase64: snapshotBase64,
                  metadata: {
                    trigger: 'auto_stranger_detected',
                    zone: activeCamera.zone,
                  },
                });

                if (res.success && res.event) {
                  setActiveStrangerAlert(res.event);
                }
              } catch (err) {
                console.error('Failed to log stranger event:', err);
              }
            }
          }
        } else {
          setAlertBanner(null);
        }

        // Handle Confirmed Member Entrance/Exit State Machine
        const strongMatches = matchedResults.filter((r) => r.tier === 'strong' && r.memberId);
        for (const sm of strongMatches) {
          const currentStatus = memberStatusMap[sm.memberId] || 'OUTSIDE';
          const transition = evaluateMemberStateTransition(
            { id: sm.memberId, name: sm.name, status: currentStatus },
            activeCamera,
            cooldownSec
          );

          if (transition.shouldTransition) {
            const snapshotBase64 = captureVideoSnapshot(
              video,
              transition.eventType === 'MEMBER_ENTERED' ? 'MEMBER ENTERED' : 'MEMBER EXITED'
            );

            try {
              await api.security.logEvent({
                eventType: transition.eventType,
                cameraId: activeCamera.id,
                cameraName: activeCamera.name,
                confidence: sm.confidence,
                matchedPersonId: sm.memberId,
                matchedPersonName: sm.name,
                screenshotBase64: snapshotBase64,
                metadata: {
                  newStatus: transition.newStatus,
                  zone: activeCamera.zone,
                },
              });
            } catch (err) {
              console.error('Failed to log member transition event:', err);
            }
          }
        }
      }
    } catch (err) {
      console.error('Frame detection error:', err);
    } finally {
      setScanning(false);
    }
  }, [
    modelsLoaded,
    scanning,
    faceProfiles,
    memberStatusMap,
    threshold,
    activeCamera,
    cooldownSec,
    strangerCooldownRemaining,
    setActiveStrangerAlert,
  ]);

  // Auto-scan loop every 1.5 seconds
  useEffect(() => {
    if (!modelsLoaded) return;
    const interval = setInterval(() => {
      processCameraFrame();
    }, 1500);
    return () => clearInterval(interval);
  }, [modelsLoaded, processCameraFrame]);

  // Manual Snapshot Capture
  const handleManualCapture = async () => {
    if (!webcamRef.current) return;
    const video = webcamRef.current.video;
    const snapshotBase64 = captureVideoSnapshot(video, 'MANUAL SECURITY CAPTURE');
    if (!snapshotBase64) return;

    try {
      await api.security.logEvent({
        eventType: 'CAMERA_ONLINE',
        cameraId: activeCamera.id,
        cameraName: activeCamera.name,
        confidence: 1.0,
        screenshotBase64: snapshotBase64,
        metadata: { note: 'Manual snapshot captured by operator' },
      });
      alert('📸 Manual security snapshot archived successfully!');
    } catch {
      alert('Failed to save manual snapshot.');
    }
  };

  return (
    <div className="live-detect-page">
      {/* Page Header */}
      <div className="live-header-row">
        <div>
          <h2>📹 Live AI Perimeter & Entrance Monitor</h2>
          <p className="subtitle">
            Real-time neural face recognition · {faceProfiles.length} face embeddings active
          </p>
        </div>
        <div className="header-actions">
          {cameras.length > 1 && (
            <select
              className="select-field camera-select"
              value={activeCamera.id}
              onChange={(e) => {
                const found = cameras.find((c) => c.id === e.target.value);
                if (found) setActiveCamera(found);
              }}
            >
              {cameras.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.zone})
                </option>
              ))}
            </select>
          )}

          <button className="btn btn-secondary btn-sm" onClick={loadFaceProfiles}>
            <RefreshCw size={14} /> Refresh Index
          </button>
        </div>
      </div>

      {/* Model Loading / Ready Status */}
      <div className="status-row">
        {!modelsLoaded ? (
          <span className="status-badge loading">
            <span className="spinner"></span> Loading Neural Networks (TinyFace + 128D Recognition)...
          </span>
        ) : (
          <span className="status-badge loaded">
            ✅ AI Models Online — Active Tracking ({activeCamera.zone.toUpperCase()} ZONE)
          </span>
        )}

        {strangerCooldownRemaining > 0 && (
          <span className="status-badge cooldown">
            ⏳ Alert Cooldown Active ({strangerCooldownRemaining}s)
          </span>
        )}
      </div>

      {/* Real-time Alert Banner */}
      {alertBanner && (
        <div className="alert-banner">
          <AlertTriangle size={20} />
          <span>⚠️ STRANGER DETECTED — Unknown face in camera frame at {alertBanner.time}</span>
        </div>
      )}

      {/* Main Webcam Feed with AI Canvas Overlay */}
      <div className="live-feed-grid">
        <div className="camera-feed-card">
          <div className="video-canvas-wrapper">
            <Webcam
              ref={webcamRef}
              audio={false}
              className="webcam-video-element"
              videoConstraints={{ facingMode: 'user', width: 640, height: 480 }}
            />
            <canvas ref={canvasRef} className="ai-overlay-canvas" />

            <div className="feed-hud-overlay">
              <div className="hud-tag live">
                <span className="live-pulse-dot"></span>
                <span>{scanning ? 'ANALYZING' : 'LIVE FEED'}</span>
              </div>
              <div className="hud-tag camera-name">
                <Camera size={13} />
                <span>{activeCamera.name}</span>
              </div>
            </div>
          </div>

          <div className="camera-bottom-toolbar">
            <div className="toolbar-info">
              <Clock size={14} />
              <span>
                {lastScanTime
                  ? `Last scan: ${lastScanTime.toLocaleTimeString()}`
                  : 'Scanning stream...'}
              </span>
            </div>

            <div className="toolbar-buttons">
              <button
                className="btn btn-secondary btn-sm"
                onClick={handleManualCapture}
                disabled={!modelsLoaded}
              >
                📸 Capture Snapshot
              </button>
              <button
                className="btn btn-primary btn-sm"
                onClick={processCameraFrame}
                disabled={!modelsLoaded || scanning}
              >
                <Zap size={14} /> Scan Now
              </button>
            </div>
          </div>
        </div>

        {/* Live Identification Feed Sidebar */}
        <div className="card live-sidebar-card">
          <div className="card-header-flex">
            <h3>🎯 Detections in Frame</h3>
            <span className="count-tag">{detectedFaces.length}</span>
          </div>

          <div className="detections-stream-list">
            {detectedFaces.length === 0 ? (
              <div className="no-detections-box">
                <UserCheck size={36} className="text-muted" />
                <p>No faces in frame. Position yourself clearly in front of the lens.</p>
              </div>
            ) : (
              detectedFaces.map((face, idx) => {
                const isStrong = face.tier === 'strong';
                const isPossible = face.tier === 'possible';
                const isStranger = face.tier === 'unknown';

                return (
                  <div
                    className={`detection-card ${
                      isStrong ? 'confirmed-match' : isPossible ? 'possible-match' : 'stranger-match'
                    }`}
                    key={idx}
                    onClick={() => {
                      if (!isStranger) {
                        triggerMatchedPersonPopup(face);
                      }
                    }}
                  >
                    <div
                      className={`detection-avatar ${
                        isStrong ? 'avatar-green' : isPossible ? 'avatar-yellow' : 'avatar-red'
                      }`}
                    >
                      {face.profilePhoto ? (
                        <AuthImage src={face.profilePhoto} alt={face.name} />
                      ) : (
                        <span>{(face.name || 'U')[0].toUpperCase()}</span>
                      )}
                    </div>

                    <div className="detection-meta">
                      <div className="detection-name">
                        {isStranger ? 'Unknown Person / Stranger' : face.name}
                      </div>
                      <div className="detection-category">
                        {isStrong
                          ? '✅ Verified Member'
                          : isPossible
                          ? '⚠️ Possible Match'
                          : '🚨 Unrecognized'}
                      </div>
                    </div>

                    <div className="detection-score">
                      <span className={`score-badge ${isStrong ? 'high' : isPossible ? 'mid' : 'low'}`}>
                        {Math.round(face.confidence * 100)}%
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Quick Threshold Adjuster */}
          <div className="threshold-quick-box">
            <div className="threshold-header">
              <span className="slider-label">
                <Sliders size={14} /> Match Threshold: {(threshold * 100).toFixed(0)}%
              </span>
            </div>
            <input
              type="range"
              min="0.5"
              max="0.9"
              step="0.05"
              value={threshold}
              onChange={(e) => setThreshold(parseFloat(e.target.value))}
              className="range-slider"
            />
            <div className="slider-hints">
              <span>More Lenient (50%)</span>
              <span>Strict (90%)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
