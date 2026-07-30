import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../api/axios';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const registerFCMToken = async () => {
    try {
      // In a real Capacitor/Native build we would import PushNotifications
      // and get the actual FCM registration token.
      // Here we register a stable mock token to ensure the backend registers this device.
      const mockToken = 'mock_fcm_token_mobile_' + (localStorage.getItem('token') || 'anon').substring(0, 10);
      await api.post('/fcm/register/', {
        token: mockToken,
        device_type: 'android'
      });
      console.log('FCM token registered successfully');
    } catch (err) {
      console.warn('Failed to register FCM token:', err);
    }
  };

  const fetchProfile = async () => {
    try {
      const res = await api.get('/auth/me/');
      setUser(res.data);
      registerFCMToken();
      return res.data;
    } catch (err) {
      console.error('Failed to fetch profile:', err);
      localStorage.removeItem('token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      fetchProfile();
    } else {
      setLoading(false);
    }
  }, []);

  const login = (data) => {
    if (data.access) {
      localStorage.setItem('token', data.access);
      setUser(data.user);
      setTimeout(() => registerFCMToken(), 500);
    } else {
      setUser(data);
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
  };

  const updateUser = (data) => {
    setUser(prev => prev ? { ...prev, ...data } : data);
  };

  return (
    <AuthContext.Provider value={{ user, setUser, loading, login, logout, fetchProfile, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
