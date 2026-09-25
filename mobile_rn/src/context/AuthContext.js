import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../api/axios';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authChecked, setAuthChecked] = useState(false);
  const socketRef = useRef(null);
  const pingIntervalRef = useRef(null);

  // Récupérer le profil utilisateur depuis le backend
  const fetchProfile = async () => {
    try {
      const res = await api.get('/auth/me/');
      setUser(res.data);
      await AsyncStorage.setItem('sm_cached_user', JSON.stringify(res.data));
      return res.data;
    } catch (err) {
      console.error('[AuthContext] Failed to fetch profile:', err);
      if (err.response && (err.response.status === 401 || err.response.status === 403)) {
        await AsyncStorage.removeItem('token');
        await AsyncStorage.removeItem('sm_cached_user');
        setUser(null);
      }
    } finally {
      setLoading(false);
      setAuthChecked(true);
    }
  };

  // Initialisation au lancement de l'application
  useEffect(() => {
    async function initAuth() {
      try {
        const cached = await AsyncStorage.getItem('sm_cached_user');
        const token = await AsyncStorage.getItem('token');
        if (cached) {
          try {
            setUser(JSON.parse(cached));
          } catch (e) {}
          setLoading(false);
          setAuthChecked(true);
          if (token) {
            fetchProfile(); // mise à jour en arrière-plan
          }
        } else if (token) {
          await fetchProfile();
        } else {
          setLoading(false);
          setAuthChecked(true);
        }
      } catch (e) {
        setLoading(false);
        setAuthChecked(true);
      }
    }
    initAuth();
  }, []);

  // Gestion des WebSockets pour les notifications en temps réel
  useEffect(() => {
    let reconnectTimeout = null;

    const setupWs = async () => {
      const token = await AsyncStorage.getItem('token');
      if (!user || !token) return;

      try {
        const base = api.defaults.baseURL || 'https://apk-back.onrender.com/api/';
        const wsProtocol = base.startsWith('https') ? 'wss:' : 'ws:';
        const wsHost = base.replace('https://', '').replace('http://', '').replace('/api/', '');
        const wsUrl = `${wsProtocol}//${wsHost}/ws/notifications/?token=${token}`;

        console.log('[WebSocket RN] Connecting to:', wsUrl);
        const socket = new WebSocket(wsUrl);
        socketRef.current = socket;

        socket.onopen = () => {
          console.log('[WebSocket RN] Connected successfully');
          pingIntervalRef.current = setInterval(() => {
            if (socket.readyState === WebSocket.OPEN) {
              socket.send(JSON.stringify({ type: 'ping' }));
            }
          }, 25000);
        };

        socket.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            console.log('[WebSocket RN] Message:', data);
          } catch (err) {
            console.error('[WebSocket RN] Parse error:', err);
          }
        };

        socket.onclose = () => {
          if (pingIntervalRef.current) clearInterval(pingIntervalRef.current);
          reconnectTimeout = setTimeout(setupWs, 5000);
        };

        socket.onerror = (err) => {
          console.warn('[WebSocket RN] Error:', err.message);
        };
      } catch (err) {
        console.error('[WebSocket RN] Setup error:', err);
      }
    };

    if (user) {
      setupWs();
    }

    return () => {
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      if (pingIntervalRef.current) clearInterval(pingIntervalRef.current);
      if (socketRef.current) {
        socketRef.current.close();
      }
    };
  }, [user]);

  const login = async (data) => {
    setLoading(false);
    setAuthChecked(true);
    if (data.access) {
      await AsyncStorage.setItem('token', data.access);
      if (data.refresh) {
        await AsyncStorage.setItem('refresh_token', data.refresh);
      }
      setUser(data.user);
      await AsyncStorage.setItem('sm_cached_user', JSON.stringify(data.user));
    } else {
      setUser(data);
      await AsyncStorage.setItem('sm_cached_user', JSON.stringify(data));
    }
  };

  const logout = async () => {
    try {
      await AsyncStorage.removeItem('token');
      await AsyncStorage.removeItem('refresh_token');
      await AsyncStorage.removeItem('sm_cached_user');
      await AsyncStorage.removeItem('sm_skipped_login');
      if (socketRef.current) {
        socketRef.current.close();
      }
    } catch (e) {}
    setUser(null);
    setLoading(false);
    setAuthChecked(true);
  };

  const updateUser = (data) => {
    setUser((prev) => {
      const updated = prev ? { ...prev, ...data } : data;
      AsyncStorage.setItem('sm_cached_user', JSON.stringify(updated)).catch(() => {});
      return updated;
    });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        loading,
        authChecked,
        login,
        logout,
        fetchProfile,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
