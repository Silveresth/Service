import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import GoogleLoginButton from '../../components/GoogleLoginButton';

const LOGIN_STYLES = `
@keyframes login-fadeUp {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}

.login-container {
  font-family: var(--font-body);
  min-height: calc(100vh - 68px);
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  background: var(--bg);
}

/* --- Panneau visuel --- */
.login-left-pane {
  position: relative;
  margin: 16px 0 16px 16px;
  border-radius: var(--r-xl);
  overflow: hidden;
  background: var(--inverse);
  display: flex;
  align-items: flex-end;
}
.login-left-pane img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: .78;
}
.login-left-pane::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(to top, rgba(var(--shade-rgb), .88) 0%, rgba(var(--shade-rgb), .1) 60%);
}
.login-left-copy {
  position: relative;
  z-index: 1;
  padding: 48px;
  color: #fff;
}
.login-left-title {
  font-family: var(--font-display);
  font-weight: var(--display-weight);
  letter-spacing: var(--display-tracking);
  font-size: clamp(2rem, 3.4vw, 2.9rem);
  line-height: 1.05;
  color: #fff;
  margin: 0 0 16px;
  max-width: 16ch;
}
.login-left-desc {
  color: rgba(255, 255, 255, .78);
  line-height: 1.6;
  font-size: 1rem;
  max-width: 40ch;
  margin: 0 0 32px;
}
.login-stats-grid {
  display: flex;
  gap: 36px;
  border-top: 1px solid rgba(255, 255, 255, .2);
  padding-top: 22px;
}
.login-stat-num {
  font-family: var(--font-display);
  font-weight: var(--display-weight);
  font-size: 1.6rem;
  line-height: 1;
  color: #fff;
}
.login-stat-label {
  color: rgba(255, 255, 255, .7);
  font-size: .8rem;
  margin-top: 6px;
}

/* --- Formulaire --- */
.login-right-pane {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 56px 40px;
}
.login-form-box {
  width: 100%;
  max-width: 400px;
  animation: login-fadeUp .4s ease-out both;
}
.login-mobile-logo { display: none; margin-bottom: 28px; }
.login-mobile-logo img { width: 44px; height: 44px; border-radius: var(--r-md); object-fit: cover; }
.login-right-title {
  font-family: var(--font-display);
  font-weight: var(--display-weight);
  letter-spacing: var(--display-tracking);
  color: var(--ink);
  font-size: 2.2rem;
  margin: 0 0 8px;
}
.login-right-desc { color: var(--ink-3); font-size: .95rem; margin-bottom: 32px; }
.login-input-group { display: flex; flex-direction: column; gap: 18px; }
.login-field { display: flex; flex-direction: column; gap: 7px; }
.login-field-label { font-weight: 600; font-size: .86rem; color: var(--ink-2); }
.login-input-wrapper {
  display: flex;
  align-items: center;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--r-md);
  overflow: hidden;
  transition: border-color .15s ease, box-shadow .15s ease;
}
.login-input-wrapper:focus-within {
  border-color: var(--accent);
  box-shadow: 0 0 0 3px rgba(var(--accent-rgb), .16);
}
.login-input-icon { padding: 0 10px 0 14px; color: var(--ink-4); font-size: 1.05rem; }
.login-input-wrapper:focus-within .login-input-icon { color: var(--accent); }
.login-input-field,
.login-input-wrapper input.login-input-field {
  flex: 1;
  min-width: 0;
  padding: 13px 14px 13px 0;
  border: 0 !important;
  box-shadow: none !important;
  outline: none;
  font-size: .97rem;
  color: var(--ink);
  background: transparent;
  font-family: inherit;
}
.login-pw-toggle {
  padding: 0 14px;
  align-self: stretch;
  background: none;
  border: 0;
  cursor: pointer;
  color: var(--ink-3);
  font-size: 1.05rem;
  display: flex;
  align-items: center;
}
.login-pw-toggle:hover { color: var(--ink); }
.login-submit-btn {
  width: 100%;
  height: 50px;
  border-radius: var(--r-md);
  border: 0;
  background: var(--accent);
  color: var(--on-accent);
  font-weight: 600;
  font-size: 1rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  transition: background-color .15s ease;
  font-family: inherit;
  margin-top: 6px;
}
.login-submit-btn:hover:not(:disabled) { background: var(--accent-strong); }
.login-submit-btn:disabled { opacity: .6; cursor: not-allowed; }
.login-spinner {
  width: 18px;
  height: 18px;
  border: 2px solid rgba(255, 255, 255, .35);
  border-top-color: currentColor;
  border-radius: 50%;
  animation: login-spin .7s linear infinite;
  display: inline-block;
}
@keyframes login-spin { to { transform: rotate(360deg); } }
.login-divider { display: flex; align-items: center; gap: 14px; margin: 28px 0 20px; }
.login-divider-line { flex: 1; height: 1px; background: var(--line); }
.login-divider-text { color: var(--ink-3); font-size: .82rem; }
.login-register-options { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.login-register-link {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 46px;
  border-radius: var(--r-md);
  text-decoration: none;
  font-weight: 600;
  font-size: .92rem;
  border: 1px solid var(--line-strong);
  color: var(--ink);
  background: var(--surface);
  transition: border-color .15s ease, background-color .15s ease;
}
.login-register-link:hover { border-color: var(--ink-3); color: var(--ink); }
.login-register-link.client i { color: var(--accent); }
.login-register-link.provider i { color: var(--success); }
.login-forgot {
  align-self: flex-end;
  color: var(--ink-2);
  font-size: .86rem;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.login-forgot:hover { color: var(--ink); }
.login-back-home { text-align: center; margin-top: 26px; }
.login-back-home-link {
  color: var(--ink-3);
  font-size: .9rem;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.login-back-home-link:hover { color: var(--ink); }

@media (max-width: 900px) {
  .login-container { grid-template-columns: 1fr; min-height: auto; }
  .login-left-pane { display: none; }
  .login-right-pane { padding: 40px 20px 56px; }
  .login-mobile-logo { display: block; }
}
`;

