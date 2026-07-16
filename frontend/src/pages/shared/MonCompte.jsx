import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/axios';
import Onboarding from '../../components/Onboarding';
import '../../styles/moncompte.css';
import { TYPE_INFO } from './moncompte.constants';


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
  const navigate = useNavigate();

  const [editMode, setEditMode]     = useState(false);
  const [showPwd, setShowPwd]       = useState(false);
  const [showPwdEye, setShowPwdEye] = useState({ cur: false, nw: false, cf: false });
  const [showOnboarding, setShowOnboarding] = useState(false);

  const [form, setForm] = useState({ first_name: '', last_name: '', email: '', telephone: '', adresse: '' });
  const [pwdForm, setPwdForm] = useState({ current_password: '', new_password: '', confirm_password: '' });

  const [success, setSuccess] = useState('');
  const [error, setError]     = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) setForm({ first_name: user.first_name || '', last_name: user.last_name || '', email: user.email || '', telephone: user.telephone || '', adresse: user.adresse || '' });
  }, [user]);

  if (!user) return null;

  const typeInfo = TYPE_INFO[user.type_compte] || TYPE_INFO.client;

  const setF  = f => e => setForm(p => ({ ...p, [f]: e.target.value }));
  const setPF = f => e => setPwdForm(p => ({ ...p, [f]: e.target.value }));

  const notify = (msg, isError = false) => {
    if (isError) { setError(msg); setSuccess(''); }
    else { setSuccess(msg); setError(''); }
    setTimeout(() => { setSuccess(''); setError(''); }, 4000);
  };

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
      {/* Tutoriel personnalis\u00e9 selon le r\u00f4le r\u00e9el de l'utilisateur */}
      {showOnboarding && (
        <Onboarding
          initialRole={user?.type_compte === 'prestataire' ? 'prestataire' : 'client'}
          onFinish={() => setShowOnboarding(false)}
        />
      )}
      <div className="mc-page">

        {/* Hero */}
        <div className="mc-hero">
          <div className="mc-hero-deco" style={{ width: 320, height: 320, top: -100, right: -80 }}></div>
          <div className="mc-hero-deco" style={{ width: 200, height: 200, bottom: -60, left: '20%' }}></div>
          <div className="mc-hero-inner">
            <div className="mc-avatar">{initials}</div>
            <h1 className="mc-username">{user.username}</h1>
            <span className="mc-type-badge">
              <i className={`bi ${typeInfo.icon}`} style={{ color: typeInfo.color }}></i>
              {typeInfo.label}
            </span>
          </div>
        </div>

        {/* Content */}
        <div className="mc-layout">

          {/* Alerts */}
          {success && <div className="mc-success"><i className="bi bi-check-circle-fill"></i> {success}</div>}
          {error   && <div className="mc-error"><i className="bi bi-exclamation-triangle-fill"></i> {error}</div>}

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

          {/* Password card */}
          <div className="mc-card">
            <div className="mc-card-header">
              <h2 className="mc-card-title"><i className="bi bi-shield-lock-fill"></i> Sécurité</h2>
              <button className="mc-btn mc-btn-outline" onClick={() => setShowPwd(v => !v)} style={{ padding: '8px 16px', fontSize: '0.82rem' }}>
                <i className={`bi bi-${showPwd ? 'eye-slash' : 'key'}`}></i> {showPwd ? 'Masquer' : 'Changer le mot de passe'}
              </button>
            </div>

            <div className={`mc-collapse ${showPwd ? 'open' : 'closed'}`}>
              <div className="mc-card-body" style={{ borderTop: '1px solid var(--bg-primary)' }}>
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
                <button className="mc-nav-item outline" style={{ border: '1.5px solid rgba(56, 189, 248, 0.25)', color: '#38bdf8' }} onClick={() => {
                  setShowOnboarding(true);
                }}>
                  <i className="bi bi-book"></i><span>Revoir le tutoriel 📖</span><i className="bi bi-arrow-right mc-nav-arrow"></i>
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