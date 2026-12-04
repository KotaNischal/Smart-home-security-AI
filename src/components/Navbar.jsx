import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/useAuth';
import { useSocket } from '../context/useSocket';
import { api } from '../utils/api';
import {
  LayoutDashboard,
  Camera,
  Users,
  ShieldAlert,
  FolderSync,
  Settings,
  Bell,
  LogOut,
  Radio,
} from 'lucide-react';

export default function Navbar({ setPage, activePage }) {
  const { user, home, logout } = useAuth();
  const { connected, socket } = useSocket();
  const [alerts, setAlerts] = useState([]);
  const [showAlertMenu, setShowAlertMenu] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);

  const fetchAlerts = useCallback(async () => {
    try {
      const res = await api.security.getAlerts();
      if (res.success) {
        setAlerts(res.notifications || []);
      }
    } catch (err) {
      console.warn('Failed to load alert notifications:', err);
    }
  }, []);

  useEffect(() => {
    const handleFetch = () => {
      fetchAlerts();
    };

    handleFetch();

    if (socket) {
      socket.on('STRANGER_ALERT', handleFetch);
      socket.on('NEW_SECURITY_EVENT', handleFetch);
      return () => {
        socket.off('STRANGER_ALERT', handleFetch);
        socket.off('NEW_SECURITY_EVENT', handleFetch);
      };
    }
  }, [socket, fetchAlerts]);

  const handleDismissAll = async () => {
    try {
      await api.security.dismissAlerts();
      setAlerts([]);
      setShowAlertMenu(false);
    } catch (err) {
      console.error(err);
    }
  };

  const unreadAlerts = alerts.filter((a) => !a.read);

  return (
    <nav className="navbar luxury-navbar">
      {/* Brand */}
      <div className="navbar-left">
        <div className="navbar-brand" onClick={() => setPage('dashboard')}>
          <span className="brand-icon">🛡️</span>
          <span className="brand-title">
            Face<span className="brand-accent">Guard</span> <span className="brand-tag">AI</span>
          </span>
        </div>

        {home?.name && <span className="navbar-home-badge">{home.name}</span>}
      </div>

      {/* Nav Links */}
      <div className="navbar-links">
        <button
          className={`nav-btn ${activePage === 'dashboard' ? 'active' : ''}`}
          onClick={() => setPage('dashboard')}
        >
          <LayoutDashboard size={16} />
          <span>Dashboard</span>
        </button>

        <button
          className={`nav-btn ${activePage === 'detect' ? 'active' : ''}`}
          onClick={() => setPage('detect')}
        >
          <Camera size={16} />
          <span>Live Monitor</span>
        </button>

        <button
          className={`nav-btn ${activePage === 'members' || activePage === 'member-profile' ? 'active' : ''}`}
          onClick={() => setPage('members')}
        >
          <Users size={16} />
          <span>Members</span>
        </button>

        <button
          className={`nav-btn ${activePage === 'events' ? 'active' : ''}`}
          onClick={() => setPage('events')}
        >
          <ShieldAlert size={16} />
          <span>Security Events</span>
        </button>

        <button
          className={`nav-btn ${activePage === 'gallery' ? 'active' : ''}`}
          onClick={() => setPage('gallery')}
        >
          <FolderSync size={16} />
          <span>Face Gallery</span>
        </button>

        <button
          className={`nav-btn ${activePage === 'settings' ? 'active' : ''}`}
          onClick={() => setPage('settings')}
        >
          <Settings size={16} />
          <span>Settings</span>
        </button>
      </div>

      {/* Right User & Alert Actions */}
      <div className="navbar-right">
        <div className={`connection-pill ${connected ? 'connected' : 'disconnected'}`}>
          <Radio size={12} className="pulse-icon" />
          <span>{connected ? 'ONLINE' : 'CONNECTING'}</span>
        </div>

        {/* Alert Bell */}
        <div className="nav-dropdown-wrapper">
          <button
            className="btn-icon alert-bell-btn"
            onClick={() => {
              setShowAlertMenu(!showAlertMenu);
              setShowUserMenu(false);
            }}
          >
            <Bell size={18} />
            {unreadAlerts.length > 0 && (
              <span className="unread-dot-badge">{unreadAlerts.length}</span>
            )}
          </button>

          {showAlertMenu && (
            <div className="nav-dropdown-menu alert-dropdown">
              <div className="dropdown-header">
                <span>Security Alerts ({unreadAlerts.length})</span>
                {unreadAlerts.length > 0 && (
                  <button className="btn-link text-xs" onClick={handleDismissAll}>
                    Dismiss All
                  </button>
                )}
              </div>

              <div className="dropdown-list">
                {alerts.length === 0 ? (
                  <div className="dropdown-empty">No active security alerts.</div>
                ) : (
                  alerts.slice(0, 8).map((a) => (
                    <div className="alert-dropdown-item" key={a.id}>
                      <div className="alert-item-header">
                        <strong>{a.title}</strong>
                        <span className="text-muted text-xs">
                          {new Date(a.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p className="alert-item-msg">{a.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile Menu */}
        <div className="nav-dropdown-wrapper">
          <button
            className="user-profile-button"
            onClick={() => {
              setShowUserMenu(!showUserMenu);
              setShowAlertMenu(false);
            }}
          >
            <div className="user-nav-avatar">
              {(user?.name || 'U')[0].toUpperCase()}
            </div>
            <span className="user-nav-name">{user?.name || 'Owner'}</span>
          </button>

          {showUserMenu && (
            <div className="nav-dropdown-menu user-dropdown">
              <div className="user-dropdown-info">
                <strong>{user?.name}</strong>
                <span className="text-muted text-xs">{user?.email}</span>
                <span className="user-role-badge">{user?.role || 'Home Owner'}</span>
              </div>

              <div className="dropdown-divider"></div>

              <button
                className="dropdown-action-btn"
                onClick={() => {
                  setShowUserMenu(false);
                  setPage('settings');
                }}
              >
                <Settings size={14} /> System Settings
              </button>

              <button className="dropdown-action-btn text-danger" onClick={logout}>
                <LogOut size={14} /> Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
