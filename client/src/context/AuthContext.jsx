import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';
import { TOKEN_KEY } from '../utils/constants';
import { apiFetch } from '../utils/api';
import { useToast } from './ToastContext';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const { showToast } = useToast();
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [donorAlert, setDonorAlert] = useState(null);
  const [socketTick, setSocketTick] = useState(0);
  const socketRef = useRef(null);

  const connectSocket = useCallback((u) => {
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
    }
    if (!u) return;
    const tok = localStorage.getItem(TOKEN_KEY) || '';
    if (tok.startsWith('local:')) return;

    const socketBase = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '') || '/';
    const socket = io(socketBase, { transports: ['websocket', 'polling'], reconnectionAttempts: 3 });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('register:user', { userId: u.id, bloodGroup: u.bloodGroup });
    });

    socket.on('blood:new', ({ request }) => {
      setSocketTick(t => t + 1);
      if (request && request.requesterId !== u.id) {
        const isMatched = request.bloodGroup === u.bloodGroup ||
          (request.responses || []).some(r => r.donorId === u.id);
        if (isMatched && u.donorOptIn !== false) {
          setDonorAlert(request);
        }
      }
    });

    socket.on('blood:response', ({ request, donorName, status }) => {
      setSocketTick(t => t + 1);
      if (request && request.requesterId === u.id && status === 'coming') {
        showToast(`🙌 ${donorName} is coming to donate blood!`);
      }
    });

    socket.on('blood:cancelled', () => {
      setSocketTick(t => t + 1);
      setDonorAlert(null);
    });
  }, [showToast]);

  const loadSession = useCallback(async () => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) {
      try {
        const data = await apiFetch('/api/auth/me');
        setUser(data.user);
        setProfile(data.profile);
        connectSocket(data.user);
        setLoading(false);
        return;
      } catch (_err) {
        localStorage.removeItem(TOKEN_KEY);
      }
    }

    // Auto-start main session directly (skip login gate)
    try {
      const demo = await apiFetch('/api/auth/demo', { method: 'POST', body: '{}' });
      localStorage.setItem(TOKEN_KEY, demo.token);
      setUser(demo.user);
      setProfile(demo.profile || null);
      connectSocket(demo.user);
    } catch (_err) {
      setUser({
        id: '9876543210',
        phone: '9876543210',
        name: 'Arjun Kumar',
        age: 45,
        gender: 'Male',
        bloodGroup: 'B+',
        guardian: { name: 'Priya Kumar (Wife)', phone: '9876543211' },
        location: { lat: 13.0827, lng: 80.2707 },
        donorOptIn: true,
        sessionCount: 5
      });
      setProfile({
        conditions: ['heart', 'bp', 'diabetes'],
        emergencies: ['mi'],
        medications: ['Aspirin 75mg', 'Atenolol 50mg', 'Metformin 500mg'],
        allergies: 'Ibuprofen',
        riskLevel: 'HIGH'
      });
    } finally {
      setLoading(false);
    }
  }, [connectSocket]);

  useEffect(() => {
    loadSession();
    return () => {
      if (socketRef.current) socketRef.current.disconnect();
    };
  }, [loadSession]);

  const loginSuccess = useCallback((data) => {
    localStorage.setItem(TOKEN_KEY, data.token);
    setUser(data.user);
    setProfile(data.profile || null);
    connectSocket(data.user);
  }, [connectSocket]);

  const logout = useCallback(() => {
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
    }
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
    setProfile(null);
    setDonorAlert(null);
  }, []);

  const getSocket = useCallback(() => socketRef.current, []);

  return (
    <AuthContext.Provider value={{
      user,
      setUser,
      profile,
      setProfile,
      loading,
      donorAlert,
      setDonorAlert,
      socketTick,
      getSocket,
      loginSuccess,
      logout
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
