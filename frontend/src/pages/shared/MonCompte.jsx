import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import api from '../../api/axios';
import { telechargerReleve } from '../../utils/releve';
import BoutonMaPosition from '../../components/BoutonMaPosition';

const MC_STYLES = `
  /* Police uniformisée: Plus Jakarta Sans */

  .mc-page {

  /* Hero */
  .mc-hero {
    background: var(--inverse);
    padding: 40px 0 70px; color: var(--on-accent); position: relative; overflow: hidden;
  }
  .mc-hero::after {
    content: ''; position: absolute; bottom: -2px; left: 0; right: 0;
    height: 40px; background: var(--accent-soft);
    clip-path: ellipse(55% 100% at 50% 100%);
  }
  .mc-hero-deco {
    position: absolute; border-radius: 50%;
    border: 1px solid rgba(255,255,255,0.06); pointer-events: none;
  }
  .mc-hero-inner {
    max-width: 720px; margin: 0 auto; padding: 0 24px;
    position: relative; z-index: 1; text-align: center;
  }
  .mc-avatar {
    width: 88px; height: 88px; border-radius: 50%;
    background: rgba(255,255,255,0.14);
    border: 3px solid rgba(255,255,255,0.28);
    display: flex; align-items: center; justify-content: center;
    font-size: 2rem; font-weight: 800;

    margin: 0 auto 16px; color: var(--on-inverse);
    box-shadow: 0 8px 28px rgba(0,0,0,0.2);
  }
  .mc-username {
    font-family: var(--font-body); font-weight: 800;
    font-size: 1.6rem; margin: 0 0 8px;

  }

  .mc-type-badge {
    display: inline-flex; align-items: center; gap: 7px;
    padding: 5px 16px; border-radius: 50px;
    font-size: 0.82rem; font-weight: 700;
    border: 1px solid rgba(255,255,255,0.25);
    background: rgba(255,255,255,0.12);
    -webkit-backdrop-filter: blur(6px);
    backdrop-filter: blur(6px);
  }

  /* Layout */
  .mc-layout {
    max-width: 720px; margin: -36px auto 0;
    padding: 0 24px; position: relative; z-index: 2;
    display: flex; flex-direction: column; gap: 16px;
  }

  /* Cards */
  .mc-card {
    background: var(--surface); border-radius: var(--r-xl);
    border: 1.5px solid var(--accent-line);
    box-shadow: var(--shadow-md);
    overflow: hidden;
    animation: mc-in 0.35s ease both;
  }
  @keyframes mc-in { from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:translateY(0)} }

  .mc-card-header {
    padding: 18px 22px;
    border-bottom: 1px solid var(--line);
    display: flex; align-items: center; justify-content: space-between;
  }
  .mc-card-title {
    font-family: var(--font-body); font-weight: 800; font-size: 0.95rem;

    color: var(--ink); margin: 0;
    display: flex; align-items: center; gap: 10px;
  }
  .mc-card-title i { color: var(--accent); }
  .mc-card-body { padding: 22px; }

  /* Info rows (read mode) */
  .mc-info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  @media(max-width:500px) { .mc-info-grid { grid-template-columns: 1fr; } }
  .mc-info-item { background: var(--accent-soft); border-radius: var(--r-md); padding: 12px 16px; border: 1px solid var(--line); }
  .mc-info-lbl { font-size: 0.68rem; text-transform: uppercase; letter-spacing: .06em; color: var(--ink-3); font-weight: 700; margin-bottom: 4px; }
  .mc-info-val { font-size: 0.9rem; font-weight: 600; color: var(--ink); display: flex; align-items: center; gap: 8px; }
  .mc-info-val i { color: var(--accent); font-size: 0.85rem; }

  /* Edit form */
  .mc-field { margin-bottom: 16px; }
  .mc-label { display: block; font-size: 0.8rem; font-weight: 700; color: var(--ink-2); margin-bottom: 7px; letter-spacing: .02em; }
  .mc-input-wrap {
    display: flex; align-items: center;
    border: 1.5px solid var(--line); border-radius: var(--r-md); background: var(--surface-2);
    transition: border-color .2s, box-shadow .2s, background .2s;
  }
  .mc-input-wrap:focus-within {
    border-color: var(--accent); background: var(--surface);
    box-shadow: 0 0 0 4px rgba(var(--accent-rgb),0.10);
  }
  .mc-input-icon { padding: 0 0 0 14px; color: var(--ink-3); font-size: 0.95rem; flex-shrink: 0; transition: color .2s; }
  .mc-input-wrap:focus-within .mc-input-icon { color: var(--accent); }
  .mc-input {
    flex: 1; border: none; background: transparent;
    padding: 12px 14px; font-size: 0.9rem; color: var(--ink);
    outline: none; min-width: 0; font-family: inherit;
  }
  .mc-textarea {
    width: 100%; border: 1.5px solid var(--line); border-radius: var(--r-md);
    padding: 12px 14px; font-size: 0.9rem; color: var(--ink);
    background: var(--surface-2); outline: none; resize: vertical; font-family: inherit;
    transition: border-color .2s, box-shadow .2s;
  }
  .mc-textarea:focus { border-color: var(--accent); box-shadow: 0 0 0 4px rgba(var(--accent-rgb),0.10); background: var(--surface); }
  .mc-grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  @media(max-width:500px) { .mc-grid2 { grid-template-columns: 1fr; } }

  /* Buttons */
  .mc-btn {
    display: inline-flex; align-items: center; justify-content: center; gap: 8px;
    padding: 11px 20px; border-radius: var(--r-md); border: none;
    font-size: 0.88rem; font-weight: 700; font-family: inherit;
    cursor: pointer; text-decoration: none; transition: all .2s;
  }
  .mc-btn-primary {
    background: var(--accent); color: var(--on-accent);
    box-shadow: var(--shadow-md);
  }
  .mc-btn-primary:hover:not(:disabled) { transform: translateY(-1px); box-shadow: var(--shadow-md); color: var(--on-accent); }
  .mc-btn-outline {
    border: 1.5px solid var(--line); background: var(--surface); color: var(--ink-3);
  }
  .mc-btn-outline:hover { border-color: var(--accent); color: var(--accent); background: var(--accent-soft); }
  .mc-btn-danger { background: var(--danger-soft); color: var(--danger); border: 1.5px solid rgba(var(--danger-rgb), .3); }
  .mc-btn-danger:hover { background: var(--danger-soft); }
  .mc-btn:disabled { opacity: 0.6; cursor: not-allowed; transform: none !important; }
  .mc-btn-full { width: 100%; }

  /* Nav links section */
  .mc-nav-list { display: flex; flex-direction: column; gap: 8px; }
  .mc-nav-item {
    display: flex; align-items: center; gap: 12px;
    padding: 13px 16px; border-radius: var(--r-md);
    text-decoration: none; font-weight: 700; font-size: 0.88rem;
    transition: all .2s; border: 1.5px solid transparent;
  }
  .mc-nav-item.primary { background: var(--accent); color: var(--on-accent); box-shadow: var(--shadow-md); }
  .mc-nav-item.primary:hover { transform: translateY(-1px); box-shadow: var(--shadow-md); color: var(--on-accent); }
  .mc-nav-item.outline { background: var(--surface); color: var(--ink-3); border-color: var(--line); }
  .mc-nav-item.outline:hover { border-color: var(--accent); color: var(--accent); background: var(--accent-soft); }
  .mc-nav-item.danger { background: var(--danger-soft); color: var(--danger); border-color: rgba(var(--danger-rgb), .3); cursor: pointer; }
  .mc-nav-item.danger:hover { background: var(--danger-soft); }
  .mc-nav-item i { font-size: 1.1rem; flex-shrink: 0; }
  .mc-nav-item span { flex: 1; }
  .mc-nav-item .mc-nav-arrow { opacity: 0.5; margin-left: auto; font-size: 0.85rem; }

  /* Collapsible password */
  .mc-collapse { overflow: hidden; transition: max-height .3s ease; }
  .mc-collapse.closed { max-height: 0; }
  .mc-collapse.open { max-height: 600px; }

  /* Eye toggle */
  .mc-eye { background: none; border: none; cursor: pointer; padding: 0 14px; color: var(--ink-3); transition: color .2s; }
  .mc-eye:hover { color: var(--accent); }

  /* Spinner */
  .mc-spinner { width: 16px; height: 16px; border: 2px solid rgba(255,255,255,0.4); border-top-color: white; border-radius: 50%; animation: mc-spin .7s linear infinite; display: inline-block; }
  @keyframes mc-spin { to { transform: rotate(360deg); } }

  @media(max-width:560px) {
    .mc-card-body { padding: 16px; }
    .mc-hero { padding: 32px 0 60px; }
  }
`;

