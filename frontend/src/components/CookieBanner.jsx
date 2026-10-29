import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';

export default function CookieBanner() {
  const [accepted, setAccepted] = useState(true);

  useEffect(() => {
    const consent = localStorage.getItem('sm_cookie_consent');
    if (!consent) {
      setAccepted(false);
    }
  }, []);

  const handleAccept = () => {
    localStorage.setItem('sm_cookie_consent', 'true');
    setAccepted(true);
  };

  if (accepted) return null;

  return (
    <div style={{
      position: 'fixed',
      bottom: 20,
      left: 20,
      right: 20,
      maxWidth: 600,
      zIndex: 9999,
      background: 'var(--surface)',
      color: 'var(--ink)',
      borderRadius: 'var(--r-lg)',
      padding: '20px 24px',
      boxShadow: 'var(--shadow-lg)',
      border: '1px solid var(--line)',
      display: 'flex',
      flexDirection: 'column',
      gap: 12
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <i className="bi bi-shield-check" style={{ color: 'var(--accent)', fontSize: '1.2rem' }} />
        <span style={{ fontWeight: 700, fontSize: '1rem' }}>Respect de votre vie privée</span>
      </div>
      <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--ink-2)', lineHeight: 1.5 }}>
        Service Market utilise des cookies techniques indispensables au fonctionnement sécurisé de la session et de la réservation. Aucun cookie publicitaire tiers n'est utilisé. En poursuivant votre navigation, vous acceptez notre{' '}
        <Link to="/politique-confidentialite" style={{ color: 'var(--ink)', textDecoration: 'underline' }}>
          politique de confidentialité
        </Link>.
      </p>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 4 }}>
        <button
          onClick={handleAccept}
          style={{
            background: 'var(--accent)',
            color: 'var(--on-accent)',
            border: 'none',
            borderRadius: 'var(--r-md)',
            padding: '8px 20px',
            fontSize: '0.9rem',
            fontWeight: 700,
            cursor: 'pointer'
          }}
        >
          Accepter et continuer
        </button>
      </div>
    </div>
  );
}
