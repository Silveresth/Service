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

const MBN_STYLES = `
@keyframes mbn-pop {
  0%  { transform: scale(0.85); opacity: 0; }
  60% { transform: scale(1.12); opacity: 1; }
  100%{ transform: scale(1); opacity: 1; }
}
@keyframes mbn-badge-bounce {
  0%,100%{ transform: scale(1); }
  40%    { transform: scale(1.3); }
}
@keyframes mbn-ripple {
  from { transform: scale(0); opacity: 0.4; }
  to   { transform: scale(2.5); opacity: 0; }
}
@keyframes mbn-label-in {
  from { opacity: 0; transform: translateY(4px); }
  to   { opacity: 1; transform: translateY(0); }
}
@keyframes mbn-slide-up {
  from { transform: translateY(100%); opacity: 0; }
  to   { transform: translateY(0); opacity: 1; }
}

/* ─── Bottom Nav Bar ─── */
.mbn-bar {
  display: none;
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 500;
  background: rgba(6, 13, 25, 0.97);
  -webkit-backdrop-filter: saturate(180%) blur(24px);
  backdrop-filter: saturate(180%) blur(24px);
  border-top: 1px solid rgba(255,255,255,0.07);
  padding-bottom: env(safe-area-inset-bottom, 0px);
  box-shadow: 0 -4px 24px rgba(0,0,0,0.4);
  animation: mbn-slide-up 0.35s cubic-bezier(0.22,1,0.36,1) both;
}

.mbn-inner {
  display: flex;
  align-items: stretch;
  height: 60px;
  padding: 0 4px;
  position: relative;
}

/* ─── Each Tab Item ─── */
.mbn-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  text-decoration: none;
  color: rgba(255,255,255,0.4);
  font-size: 0.62rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  font-family: 'Plus Jakarta Sans', sans-serif;
  border: none;
  background: none;
  cursor: pointer;
  padding: 6px 4px 4px;
  position: relative;
  transition: color 0.2s;
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
  min-width: 44px;
  min-height: 44px;
}

.mbn-item::before {
  content: '';
  position: absolute;
  inset: 6px;
  border-radius: 14px;
  background: transparent;
  transition: background 0.2s;
  z-index: 0;
}

.mbn-item:active::before {
  background: rgba(56,189,248,0.1);
}

.mbn-item.active {
  color: #38bdf8;
}

.mbn-icon-wrap {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 28px;
  z-index: 1;
}

.mbn-icon {
  font-size: 1.35rem;
  transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
  display: block;
}

.mbn-item.active .mbn-icon {
  transform: scale(1.15) translateY(-1px);
  animation: mbn-pop 0.35s cubic-bezier(0.34, 1.56, 0.64, 1) both;
}

/* Active pill indicator */
.mbn-item.active::after {
  content: '';
  position: absolute;
  top: 4px;
  left: 50%;
  transform: translateX(-50%);
  width: 24px;
  height: 3px;
  background: #38bdf8;
  border-radius: 0 0 4px 4px;
  box-shadow: 0 0 8px rgba(56,189,248,0.6);
  transition: all 0.3s;
}

.mbn-label {
  font-size: 0.6rem;
  font-weight: 700;
  line-height: 1;
  z-index: 1;
  transition: opacity 0.2s;
}

.mbn-item:not(.active) .mbn-label {
  opacity: 0.6;
}

.mbn-item.active .mbn-label {
  animation: mbn-label-in 0.2s ease both;
}

/* Notification badge */
.mbn-badge {
  position: absolute;
  top: -2px;
  right: -4px;
  background: #ef4444;
  color: white;
  border-radius: 10px;
  min-width: 16px;
  height: 16px;
  font-size: 0.56rem;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 4px;
  border: 1.5px solid #060d19;
  animation: mbn-badge-bounce 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) both;
}

/* ─── Profile quick tab (right side) with avatar ─── */
.mbn-avatar-wrap {
  width: 28px;
  height: 28px;
  border-radius: 9px;
  background: linear-gradient(135deg, #0284c7, #4f46e5);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.75rem;
  font-weight: 800;
  color: white;
  border: 2px solid rgba(56,189,248,0.3);
  transition: transform 0.2s cubic-bezier(0.34,1.56,0.64,1);
}

.mbn-item.active .mbn-avatar-wrap {
  transform: scale(1.1);
  border-color: #38bdf8;
  box-shadow: 0 0 10px rgba(56,189,248,0.3);
}

/* ─── Show only on mobile ─── */
@media (max-width: 900px) {
  .mbn-bar { display: flex; flex-direction: column; }
}

/* ─── Spacer so content doesn't hide under the nav ─── */
.mbn-spacer {
  display: none;
  height: calc(60px + env(safe-area-inset-bottom, 0px));
}

@media (max-width: 900px) {
  .mbn-spacer { display: block; }
}

/* ─── Push chatbot above the bar on mobile ─── */
@media (max-width: 900px) {
  .cb-wrapper {
    bottom: calc(68px + env(safe-area-inset-bottom, 0px)) !important;
    right: 16px !important;
  }
}
`;

export default function MobileBottomNav({ unreadCount = 0 }) {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  // eslint-disable-next-line no-unused-vars
  const [ripple, setRipple] = useState(null);

  const isActive = (path) => location.pathname === path;

  const handleNav = (to, e) => {
    // ripple effect
    const rect = e.currentTarget.getBoundingClientRect();
    setRipple({ x: e.clientX - rect.left, y: e.clientY - rect.top, id: Date.now() });
    setTimeout(() => setRipple(null), 500);
    triggerHaptic(ImpactStyle.Light).catch(() => {});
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
      <style>{MBN_STYLES}</style>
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
