import React from 'react';
import { useNavigate } from 'react-router-dom';

export default function MobileHeader({ title, showBack = false, rightAction = null }) {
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
          <span style={{ fontWeight: 800, color: '#f8fafc', fontSize: '1.1rem', fontFamily: 'Outfit, sans-serif' }}>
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
          color: '#f8fafc',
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
          <button
            style={{
              background: 'var(--mb-card)',
              border: '1px solid var(--mb-border)',
              color: '#f8fafc',
              width: 40,
              height: 40,
              borderRadius: 12,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              position: 'relative'
            }}
            onClick={() => navigate('/notifications')}
            aria-label="Notifications"
          >
            <i className="bi bi-bell" style={{ fontSize: '1.1rem' }} />
            {/* Notification dot */}
            <span style={{
              position: 'absolute',
              top: 8,
              right: 8,
              width: 7,
              height: 7,
              borderRadius: '50%',
              background: '#ef4444',
              border: '1.5px solid #0d1527'
            }} />
          </button>
        )}
      </div>
    </header>
  );
}
