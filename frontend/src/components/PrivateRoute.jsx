import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/* Spinner plein écran — affiché pendant que l'auth se résout */
function AuthLoader() {
  return (
    <div style={{
      position: 'fixed', inset: 0,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'var(--bg-primary, var(--accent-soft))',
      zIndex: 9999
    }}>
      <style>{`@keyframes _pr_spin{to{transform:rotate(360deg)}}`}</style>
      <div style={{
        width: 44, height: 44, borderRadius: '50%',
        border: '4px solid var(--accent-line)',
        borderTopColor: 'var(--accent)',
        animation: '_pr_spin .8s linear infinite'
      }} />
    </div>
  );
}

export default function PrivateRoute({ children, adminOnly = false, prestataireOnly = false }) {
  const { user, loading } = useAuth();

  // Pendant le chargement de l'auth, afficher un spinner (évite le flash de la page login)
  if (loading) return <AuthLoader />;
  if (!user) return <Navigate to="/login" replace />;

  const isAdmin = !!(user?.is_staff || user?.type_compte === 'admin');
  const isPrestataire = user?.type_compte === 'prestataire';

  if (adminOnly && !isAdmin) return <Navigate to="/" replace />;
  if (prestataireOnly && !isPrestataire) return <Navigate to="/" replace />;

  return children;
}