export default function Login() {
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const redirectAfterLogin = (data) => {
    login(data);
    const type = data?.user?.type_compte;
    if (data?.user?.is_staff || type === 'admin') {
      navigate('/admin-dashboard', { replace: true });
    } else if (type === 'prestataire') {
      navigate('/prestataire-dashboard', { replace: true });
    } else {
      navigate('/services', { replace: true });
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
      <style>{LOGIN_STYLES}</style>
      <div className="login-container">
        {/* --- PANNEAU GAUCHE (DESKTOP ILLUSTRATION) --- */}
        <div className="login-left-pane">
          <img src="/hero_marketplace.jpg" alt="" />
          <div className="login-left-copy">
            <h2 className="login-left-title">Les artisans de confiance, au même endroit.</h2>
            <p className="login-left-desc">
              Réservez, échangez et payez vos prestataires à Lomé sans passer dix coups de fil.
            </p>
            <div className="login-stats-grid">
              <div>
                <div className="login-stat-num">500+</div>
                <div className="login-stat-label">artisans</div>
              </div>
              <div>
                <div className="login-stat-num">1 000+</div>
                <div className="login-stat-label">services</div>
              </div>
              <div>
                <div className="login-stat-num">98 %</div>
                <div className="login-stat-label">satisfaction</div>
              </div>
            </div>
          </div>
        </div>

        {/* --- PANNEAU DROIT (FORMULAIRE) --- */}
        <div className="login-right-pane">
          <div className="login-form-box">
            
            {/* Logo Mobile uniquement */}
            <div className="login-mobile-logo">
              <img src="/SM.jpg" alt="Service Market" />
            </div>

            <h3 className="login-right-title">Connexion</h3>
            <p className="login-right-desc">Content de vous revoir. Entrez vos identifiants pour continuer.</p>

            {/* Message d'erreur */}
            {error && (
              <div style={{
                background: 'rgba(var(--danger-rgb), 0.1)',
                border: '1px solid rgba(var(--danger-rgb), 0.2)',
                borderRadius: 'var(--r-lg)',
                padding: '14px 18px',
                marginBottom: '24px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                color: 'var(--danger)',
                fontSize: '0.9rem',
                animation: 'login-fadeUp 0.3s ease'
              }}>
                <i className="bi bi-exclamation-circle-fill" style={{ color: 'var(--danger)', fontSize: '1.1rem' }} />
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
                <label className="login-field-label">Mot de passe</label>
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
                    aria-label={showPw ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  >
                    <i className={`bi bi-eye${showPw ? '-slash' : ''}`} />
                  </button>
                </div>
                <Link to="/mot-de-passe-oublie" className="login-forgot">Mot de passe oublié ?</Link>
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
            <GoogleLoginButton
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

            {/* Retour à l'accueil */}
            <div className="login-back-home">
              <Link to="/" className="login-back-home-link">
                <i className="bi bi-arrow-left" /> Retour à l'accueil
              </Link>
            </div>

          </div>
        </div>
      </div>
    </>
  );
}