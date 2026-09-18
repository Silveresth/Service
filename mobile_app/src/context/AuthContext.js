import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../api/axios';
import { Capacitor } from '@capacitor/core';
import { initPushNotifications, cleanupPushNotifications } from '../services/pushNotifications';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const cached = localStorage.getItem('sm_cached_user');
    if (cached) {
      try { return JSON.parse(cached); } catch (e) {}
    }
    return null;
  });
  const [loading, setLoading] = useState(true);
  const [authChecked, setAuthChecked] = useState(false);

  const fetchProfile = async () => {
    try {
      const res = await api.get('/auth/me/');
      setUser(res.data);
      localStorage.setItem('sm_cached_user', JSON.stringify(res.data));
      if (typeof initPushNotifications === 'function') {
        initPushNotifications().catch(e => console.warn('[AuthContext] push init:', e));
      }
      return res.data;
    } catch (err) {
      console.error('Failed to fetch profile:', err);
      // Clear token only if it's a structural auth error (401/403), not a network/timeout error
      if (err.response && (err.response.status === 401 || err.response.status === 403)) {
        localStorage.removeItem('token');
        localStorage.removeItem('sm_cached_user');
        setUser(null);
      }
    } finally {
      setLoading(false);
      setAuthChecked(true);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('token');
    const cached = localStorage.getItem('sm_cached_user');
    if (cached) {
      try {
        setUser(JSON.parse(cached));
      } catch (e) {}
      // We have cached user data, finish loading state immediately to avoid blank splash screens
      setLoading(false);
      setAuthChecked(true);
      if (token) {
        // Silently update profile in the background
        fetchProfile();
      }
    } else if (token) {
      fetchProfile();
    } else {
      setLoading(false);
      setAuthChecked(true);
    }
  }, []);

  const [reconnectTrigger, setReconnectTrigger] = useState(0);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!user || !token) return;

    let socket = null;
    let pingInterval = null;

    try {
      const base = api.defaults.baseURL || '';
      const wsProtocol = base.startsWith('https') ? 'wss:' : 'ws:';
      const wsHost = base.replace('https://', '').replace('http://', '').replace('/api/', '');
      const wsUrl = `${wsProtocol}//${wsHost}/ws/notifications/?token=${token}`;

      console.log('[WebSocket] Connecting to:', wsUrl);
      socket = new WebSocket(wsUrl);

      socket.onopen = () => {
        console.log('[WebSocket] Connected successfully');
        pingInterval = setInterval(() => {
          if (socket && socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({ type: 'ping' }));
          }
        }, 25000);
      };

      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          console.log('[WebSocket] Message received:', data);
          window.dispatchEvent(new CustomEvent('ws_message', { detail: data }));
        } catch (err) {
          console.error('[WebSocket] Error parsing message data:', err);
        }
      };

      socket.onclose = (e) => {
        console.log('[WebSocket] Disconnected from notifications. Code:', e.code, 'Reason:', e.reason);
        if (pingInterval) {
          clearInterval(pingInterval);
          pingInterval = null;
        }
        if (localStorage.getItem('token')) {
          console.log('[WebSocket] Scheduling reconnect in 5s...');
          setTimeout(() => {
            setReconnectTrigger(prev => prev + 1);
          }, 5000);
        }
      };

      socket.onerror = (err) => {
        console.error('[WebSocket] Socket error:', err);
      };
    } catch (err) {
      console.error('[WebSocket] Failed to instantiate WebSocket:', err);
    }

    return () => {
      if (pingInterval) clearInterval(pingInterval);
      if (socket) {
        socket.onclose = null;
        try {
          socket.close();
        } catch (e) {}
      }
    };
  }, [user, reconnectTrigger]);

  const login = (data) => {
    setLoading(false);
    setAuthChecked(true);
    if (data.access) {
      localStorage.setItem('token', data.access);
      setUser(data.user);
      localStorage.setItem('sm_cached_user', JSON.stringify(data.user));
      if (!data.is_google) {
        localStorage.removeItem('sm_login_method');
      }
      setTimeout(() => {
        if (typeof initPushNotifications === 'function') {
          initPushNotifications().catch(e => console.warn('[AuthContext] push init:', e));
        }
      }, 800);
    } else {
      setUser(data);
      localStorage.setItem('sm_cached_user', JSON.stringify(data));
    }
  };

  const logout = async () => {
    // 1. On efface d'abord tout ce qui définit la session
    const wasGoogleLogin = localStorage.getItem('sm_login_method') === 'google';
    localStorage.removeItem('token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('sm_cached_user');
    localStorage.removeItem('sm_login_method');
    setUser(null);
    setLoading(false);
    setAuthChecked(true);

    // 2. Désactiver la sélection automatique Google (Web)
    if (window.google?.accounts?.id) {
      try {
        window.google.accounts.id.disableAutoSelect();
        console.log('[AuthContext] Google Web auto-select disabled');
      } catch (e) {
        console.warn('[AuthContext] Google disableAutoSelect error:', e);
      }
    }

    // 3. Déconnexion Google native (toujours tenter si plateforme native pour forcer le choix de compte)
    if (Capacitor.isNativePlatform()) {
      try {
        const { GoogleAuth } = await import('@codetrix-studio/capacitor-google-auth');
        await GoogleAuth.initialize();
        await GoogleAuth.signOut();
        console.log('[AuthContext] Google native signout done');
      } catch (e) {
        console.warn('[AuthContext] Google signout error (normal si non connecté via Google):', e);
      }
    }

    if (typeof cleanupPushNotifications === 'function') {
      try {
        await cleanupPushNotifications();
      } catch (e) {}
    }

    // 4. Redirection propre et complète par rechargement pour éviter les conflits de rendu React Router
    window.location.replace('/login');
  };

  const updateUser = (data) => {
    setUser(prev => prev ? { ...prev, ...data } : data);
  };

  return (
    <AuthContext.Provider value={{ user, setUser, loading, authChecked, login, logout, fetchProfile, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
