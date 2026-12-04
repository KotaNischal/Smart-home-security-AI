import { useEffect, useState, useCallback } from 'react';
import { api } from '../utils/api';
import { AuthImage } from './AuthMedia';
import FaceCaptureInput from './FaceCaptureInput';
import {
  ArrowLeft,
  Clock,
  MapPin,
  Shield,
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  Eye,
  CheckCircle2,
  Filter,
  Camera,
  X,
} from 'lucide-react';

export default function MemberProfile({ memberId, onBack }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [eventTypeFilter, setEventTypeFilter] = useState('ALL');
  const [showEnrollModal, setShowEnrollModal] = useState(false);
  const [faceCapture, setFaceCapture] = useState(null);
  const [enrolling, setEnrolling] = useState(false);
  const [enrollError, setEnrollError] = useState('');

  const fetchMember = useCallback(async () => {
    if (!memberId) return;
    try {
      const res = await api.members.getById(memberId);
      if (res.success) {
        setData(res);
      }
    } catch (err) {
      console.error('Failed to load member profile:', err);
    } finally {
      setLoading(false);
    }
  }, [memberId]);

  useEffect(() => {
    fetchMember();
  }, [fetchMember]);

  if (loading) {
    return (
      <div className="loading-state-container">
        <div className="spinner-large"></div>
        <p>Loading member profile & activity timeline...</p>
      </div>
    );
  }

  const member = data?.member;
  const recentActivity = data?.recentActivity || [];

  if (!member) {
    return (
      <div className="empty-state-box">
        <h3>Member Not Found</h3>
        <button className="btn btn-secondary" onClick={onBack}>
          <ArrowLeft size={16} /> Back to Members
        </button>
      </div>
    );
  }

  const isInside = member.status === 'INSIDE';

  const handleEnrollFace = async () => {
    if (!faceCapture?.descriptor) return;
    setEnrolling(true);
    setEnrollError('');
    try {
      const category =
        member.role === 'Family Member' || member.role === 'Owner'
          ? 'family'
          : member.role === 'Resident'
          ? 'friends'
          : 'neighbors';
      await api.faces.registerDescriptor({
        memberId: member.id,
        personName: member.name,
        category,
        descriptor: faceCapture.descriptor,
        sourceImage: faceCapture.previewDataUrl || '',
      });
      setShowEnrollModal(false);
      setFaceCapture(null);
      fetchMember();
    } catch (err) {
      setEnrollError(err.message || 'Failed to register face embedding.');
    } finally {
      setEnrolling(false);
    }
  };

  const filteredActivity = recentActivity.filter((act) => {
    if (eventTypeFilter !== 'ALL' && act.eventType !== eventTypeFilter) return false;
    return true;
  });

  return (
    <div className="member-profile-layout">
      {/* Top Breadcrumb */}
      <button className="btn-link back-link" onClick={onBack}>
        <ArrowLeft size={16} /> Back to Members Directory
      </button>

      {/* Member Hero Card */}
      <div className="card member-profile-hero">
        <div className="hero-avatar-section">
          <div className={`hero-avatar ${isInside ? 'border-inside' : 'border-outside'}`}>
            {member.profilePhoto ? (
              <AuthImage src={member.profilePhoto} alt={member.name} />
            ) : (
              <span>{(member.name || 'M')[0].toUpperCase()}</span>
            )}
          </div>

          <div className="hero-status-pill">
            <span className={`status-badge-lg ${isInside ? 'inside' : 'outside'}`}>
              <span className="dot"></span> {member.status}
            </span>
          </div>
        </div>

        <div className="hero-details-section">
          <div className="hero-name-row">
            <h2>{member.name}</h2>
            <span className="member-role-tag">{member.role}</span>
          </div>

          <div className="hero-meta-grid">
            <div className="hero-meta-cell">
              <Clock size={16} />
              <div>
                <span className="meta-label">Last Seen</span>
                <span className="meta-val">
                  {new Date(member.lastSeen || Date.now()).toLocaleTimeString()} (
                  {new Date(member.lastSeen || Date.now()).toLocaleDateString()})
                </span>
              </div>
            </div>

            <div className="hero-meta-cell">
              <MapPin size={16} />
              <div>
                <span className="meta-label">Last Known Location</span>
                <span className="meta-val">{member.lastLocation || 'Main Entrance'}</span>
              </div>
            </div>

            <div className="hero-meta-cell">
              <Shield size={16} />
              <div>
                <span className="meta-label">Face Recognition</span>
                <span className="meta-val">{member.faceCount || 0} Registered Vector Embeddings</span>
              </div>
            </div>
          </div>

          <div className="profile-enroll-row">
            <button
              className="btn btn-primary btn-sm"
              onClick={() => {
                setEnrollError('');
                setFaceCapture(null);
                setShowEnrollModal(true);
              }}
            >
              <Camera size={14} /> Enroll Face Vector
            </button>
          </div>
        </div>
      </div>

      {/* Activity Timeline Section */}
      <div className="card activity-timeline-card">
        <div className="card-header-flex">
          <div className="brand-header-flex">
            <Activity size={20} className="text-primary" />
            <div>
              <h3>Chronological Activity Timeline</h3>
              <p className="subtitle">Entry, exit, and camera detection history for {member.name}</p>
            </div>
          </div>

          <div className="timeline-filters">
            <Filter size={14} className="text-muted" />
            <select
              className="select-field select-sm"
              value={eventTypeFilter}
              onChange={(e) => setEventTypeFilter(e.target.value)}
            >
              <option value="ALL">All Event Types</option>
              <option value="ENTERED">Entered Home</option>
              <option value="EXITED">Exited Home</option>
              <option value="DETECTED">Detected by Camera</option>
            </select>
          </div>
        </div>

        <div className="timeline-feed-wrapper">
          {filteredActivity.length === 0 ? (
            <div className="empty-state-box">
              <CheckCircle2 size={32} className="text-muted" />
              <p>No activity records logged matching the selected filter.</p>
            </div>
          ) : (
            <div className="timeline-tree">
              {filteredActivity.map((act) => {
                const isEnter = act.eventType === 'ENTERED';
                const isExit = act.eventType === 'EXITED';

                return (
                  <div className="timeline-tree-node" key={act.id}>
                    <div
                      className={`node-icon-dot ${
                        isEnter ? 'dot-enter' : isExit ? 'dot-exit' : 'dot-detect'
                      }`}
                    >
                      {isEnter ? (
                        <ArrowDownLeft size={14} />
                      ) : isExit ? (
                        <ArrowUpRight size={14} />
                      ) : (
                        <Eye size={14} />
                      )}
                    </div>

                    <div className="node-content-card">
                      <div className="node-top-row">
                        <span className="node-action">
                          {isEnter
                            ? 'Entered Home'
                            : isExit
                            ? 'Exited Home'
                            : 'Detected by Camera'}
                        </span>
                        <span className="node-time">
                          {new Date(act.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}{' '}
                          · {new Date(act.timestamp).toLocaleDateString()}
                        </span>
                      </div>

                      <div className="node-location-row">
                        <MapPin size={13} />
                        <span>{act.location || 'Entrance Camera'}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {showEnrollModal && (
        <div className="modal-backdrop">
          <div className="modal-dialog">
            <div className="modal-header">
              <div className="brand-header-flex">
                <Camera size={20} className="text-primary" />
                <h3>Enroll Face Vector — {member.name}</h3>
              </div>
              <button className="btn-icon close-btn" onClick={() => setShowEnrollModal(false)}>
                <X size={20} />
              </button>
            </div>

            <div className="modal-body">
              {enrollError && <div className="alert-banner">{enrollError}</div>}
              <FaceCaptureInput
                value={faceCapture}
                onChange={setFaceCapture}
                label="Capture or Upload Face Photo"
                hint="Extracts a 128-d face embedding and links it directly to this member."
              />
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowEnrollModal(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!faceCapture?.descriptor || enrolling}
                onClick={handleEnrollFace}
              >
                {enrolling ? 'Saving Embedding...' : 'Save Face Embedding'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
