import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../../api/axios';
import '../../styles/login.css';

export default function ResetPassword() {
  const { uid, token } = useParams();
  const navigate = useNavigate();

  const [password, setPassword]   = useState('');
  const [confirm, setConfirm]     = useState('');
  const [showPw, setShowPw]       = useState(false);
  const [showCf, setShowCf]       = useState(false);
  const [status, setStatus]       = useState('idle'); // 'idle' | 'loading' | 'success' | 'error'
  const [message, setMessage]     = useState('');
  const [linkValid, setLinkValid] = useState(true);

  // Vérifie que uid et token sont présents dans l'URL
  useEffect(() => {
    if (!uid || !token) {
      setLinkValid(false);
      setMessage('Lien de réinitialisation invalide ou incomplet.');
    }
  }, [uid, token]);

  const passwordsMatch = password && confirm && password === confirm;
  const passwordLong   = password.length >= 8;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!passwordLong) {
      setMessage('Le mot de passe doit contenir au moins 8 caractères.');
      setStatus('error');
      return;
    }
    if (!passwordsMatch) {
      setMessage('Les deux mots de passe ne correspondent pas.');
      setStatus('error');
      return;
    }

    setStatus('loading');
    setMessage('');
    try {
      const res = await api.post('/auth/reset-password/', { uid, token, password });
      setMessage(res.data?.success || 'Mot de passe réinitialisé avec succès !');
      setStatus('success');
      // Redirection automatique après 3s
      setTimeout(() => navigate('/login'), 3000);
    } catch (err) {
      const msg = err.response?.data?.error || 'Lien invalide ou expiré. Demandez un nouveau lien.';
      setMessage(msg);
      setStatus('error');
    }
  };

  return (
    <>
      <div className="login-container">
        {/* --- PANNEAU GAUCHE --- */}
        <div className="login-left-pane">
          <div className="glow-orb-1" />
          <div className="glow-orb-2" />
          <div className="login-glass-card">
            <div className="login-logo-circle">
              <i className="bi bi-key-fill" />
            </div>
            <h2 className="login-left-title">Nouveau mot de passe</h2>
            <p className="login-left-desc">
              Choisissez un mot de passe fort d'au moins 8 caractères.
              Évitez les mots de passe trop simples ou déjà utilisés ailleurs.
            </p>
            <div className="login-stats-grid">
              <div>
                <div className="login-stat-num">8+</div>
                <div className="login-stat-label">Caractères min.</div>
              </div>
              <div>
                <div className="login-stat-num">🔒</div>
                <div className="login-stat-label">Chiffré</div>
              </div>
              <div>
                <div className="login-stat-num">✅</div>
                <div className="login-stat-label">Sécurisé</div>
              </div>
            </div>
          </div>
        </div>

        {/* --- PANNEAU DROIT --- */}
        <div className="login-right-pane">
          <div className="login-form-box">

            {/* Logo Mobile */}
            <div className="login-mobile-logo">
              <div className="login-logo-circle" style={{ width: 64, height: 64, borderRadius: 18, marginBottom: 16 }}>
                <i className="bi bi-key-fill" style={{ fontSize: '1.8rem' }} />
              </div>
            </div>

            <h3 className="login-right-title">Choisir un nouveau mot de passe</h3>
            <p className="login-right-desc">
              Entrez et confirmez votre nouveau mot de passe ci-dessous.
            </p>

            {/* Lien invalide */}
            {!linkValid && (
              <div style={{
                background: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.2)',
                borderRadius: '16px',
                padding: '18px 20px',
                marginBottom: '24px',
                animation: 'login-fadeUp 0.3s ease'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                  <i className="bi bi-x-circle-fill" style={{ color: '#ef4444', fontSize: '1.3rem' }} />
                  <span style={{ color: '#fca5a5', fontWeight: 700 }}>Lien invalide</span>
                </div>
                <p style={{ color: '#fca5a5', fontSize: '0.88rem', lineHeight: 1.6, margin: 0 }}>
                  {message}
                </p>
                <Link to="/mot-de-passe-oublie" style={{
                  display: 'inline-block',
                  marginTop: 12,
                  color: '#38bdf8',
                  fontSize: '0.88rem',
                  textDecoration: 'none',
                  fontWeight: 600
                }}>
                  → Demander un nouveau lien
                </Link>
              </div>
            )}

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
                  <span style={{ color: '#34d399', fontWeight: 700, fontSize: '0.95rem' }}>
                    Mot de passe mis à jour !
                  </span>
                </div>
                <p style={{ color: '#6ee7b7', fontSize: '0.88rem', lineHeight: 1.6, margin: 0 }}>
                  {message}
                </p>
                <p style={{ color: '#94a3b8', fontSize: '0.82rem', margin: 0 }}>
                  Vous allez être redirigé vers la connexion dans quelques secondes…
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

            {/* Formulaire — masqué après succès ou lien invalide */}
            {linkValid && status !== 'success' && (
              <form onSubmit={handleSubmit} className="login-input-group">
                {/* Nouveau mot de passe */}
                <div className="login-field">
                  <label className="login-field-label">Nouveau mot de passe</label>
                  <div className="login-input-wrapper">
                    <i className="bi bi-lock login-input-icon" />
                    <input
                      type={showPw ? 'text' : 'password'}
                      required
                      placeholder="Min. 8 caractères"
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      className="login-input-field"
                      autoComplete="new-password"
                      disabled={status === 'loading'}
                    />
                    <button type="button" onClick={() => setShowPw(!showPw)} className="login-pw-toggle">
                      <i className={`bi bi-eye${showPw ? '-slash' : ''}`} />
                    </button>
                  </div>
                  {/* Indicateur de force */}
                  {password && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                      <div style={{
                        height: 3,
                        flex: 1,
                        borderRadius: 4,
                        background: passwordLong ? 'linear-gradient(90deg, #10b981, #34d399)' : '#ef4444',
                        transition: 'background 0.3s',
                      }} />
                      <span style={{
                        fontSize: '0.75rem',
                        color: passwordLong ? '#34d399' : '#ef4444',
                        fontWeight: 600,
                      }}>
                        {passwordLong ? '✓ OK' : 'Trop court'}
                      </span>
                    </div>
                  )}
                </div>

                {/* Confirmer le mot de passe */}
                <div className="login-field">
                  <label className="login-field-label">Confirmer le mot de passe</label>
                  <div className="login-input-wrapper" style={{
                    borderColor: confirm && !passwordsMatch ? 'rgba(239, 68, 68, 0.5)' : undefined
                  }}>
                    <i className="bi bi-lock-fill login-input-icon" />
                    <input
                      type={showCf ? 'text' : 'password'}
                      required
                      placeholder="Répétez le mot de passe"
                      value={confirm}
                      onChange={e => setConfirm(e.target.value)}
                      className="login-input-field"
                      autoComplete="new-password"
                      disabled={status === 'loading'}
                    />
                    <button type="button" onClick={() => setShowCf(!showCf)} className="login-pw-toggle">
                      <i className={`bi bi-eye${showCf ? '-slash' : ''}`} />
                    </button>
                  </div>
                  {confirm && !passwordsMatch && (
                    <span style={{ fontSize: '0.78rem', color: '#ef4444', marginTop: 4, fontWeight: 600 }}>
                      ✗ Les mots de passe ne correspondent pas
                    </span>
                  )}
                  {passwordsMatch && (
                    <span style={{ fontSize: '0.78rem', color: '#10b981', marginTop: 4, fontWeight: 600 }}>
                      ✓ Les mots de passe correspondent
                    </span>
                  )}
                </div>

                <button
                  type="submit"
                  className="login-submit-btn"
                  disabled={status === 'loading' || !passwordLong || !passwordsMatch}
                  style={{ marginTop: 8 }}
                >
                  {status === 'loading' ? (
                    <>
                      <span className="login-spinner" />
                      Mise à jour en cours...
                    </>
                  ) : (
                    <>
                      <i className="bi bi-check2-circle" />
                      Enregistrer le nouveau mot de passe
                    </>
                  )}
                </button>
              </form>
            )}

            {/* Retour connexion */}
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
