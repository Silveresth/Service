import React from 'react';

/**
 * Modal moderne pour confirmer une action de suppression
 */
export default function ConfirmModal({ show, title, message, onConfirm, onCancel, isLoading }) {
  if (show !== undefined && !show) return null;
  return (
    <div className="modal-overlay" onClick={onCancel} style={{ background: 'rgba(var(--shade-rgb),0.6)' }}>
      <div className="modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: '420px', borderRadius: 'var(--r-lg)' }}>
        <div className="modal-header-custom" style={{ borderBottom: '1px solid var(--line)' }}>
          <h3 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--text-dark)', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ 
              width: '40px', height: '40px', borderRadius: '50%', background: 'var(--danger-soft)', color: 'var(--danger)', 
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem' 
            }}>
              <i className="bi bi-exclamation-triangle-fill"></i>
            </span>
            {title}
          </h3>
          <button onClick={onCancel} style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: 'var(--ink-3)' }}>
            ×
          </button>
        </div>
        <div className="modal-body-custom" style={{ padding: '24px 20px' }}>
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.95rem', lineHeight: '1.6' }}>{message}</p>
        </div>
        <div className="modal-footer-custom" style={{ padding: '16px 20px', borderTop: '1px solid var(--line)', display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
          <button 
            onClick={onCancel} 
            disabled={isLoading}
            style={{ 
              padding: '10px 20px', borderRadius: 'var(--r-sm)', border: '2px solid var(--line)', 
              background: 'var(--bg-secondary)', color: 'var(--text-muted)', fontWeight: '600', cursor: 'pointer',
              transition: 'all 0.2s', fontSize: '0.9rem'
            }}
          >
            Annuler
          </button>
          <button 
            onClick={onConfirm} 
            disabled={isLoading}
            style={{ 
              padding: '10px 20px', borderRadius: 'var(--r-sm)', border: 'none', 
              background: 'var(--danger)', color: 'var(--on-accent)', fontWeight: '600', cursor: 'pointer',
              transition: 'all 0.2s', fontSize: '0.9rem'
            }}
          >
            {isLoading ? (
              <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ width: '14px', height: '14px', border: '2px solid white', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }}></span>
                Suppression...
              </span>
            ) : 'Supprimer'}
          </button>
        </div>
      </div>
    </div>
  );
}
