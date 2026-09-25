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
      background: '#0f172a',
      color: '#f8fafc',
      borderRadius: 16,
      padding: '20px 24px',
      boxShadow: '0 20px 40px rgba(0,0,0,0.3)',
      border: '1px solid #334155',
      display: 'flex',
      flexDirection: 'column',
      gap: 12
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <i className="bi bi-shield-check" style={{ color: '#38bdf8', fontSize: '1.2rem' }} />
        <span style={{ fontWeight: 700, fontSize: '1rem' }}>Respect de votre vie privée</span>
      </div>
      <p style={{ margin: 0, fontSize: '0.88rem', color: '#94a3b8', lineHeight: 1.5 }}>
        Service Market utilise des cookies techniques indispensables au fonctionnement sécurisé de la session et de la réservation. Aucun cookie publicitaire tiers n'est utilisé. En poursuivant votre navigation, vous acceptez notre{' '}
        <Link to="/politique-confidentialite" style={{ color: '#38bdf8', textDecoration: 'underline' }}>
          politique de confidentialité
        </Link>.
      </p>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 4 }}>
        <button
          onClick={handleAccept}
          style={{
            background: '#0284c7',
            color: 'white',
            border: 'none',
            borderRadius: 10,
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
