import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function MobileBottomNav() {
  const location = useLocation();
  const path = location.pathname;
  const { user } = useAuth();

  const isPrestataire = user?.role === 'PRESTATAIRE' || user?.is_prestataire ||
    user?.type_compte === 'prestataire';

  const clientTabs = [
    { to: '/', label: 'Accueil', icon: 'bi-house-door-fill' },
    { to: '/services', label: 'Services', icon: 'bi-grid-fill' },
    { to: '/reservations', label: 'Réservations', icon: 'bi-receipt-cutoff' },
    { to: '/chat', label: 'Messages', icon: 'bi-chat-dots-fill' },
    { to: '/compte', label: 'Profil', icon: 'bi-person-fill' },
  ];

  const providerTabs = [
    { to: '/prestataire/dashboard', label: 'Dashboard', icon: 'bi-speedometer2' },
    { to: '/prestataire/mes-services', label: 'Services', icon: 'bi-grid-fill' },
    { to: '/chat', label: 'Messages', icon: 'bi-chat-dots-fill' },
    { to: '/prestataire/abonnement', label: 'Abonnement', icon: 'bi-star-fill' },
    { to: '/compte', label: 'Profil', icon: 'bi-person-fill' },
  ];

  const tabs = isPrestataire ? providerTabs : clientTabs;

  return (
    <nav className="mb-bottom-nav" style={{ paddingLeft: 4, paddingRight: 4 }}>
      {tabs.map((t) => {
        const isActive = path === t.to || (t.to !== '/' && path.startsWith(t.to));
        return (
          <Link
            key={t.to}
            to={t.to}
            className={`mb-nav-tab ${isActive ? 'active' : ''}`}
            style={{ minWidth: 0, flex: 1, padding: '8px 2px' }}
          >
            <i className={`bi ${t.icon}`} />
            <span style={{ fontSize: '0.65rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>
              {t.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
