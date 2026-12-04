import { X, Download, Camera, CheckCircle2, AlertTriangle, Film } from 'lucide-react';
import { AuthImage, AuthVideo } from './AuthMedia';
import { downloadAuthMedia } from '../utils/media';

export default function EvidenceModal({ event, onClose }) {
  if (!event) return null;

  const handleDownload = () => {
    if (!event.screenshotPath) return;
    downloadAuthMedia(event.screenshotPath, `evidence_${event.eventType}_${event.id}.jpg`).catch((err) => {
      console.error('Failed to download evidence:', err);
    });
  };

  const isStranger = event.eventType === 'STRANGER_DETECTED';
  const displayTime = event.detectedAt ? new Date(event.detectedAt).toLocaleString() : 'N/A';

  return (
    <div className="modal-backdrop">
      <div className="modal-dialog evidence-modal-card">
        <div className="modal-header">
          <div className="brand-header-flex">
            <div className={`event-icon-chip ${isStranger ? 'danger' : 'success'}`}>
              {isStranger ? <AlertTriangle size={20} /> : <CheckCircle2 size={20} />}
            </div>
            <div>
              <h3>Security Event Evidence</h3>
              <p className="subtitle">ID: {event.id}</p>
            </div>
          </div>
          <button className="btn-icon close-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          <div className="evidence-media-container">
            {event.screenshotPath ? (
              <AuthImage
                src={event.screenshotPath}
                alt="Event Evidence"
                className="evidence-main-img"
              />
            ) : (
              <div className="no-media-box">
                <Camera size={48} />
                <span>No screenshot frame available for this event</span>
              </div>
            )}

            {event.videoPath && (
              <div className="evidence-video-wrapper">
                <h4>
                  <Film size={16} /> 15-Second Event Video Buffer
                </h4>
                <AuthVideo controls className="evidence-video-player" src={event.videoPath} />
              </div>
            )}
          </div>

          <div className="evidence-details-grid">
            <div className="detail-item">
              <span className="detail-label">Event Type</span>
              <span className={`detail-value ${isStranger ? 'text-danger' : 'text-success'}`}>
                {event.eventType.replace(/_/g, ' ')}
              </span>
            </div>

            <div className="detail-item">
              <span className="detail-label">Person / Subject</span>
              <span className="detail-value">{event.matchedPersonName || 'Unknown Person'}</span>
            </div>

            <div className="detail-item">
              <span className="detail-label">Camera Location</span>
              <span className="detail-value">{event.cameraName || 'Main Entrance'}</span>
            </div>

            <div className="detail-item">
              <span className="detail-label">Timestamp</span>
              <span className="detail-value">{displayTime}</span>
            </div>

            <div className="detail-item">
              <span className="detail-label">Confidence Score</span>
              <span className="detail-value">
                {event.confidence ? `${Math.round(event.confidence * 100)}%` : 'N/A'}
              </span>
            </div>

            {event.metadata && (
              <div className="detail-item full-width">
                <span className="detail-label">Metadata & Notes</span>
                <span className="detail-value text-muted">
                  {JSON.stringify(event.metadata)}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
          {event.screenshotPath && (
            <button className="btn btn-primary" onClick={handleDownload}>
              <Download size={16} /> Download Evidence
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
