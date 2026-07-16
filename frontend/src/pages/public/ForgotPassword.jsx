import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import '../../styles/login.css';

export default function ForgotPassword() {
  const [email, setEmail]     = useState('');
  const [status, setStatus]   = useState('idle'); // 'idle' | 'loading' | 'success' | 'error'
  const [message, setMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setStatus('loading');
    setMessage('');
    try {
      const res = await api.post('/auth/forgot-password/', { email: email.trim().toLowerCase() });
      setMessage(res.data?.success || 'Email envoyé ! Vérifiez votre boîte de réception.');
      setStatus('success');
    } catch (err) {
      const msg = err.response?.data?.error || 'Une erreur est survenue. Veuillez réessayer.';
      setMessage(msg);
      setStatus('error');
    }
  };

  return (
    <>
      <div className="login-container">
        {/* --- PANNEAU GAUCHE (illustration) --- */}
        <div className="login-left-pane">
          <div className="glow-orb-1" />
          <div className="glow-orb-2" />
          <div className="login-glass-card">
            <div className="login-logo-circle">
              <i className="bi bi-shield-lock-fill" />
            </div>
            <h2 className="login-left-title">Mot de passe oublié ?</h2>
            <p className="login-left-desc">
              Pas de panique ! Entrez votre email et nous vous enverrons un lien
              sécurisé pour créer un nouveau mot de passe.
            </p>
            <div className="login-stats-grid">
              <div>
                <div className="login-stat-num">1h</div>
                <div className="login-stat-label">Durée du lien</div>
              </div>
              <div>
                <div className="login-stat-num">🔐</div>
                <div className="login-stat-label">Sécurisé</div>
              </div>
              <div>
                <div className="login-stat-num">✅</div>
                <div className="login-stat-label">Instantané</div>
              </div>
            </div>
          </div>
        </div>

        {/* --- PANNEAU DROIT (formulaire) --- */}
        <div className="login-right-pane">
          <div className="login-form-box">

            {/* Logo Mobile */}
            <div className="login-mobile-logo">
              <div className="login-logo-circle" style={{ width: 64, height: 64, borderRadius: 18, marginBottom: 16 }}>
                <i className="bi bi-shield-lock-fill" style={{ fontSize: '1.8rem' }} />
              </div>
            </div>

            <h3 className="login-right-title">Réinitialiser le mot de passe</h3>
            <p className="login-right-desc">
              Saisissez l'adresse email associée à votre compte et nous vous enverrons
              les instructions.
            </p>

            {/* Succès */}
            {status === 'success' && (
              <div style={{
                background: 'rgba(16, 185, 129, 0.1)',
                border: '1px solid rgba(16, 185, 129, 0.3)',
                borderRadius: '16px',
                padding: '18px 20px',
                marginBottom: '28px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                animation: 'login-fadeUp 0.3s ease'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <i className="bi bi-check-circle-fill" style={{ color: '#10b981', fontSize: '1.3rem' }} />
                  <span style={{ color: '#34d399', fontWeight: 700, fontSize: '0.95rem' }}>Email envoyé !</span>
                </div>
                <p style={{ color: '#6ee7b7', fontSize: '0.88rem', lineHeight: 1.6, margin: 0 }}>
                  {message}
                </p>
                <p style={{ color: '#94a3b8', fontSize: '0.82rem', margin: 0 }}>
                  💡 Vérifiez aussi vos spams si vous ne le trouvez pas dans votre boîte principale.
                </p>
              </div>
            )}

            {/* Erreur */}
            {status === 'error' && (
              <div style={{
                background: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.2)',
                borderRadius: '16px',
                padding: '14px 18px',
                marginBottom: '24px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                color: '#fca5a5',
                fontSize: '0.9rem',
                animation: 'login-fadeUp 0.3s ease'
              }}>
                <i className="bi bi-exclamation-circle-fill" style={{ color: '#ef4444', fontSize: '1.1rem' }} />
                <span>{message}</span>
              </div>
            )}

            {/* Formulaire — masqué après succès */}
            {status !== 'success' && (
              <form onSubmit={handleSubmit} className="login-input-group">
                <div className="login-field">
                  <label className="login-field-label">Adresse email</label>
                  <div className="login-input-wrapper">
                    <i className="bi bi-envelope login-input-icon" />
                    <input
                      type="email"
                      required
                      placeholder="votre@email.com"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      className="login-input-field"
                      autoComplete="email"
                      disabled={status === 'loading'}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="login-submit-btn"
                  disabled={status === 'loading' || !email.trim()}
                  style={{ marginTop: 8 }}
                >
                  {status === 'loading' ? (
                    <>
                      <span className="login-spinner" />
                      Envoi en cours...
                    </>
                  ) : (
                    <>
                      <i className="bi bi-send-fill" />
                      Envoyer le lien
                    </>
                  )}
                </button>
              </form>
            )}

            {/* Lien retour vers connexion */}
            <div className="login-back-home" style={{ marginTop: 32 }}>
              <Link to="/login" className="login-back-home-link">
                <i className="bi bi-arrow-left" /> Retour à la connexion
              </Link>
            </div>

          </div>
        </div>
      </div>
    </>
  );
}
