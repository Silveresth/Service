import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import GoogleLoginButton from '../../components/GoogleLoginButton';
import '../../styles/login.css';


export default function Login() {
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [googleRole, setGoogleRole] = useState('client');
  const { login, logout, user } = useAuth();
  const navigate = useNavigate();

  const handleGuestContinue = (e) => {
    e.preventDefault();
    logout();
    navigate('/');
  };

  useEffect(() => {
    // Si l'utilisateur est déjà connecté à l'arrivée sur la page, le rediriger
    if (user && !loading) {
      const type = user?.type_compte;
      if (user?.is_staff || type === 'admin') navigate('/admin-dashboard', { replace: true });
      else if (type === 'prestataire') navigate('/prestataire-dashboard', { replace: true });
      else navigate('/services', { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // ⚠️ Intentionnellement vide: on vérifie SEULEMENT au montage du composant

  const redirectAfterLogin = (data) => {
    login(data);
    const type = data?.user?.type_compte;
    if (data?.user?.is_staff || type === 'admin') {
      navigate('/admin-dashboard');
    } else if (type === 'prestataire') {
      navigate('/prestataire-dashboard');
    } else {
      navigate('/services');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/auth/login/', form);
      redirectAfterLogin(res.data);
    } catch (err) {
      setError("Nom d'utilisateur ou mot de passe incorrect.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="login-container">
        {/* --- PANNEAU GAUCHE (DESKTOP ILLUSTRATION) --- */}
        <div className="login-left-pane">
          <div className="glow-orb-1"></div>
          <div className="glow-orb-2"></div>
          
          <div className="login-glass-card">
            <div className="login-logo-circle">
              <i className="bi bi-briefcase-fill" />
            </div>
            <h2 className="login-left-title">Services Market</h2>
            <p className="login-left-desc">
              La plateforme moderne de mise en relation entre clients et artisans de confiance au Togo.
            </p>

            <div className="login-stats-grid">
              <div>
                <div className="login-stat-num">500+</div>
                <div className="login-stat-label">Artisans</div>
              </div>
              <div>
                <div className="login-stat-num">1k+</div>
                <div className="login-stat-label">Services</div>
              </div>
              <div>
                <div className="login-stat-num">98%</div>
                <div className="login-stat-label">Satisfaction</div>
              </div>
            </div>
          </div>
        </div>

        {/* --- PANNEAU DROIT (FORMULAIRE) --- */}
        <div className="login-right-pane">
          <div className="login-form-box">
            
            {/* Logo Mobile uniquement */}
            <div className="login-mobile-logo">
              <div className="login-logo-circle" style={{ width: 64, height: 64, borderRadius: 18, marginBottom: 16 }}>
                <i className="bi bi-briefcase-fill" style={{ fontSize: '1.8rem' }} />
              </div>
            </div>

            <h3 className="login-right-title">Connexion</h3>
            <p className="login-right-desc">Heureux de vous revoir ! Entrez vos accès pour continuer.</p>

            {/* Message d'erreur */}
            {error && (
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
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="login-input-group">
              {/* Username */}
              <div className="login-field">
                <label className="login-field-label">Nom d'utilisateur ou Téléphone</label>
                <div className="login-input-wrapper">
                  <i className="bi bi-person login-input-icon" />
                  <input
                    type="text"
                    required
                    placeholder="Ex: jean_dupont ou 90XXXXXX"
                    value={form.username}
                    onChange={e => setForm({ ...form, username: e.target.value })}
                    className="login-input-field"
                  />
                </div>
              </div>

              {/* Password */}
              <div className="login-field">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <label className="login-field-label">Mot de passe</label>
                  <Link
                    to="/mot-de-passe-oublie"
                    style={{
                      fontSize: '0.75rem',
                      color: '#38bdf8',
                      textDecoration: 'none',
                      fontWeight: 600,
                      letterSpacing: '0.01em',
                      transition: 'color 0.2s',
                    }}
                    onMouseEnter={e => e.currentTarget.style.color = '#7dd3fc'}
                    onMouseLeave={e => e.currentTarget.style.color = '#38bdf8'}
                  >
                    Mot de passe oublié ?
                  </Link>
                </div>
                <div className="login-input-wrapper">
                  <i className="bi bi-lock login-input-icon" />
                  <input
                    type={showPw ? 'text' : 'password'}
                    required
                    placeholder="Votre mot de passe"
                    value={form.password}
                    onChange={e => setForm({ ...form, password: e.target.value })}
                    className="login-input-field"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw(!showPw)}
                    className="login-pw-toggle"
                  >
                    <i className={`bi bi-eye${showPw ? '-slash' : ''}`} />
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                className="login-submit-btn"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <span className="login-spinner" />
                    Connexion en cours...
                  </>
                ) : (
                  <>
                    <i className="bi bi-box-arrow-in-right" />
                    Se connecter
                  </>
                )}
              </button>
            </form>

            {/* Connexion Google */}
            <div className="login-divider">
              <div className="login-divider-line" />
              <span className="login-divider-text">ou</span>
              <div className="login-divider-line" />
            </div>
            {/* Sélection de rôle Google */}
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              maxWidth: 320,
              margin: '0 auto 14px',
              width: '100%'
            }}>
              <span style={{ fontSize: '0.78rem', color: '#94a3b8', textAlign: 'center', fontWeight: 600 }}>
                Rôle pour une première inscription avec Google :
              </span>
              <div style={{
                display: 'flex',
                background: 'rgba(255,255,255,0.03)',
                border: '1.5px solid rgba(255,255,255,0.06)',
                borderRadius: '16px',
                padding: '4px',
                width: '100%',
                boxSizing: 'border-box'
              }}>
                <button
                  type="button"
                  onClick={() => setGoogleRole('client')}
                  style={{
                    flex: 1,
                    padding: '8px 12px',
                    borderRadius: '12px',
                    border: 'none',
                    background: googleRole === 'client' ? '#38bdf8' : 'transparent',
                    color: googleRole === 'client' ? '#030712' : '#94a3b8',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                >
                  👤 Client
                </button>
                <button
                  type="button"
                  onClick={() => setGoogleRole('prestataire')}
                  style={{
                    flex: 1,
                    padding: '8px 12px',
                    borderRadius: '12px',
                    border: 'none',
                    background: googleRole === 'prestataire' ? '#10b981' : 'transparent',
                    color: googleRole === 'prestataire' ? '#030712' : '#94a3b8',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                >
                  💼 Artisan
                </button>
              </div>
            </div>

            <GoogleLoginButton
              typeCompte={googleRole}
              onSuccess={redirectAfterLogin}
              onError={(msg) => setError(msg)}
            />

            {/* Séparateur */}
            <div className="login-divider">
              <div className="login-divider-line" />
              <span className="login-divider-text">Nouveau sur la plateforme ?</span>
              <div className="login-divider-line" />
            </div>

            {/* Boutons d'inscription */}
            <div className="login-register-options">
              <Link to="/inscription-client" className="login-register-link client">
                <i className="bi bi-person-plus" /> Espace Client
              </Link>
              <Link to="/inscription-prestataire" className="login-register-link provider">
                <i className="bi bi-briefcase" /> Espace Pro
              </Link>
            </div>

              <div className="login-back-home" style={{ marginTop: '28px' }}>
                <Link to="/" onClick={handleGuestContinue} className="login-back-home-link" style={{
                  background: 'rgba(56, 189, 248, 0.08)',
                  border: '1.5px solid rgba(56, 189, 248, 0.2)',
                  borderRadius: '16px',
                  padding: '14px 24px',
                  color: '#38bdf8',
                  fontWeight: 800,
                  fontSize: '0.9rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  transition: 'all 0.2s',
                  width: '100%',
                  boxSizing: 'border-box',
                  textDecoration: 'none'
                }}
                onMouseOver={e => {
                  e.currentTarget.style.background = 'rgba(56, 189, 248, 0.15)';
                  e.currentTarget.style.borderColor = 'rgba(56, 189, 248, 0.35)';
                }}
                onMouseOut={e => {
                  e.currentTarget.style.background = 'rgba(56, 189, 248, 0.08)';
                  e.currentTarget.style.borderColor = 'rgba(56, 189, 248, 0.2)';
                }}
                >
                  <i className="bi bi-eye-fill" /> Continuer en tant qu'invité ⚡
                </Link>
              </div>

          </div>
        </div>
      </div>
    </>
  );
}