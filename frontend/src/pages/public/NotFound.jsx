import React from 'react';
import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div style={{
      minHeight: '80vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'var(--bg-tertiary)',
      padding: '40px 20px',
      textAlign: 'center'
    }}>
      <div style={{
        background: 'var(--bg-secondary)',
        borderRadius: 24,
        padding: '48px 32px',
        maxWidth: 500,
        boxShadow: '0 10px 30px rgba(0,0,0,0.03)',
        border: '1px solid var(--border-light)'
      }}>
        <div style={{
          width: 72,
          height: 72,
          borderRadius: 20,
          background: 'var(--bg-tertiary)',
          color: '#0284c7',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '2rem',
          margin: '0 auto 20px'
        }}>
          <i className="bi bi-compass" />
        </div>
        <h1 style={{ fontFamily: "'Outfit', sans-serif", fontWeight: 800, color: 'var(--text-dark)', fontSize: '2rem', margin: '0 0 10px' }}>
          Page non trouvée
        </h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', lineHeight: 1.6, margin: '0 0 24px' }}>
          La page que vous recherchez n'existe pas, a été déplacée ou son adresse a été modifiée.
        </p>
        <Link
          to="/"
          style={{
            display: 'inline-block',
            background: '#0284c7',
            color: 'white',
            textDecoration: 'none',
            padding: '12px 28px',
            borderRadius: 12,
            fontWeight: 700,
            fontSize: '0.95rem'
          }}
        >
          Retourner à l'accueil
        </Link>
      </div>
    </div>
  );
}
