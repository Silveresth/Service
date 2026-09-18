import React, { useState, useEffect } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import GoogleLoginButton from '../components/GoogleLoginButton';

export default function LoginMobile() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [slowServer, setSlowServer] = useState(false);

  // Si le serveur (cold start) met du temps à répondre, on prévient l'utilisateur
  // au lieu de le laisser face à un spinner silencieux pendant jusqu'à 90s.
  useEffect(() => {
    if (!loading) {
      setSlowServer(false);
      return;
    }
    const t = setTimeout(() => setSlowServer(true), 6000);
    return () => clearTimeout(t);
  }, [loading]);

  // Détecter une inscription réussie transmise via navigation state ou query string
  useEffect(() => {
    const isRegistered = location.state?.registered || new URLSearchParams(location.search).get('registered') === 'true';
    if (isRegistered) {
      setSuccessMsg('Inscription réussie ! Connectez-vous maintenant avec vos identifiants.');
    }
  }, [location.state, location.search]);

  // Mot de passe oublié
  const [showForgot, setShowForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);
  const [forgotError, setForgotError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      // 1. Appel vers la véritable API du backend
      const res = await api.post('/auth/login/', {
        username: identifier,
        password: password
      });
      
      // 2. Stocker le token et user AVANT la navigation (évite la race condition)
      if (res.data.access) {
        localStorage.setItem('token', res.data.access);
      }
      if (res.data.refresh) {
        localStorage.setItem('refresh_token', res.data.refresh);
      }
      if (res.data.user) {
        localStorage.setItem('sm_cached_user', JSON.stringify(res.data.user));
      }
      
      // Mettre à jour le contexte utilisateur immédiatement
      login(res.data);
      
      // 3. Redirection intelligente avec window.location.replace (évite le problème de page vide)
      const type = res.data?.user?.type_compte;
      if (res.data?.user?.is_staff || type === 'admin' || type === 'prestataire') {
        window.location.replace('/prestataire/dashboard');
      } else {
        window.location.replace('/');
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.detail || "Nom d'utilisateur ou mot de passe incorrect.");
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!forgotEmail.trim()) {
      setForgotError('Veuillez entrer votre adresse email.');
      return;
    }
    setForgotError('');
    setForgotLoading(true);
    try {
      await api.post('/auth/forgot-password/', { email: forgotEmail.trim().toLowerCase() });
      setForgotSent(true);
    } catch (err) {
      setForgotError(err.response?.data?.error || 'Erreur. Veuillez réessayer.');
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'var(--mb-bg)',
      color: 'var(--mb-text-main)',
      padding: '30px 24px',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center'
    }}>
      {/* App Logo */}
      <div style={{ textAlign: 'center', marginBottom: 32 }}>
        <div style={{
          width: 76,
          height: 76,
          borderRadius: 22,
          background: 'linear-gradient(135deg, rgba(2, 132, 199, 0.2) 0%, rgba(139, 92, 246, 0.2) 100%)',
          border: '1.5px solid rgba(255, 255, 255, 0.1)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#38bdf8',
          fontSize: '2.2rem',
          marginBottom: 16,
          boxShadow: '0 8px 24px rgba(0,0,0,0.3)'
        }}>
          <i className="bi bi-briefcase-fill" />
        </div>
        <h1 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.9rem', fontWeight: 800, color: 'var(--mb-text-main)', marginBottom: 6 }}>
          Service Market
        </h1>
        <p style={{ color: 'var(--mb-text-muted)', fontSize: '0.9rem' }}>
          Connectez-vous pour accéder à vos services et devis
        </p>
      </div>

      {successMsg && (
        <div style={{
          background: 'rgba(16, 185, 129, 0.1)',
          border: '1px solid rgba(16, 185, 129, 0.25)',
          borderRadius: 16,
          padding: '14px 16px',
          marginBottom: 20,
          color: '#6ee7b7',
          fontSize: '0.88rem',
          display: 'flex',
          alignItems: 'center',
          gap: 10
        }}>
          <i className="bi bi-check-circle-fill" style={{ color: '#10b981', fontSize: '1.1rem' }} />
          <span>{successMsg}</span>
        </div>
      )}

      {error && (
        <div style={{
          background: 'rgba(239, 68, 68, 0.1)',
          border: '1px solid rgba(239, 68, 68, 0.2)',
          borderRadius: 16,
          padding: '14px 16px',
          marginBottom: 20,
          color: '#fca5a5',
          fontSize: '0.88rem',
          display: 'flex',
          alignItems: 'center',
          gap: 10
        }}>
          <i className="bi bi-exclamation-circle-fill" style={{ color: '#ef4444', fontSize: '1.1rem' }} />
          <span>{error}</span>
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div>
          <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--mb-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
            Nom d'utilisateur / Email / Téléphone
          </label>
          <div style={{ position: 'relative' }}>
            <i className="bi bi-person" style={{
              position: 'absolute',
              left: 16,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--mb-text-sub)',
              fontSize: '1.1rem'
            }} />
            <input
              type="text"
              required
              placeholder="Ex: jean_dupont ou 90XXXXXX"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              style={{
                width: '100%',
                padding: '15px 16px 15px 44px',
                background: 'var(--mb-input-bg, var(--mb-bg))',
                border: '1.5px solid var(--mb-input-border)',
                borderRadius: 16,
                color: 'var(--mb-text-main)',
                fontSize: '0.95rem',
                outline: 'none',
                transition: 'all 0.2s'
              }}
            />
          </div>
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--mb-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
            Mot de passe
          </label>
          <div style={{ position: 'relative' }}>
            <i className="bi bi-lock" style={{
              position: 'absolute',
              left: 16,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--mb-text-sub)',
              fontSize: '1.1rem'
            }} />
            <input
              type={showPassword ? 'text' : 'password'}
              required
              placeholder="Votre mot de passe"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={{
                width: '100%',
                padding: '15px 44px 15px 44px',
                background: 'var(--mb-input-bg, var(--mb-bg))',
                border: '1.5px solid var(--mb-input-border)',
                borderRadius: 16,
                color: 'var(--mb-text-main)',
                fontSize: '0.95rem',
                outline: 'none',
                transition: 'all 0.2s'
              }}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              style={{
                position: 'absolute',
                right: 16,
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'none',
                border: 'none',
                color: 'var(--mb-text-sub)',
                cursor: 'pointer',
                fontSize: '1.1rem',
                display: 'flex',
                alignItems: 'center'
              }}
            >
              <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`} />
            </button>
          </div>
        </div>

        <div style={{ textAlign: 'right', marginTop: -4 }}>
          <span
            onClick={() => { setShowForgot(true); setForgotSent(false); setForgotEmail(''); setForgotError(''); }}
            style={{ color: '#38bdf8', fontSize: '0.85rem', fontWeight: 700, cursor: 'pointer' }}
          >
            Mot de passe oublié ?
          </span>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="mb-btn mb-btn-primary mb-btn-pill"
          style={{
            marginTop: 10,
            background: 'linear-gradient(135deg, #0284c7 0%, #4f46e5 100%)',
            boxShadow: '0 10px 25px rgba(2, 132, 199, 0.25)'
          }}
        >
          {loading ? (
            <>
              <span className="login-spinner" style={{ marginRight: 8 }} />
              {slowServer ? 'Le serveur démarre, patientez...' : 'Connexion...'}
            </>
          ) : (
            <><i className="bi bi-box-arrow-in-right" /> Se connecter</>
          )}
        </button>
      </form>

      {/* Divider */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '24px 0 16px' }}>
        <div style={{ flex: 1, height: 1, background: 'var(--mb-border)' }} />
        <span style={{ color: 'var(--mb-text-muted)', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>ou</span>
        <div style={{ flex: 1, height: 1, background: 'var(--mb-border)' }} />
      </div>

      {/* Google Login Button */}
      <div style={{ marginBottom: 20 }}>
        <GoogleLoginButton
          onSuccess={data => {
            // Stocker d'abord dans localStorage avant la navigation
            if (data.access) localStorage.setItem('token', data.access);
            if (data.refresh) localStorage.setItem('refresh_token', data.refresh);
            if (data.user) localStorage.setItem('sm_cached_user', JSON.stringify(data.user));
            localStorage.setItem('sm_login_method', 'google');
            login(data);
            const type = data?.user?.type_compte;
            if (data?.user?.is_staff || type === 'admin' || type === 'prestataire') {
              window.location.replace(data?.is_new ? '/prestataire/atelier' : '/prestataire/dashboard');
            } else {
              window.location.replace('/');
            }
          }}
          onError={setError}
        />
      </div>

      {/* Register Links */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <Link to="/register?role=client" className="mb-btn mb-btn-secondary" style={{ padding: '12px 10px', fontSize: '0.82rem', borderRadius: 14, textDecoration: 'none', background: 'rgba(2, 132, 199, 0.05)', border: '1.5px solid rgba(2, 132, 199, 0.2)', color: '#38bdf8' }}>
          <i className="bi bi-person-plus" /> Inscr. Client
        </Link>
        <Link to="/register?role=prestataire" className="mb-btn mb-btn-secondary" style={{ padding: '12px 10px', fontSize: '0.82rem', borderRadius: 14, textDecoration: 'none', background: 'rgba(16, 185, 129, 0.05)', border: '1.5px solid rgba(16, 185, 129, 0.2)', color: '#34d399' }}>
          <i className="bi bi-briefcase" /> Inscr. Pro
        </Link>
      </div>

      {/* Skip/Back link */}
      <div style={{ textAlign: 'center', marginTop: 24 }}>
        <Link to="/" onClick={() => sessionStorage.setItem('sm_skipped_login', 'true')} style={{ color: 'var(--mb-text-sub)', fontSize: '0.88rem', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <i className="bi bi-arrow-left" /> Continuer sans connexion
        </Link>
      </div>

      {/* ── Modale : Mot de passe oublié ─────────────────── */}
      {showForgot && (
        <div
          onClick={() => setShowForgot(false)}
          style={{
            position: 'fixed', inset: 0, zIndex: 9999,
            background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)',
            display: 'flex', alignItems: 'flex-end', justifyContent: 'center'
          }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              background: '#0f1e33',
              border: '1px solid var(--mb-border)',
              borderRadius: '24px 24px 0 0',
              padding: '28px 24px 40px',
              width: '100%', maxWidth: 480
            }}
          >
            {/* Drag handle */}
            <div style={{ width: 40, height: 4, borderRadius: 2, background: '#1e293b', margin: '0 auto 20px' }} />

            {forgotSent ? (
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '3rem', marginBottom: 16 }}>📧</div>
                <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.3rem', fontWeight: 800, color: 'var(--mb-text-main)', margin: '0 0 10px' }}>
                  Email envoyé !
                </h3>
                <p style={{ color: 'var(--mb-text-muted)', fontSize: '0.88rem', lineHeight: 1.5, marginBottom: 24 }}>
                  Si <strong style={{ color: 'var(--mb-text-main)' }}>{forgotEmail}</strong> est associé à un compte,
                  vous recevrez un lien de réinitialisation dans quelques minutes.
                </p>
                <button
                  className="mb-btn mb-btn-primary mb-btn-pill"
                  style={{ width: '100%' }}
                  onClick={() => setShowForgot(false)}
                >
                  <i className="bi bi-check2" /> Compris
                </button>
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20 }}>
                  <div style={{
                    width: 48, height: 48, borderRadius: 16,
                    background: 'rgba(56,189,248,0.12)', color: '#38bdf8',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: '1.4rem', flexShrink: 0
                  }}>
                    <i className="bi bi-key-fill" />
                  </div>
                  <div>
                    <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.1rem', fontWeight: 800, color: 'var(--mb-text-main)', margin: 0 }}>
                      Mot de passe oublié
                    </h3>
                    <p style={{ color: 'var(--mb-text-sub)', fontSize: '0.8rem', margin: '2px 0 0' }}>
                      Entrez votre email pour recevoir un lien de réinitialisation
                    </p>
                  </div>
                </div>

                <div style={{ marginBottom: 16 }}>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--mb-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
                    Adresse email
                  </label>
                  <div style={{ position: 'relative' }}>
                    <i className="bi bi-envelope" style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: '#475569', fontSize: '1.1rem' }} />
                    <input
                      type="email"
                      autoFocus
                      placeholder="votre@email.com"
                      value={forgotEmail}
                      onChange={e => setForgotEmail(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && handleForgotPassword()}
                      style={{
                        width: '100%', padding: '14px 16px 14px 44px',
                        background: 'var(--mb-bg)',
                        border: `1.5px solid ${forgotError ? 'rgba(239,68,68,0.4)' : '#1e293b'}`,
                        borderRadius: 14, color: 'var(--mb-text-main)',
                        fontSize: '0.95rem', outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>
                </div>

                {forgotError && (
                  <div style={{
                    background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)',
                    borderRadius: 12, padding: '10px 14px', color: '#fca5a5',
                    fontSize: '0.83rem', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8
                  }}>
                    <i className="bi bi-exclamation-circle-fill" style={{ color: '#ef4444' }} />
                    {forgotError}
                  </div>
                )}

                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    className="mb-btn mb-btn-secondary"
                    style={{ flex: 1 }}
                    onClick={() => setShowForgot(false)}
                  >
                    Annuler
                  </button>
                  <button
                    className="mb-btn mb-btn-primary"
                    style={{ flex: 2 }}
                    onClick={handleForgotPassword}
                    disabled={forgotLoading}
                  >
                    {forgotLoading
                      ? <><span className="login-spinner" style={{ marginRight: 8 }} /> Envoi...</>
                      : <><i className="bi bi-send-fill" /> Envoyer le lien</>
                    }
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

