import { useEffect, useState } from 'react';
import { api } from '../utils/api';
import { useSocket } from '../context/useSocket';
import { AuthImage } from './AuthMedia';
import FaceCaptureInput from './FaceCaptureInput';
import {
  Users,
  UserPlus,
  Clock,
  MapPin,
  Trash2,
  FolderSync,
  X,
  Shield,
  Activity,
  ArrowRightLeft,
} from 'lucide-react';

export default function MembersList({ onNavigate }) {
  const { socket } = useSocket();
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newMember, setNewMember] = useState({
    name: '',
    role: 'Family Member',
    status: 'INSIDE',
    profilePhoto: '',
  });
  const [faceCapture, setFaceCapture] = useState(null);
  const [adding, setAdding] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchMembers = async () => {
    try {
      const res = await api.members.getAll();
      if (res.success) {
        setMembers(res.members || []);
      }
    } catch (err) {
      console.error('Failed to load members:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMembers();

    if (socket) {
      const handleUpdate = () => fetchMembers();
      socket.on('MEMBER_CREATED', handleUpdate);
      socket.on('MEMBER_UPDATED', handleUpdate);
      socket.on('MEMBER_DELETED', handleUpdate);
      socket.on('MEMBER_STATUS_CHANGED', handleUpdate);

      return () => {
        socket.off('MEMBER_CREATED', handleUpdate);
        socket.off('MEMBER_UPDATED', handleUpdate);
        socket.off('MEMBER_DELETED', handleUpdate);
        socket.off('MEMBER_STATUS_CHANGED', handleUpdate);
      };
    }
  }, [socket]);

  const handleAddMember = async (e) => {
    e.preventDefault();
    if (!newMember.name.trim()) return;

    setAdding(true);
    setErrorMsg('');
    try {
      const payload = {
        ...newMember,
        profilePhoto: faceCapture?.previewDataUrl || newMember.profilePhoto || '',
      };
      const res = await api.members.create(payload);
      if (res.success) {
        if (faceCapture?.descriptor) {
          const category =
            newMember.role === 'Family Member' || newMember.role === 'Owner'
              ? 'family'
              : newMember.role === 'Resident'
              ? 'friends'
              : 'neighbors';
          await api.faces.registerDescriptor({
            memberId: res.member.id,
            personName: res.member.name,
            category,
            descriptor: faceCapture.descriptor,
            sourceImage: faceCapture.previewDataUrl || '',
          });
        }
        setShowAddModal(false);
        setNewMember({ name: '', role: 'Family Member', status: 'INSIDE', profilePhoto: '' });
        setFaceCapture(null);
        fetchMembers();
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to create member.');
    } finally {
      setAdding(false);
    }
  };

  const handleToggleStatus = async (member) => {
    const nextStatus = member.status === 'INSIDE' ? 'OUTSIDE' : 'INSIDE';
    try {
      await api.members.update(member.id, {
        status: nextStatus,
        lastLocation: 'Manual Override',
      });
      fetchMembers();
    } catch {
      alert('Failed to update member status.');
    }
  };

  const handleDeleteMember = async (id, name) => {
    if (!window.confirm(`Are you sure you want to remove "${name}" and all associated face embeddings?`)) {
      return;
    }
    try {
      await api.members.delete(id);
      fetchMembers();
    } catch {
      alert('Failed to delete member.');
    }
  };

  if (loading) {
    return (
      <div className="loading-state-container">
        <div className="spinner-large"></div>
        <p>Loading registered members...</p>
      </div>
    );
  }

  return (
    <div className="members-page-layout">
      {/* Header */}
      <div className="page-header-row">
        <div>
          <h2>👥 Registered Home Members</h2>
          <p className="subtitle">
            Manage authorized household members, roles, and status tracking
          </p>
        </div>

        <div className="header-actions">
          <button className="btn btn-secondary" onClick={() => onNavigate('gallery')}>
            <FolderSync size={16} /> Sync Face Gallery
          </button>
          <button className="btn btn-primary" onClick={() => setShowAddModal(true)}>
            <UserPlus size={16} /> Add Member
          </button>
        </div>
      </div>

      {/* Member Cards Grid */}
      <div className="members-grid">
        {members.length === 0 ? (
          <div className="empty-state-box full-span">
            <Users size={48} className="text-muted" />
            <h3>No Members Registered Yet</h3>
            <p>Add family members manually or scan your local photo gallery.</p>
            <button className="btn btn-primary" onClick={() => setShowAddModal(true)}>
              <UserPlus size={16} /> Add First Member
            </button>
          </div>
        ) : (
          members.map((m) => {
            const isInside = m.status === 'INSIDE';

            return (
              <div className="card member-card" key={m.id}>
                <div className="member-card-header">
                  <div className={`member-avatar-box ${isInside ? 'border-inside' : 'border-outside'}`}>
                    {m.profilePhoto ? (
                      <AuthImage src={m.profilePhoto} alt={m.name} />
                    ) : (
                      <span>{(m.name || 'M')[0].toUpperCase()}</span>
                    )}
                  </div>

                  <div className="member-status-pill-box">
                    <button
                      className={`status-toggle-pill ${isInside ? 'inside' : 'outside'}`}
                      onClick={() => handleToggleStatus(m)}
                      title="Click to toggle status manually"
                    >
                      <span className="dot"></span>
                      <span>{m.status}</span>
                      <ArrowRightLeft size={10} className="toggle-icon" />
                    </button>
                  </div>
                </div>

                <div className="member-card-body">
                  <h3 className="member-name-heading">{m.name}</h3>
                  <span className="member-role-tag">{m.role}</span>

                  <div className="member-meta-rows">
                    <div className="meta-row">
                      <Clock size={14} />
                      <span>
                        Last seen:{' '}
                        {new Date(m.lastSeen || Date.now()).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    <div className="meta-row">
                      <MapPin size={14} />
                      <span>{m.lastLocation || 'Main Entrance'}</span>
                    </div>

                    <div className="meta-row">
                      <Shield size={14} />
                      <span>
                        {m.faceCount || 0} registered face profile{m.faceCount !== 1 ? 's' : ''}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="member-card-footer">
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => onNavigate('member-profile', m.id)}
                  >
                    <Activity size={14} /> Profile & Timeline
                  </button>

                  <button
                    className="btn btn-danger btn-icon-sm"
                    title="Delete member"
                    onClick={() => handleDeleteMember(m.id, m.name)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add Member Modal */}
      {showAddModal && (
        <div className="modal-backdrop">
          <div className="modal-dialog">
            <div className="modal-header">
              <div className="brand-header-flex">
                <UserPlus size={20} className="text-primary" />
                <h3>Add New Home Member</h3>
              </div>
              <button className="btn-icon close-btn" onClick={() => setShowAddModal(false)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAddMember}>
              <div className="modal-body">
                {errorMsg && <div className="alert-banner">{errorMsg}</div>}

                <div className="form-group-vertical">
                  <label>Full Name *</label>
                  <input
                    type="text"
                    required
                    className="input-field"
                    placeholder="e.g. Priya Reddy"
                    value={newMember.name}
                    onChange={(e) => setNewMember({ ...newMember, name: e.target.value })}
                  />
                </div>

                <div className="form-group-vertical">
                  <label>Role</label>
                  <select
                    className="select-field"
                    value={newMember.role}
                    onChange={(e) => setNewMember({ ...newMember, role: e.target.value })}
                  >
                    <option value="Owner">Owner</option>
                    <option value="Family Member">Family Member</option>
                    <option value="Resident">Resident</option>
                    <option value="Authorized Person">Authorized Person</option>
                    <option value="Guest">Guest</option>
                  </select>
                </div>

                <div className="form-group-vertical">
                  <label>Initial Presence Status</label>
                  <select
                    className="select-field"
                    value={newMember.status}
                    onChange={(e) => setNewMember({ ...newMember, status: e.target.value })}
                  >
                    <option value="INSIDE">🟢 INSIDE (Present at home)</option>
                    <option value="OUTSIDE">🔴 OUTSIDE (Away from home)</option>
                  </select>
                </div>

                <FaceCaptureInput
                  value={faceCapture}
                  onChange={setFaceCapture}
                  label="Face Vector Embedding (128-d)"
                  hint="Capture via webcam or upload a photo to enroll this member for live recognition."
                />
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setShowAddModal(false);
                    setFaceCapture(null);
                  }}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={adding}>
                  {adding ? 'Saving...' : 'Register Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
