import { useEffect, useState, useCallback } from 'react';
import { api } from '../utils/api';
import { useSocket } from '../context/useSocket';
import { AuthImage } from './AuthMedia';
import {
  ShieldAlert,
  Eye,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Camera,
  RefreshCw,
} from 'lucide-react';

export default function SecurityEvents({ onViewEvidence }) {
  const { socket } = useSocket();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [members, setMembers] = useState([]);
  const [cameras, setCameras] = useState([]);

  // Filters
  const [eventTypeFilter, setEventTypeFilter] = useState('ALL');
  const [personFilter, setPersonFilter] = useState('');
  const [cameraFilter, setCameraFilter] = useState('');
  const [minConfidence, setMinConfidence] = useState('');

  const fetchEvents = useCallback(async () => {
    try {
      const [eventsRes, membersRes, settingsRes] = await Promise.all([
        api.security.getEvents({
          eventType: eventTypeFilter,
          personId: personFilter || undefined,
          cameraId: cameraFilter || undefined,
          minConfidence: minConfidence || undefined,
        }),
        api.members.getAll(),
        api.settings.get(),
      ]);

      if (eventsRes.success) setEvents(eventsRes.events || []);
      if (membersRes.success) setMembers(membersRes.members || []);
      if (settingsRes.success) setCameras(settingsRes.cameras || []);
    } catch (err) {
      console.error('Failed to load security events:', err);
    } finally {
      setLoading(false);
    }
  }, [eventTypeFilter, personFilter, cameraFilter, minConfidence]);

  useEffect(() => {
    fetchEvents();

    if (socket) {
      const handleNewEvent = () => fetchEvents();
      socket.on('NEW_SECURITY_EVENT', handleNewEvent);
      socket.on('STRANGER_ALERT', handleNewEvent);
      socket.on('MEMBER_STATUS_CHANGED', handleNewEvent);

      return () => {
        socket.off('NEW_SECURITY_EVENT', handleNewEvent);
        socket.off('STRANGER_ALERT', handleNewEvent);
        socket.off('MEMBER_STATUS_CHANGED', handleNewEvent);
      };
    }
  }, [socket, fetchEvents]);

  return (
    <div className="security-events-page">
      {/* Header */}
      <div className="page-header-row">
        <div>
          <h2>🚨 Security Event Logs & Evidence</h2>
          <p className="subtitle">
            Auditable archive of stranger alerts, member entry/exits, and camera captures
          </p>
        </div>

        <div className="header-actions">
          <button className="btn btn-secondary btn-sm" onClick={fetchEvents}>
            <RefreshCw size={14} /> Refresh Logs
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="card filter-bar-card">
        <div className="filter-grid">
          <div className="filter-field">
            <label>Event Type</label>
            <select
              className="select-field"
              value={eventTypeFilter}
              onChange={(e) => setEventTypeFilter(e.target.value)}
            >
              <option value="ALL">All Event Types</option>
              <option value="STRANGER_DETECTED">🚨 Unknown Stranger</option>
              <option value="KNOWN_MEMBER_DETECTED">👤 Known Member</option>
              <option value="MEMBER_ENTERED">🟢 Member Entered</option>
              <option value="MEMBER_EXITED">🔴 Member Exited</option>
              <option value="CAMERA_ONLINE">📹 Camera / Manual Snapshot</option>
            </select>
          </div>

          <div className="filter-field">
            <label>Subject / Person</label>
            <select
              className="select-field"
              value={personFilter}
              onChange={(e) => setPersonFilter(e.target.value)}
            >
              <option value="">All Subjects</option>
              <option value="UNKNOWN">Unrecognized Strangers Only</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-field">
            <label>Camera Location</label>
            <select
              className="select-field"
              value={cameraFilter}
              onChange={(e) => setCameraFilter(e.target.value)}
            >
              <option value="">All Cameras</option>
              {cameras.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-field">
            <label>Min Confidence</label>
            <select
              className="select-field"
              value={minConfidence}
              onChange={(e) => setMinConfidence(e.target.value)}
            >
              <option value="">Any Confidence</option>
              <option value="0.85">High (&ge; 85%)</option>
              <option value="0.70">Medium (&ge; 70%)</option>
              <option value="0.50">Low (&ge; 50%)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Events Table / Card View */}
      <div className="card events-table-card">
        {loading ? (
          <div className="loading-state-container">
            <div className="spinner-large"></div>
            <p>Loading security event history...</p>
          </div>
        ) : events.length === 0 ? (
          <div className="empty-state-box">
            <ShieldAlert size={40} className="text-muted" />
            <h3>No Security Events Found</h3>
            <p>No logged events match the selected filter criteria.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="events-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Event Type</th>
                  <th>Person / Subject</th>
                  <th>Camera Location</th>
                  <th>Match Confidence</th>
                  <th>Evidence</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {events.map((evt) => {
                  const isStranger = evt.eventType === 'STRANGER_DETECTED';
                  const isEnter = evt.eventType === 'MEMBER_ENTERED';
                  const isExit = evt.eventType === 'MEMBER_EXITED';

                  return (
                    <tr key={evt.id} className={isStranger ? 'row-stranger' : ''}>
                      <td className="timestamp-cell">
                        <span className="time-primary">
                          {new Date(evt.detectedAt).toLocaleTimeString()}
                        </span>
                        <span className="time-secondary">
                          {new Date(evt.detectedAt).toLocaleDateString()}
                        </span>
                      </td>

                      <td>
                        <span
                          className={`event-type-tag ${
                            isStranger
                              ? 'tag-danger'
                              : isEnter
                              ? 'tag-success'
                              : isExit
                              ? 'tag-warning'
                              : 'tag-info'
                          }`}
                        >
                          {isStranger ? (
                            <AlertTriangle size={12} />
                          ) : isEnter ? (
                            <ArrowDownLeft size={12} />
                          ) : isExit ? (
                            <ArrowUpRight size={12} />
                          ) : (
                            <Camera size={12} />
                          )}
                          <span>{evt.eventType.replace(/_/g, ' ')}</span>
                        </span>
                      </td>

                      <td className="subject-cell">
                        <strong>{evt.matchedPersonName || 'Unknown Person'}</strong>
                      </td>

                      <td>{evt.cameraName || 'Main Entrance'}</td>

                      <td>
                        {evt.confidence > 0 ? (
                          <span
                            className={`confidence-score ${
                              evt.confidence >= 0.85
                                ? 'high'
                                : evt.confidence >= 0.7
                                ? 'mid'
                                : 'low'
                            }`}
                          >
                            {Math.round(evt.confidence * 100)}%
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>

                      <td className="thumbnail-cell">
                        {evt.screenshotPath ? (
                          <div
                            className="evidence-thumb-wrapper"
                            onClick={() => onViewEvidence(evt)}
                          >
                            <AuthImage src={evt.screenshotPath} alt="Snapshot Thumbnail" />
                            <div className="thumb-hover-overlay">
                              <Eye size={14} />
                            </div>
                          </div>
                        ) : (
                          <span className="text-muted">No frame</span>
                        )}
                      </td>

                      <td>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => onViewEvidence(evt)}
                        >
                          <Eye size={14} /> View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
