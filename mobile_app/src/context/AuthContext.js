import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../api/axios';
import { initPushNotifications, cleanupPushNotifications } from '../services/pushNotifications';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  // authChecked = true une fois que la vérification initiale est terminée
  // (que l'user soit connecté ou non). Permet d'éviter les flashs de pages
  // non-connectées pendant le chargement initial.
  const [authChecked, setAuthChecked] = useState(false);

  const fetchProfile = async () => {
    try {
      const res = await api.get('/auth/me/');
      setUser(res.data);
      // Trigger real FCM push init after login (non-blocking)
      initPushNotifications().catch(e => console.warn('[AuthContext] push init:', e));
      return res.data;
    } catch (err) {
      console.error('Failed to fetch profile:', err);
      localStorage.removeItem('token');
      setUser(null);
    } finally {
      setLoading(false);
      setAuthChecked(true);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      fetchProfile();
    } else {
      setLoading(false);
      setAuthChecked(true);
    }
  }, []);

  const login = (data) => {
    if (data.access) {
      localStorage.setItem('token', data.access);
      setUser(data.user);
      // Init push after a short delay to let the app settle
      setTimeout(() => {
        initPushNotifications().catch(e => console.warn('[AuthContext] push init:', e));
      }, 800);
    } else {
      setUser(data);
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
    // Cleanup push listeners on logout
    cleanupPushNotifications().catch(() => {});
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
