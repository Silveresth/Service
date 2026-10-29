import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

/* ── Safe try/catch wrapper pour Haptics (Web n'a pas Capacitor Haptics) ── */
const triggerHaptic = async (style = ImpactStyle.Light) => {
  try {
    await Haptics.impact({ style });
  } catch (_) {}
};

// Styles : voir styles/shell.css

export default function MobileBottomNav({ unreadCount = 0 }) {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  // eslint-disable-next-line no-unused-vars
  const [ripple, setRipple] = useState(null);

  const isActive = (path) => location.pathname === path;

  const handleNav = async (to, e) => {
    await triggerHaptic(ImpactStyle.Light);
    // ripple effect
    const rect = e.currentTarget.getBoundingClientRect();
    setRipple({ x: e.clientX - rect.left, y: e.clientY - rect.top, id: Date.now() });
    setTimeout(() => setRipple(null), 500);
    navigate(to);
  };

  const profilePath = user
    ? user.is_staff
      ? '/admin-dashboard'
      : user.type_compte === 'prestataire'
      ? '/prestataire-dashboard'
      : '/mon-compte'
    : '/login';

  const profileLabel = user
    ? user.is_staff
      ? 'Admin'
      : user.type_compte === 'prestataire'
      ? 'Dashboard'
      : 'Profil'
    : 'Connexion';

  return (
    <>
      <nav className="mbn-bar" aria-label="Navigation principale">
        <div className="mbn-inner">
          {/* Accueil */}
          <button
            className={`mbn-item ${isActive('/') ? 'active' : ''}`}
            onClick={(e) => handleNav('/', e)}
            aria-label="Accueil"
          >
            <div className="mbn-icon-wrap">
              <i className={`bi ${isActive('/') ? 'bi-house-door-fill' : 'bi-house-door'} mbn-icon`} />
            </div>
            <span className="mbn-label">Accueil</span>
          </button>

          {/* Services */}
          <button
            className={`mbn-item ${isActive('/services') ? 'active' : ''}`}
            onClick={(e) => handleNav('/services', e)}
            aria-label="Services"
          >
            <div className="mbn-icon-wrap">
              <i className={`bi ${isActive('/services') ? 'bi-grid-3x3-gap-fill' : 'bi-grid-3x3-gap'} mbn-icon`} />
            </div>
            <span className="mbn-label">Services</span>
          </button>

          {/* Prestataires */}
          <button
            className={`mbn-item ${isActive('/prestataires') ? 'active' : ''}`}
            onClick={(e) => handleNav('/prestataires', e)}
            aria-label="Prestataires"
          >
            <div className="mbn-icon-wrap">
              <i className={`bi ${isActive('/prestataires') ? 'bi-people-fill' : 'bi-people'} mbn-icon`} />
            </div>
            <span className="mbn-label">Pros</span>
          </button>

          {/* Ateliers */}
          <button
            className={`mbn-item ${isActive('/ateliers') ? 'active' : ''}`}
            onClick={(e) => handleNav('/ateliers', e)}
            aria-label="Ateliers"
          >
            <div className="mbn-icon-wrap">
              <i className={`bi ${isActive('/ateliers') ? 'bi-geo-alt-fill' : 'bi-geo-alt'} mbn-icon`} />
            </div>
            <span className="mbn-label">Carte</span>
          </button>

          {/* Profile / Connexion */}
          <button
            className={`mbn-item ${isActive(profilePath) ? 'active' : ''}`}
            onClick={(e) => handleNav(profilePath, e)}
            aria-label={profileLabel}
          >
            <div className="mbn-icon-wrap">
              {user ? (
                <div className="mbn-avatar-wrap">
                  {user.username?.[0]?.toUpperCase()}
                </div>
              ) : (
                <i className={`bi ${isActive('/login') ? 'bi-person-fill' : 'bi-person'} mbn-icon`} />
              )}
              {unreadCount > 0 && (
                <span className="mbn-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>
              )}
            </div>
            <span className="mbn-label">{profileLabel}</span>
          </button>
        </div>
      </nav>

      {/* Spacer to push content above bottom nav */}
      <div className="mbn-spacer" aria-hidden="true" />
    </>
  );
}
