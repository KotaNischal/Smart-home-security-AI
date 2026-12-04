import { useEffect, useState, useCallback } from 'react';
import { api } from '../utils/api';
import { useSocket } from '../context/useSocket';
import { AuthImage } from './AuthMedia';
import {
  Users,
  ShieldAlert,
  Camera,
  ArrowUpRight,
  ArrowDownLeft,
  Clock,
  ExternalLink,
  RefreshCw,
  Eye,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';

export default function Dashboard({ onNavigate, onViewEvidence }) {
  const { socket } = useSocket();
  const [statusData, setStatusData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await api.security.getHomeStatus();
      if (res.success) {
        setStatusData(res);
      }
    } catch (err) {
      console.error('Failed to load dashboard status:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();

    if (socket) {
      const handleUpdate = () => fetchStatus();
      socket.on('DASHBOARD_UPDATE', handleUpdate);
      socket.on('MEMBER_STATUS_CHANGED', handleUpdate);
      socket.on('STRANGER_ALERT', handleUpdate);
      socket.on('NEW_SECURITY_EVENT', handleUpdate);

      return () => {
        socket.off('DASHBOARD_UPDATE', handleUpdate);
        socket.off('MEMBER_STATUS_CHANGED', handleUpdate);
        socket.off('STRANGER_ALERT', handleUpdate);
        socket.off('NEW_SECURITY_EVENT', handleUpdate);
      };
    }
  }, [socket, fetchStatus]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchStatus();
  };

  if (loading) {
    return (
      <div className="loading-state-container">
        <div className="spinner-large"></div>
        <p>Loading security status & activity...</p>
      </div>
    );
  }

  const stats = statusData?.stats || {
    totalMembers: 0,
    insideCount: 0,
    outsideCount: 0,
    alertsCount: 0,
    camerasOnline: '0/0',
  };

  const insideMembers = statusData?.membersInside || [];
  const outsideMembers = statusData?.membersOutside || [];
  const recentEvents = statusData?.recentEvents || [];

  return (
    <div className="dashboard-layout">
      {/* Top Banner & KPI Stat Cards */}
      <div className="dashboard-header-row">
        <div>
          <h2>Security & Presence Overview</h2>
          <p className="subtitle">Real-time status of residence members and perimeter security</p>
        </div>
        <div className="header-actions">
          <button
            className={`btn btn-secondary btn-sm ${refreshing ? 'rotating' : ''}`}
            onClick={handleRefresh}
          >
            <RefreshCw size={14} /> Refresh
          </button>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => onNavigate('detect')}
          >
            <Camera size={14} /> Open Live Feed
          </button>
        </div>
      </div>

      <div className="stats-kpi-grid">
        <div className="kpi-card highlight-green">
          <div className="kpi-icon-box green">
            <Users size={22} />
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Members Inside</span>
            <span className="kpi-number">{stats.insideCount}</span>
            <span className="kpi-subtext">of {stats.totalMembers} total members</span>
          </div>
        </div>

        <div className="kpi-card highlight-red">
          <div className="kpi-icon-box red">
            <Users size={22} />
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Members Outside</span>
            <span className="kpi-number">{stats.outsideCount}</span>
            <span className="kpi-subtext">Currently away</span>
          </div>
        </div>

        <div className={`kpi-card ${stats.alertsCount > 0 ? 'highlight-alert pulse-card' : ''}`}>
          <div className="kpi-icon-box yellow">
            <ShieldAlert size={22} />
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Unknown Alerts</span>
            <span className="kpi-number">{stats.alertsCount}</span>
            <span className="kpi-subtext">
              {stats.alertsCount === 0 ? 'Perimeter Secure' : 'Needs Review'}
            </span>
          </div>
        </div>

        <div className="kpi-card highlight-blue">
          <div className="kpi-icon-box blue">
            <Camera size={22} />
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Cameras Online</span>
            <span className="kpi-number">{stats.camerasOnline}</span>
            <span className="kpi-subtext">All streams operational</span>
          </div>
        </div>
      </div>

      {/* Main Grid: Who's Inside / Who's Outside & Recent Events */}
      <div className="dashboard-content-grid">
        {/* Left Column: Presence Tracker */}
        <div className="card dashboard-card">
          <div className="card-header-flex">
            <h3>🏠 Current Home Presence</h3>
            <button className="btn-link" onClick={() => onNavigate('members')}>
              Manage Members <ExternalLink size={14} />
            </button>
          </div>

          <div className="presence-sections">
            {/* Inside Members */}
            <div className="presence-group">
              <div className="presence-group-title text-success">
                <span className="status-dot green"></span>
                <span>Inside Home ({insideMembers.length})</span>
              </div>

              {insideMembers.length === 0 ? (
                <div className="empty-mini-box">No registered members currently inside.</div>
              ) : (
                <div className="member-presence-list">
                  {insideMembers.map((m) => (
                    <div
                      className="member-presence-row"
                      key={m.id}
                      onClick={() => onNavigate('member-profile', m.id)}
                    >
                      <div className="member-presence-avatar green-border">
                        {m.profilePhoto ? (
                          <AuthImage src={m.profilePhoto} alt={m.name} />
                        ) : (
                          <span>{(m.name || 'M')[0].toUpperCase()}</span>
                        )}
                      </div>
                      <div className="member-presence-meta">
                        <span className="member-name">{m.name}</span>
                        <span className="member-role">{m.role}</span>
                      </div>
                      <div className="member-presence-time">
                        <Clock size={12} />
                        <span>{new Date(m.lastSeen || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Outside Members */}
            <div className="presence-group">
              <div className="presence-group-title text-danger">
                <span className="status-dot red"></span>
                <span>Outside Home ({outsideMembers.length})</span>
              </div>

              {outsideMembers.length === 0 ? (
                <div className="empty-mini-box">All registered members are inside.</div>
              ) : (
                <div className="member-presence-list">
                  {outsideMembers.map((m) => (
                    <div
                      className="member-presence-row"
                      key={m.id}
                      onClick={() => onNavigate('member-profile', m.id)}
                    >
                      <div className="member-presence-avatar red-border">
                        {m.profilePhoto ? (
                          <AuthImage src={m.profilePhoto} alt={m.name} />
                        ) : (
                          <span>{(m.name || 'M')[0].toUpperCase()}</span>
                        )}
                      </div>
                      <div className="member-presence-meta">
                        <span className="member-name">{m.name}</span>
                        <span className="member-role">{m.role}</span>
                      </div>
                      <div className="member-presence-time">
                        <Clock size={12} />
                        <span>{new Date(m.lastSeen || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Recent Activity Feed */}
        <div className="card dashboard-card">
          <div className="card-header-flex">
            <h3>🚨 Recent Security Events</h3>
            <button className="btn-link" onClick={() => onNavigate('events')}>
              View Full History <ExternalLink size={14} />
            </button>
          </div>

          <div className="recent-events-feed">
            {recentEvents.length === 0 ? (
              <div className="empty-state-box">
                <CheckCircle2 size={32} className="text-success" />
                <p>No recent security incidents. Everything calm.</p>
              </div>
            ) : (
              recentEvents.map((evt) => {
                const isStranger = evt.eventType === 'STRANGER_DETECTED';
                const isEntry = evt.eventType === 'MEMBER_ENTERED';
                const isExit = evt.eventType === 'MEMBER_EXITED';

                return (
                  <div
                    className={`event-feed-card ${isStranger ? 'event-stranger' : ''}`}
                    key={evt.id}
                  >
                    <div
                      className={`event-feed-badge ${
                        isStranger ? 'danger' : isEntry ? 'success' : isExit ? 'warning' : 'info'
                      }`}
                    >
                      {isStranger ? (
                        <AlertTriangle size={18} />
                      ) : isEntry ? (
                        <ArrowDownLeft size={18} />
                      ) : (
                        <ArrowUpRight size={18} />
                      )}
                    </div>

                    <div className="event-feed-info">
                      <div className="event-feed-top">
                        <span className="event-title">
                          {isStranger
                            ? '🚨 Unknown Person'
                            : isEntry
                            ? `🟢 ${evt.matchedPersonName || 'Member'} Entered`
                            : isExit
                            ? `🔴 ${evt.matchedPersonName || 'Member'} Exited`
                            : evt.eventType.replace(/_/g, ' ')}
                        </span>
                        <span className="event-time">
                          {new Date(evt.detectedAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>

                      <div className="event-feed-bottom">
                        <span className="event-camera">{evt.cameraName || 'Main Entrance'}</span>
                        {evt.confidence > 0 && !isStranger && (
                          <span className="event-conf">{Math.round(evt.confidence * 100)}% match</span>
                        )}
                      </div>
                    </div>

                    {evt.screenshotPath && (
                      <button
                        className="btn btn-secondary btn-icon-sm"
                        title="View Screenshot Evidence"
                        onClick={() => onViewEvidence(evt)}
                      >
                        <Eye size={16} />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
