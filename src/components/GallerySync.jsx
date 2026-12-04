import { useState, useEffect } from 'react';
import * as faceapi from 'face-api.js';
import { api } from '../utils/api';
import { useSocket } from '../context/useSocket';
import { loadAuthImageElement } from '../utils/media';
import { AuthImage } from './AuthMedia';
import {
  FolderSync,
  Search,
  CheckCircle2,
  RefreshCw,
  Cpu,
  Layers,
  Database,
  Trash2,
  AlertCircle,
  FileImage,
  Sparkles,
} from 'lucide-react';

export default function GallerySync() {
  const { socket } = useSocket();
  const [folderPath, setFolderPath] = useState('');
  const [scanResult, setScanResult] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [indexing, setIndexing] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0, currentName: '' });
  const [existingProfiles, setExistingProfiles] = useState([]);
  const [statusMsg, setStatusMsg] = useState(null);

  const fetchExistingProfiles = async () => {
    try {
      const res = await api.faces.getProfiles();
      if (res.success) {
        setExistingProfiles(res.profiles || []);
      }
    } catch (err) {
      console.error('Failed to load face profiles:', err);
    }
  };

  useEffect(() => {
    fetchExistingProfiles();
  }, []);

  useEffect(() => {
    if (socket) {
      const handleIndexUpdate = () => fetchExistingProfiles();
      socket.on('FACE_INDEX_UPDATED', handleIndexUpdate);
      return () => {
        socket.off('FACE_INDEX_UPDATED', handleIndexUpdate);
      };
    }
  }, [socket]);

  const handleScanFolder = async () => {
    setScanning(true);
    setStatusMsg(null);
    try {
      const res = await api.faces.scanFolder(folderPath);
      if (res.success) {
        setScanResult(res);
        setStatusMsg({
          type: 'success',
          text: `Scan complete: Found ${res.totalImages} images across ${res.peopleCount} people.`,
        });
      }
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err.message || 'Failed to scan gallery folder.',
      });
    } finally {
      setScanning(false);
    }
  };

  const handleBuildIndex = async () => {
    if (!scanResult || !scanResult.images || scanResult.images.length === 0) return;

    const unindexed = scanResult.images.filter((img) => !img.isIndexed);
    if (unindexed.length === 0) {
      setStatusMsg({
        type: 'info',
        text: 'All scanned images are already indexed in the biometric database.',
      });
      return;
    }

    setIndexing(true);
    setProgress({ current: 0, total: unindexed.length, currentName: '' });

    const batchToSync = [];

    try {
      for (let i = 0; i < unindexed.length; i++) {
        const item = unindexed[i];
        setProgress({
          current: i + 1,
          total: unindexed.length,
          currentName: `${item.inferredName} (${item.fileName})`,
        });

        // Load image into HTML Image object with auth header for face-api
        const img = await loadAuthImageElement(item.streamUrl);

        try {
          const detection = await faceapi
            .detectSingleFace(img, new faceapi.TinyFaceDetectorOptions())
            .withFaceLandmarks()
            .withFaceDescriptor();

          if (detection && detection.descriptor) {
            batchToSync.push({
              name: item.inferredName,
              descriptor: Array.from(detection.descriptor),
              sourcePath: item.relPath,
              checksum: item.checksum,
              photoUrl: item.streamUrl,
            });
          }
        } catch (faceErr) {
          console.warn(`Face detection skipped for ${item.fileName}:`, faceErr);
        }
      }

      if (batchToSync.length > 0) {
        const syncRes = await api.faces.syncBatch(batchToSync);
        if (syncRes.success) {
          setStatusMsg({
            type: 'success',
            text: `✅ Face Index Updated! Successfully indexed ${syncRes.addedCount} new face profiles (${syncRes.skippedCount} duplicates skipped).`,
          });
          fetchExistingProfiles();
          handleScanFolder(); // Re-scan to update indexed flags
        }
      } else {
        setStatusMsg({
          type: 'warning',
          text: 'No clear faces could be extracted from the unindexed photos.',
        });
      }
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err.message || 'Error occurred during neural descriptor extraction.',
      });
    } finally {
      setIndexing(false);
    }
  };

  const handleRebuildIndex = async () => {
    try {
      const res = await api.faces.rebuildIndex();
      if (res.success) {
        setStatusMsg({
          type: 'success',
          text: 'Vector search cache refreshed and rebuilt on server.',
        });
        fetchExistingProfiles();
      }
    } catch {
      alert('Failed to rebuild index.');
    }
  };

  const handleDeleteProfile = async (id, name) => {
    if (!window.confirm(`Delete face profile embedding for "${name}"?`)) return;
    try {
      await api.faces.deleteProfile(id);
      fetchExistingProfiles();
    } catch {
      alert('Failed to delete profile.');
    }
  };

  return (
    <div className="gallery-sync-page">
      {/* Header */}
      <div className="page-header-row">
        <div>
          <h2>📁 Registered Face Database & Gallery Sync</h2>
          <p className="subtitle">
            Synchronize authorized member photos from local directories into searchable 128D neural vectors
          </p>
        </div>

        <div className="header-actions">
          <button className="btn btn-secondary btn-sm" onClick={handleRebuildIndex}>
            <RefreshCw size={14} /> Rebuild Index
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className={`alert-banner ${statusMsg.type === 'success' ? 'success' : statusMsg.type === 'error' ? 'danger' : 'info'}`}>
          {statusMsg.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Sync Control Card */}
      <div className="card sync-control-card">
        <div className="sync-input-row">
          <div className="input-group-flex">
            <label>Local Photo Directory / Gallery Path</label>
            <div className="input-with-icon">
              <FolderSync size={18} className="field-icon" />
              <input
                type="text"
                className="input-field"
                placeholder="e.g. C:/HomeSecurity/FamilyPhotos/ or ./data/gallery"
                value={folderPath}
                onChange={(e) => setFolderPath(e.target.value)}
              />
            </div>
            <span className="input-subtext">
              Leave blank to use default application gallery: <code>./data/gallery</code>
            </span>
          </div>

          <button
            className="btn btn-primary sync-scan-btn"
            onClick={handleScanFolder}
            disabled={scanning || indexing}
          >
            {scanning ? (
              <RefreshCw size={16} className="rotating" />
            ) : (
              <Search size={16} />
            )}
            {scanning ? 'Scanning Files...' : 'Scan Folder'}
          </button>
        </div>

        {/* Scan Summary Banner */}
        {scanResult && (
          <div className="scan-metrics-box">
            <div className="metrics-summary-header">
              <Sparkles size={18} className="text-secondary" />
              <h4>Scan Results for: {scanResult.folderPath}</h4>
            </div>

            <div className="metrics-pills-row">
              <div className="metric-pill">
                <FileImage size={16} />
                <span>
                  <strong>{scanResult.totalImages}</strong> Images Found
                </span>
              </div>

              <div className="metric-pill">
                <Layers size={16} />
                <span>
                  <strong>{scanResult.peopleCount}</strong> Detected People
                </span>
              </div>

              <div className="metric-pill">
                <CheckCircle2 size={16} className="text-success" />
                <span>
                  <strong>{scanResult.indexedCount}</strong> Already Indexed
                </span>
              </div>

              <div className="metric-pill">
                <Cpu size={16} className="text-warning" />
                <span>
                  <strong>{scanResult.unindexedCount}</strong> Ready to Index
                </span>
              </div>
            </div>

            <div className="scan-actions-row">
              <button
                className="btn btn-primary"
                onClick={handleBuildIndex}
                disabled={indexing || scanResult.unindexedCount === 0}
              >
                <Cpu size={16} />
                {scanResult.unindexedCount === 0 ? 'Index Up to Date' : `Build Face Index (${scanResult.unindexedCount} new)`}
              </button>
            </div>
          </div>
        )}

        {/* Extraction Progress Bar */}
        {indexing && (
          <div className="indexing-progress-card">
            <div className="progress-top-row">
              <span>Extracting 128D Neural Embeddings...</span>
              <span>
                {progress.current} / {progress.total}
              </span>
            </div>
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{ width: `${(progress.current / progress.total) * 100}%` }}
              ></div>
            </div>
            <span className="progress-item-name">{progress.currentName}</span>
          </div>
        )}
      </div>

      {/* Active Indexed Profiles */}
      <div className="card active-profiles-card">
        <div className="card-header-flex">
          <div className="brand-header-flex">
            <Database size={20} className="text-primary" />
            <div>
              <h3>Active Biometric Face Index</h3>
              <p className="subtitle">
                {existingProfiles.length} face embeddings ready for instant real-time camera matching
              </p>
            </div>
          </div>
        </div>

        <div className="profiles-table-container">
          {existingProfiles.length === 0 ? (
            <div className="empty-state-box">
              <Database size={36} className="text-muted" />
              <p>No face profiles indexed yet. Scan a photo directory above or register a face via webcam.</p>
            </div>
          ) : (
            <div className="profiles-chips-grid">
              {existingProfiles.map((p) => (
                <div className="face-profile-chip-card" key={p.id}>
                  <div className="chip-avatar">
                    {p.sourceImage ? (
                      <AuthImage src={p.sourceImage} alt={p.personName} />
                    ) : (
                      <span>{(p.personName || 'P')[0].toUpperCase()}</span>
                    )}
                  </div>

                  <div className="chip-info">
                    <span className="chip-name">{p.personName}</span>
                    <span className="chip-category">{p.category || 'Family'}</span>
                    <span className="chip-source" title={p.sourcePath}>
                      {p.sourcePath || 'Manual Capture'}
                    </span>
                  </div>

                  <button
                    className="btn-icon delete-chip-btn"
                    title="Delete embedding"
                    onClick={() => handleDeleteProfile(p.id, p.personName)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
