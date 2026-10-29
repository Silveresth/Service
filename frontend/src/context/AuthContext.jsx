import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../api/axios';

const AuthContext = createContext();

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      setLoading(false);
      return;
    }

    api.get('/auth/me/')
      .then(res => setUser(res.data))
      .catch(() => {
        // Token invalide ou expiré : on nettoie
        localStorage.removeItem('token');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  // login reçoit { access, refresh, user } depuis le backend
  const login = (data) => {
    if (data.access) {
      localStorage.setItem('token', data.access);
      setUser(data.user);
    } else {
      // Compatibilité si on passe directement l'objet user
      setUser(data);
    }
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('token');
  };

  const updateUser = (data) => {
    setUser(prev => prev ? { ...prev, ...data } : data);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, updateUser, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

/* Composant utilitaire : bloque le rendu de l'app tant que l'auth n'est pas résolue
   Évite le flash de la Home pour les utilisateurs prestataire/admin qui arrivent via refresh */
export function AuthGuard({ children }) {
  const { loading } = useAuth();
  if (!loading) return children;
  return (
    <div style={{
      position: 'fixed', inset: 0,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'var(--accent-soft)', zIndex: 9999
    }}>
      <style>{`@keyframes _ag_spin{to{transform:rotate(360deg)}}`}</style>
      <div style={{
        width: 44, height: 44, borderRadius: '50%',
        border: '4px solid var(--accent-line)',
        borderTopColor: 'var(--accent)',
        animation: '_ag_spin .8s linear infinite'
      }} />
    </div>
  );
}