import { AlertTriangle, X, Eye, Clock, Camera } from 'lucide-react';
import { AuthImage } from './AuthMedia';

export default function StrangerAlertModal({ alert, onClose, onViewEvidence }) {
  if (!alert) return null;

  const displayTime = alert.detectedAt ? new Date(alert.detectedAt).toLocaleTimeString() : 'Recent';

  return (
    <div className="modal-backdrop">
      <div className="modal-dialog alert-modal-card">
        <div className="modal-header alert-header">
          <div className="alert-badge-pulse">
            <AlertTriangle size={24} />
          </div>
          <div>
            <h3>UNKNOWN PERSON DETECTED</h3>
            <p className="subtitle">Immediate Security Alert</p>
          </div>
          <button className="btn-icon close-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          <div className="alert-meta-grid">
            <div className="meta-item">
              <Clock size={16} />
              <span>{displayTime}</span>
            </div>
            <div className="meta-item">
              <Camera size={16} />
              <span>{alert.cameraName || 'Main Entrance'}</span>
            </div>
          </div>

          <div className="alert-screenshot-box">
            {alert.screenshotPath ? (
              <AuthImage
                src={alert.screenshotPath}
                alt="Intruder Snapshot"
                className="alert-screenshot-img"
              />
            ) : (
              <div className="no-image-placeholder">
                <Camera size={40} />
                <span>Screenshot captured & archived</span>
              </div>
            )}
          </div>
        </div>

        <div className="modal-footer">
          <button
            className="btn btn-secondary"
            onClick={onClose}
          >
            Dismiss Alert
          </button>
          <button
            className="btn btn-danger"
            onClick={() => {
              onClose();
              if (onViewEvidence) onViewEvidence(alert);
            }}
          >
            <Eye size={16} /> View Evidence
          </button>
        </div>
      </div>
    </div>
  );
}
