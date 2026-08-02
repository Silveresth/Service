import React from 'react';
import { useNavigate } from 'react-router-dom';

export default function MobileHeader({ title, showBack = false, rightAction = null, onRefresh = null }) {
  const navigate = useNavigate();

  return (
    <header className="mb-header">
      {/* Left side */}
      {showBack ? (
        <button className="mb-header-back" onClick={() => navigate(-1)} aria-label="Retour">
          <i className="bi bi-arrow-left" />
        </button>
      ) : (
        <div className="mb-header-title">
          <span style={{
            background: 'linear-gradient(135deg, #10b981, #059669)',
            color: '#fff',
            fontFamily: 'Outfit, sans-serif',
            fontWeight: 900,
            fontSize: '0.85rem',
            padding: '4px 10px',
            borderRadius: 10,
            letterSpacing: '0.02em'
          }}>
            Service
          </span>
          <span style={{ fontWeight: 800, color: 'var(--mb-text-main)', fontSize: '1.1rem', fontFamily: 'Outfit, sans-serif' }}>
            Market<span style={{ color: '#10b981' }}>.</span>
          </span>
        </div>
      )}

      {/* Center Title (when showBack) */}
      {showBack && title && (
        <div style={{
          fontFamily: 'Outfit, sans-serif',
          fontWeight: 700,
          fontSize: '1rem',
          color: 'var(--mb-text-main)',
          flex: 1,
          textAlign: 'center',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          padding: '0 12px'
        }}>
          {title}
        </div>
      )}

      {/* Right side */}
      <div>
        {rightAction ? rightAction : (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {/* Refresh Button */}
            <button
              style={{
                background: 'var(--mb-card)',
                border: '1px solid var(--mb-border)',
                color: 'var(--mb-text-main)',
                width: 38,
                height: 38,
                borderRadius: 11,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                transition: 'all 0.2s'
              }}
              onClick={() => {
                if (typeof onRefresh === 'function') {
                  onRefresh();
                } else {
                  localStorage.setItem('sm_skip_splash', 'true');
                  window.location.reload();
                }
              }}
              aria-label="Actualiser"
              onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)'}
              onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.04)'}
            >
              <i className="bi bi-arrow-clockwise" style={{ fontSize: '1.1rem' }} />
            </button>

            {/* Notification Button */}
            <button
              style={{
                background: 'var(--mb-card)',
                border: '1px solid var(--mb-border)',
                color: 'var(--mb-text-main)',
                width: 38,
                height: 38,
                borderRadius: 11,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                position: 'relative',
                transition: 'all 0.2s'
              }}
              onClick={() => navigate('/notifications')}
              aria-label="Notifications"
              onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)'}
              onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.04)'}
            >
              <i className="bi bi-bell" style={{ fontSize: '1.1rem' }} />
              {/* Notification dot */}
              <span style={{
                position: 'absolute',
                top: 7,
                right: 7,
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: '#ef4444',
                border: '1.5px solid var(--mb-bg)'
              }} />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
