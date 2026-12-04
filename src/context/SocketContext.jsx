import { createContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './useAuth';

export const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { isAuthenticated, home } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [activeStrangerAlert, setActiveStrangerAlert] = useState(null);
  const [activeMatchedPerson, setActiveMatchedPerson] = useState(null);
  const [realtimeToast, setRealtimeToast] = useState(null);

  useEffect(() => {
    if (!isAuthenticated || !home?.id) {
      return;
    }

    const socketUrl = window.location.origin;
    const token = localStorage.getItem('homeguard_token');
    const s = io(socketUrl, {
      transports: ['websocket', 'polling'],
      auth: { token },
    });

    s.on('connect', () => {
      setConnected(true);
      s.emit('JOIN_HOME', home.id);
    });

    s.on('disconnect', () => {
      setConnected(false);
    });

    // Real-time stranger alert
    s.on('STRANGER_ALERT', (data) => {
      setActiveStrangerAlert(data.event);
      setRealtimeToast({
        type: 'danger',
        title: '🚨 Stranger Detected!',
        message: `Unknown person detected at ${data.event.cameraName || 'Main Entrance'}`,
        timestamp: new Date().toLocaleTimeString(),
      });
    });

    // Real-time member status update (Entry / Exit)
    s.on('MEMBER_STATUS_CHANGED', ({ member, event }) => {
      const isEntry = event.eventType === 'MEMBER_ENTERED';
      setRealtimeToast({
        type: isEntry ? 'success' : 'info',
        title: isEntry ? `🟢 ${member.name} Entered Home` : `🔴 ${member.name} Exited Home`,
        message: `Recorded at ${event.cameraName || 'Entrance'}`,
        timestamp: new Date().toLocaleTimeString(),
      });
    });

    const timer = setTimeout(() => {
      setSocket(s);
    }, 0);

    return () => {
      clearTimeout(timer);
      s.disconnect();
    };
  }, [isAuthenticated, home?.id]);

  const dismissStrangerAlert = () => {
    setActiveStrangerAlert(null);
  };

  const dismissMatchedPerson = () => {
    setActiveMatchedPerson(null);
  };

  const triggerMatchedPersonPopup = (matchData) => {
    setActiveMatchedPerson(matchData);
  };

  return (
    <SocketContext.Provider
      value={{
        socket,
        connected,
        activeStrangerAlert,
        setActiveStrangerAlert,
        dismissStrangerAlert,
        activeMatchedPerson,
        triggerMatchedPersonPopup,
        dismissMatchedPerson,
        realtimeToast,
        setRealtimeToast,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}
