import { useEffect, useState } from 'react';
import { api } from '../utils/api';
import { useAuth } from '../context/useAuth';
import {
  Sliders,
  Camera,
  Folder,
  Save,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

export default function SettingsPage() {
  const { home } = useAuth();
  const [settings, setSettings] = useState({
    faceMatchThreshold: 0.75,
    strangerCooldownSeconds: 30,
    entryExitCooldownSeconds: 30,
    recordEventVideos: true,
    videoBufferBeforeSec: 5,
    videoBufferAfterSec: 10,
    galleryFolderPath: './data/gallery',
  });
  const [cameras, setCameras] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await api.settings.get();
        if (res.success) {
          if (res.settings) setSettings(res.settings);
          if (res.cameras) setCameras(res.cameras);
        }
      } catch (err) {
        console.error('Failed to load settings:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await api.settings.update({
        ...settings,
        cameras,
      });
      if (res.success) {
        setMsg({ type: 'success', text: '✅ Security configurations saved successfully!' });
      }
    } catch (err) {
      setMsg({ type: 'error', text: err.message || 'Failed to save settings.' });
    } finally {
      setSaving(false);
    }
  };

  const handleCameraChange = (index, field, value) => {
    const next = [...cameras];
    next[index] = { ...next[index], [field]: value };
    setCameras(next);
  };

  if (loading) {
    return (
      <div className="loading-state-container">
        <div className="spinner-large"></div>
        <p>Loading security parameters...</p>
      </div>
    );
  }

  return (
    <div className="settings-page-layout">
      <div className="page-header-row">
        <div>
          <h2>⚙️ System & AI Security Settings</h2>
          <p className="subtitle">
            Configure biometric matching thresholds, cooldown timers, and camera zones for{' '}
            {home?.name || 'Home'}
          </p>
        </div>
      </div>

      {msg && (
        <div className={`alert-banner ${msg.type === 'success' ? 'success' : 'danger'}`}>
          {msg.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{msg.text}</span>
        </div>
      )}

      <form onSubmit={handleSave}>
        {/* Biometrics & AI Thresholds */}
        <div className="card settings-card">
          <div className="settings-card-header">
            <Sliders size={20} className="text-primary" />
            <div>
              <h3>AI Face Matching & Cooldown Parameters</h3>
              <p className="subtitle">Tune sensitivity and duplicate alert suppression</p>
            </div>
          </div>

          <div className="settings-body">
            <div className="form-group-vertical">
              <div className="slider-label-row">
                <label>Biometric Match Confidence Threshold</label>
                <span className="slider-value-pill">
                  {Math.round(settings.faceMatchThreshold * 100)}% Match
                </span>
              </div>
              <input
                type="range"
                min="0.5"
                max="0.95"
                step="0.05"
                className="range-slider"
                value={settings.faceMatchThreshold}
                onChange={(e) =>
                  setSettings({ ...settings, faceMatchThreshold: parseFloat(e.target.value) })
                }
              />
              <span className="input-subtext">
                Detections below this threshold are classified as Unknown Strangers and trigger
                automatic screenshot alerts.
              </span>
            </div>

            <div className="form-group-vertical">
              <div className="slider-label-row">
                <label>Stranger Alert Debounce Cooldown</label>
                <span className="slider-value-pill">
                  {settings.strangerCooldownSeconds} seconds
                </span>
              </div>
              <input
                type="range"
                min="5"
                max="120"
                step="5"
                className="range-slider"
                value={settings.strangerCooldownSeconds}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    strangerCooldownSeconds: parseInt(e.target.value, 10),
                  })
                }
              />
              <span className="input-subtext">
                Prevents repeatedly capturing screenshots for the same unrecognized individual in
                consecutive frames.
              </span>
            </div>

            <div className="form-group-vertical">
              <div className="slider-label-row">
                <label>Member Entrance / Exit Debounce Cooldown</label>
                <span className="slider-value-pill">
                  {settings.entryExitCooldownSeconds} seconds
                </span>
              </div>
              <input
                type="range"
                min="5"
                max="120"
                step="5"
                className="range-slider"
                value={settings.entryExitCooldownSeconds}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    entryExitCooldownSeconds: parseInt(e.target.value, 10),
                  })
                }
              />
              <span className="input-subtext">
                Prevents presence status toggling back and forth when standing in front of entrance.
              </span>
            </div>

            <div className="form-group-vertical">
              <label>Default Local Photo Gallery Path</label>
              <div className="input-with-icon">
                <Folder size={18} className="field-icon" />
                <input
                  type="text"
                  className="input-field"
                  value={settings.galleryFolderPath}
                  onChange={(e) =>
                    setSettings({ ...settings, galleryFolderPath: e.target.value })
                  }
                />
              </div>
            </div>
          </div>
        </div>

        {/* Camera Zones Management */}
        <div className="card settings-card">
          <div className="settings-card-header">
            <Camera size={20} className="text-secondary" />
            <div>
              <h3>Perimeter & Entrance Camera Zones</h3>
              <p className="subtitle">Configure camera locations and state machine triggers</p>
            </div>
          </div>

          <div className="settings-body">
            {cameras.map((cam, idx) => (
              <div className="camera-config-row" key={cam.id}>
                <div className="form-group-flex">
                  <label>Camera Name</label>
                  <input
                    type="text"
                    className="input-field"
                    value={cam.name}
                    onChange={(e) => handleCameraChange(idx, 'name', e.target.value)}
                  />
                </div>

                <div className="form-group-flex">
                  <label>Location</label>
                  <input
                    type="text"
                    className="input-field"
                    value={cam.location}
                    onChange={(e) => handleCameraChange(idx, 'location', e.target.value)}
                  />
                </div>

                <div className="form-group-flex">
                  <label>Zone Type</label>
                  <select
                    className="select-field"
                    value={cam.zone}
                    onChange={(e) => handleCameraChange(idx, 'zone', e.target.value)}
                  >
                    <option value="entrance">🚪 Entrance (Triggers Entry/Exit)</option>
                    <option value="interior">🛋️ Interior Monitoring</option>
                    <option value="perimeter">🌳 Perimeter / Garden</option>
                  </select>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="settings-save-footer">
          <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
            <Save size={18} /> {saving ? 'Saving Changes...' : 'Save Security Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
