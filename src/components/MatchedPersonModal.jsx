import { CheckCircle2, AlertCircle, X, User, Activity, ShieldCheck } from 'lucide-react';
import { AuthImage } from './AuthMedia';

export default function MatchedPersonModal({ match, onClose, onNavigate }) {
  if (!match) return null;

  const isConfirmed = match.tier === 'strong' || match.confidence >= 0.85;

  return (
    <div className="modal-backdrop">
      <div className="modal-dialog match-modal-card">
        <div className="modal-header">
          <div className="brand-header-flex">
            {isConfirmed ? (
              <div className="match-icon-badge confirmed">
                <ShieldCheck size={24} />
              </div>
            ) : (
              <div className="match-icon-badge possible">
                <AlertCircle size={24} />
              </div>
            )}
            <div>
              <h3>{isConfirmed ? 'PERSON IDENTIFIED' : 'POSSIBLE MATCH'}</h3>
              <p className="subtitle">
                {isConfirmed ? 'High-Confidence Recognition' : 'Low-Confidence Detection (Review Required)'}
              </p>
            </div>
          </div>
          <button className="btn-icon close-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          <div className="match-profile-showcase">
            <div className="match-avatar-large">
              {match.profilePhoto ? (
                <AuthImage src={match.profilePhoto} alt={match.name} className="avatar-img" />
              ) : (
                <div className="avatar-letter-box">
                  {(match.name || 'M')[0].toUpperCase()}
                </div>
              )}
            </div>

            <div className="match-details-box">
              <h2 className="match-name">{match.name}</h2>
              <div className="match-meta-pills">
                <span className={`confidence-pill ${isConfirmed ? 'high' : 'medium'}`}>
                  {Math.round(match.confidence * 100)}% Match
                </span>
                <span className="category-pill">{match.category || 'Family Member'}</span>
              </div>
            </div>
          </div>

          <div className="match-info-grid">
            <div className="info-cell">
              <span className="cell-label">Source Database</span>
              <span className="cell-value">{match.profile?.sourcePath ? 'Family Gallery' : 'Registered Profile'}</span>
            </div>
            <div className="info-cell">
              <span className="cell-label">Detected Time</span>
              <span className="cell-value">{new Date().toLocaleTimeString()}</span>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
          {match.memberId && (
            <>
              <button
                className="btn btn-primary"
                onClick={() => {
                  onClose();
                  if (onNavigate) onNavigate('member-profile', match.memberId);
                }}
              >
                <User size={16} /> View Profile
              </button>
              <button
                className="btn btn-secondary"
                onClick={() => {
                  onClose();
                  if (onNavigate) onNavigate('member-profile', match.memberId);
                }}
              >
                <Activity size={16} /> View Activity
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
