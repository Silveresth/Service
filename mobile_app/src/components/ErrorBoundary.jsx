import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    // Permet au moins de voir la cause dans les logs Android (adb logcat)
    console.error('[ErrorBoundary] Crash rendu React:', error, info);
  }

  handleReload = () => {
    this.setState({ hasError: false });
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 16,
          padding: 24,
          textAlign: 'center',
          background: '#0b1329',
          color: '#e2e8f0',
          fontFamily: 'sans-serif'
        }}>
          <div style={{ fontSize: '2.5rem' }}>⚠️</div>
          <h2 style={{ margin: 0 }}>Une erreur est survenue</h2>
          <p style={{ color: '#94a3b8', maxWidth: 320 }}>
            L'application a rencontré un problème inattendu. Réessayez, ou contactez le support si ça persiste.
          </p>
          <button
            onClick={this.handleReload}
            style={{
              padding: '12px 24px',
              borderRadius: 12,
              border: 'none',
              background: 'linear-gradient(135deg, #0284c7 0%, #4f46e5 100%)',
              color: '#fff',
              fontWeight: 700,
              fontSize: '0.9rem'
            }}
          >
            Recharger l'application
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
