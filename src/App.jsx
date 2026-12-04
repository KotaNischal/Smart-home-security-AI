import { useState } from 'react';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { useAuth } from './context/useAuth';
import { useSocket } from './context/useSocket';
import Navbar from './components/Navbar';
import AuthPage from './components/AuthPage';
import Dashboard from './components/Dashboard';
import LiveDetect from './components/LiveDetect';
import MembersList from './components/MembersList';
import MemberProfile from './components/MemberProfile';
import GallerySync from './components/GallerySync';
import SecurityEvents from './components/SecurityEvents';
import SettingsPage from './components/SettingsPage';
import StrangerAlertModal from './components/StrangerAlertModal';
import MatchedPersonModal from './components/MatchedPersonModal';
import EvidenceModal from './components/EvidenceModal';
import './index.css';

function MainApp() {
  const { isAuthenticated, loading } = useAuth();
  const {
    activeStrangerAlert,
    dismissStrangerAlert,
    activeMatchedPerson,
    dismissMatchedPerson,
    realtimeToast,
    setRealtimeToast,
  } = useSocket();

  const [page, setPage] = useState('dashboard');
  const [selectedMemberId, setSelectedMemberId] = useState(null);
  const [viewingEvidenceEvent, setViewingEvidenceEvent] = useState(null);

  if (loading) {
    return (
      <div className="full-screen-loader">
        <div className="spinner-large"></div>
        <p>Initializing FaceGuard AI Security Environment...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <AuthPage />;
  }

  const navigateTo = (targetPage, param = null) => {
    if (targetPage === 'member-profile') {
      setSelectedMemberId(param);
      setPage('member-profile');
    } else {
      setPage(targetPage);
    }
  };

  return (
    <div className="app-container">
      <Navbar setPage={setPage} activePage={page} />

      <main className="main-content">
        {page === 'dashboard' && (
          <Dashboard onNavigate={navigateTo} onViewEvidence={setViewingEvidenceEvent} />
        )}
        {page === 'detect' && (
          <LiveDetect />
        )}
        {page === 'members' && <MembersList onNavigate={navigateTo} />}
        {page === 'member-profile' && (
          <MemberProfile
            memberId={selectedMemberId}
            onBack={() => setPage('members')}
            onNavigate={navigateTo}
          />
        )}
        {page === 'events' && <SecurityEvents onViewEvidence={setViewingEvidenceEvent} />}
        {page === 'gallery' && <GallerySync />}
        {page === 'settings' && <SettingsPage />}
      </main>

      {/* Global Real-time Stranger Alert Modal */}
      {activeStrangerAlert && (
        <StrangerAlertModal
          alert={activeStrangerAlert}
          onClose={dismissStrangerAlert}
          onViewEvidence={(evt) => {
            setViewingEvidenceEvent(evt);
            setPage('events');
          }}
        />
      )}

      {/* Global Matched Person Popup */}
      {activeMatchedPerson && (
        <MatchedPersonModal
          match={activeMatchedPerson}
          onClose={dismissMatchedPerson}
          onNavigate={navigateTo}
        />
      )}

      {/* Evidence Modal */}
      {viewingEvidenceEvent && (
        <EvidenceModal
          event={viewingEvidenceEvent}
          onClose={() => setViewingEvidenceEvent(null)}
        />
      )}

      {/* Real-time Toast Banner */}
      {realtimeToast && (
        <div
          className={`floating-toast toast-${realtimeToast.type}`}
          onClick={() => setRealtimeToast(null)}
        >
          <div className="toast-content">
            <strong>{realtimeToast.title}</strong>
            <p>{realtimeToast.message}</p>
            <span className="toast-time">{realtimeToast.timestamp}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <MainApp />
      </SocketProvider>
    </AuthProvider>
  );
}