const TYPE_INFO = {
  prestataire: { label: 'Prestataire', icon: 'bi-briefcase-fill', color: 'var(--success)' },
  client:      { label: 'Client',       icon: 'bi-person-fill',   color: 'var(--accent)' },
  admin:       { label: 'Admin',        icon: 'bi-shield-fill',   color: 'var(--warning)' },
};

function FieldWrap({ label, icon, children }) {
  return (
    <div className="mc-field">
      <label className="mc-label">{label}</label>
      <div className="mc-input-wrap">
        {icon && <i className={`bi bi-${icon} mc-input-icon`}></i>}
        {children}
      </div>
    </div>
  );
}

export default function MonCompte() {
  const { user, logout, updateUser } = useAuth();
  const { showMessage } = useNotification();
  const navigate = useNavigate();

  const [editMode, setEditMode]     = useState(false);
  const [showPwd, setShowPwd]       = useState(false);
  const [showPwdEye, setShowPwdEye] = useState({ cur: false, nw: false, cf: false });

  const [form, setForm] = useState({ first_name: '', last_name: '', email: '', telephone: '', adresse: '' });
  const [pwdForm, setPwdForm] = useState({ current_password: '', new_password: '', confirm_password: '' });

  const [loading, setLoading] = useState(false);
  const [releveLoading, setReleveLoading] = useState(false);

  const handleReleve = async () => {
    setReleveLoading(true);
    try {
      await telechargerReleve();
    } catch {
      showMessage('Impossible de télécharger le relevé pour le moment.', 'error');
    } finally {
      setReleveLoading(false);
    }
  };

  useEffect(() => {
    if (user) setForm({ first_name: user.first_name || '', last_name: user.last_name || '', email: user.email || '', telephone: user.telephone || '', adresse: user.adresse || '' });
  }, [user]);

  const isPrestataire = user.type_compte === 'prestataire';

  const toggleRole = async () => {
    const newRole = isPrestataire ? 'client' : 'prestataire';
    setLoading(true);
    try {
      const res = await api.patch('/comptes/me/', { type_compte: newRole });
      updateUser(res.data);
      // Notifier toutes les pages montées de vider leur cache
      window.dispatchEvent(new CustomEvent('role_switched', { detail: { newRole } }));
      await showMessage(`Basculement réussi en mode ${newRole === 'prestataire' ? 'Prestataire' : 'Client'}.`, 'success');
      navigate(newRole === 'prestataire' ? '/prestataire-dashboard' : '/');
    } catch (err) {
      notify('Impossible de changer de mode.', true);
    } finally {
      setLoading(false);
    }
  };

  if (!user) return null;

  const typeInfo = TYPE_INFO[user.type_compte] || TYPE_INFO.client;

  const setF  = f => e => setForm(p => ({ ...p, [f]: e.target.value }));
  const setPF = f => e => setPwdForm(p => ({ ...p, [f]: e.target.value }));

  const notify = (msg, isError = false) => showMessage(msg, isError ? 'error' : 'success');

  const handleSubmit = async e => {
    e.preventDefault(); setLoading(true);
    try {
      const res = await api.patch('/comptes/me/', form);
      updateUser(res.data); setEditMode(false);
      notify('Profil mis à jour avec succès !');
    } catch (err) { notify(err.response?.data?.non_field_errors || 'Erreur lors de la mise à jour.', true); }
    finally { setLoading(false); }
  };

  const handlePwdSubmit = async e => {
    e.preventDefault();
    if (pwdForm.new_password !== pwdForm.confirm_password) { notify('Les mots de passe ne correspondent pas.', true); return; }
    setLoading(true);
    try {
      await api.post('/auth/password_change/', { old_password: pwdForm.current_password, new_password: pwdForm.new_password });
      setPwdForm({ current_password: '', new_password: '', confirm_password: '' });
      setShowPwd(false);
      notify('Mot de passe modifié avec succès !');
    } catch { notify('Mot de passe actuel incorrect.', true); }
    finally { setLoading(false); }
  };

  const initials = (user.first_name?.[0] || user.username?.[0] || '?').toUpperCase();

  return (
    <>
      <style>{MC_STYLES}</style>
      <div className="mc-page">

        {/* Hero */}
        <div className="mc-hero">
          <div className="mc-hero-deco" style={{ width: 320, height: 320, top: -100, right: -80 }}></div>
          <div className="mc-hero-deco" style={{ width: 200, height: 200, bottom: -60, left: '20%' }}></div>
          <div className="mc-hero-inner">
            <div className="mc-avatar">{initials}</div>
            <h1 className="mc-username">{user.username}</h1>
            <span className="mc-type-badge" style={{ marginBottom: 8 }}>
              <i className={`bi ${typeInfo.icon}`} style={{ color: typeInfo.color }}></i>
              {typeInfo.label}
            </span>
            <button 
              onClick={toggleRole}
              disabled={loading}
              style={{
                background: 'rgba(255,255,255,0.15)',
                backdropFilter: 'blur(10px)',
                border: '1px solid rgba(255,255,255,0.25)',
                color: 'var(--on-inverse)',
                padding: '6px 14px',
                borderRadius: 'var(--r-xl)',
                fontSize: '0.75rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                transition: 'all 0.2s',
                fontFamily: 'var(--font-display)',
                marginTop: 8
              }}
              onMouseOver={e => e.currentTarget.style.background = 'rgba(255,255,255,0.3)'}
              onMouseOut={e => e.currentTarget.style.background = 'rgba(255,255,255,0.15)'}
            >
              <i className="bi bi-arrow-left-right" /> Basculer en mode {isPrestataire ? 'Client' : 'Prestataire'}
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="mc-layout">

          {/* Alerts */}

          {/* Profile card */}
          <div className="mc-card">
            <div className="mc-card-header">
              <h2 className="mc-card-title"><i className="bi bi-person-fill"></i> Informations personnelles</h2>
              {!editMode && (
                <button className="mc-btn mc-btn-outline" onClick={() => setEditMode(true)} style={{ padding: '8px 16px', fontSize: '0.82rem' }}>
                  <i className="bi bi-pencil-square"></i> Modifier
                </button>
              )}
            </div>
            <div className="mc-card-body">
              {!editMode ? (
                <div className="mc-info-grid">
                  {[
                    { lbl: 'Prénom',    val: user.first_name  || '—', icon: 'person' },
                    { lbl: 'Nom',       val: user.last_name   || '—', icon: 'person-badge' },
                    { lbl: 'Email',     val: user.email       || '—', icon: 'envelope' },
                    { lbl: 'Téléphone', val: user.telephone   || '—', icon: 'telephone' },
                    { lbl: 'Adresse',   val: user.adresse     || '—', icon: 'geo-alt' },
                    { lbl: 'Compte créé', val: user.date_joined ? new Date(user.date_joined).toLocaleDateString('fr-FR') : '—', icon: 'calendar3' },
                  ].map(item => (
                    <div key={item.lbl} className="mc-info-item">
                      <div className="mc-info-lbl">{item.lbl}</div>
                      <div className="mc-info-val"><i className={`bi bi-${item.icon}`}></i> {item.val}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <form onSubmit={handleSubmit}>
                  <div className="mc-grid2">
                    <FieldWrap label="Prénom" icon="person">
                      <input type="text" className="mc-input" placeholder="Jean" value={form.first_name} onChange={setF('first_name')} />
                    </FieldWrap>
                    <FieldWrap label="Nom" icon="person-badge">
                      <input type="text" className="mc-input" placeholder="Dupont" value={form.last_name} onChange={setF('last_name')} />
                    </FieldWrap>
                  </div>
                  <FieldWrap label="Email" icon="envelope">
                    <input type="email" className="mc-input" value={form.email} onChange={setF('email')} />
                  </FieldWrap>
                  <div className="mc-grid2">
                    <FieldWrap label="Téléphone" icon="telephone">
                      <input type="tel" className="mc-input" placeholder="+228 90 00 00 00" value={form.telephone} onChange={setF('telephone')} />
                    </FieldWrap>
                    <FieldWrap label="Adresse" icon="geo-alt">
                      <input type="text" className="mc-input" placeholder="Lomé, Togo" value={form.adresse} onChange={setF('adresse')} />
                      <BoutonMaPosition onPosition={(pos) => setForm((f) => ({ ...f, adresse: pos.adresse || pos.ville || f.adresse }))} />
                    </FieldWrap>
                  </div>
                  <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
                    <button type="button" className="mc-btn mc-btn-outline" style={{ flex: 1 }} onClick={() => setEditMode(false)}>
                      <i className="bi bi-x-circle"></i> Annuler
                    </button>
                    <button type="submit" className="mc-btn mc-btn-primary" style={{ flex: 1 }} disabled={loading}>
                      {loading ? <><span className="mc-spinner"></span> Enregistrement…</> : <><i className="bi bi-check-circle-fill"></i> Enregistrer</>}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>

          {/* Formule et portefeuille (vendre, livrer) : les achats restent gratuits */}
          {(() => {
            const noms = { gratuit: 'Essentiel', pro: 'Pro', entreprise: 'Entreprise' };
            const solde = Number(user.solde || 0);
            return (
              <div className="mc-card">
                <div className="mc-card-header">
                  <h2 className="mc-card-title"><i className="bi bi-wallet2"></i> Ma formule et mon portefeuille</h2>
                  <span style={{ padding: '4px 12px', borderRadius: '50px', fontSize: '0.75rem', fontWeight: 800, background: 'var(--bg-tertiary)', color: 'var(--text-muted)' }}>
                    {(noms[user.formule] || 'Essentiel').toUpperCase()}
                  </span>
                </div>
                <div className="mc-card-body">
                  <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', margin: '0 0 16px', lineHeight: 1.5 }}>
                    Réserver, commander et demander une course sont gratuits et sans limite. Si vous vendez (services, boutique)
                    ou livrez, la plateforme prend une petite commission sur ce que vous gagnez. Portefeuille : {solde.toLocaleString('fr-FR')} FCFA.
                  </p>
                  <button onClick={() => navigate('/mon-abonnement')} className="mc-btn mc-btn-primary mc-btn-full">
                    Voir ma formule
                  </button>
                  <button onClick={() => navigate('/supprimer-mon-compte')} className="mc-btn mc-btn-danger mc-btn-full" style={{ marginTop: 10 }}>
                    Supprimer mon compte
                  </button>
                </div>
              </div>
            );
          })()}

          {/* Password card */}
          <div className="mc-card">
            <div className="mc-card-header">
              <h2 className="mc-card-title"><i className="bi bi-shield-lock-fill"></i> Sécurité</h2>
              <button className="mc-btn mc-btn-outline" onClick={() => setShowPwd(v => !v)} style={{ padding: '8px 16px', fontSize: '0.82rem' }}>
                <i className={`bi bi-${showPwd ? 'eye-slash' : 'key'}`}></i> {showPwd ? 'Masquer' : 'Changer le mot de passe'}
              </button>
            </div>

            <div className={`mc-collapse ${showPwd ? 'open' : 'closed'}`}>
              <div className="mc-card-body" style={{ borderTop: '1px solid var(--line)' }}>
                <form onSubmit={handlePwdSubmit}>
                  {[
                    { f: 'current_password', label: 'Mot de passe actuel',   key: 'cur', ph: '••••••••' },
                    { f: 'new_password',     label: 'Nouveau mot de passe',  key: 'nw',  ph: 'Minimum 8 caractères' },
                    { f: 'confirm_password', label: 'Confirmer',             key: 'cf',  ph: 'Répétez le nouveau mot de passe' },
                  ].map(({ f, label, key, ph }) => (
                    <div key={f} className="mc-field">
                      <label className="mc-label">{label}</label>
                      <div className="mc-input-wrap">
                        <i className="bi bi-lock-fill mc-input-icon"></i>
                        <input type={showPwdEye[key] ? 'text' : 'password'} className="mc-input"
                          placeholder={ph} value={pwdForm[f]} onChange={setPF(f)} required />
                        <button type="button" className="mc-eye" onClick={() => setShowPwdEye(p => ({ ...p, [key]: !p[key] }))}>
                          <i className={`bi bi-eye${showPwdEye[key] ? '-slash' : ''}`}></i>
                        </button>
                      </div>
                    </div>
                  ))}
                  <button type="submit" className="mc-btn mc-btn-primary mc-btn-full" disabled={loading}>
                    {loading ? <><span className="mc-spinner"></span> Modification…</> : <><i className="bi bi-check-circle-fill"></i> Changer le mot de passe</>}
                  </button>
                </form>
              </div>
            </div>
          </div>

          {/* Navigation card */}
          <div className="mc-card">
            <div className="mc-card-header">
              <h2 className="mc-card-title"><i className="bi bi-grid-fill"></i> Navigation rapide</h2>
            </div>
            <div className="mc-card-body">
              <div className="mc-nav-list">
                {user.type_compte === 'prestataire' && (
                  <>
                    <Link to="/prestataire-dashboard" className="mc-nav-item primary">
                      <i className="bi bi-speedometer2"></i><span>Tableau de bord</span><i className="bi bi-arrow-right mc-nav-arrow"></i>
                    </Link>
                    <Link to="/prestataire-mes-services" className="mc-nav-item outline">
                      <i className="bi bi-briefcase"></i><span>Mes services</span><i className="bi bi-arrow-right mc-nav-arrow"></i>
                    </Link>
                  </>
                )}
                {user.type_compte === 'client' && (
                  <Link to="/mes-reservations" className="mc-nav-item primary">
                    <i className="bi bi-calendar-check"></i><span>Mes réservations</span><i className="bi bi-arrow-right mc-nav-arrow"></i>
                  </Link>
                )}
                {(user.is_staff || user.type_compte === 'admin') && (
                  <Link to="/admin-dashboard" className="mc-nav-item outline">
                    <i className="bi bi-shield-fill"></i><span>Admin Dashboard</span><i className="bi bi-arrow-right mc-nav-arrow"></i>
                  </Link>
                )}
                <Link to="/services" className="mc-nav-item outline">
                  <i className="bi bi-search"></i><span>Découvrir les services</span><i className="bi bi-arrow-right mc-nav-arrow"></i>
                </Link>
                <button className="mc-nav-item outline" onClick={handleReleve} disabled={releveLoading}>
                  <i className="bi bi-file-earmark-pdf"></i>
                  <span>{releveLoading ? 'Préparation du relevé…' : 'Télécharger mon relevé de transactions (PDF)'}</span>
                  <i className="bi bi-download mc-nav-arrow"></i>
                </button>
                <button className="mc-nav-item danger" onClick={() => { logout(); navigate('/'); }}>
                  <i className="bi bi-box-arrow-right"></i><span>Se déconnecter</span>
                </button>
              </div>
            </div>
          </div>

        </div>
      </div>
    </>
  );
}