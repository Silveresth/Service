import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import Onboarding from '../../components/Onboarding';
import GoogleLoginButton from '../../components/GoogleLoginButton';
import '../../styles/register-prestataire.css';
import { STEPS } from './register-prestataire.constants';

/* ─── InputField hors du parent ─── */
function InputField({ label, name, type = 'text', placeholder, icon, value, onChange, error, isValidating, isValid }) {
  return (
    <div className="rp-field">
      <label className="rp-label" htmlFor={`rp-${name}`}>{label}</label>
      <div className={`rp-input-wrap${error ? ' error' : ''}${isValid ? ' is-valid' : ''}`}>
        <i className={`bi bi-${icon} rp-icon`}></i>
        <input id={`rp-${name}`} type={type} className="rp-input"
          placeholder={placeholder} value={value} onChange={onChange} autoComplete="off" />
        {isValidating && (
          <span className="rp-input-spinner" style={{ display: 'flex', alignItems: 'center', paddingRight: '16px' }}>
            <span className="spinner-border spinner-border-sm text-info" role="status" style={{ width: '1rem', height: '1rem', borderWidth: '0.15em' }}></span>
          </span>
        )}
        {!isValidating && isValid && (
          <i className="bi bi-check-circle-fill text-success rp-input-success-icon" style={{ fontSize: '1rem', paddingRight: '16px' }}></i>
        )}
      </div>
      {error && <span className="rp-err"><i className="bi bi-exclamation-circle-fill"></i> {error}</span>}
    </div>
  );
}

export default function RegisterPrestataire() {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({
    first_name: '', last_name: '', username: '', email: '',
    telephone: '', adresse: '', specialite: '', bio: '',
    numero_flooz: '', numero_mix: '', password: '', password_confirm: ''
  });
  const [errors, setErrors]         = useState({});
  const [globalError, setGlobalError] = useState('');
  const [loading, setLoading]       = useState(false);
  const [terms, setTerms]           = useState(false);
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);

  const [showPwd, setShowPwd]       = useState(false);
  const [showPwd2, setShowPwd2]     = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [validatingFields, setValidatingFields] = useState({});
  const [validFields, setValidFields] = useState({});
  const navigate = useNavigate();
  const { user, login } = useAuth();

  useEffect(() => {
    // Si l'utilisateur est déjà connecté à l'arrivée, le rediriger
    if (user) {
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

  const set = (field) => (e) => {
    const val = e.target.value;
    setForm(p => ({ ...p, [field]: val }));
    setErrors(p => ({ ...p, [field]: null }));
    setValidFields(p => ({ ...p, [field]: false }));
  };

  const validateFieldBackend = async (fieldName, value) => {
    if (!value || !value.trim()) return;
    
    if (fieldName === 'email') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
        setErrors(prev => ({ ...prev, email: "Format d'email invalide." }));
        setValidFields(prev => ({ ...prev, email: false }));
        return;
      }
    }
    if (fieldName === 'username') {
      if (value.trim().length < 3) {
        setErrors(prev => ({ ...prev, username: "Le nom d'utilisateur doit contenir au moins 3 caractères." }));
        setValidFields(prev => ({ ...prev, username: false }));
        return;
      }
      if (!/^[a-zA-Z0-9_.-]+$/.test(value.trim())) {
        setErrors(prev => ({ ...prev, username: "Le nom d'utilisateur ne peut contenir que des lettres, chiffres, tirets, underscores ou points." }));
        setValidFields(prev => ({ ...prev, username: false }));
        return;
      }
    }
    if (fieldName === 'telephone') {
      const cleanPhone = value.replace(/[^\d+]/g, '');
      if (cleanPhone.length < 8) {
        setErrors(prev => ({ ...prev, telephone: "Le numéro de téléphone doit contenir au moins 8 chiffres." }));
        setValidFields(prev => ({ ...prev, telephone: false }));
        return;
      }
    }

    setValidatingFields(prev => ({ ...prev, [fieldName]: true }));
    try {
      const res = await api.post('/auth/validate_field/', {
        field: fieldName,
        value: value.trim()
      });
      if (res.data) {
        if (!res.data.valid) {
          setErrors(prev => ({ ...prev, [fieldName]: res.data.error }));
          setValidFields(prev => ({ ...prev, [fieldName]: false }));
        } else {
          setErrors(prev => ({ ...prev, [fieldName]: null }));
          setValidFields(prev => ({ ...prev, [fieldName]: true }));
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setValidatingFields(prev => ({ ...prev, [fieldName]: false }));
    }
  };

  useEffect(() => {
    if (!form.email) return;
    const timer = setTimeout(() => {
      validateFieldBackend('email', form.email);
    }, 700);
    return () => clearTimeout(timer);
  }, [form.email]);

  useEffect(() => {
    if (!form.username) return;
    const timer = setTimeout(() => {
      validateFieldBackend('username', form.username);
    }, 700);
    return () => clearTimeout(timer);
  }, [form.username]);

  useEffect(() => {
    if (!form.telephone) return;
    const timer = setTimeout(() => {
      validateFieldBackend('telephone', form.telephone);
    }, 700);
    return () => clearTimeout(timer);
  }, [form.telephone]);

  const validateStep = () => {
    const errs = {};
    if (step === 0) {
      if (!form.first_name.trim()) errs.first_name = 'Prénom requis.';
      if (!form.last_name.trim())  errs.last_name  = 'Nom requis.';
      if (!form.username.trim())   errs.username   = "Nom d'utilisateur requis.";
      if (!form.email.trim())      errs.email      = 'Email requis.';
      if (errors.username)         errs.username   = errors.username;
      if (errors.email)            errs.email      = errors.email;
    }
    if (step === 1) {
      if (!form.specialite.trim()) errs.specialite = 'Spécialité requise.';
    }
    if (step === 2) {
      if (errors.telephone)        errs.telephone  = errors.telephone;
    }
    if (step === 3) {
      if (!form.password)          errs.password   = 'Mot de passe requis.';
      if (form.password.length > 0 && form.password.length < 8) errs.password = 'Minimum 8 caractères.';
      if (form.password !== form.password_confirm) errs.password_confirm = 'Mots de passe différents.';
      if (!terms) errs.terms = "Acceptez les conditions.";
    }
    return errs;
  };

  const nextStep = () => {
    if (Object.values(validatingFields).some(Boolean)) {
      setGlobalError("Validation des champs en cours, veuillez patienter...");
      return;
    }
    const errs = validateStep();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setErrors({});
    if (step < STEPS.length - 1) { setStep(s => s + 1); return; }
    handleSubmit();
  };

  useEffect(() => {
    let mounted = true;
    const loadCategories = async () => {
      try {
        setCategoriesLoading(true);
        const res = await api.get('/categories/');
        if (!mounted) return;
        setCategories(Array.isArray(res.data) ? res.data : []);
      } catch (e) {
        if (!mounted) return;
        setCategories([]);
      } finally {
        if (mounted) setCategoriesLoading(false);
      }
    };
    loadCategories();
    return () => { mounted = false; };
  }, []);

  const handleSubmit = async () => {
    setGlobalError(''); setLoading(true);
    try {
      const { password_confirm, ...payload } = form;
      await api.post('/auth/register/', { ...payload, type_compte: 'prestataire' });
      // Marquer l'onboarding comme déjà vu pour éviter qu'il s'affiche au démarrage
      localStorage.setItem('onboardingShown', '1');
      // Afficher le tutoriel prestataire juste après l'inscription
      setShowOnboarding(true);
      setLoading(false);
    } catch (err) {
      const data = err.response?.data || {};
      if (data.non_field_errors) {
        setGlobalError(Array.isArray(data.non_field_errors) ? data.non_field_errors[0] : data.non_field_errors);
      } else if (typeof data === 'string') {
        setGlobalError(data);
      } else {
        setErrors(data);
      }
      setStep(0);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Tutoriel prestataire affiché juste après l'inscription */}
      {showOnboarding && (
        <Onboarding
          initialRole="prestataire"
          onFinish={() => navigate('/login')}
        />
      )}
      {!showOnboarding && (
      <div className="rp-page">
        <div className="rp-glow-1"></div>
        <div className="rp-glow-2"></div>
        
        <div className="rp-card">
          {/* Header */}
          <div className="rp-header">
            <div className="rp-header-icon"><i className="bi bi-briefcase-fill"></i></div>
            <h2>Devenir Prestataire</h2>
            <p>Proposez vos services sur Service Market</p>
          </div>

           {/* Type tabs */}
          <div className="rp-type-tabs">
            <Link to="/inscription-client" className="rp-type-tab">
              <i className="bi bi-person-fill"></i> Compte Client
            </Link>
            <span className="rp-type-tab active">
              <i className="bi bi-briefcase-fill"></i> Compte Prestataire
            </span>
          </div>

          {/* Inscription rapide via Google */}
          <div style={{ padding: '0 24px', marginTop: '20px', marginBottom: '8px', textAlign: 'center' }}>
            <GoogleLoginButton
              typeCompte="prestataire"
              onSuccess={redirectAfterLogin}
              onError={setGlobalError}
            />
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '12px',
              margin: '20px 0 10px'
            }}>
              <div style={{ flex: 1, height: '1px', background: 'rgba(255,255,255,0.06)' }} />
              <span style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 600 }}>ou avec votre email</span>
              <div style={{ flex: 1, height: '1px', background: 'rgba(255,255,255,0.06)' }} />
            </div>
          </div>

          {/* Progress */}
          <div className="rp-progress">
            <div className="rp-progress-steps">
              {STEPS.map((s, i) => (
                <div key={i} className={`rp-progress-seg ${i < step ? 'done' : i === step ? 'active' : ''}`}></div>
              ))}
            </div>
            <div className="rp-progress-label">Étape {step + 1} sur {STEPS.length} — {STEPS[step].title}</div>
          </div>

          {/* Body */}
          <div className="rp-body">
            {globalError && (
              <div className="rp-global-error">
                <i className="bi bi-exclamation-triangle-fill"></i> {globalError}
              </div>
            )}

            {/* ── Step 0 : Identité ── */}
            {step === 0 && (
              <div className="rp-step">
                <div className="rp-step-title"><i className="bi bi-person-fill"></i> Informations personnelles</div>
                <div className="rp-grid">
                  <InputField label="Prénom" name="first_name" placeholder="Jean" icon="person" value={form.first_name} onChange={set('first_name')} error={errors.first_name} />
                  <InputField label="Nom" name="last_name" placeholder="Dupont" icon="person-badge" value={form.last_name} onChange={set('last_name')} error={errors.last_name} />
                </div>
                <InputField label="Nom d'utilisateur" name="username" placeholder="jean_dupont" icon="at" value={form.username} onChange={set('username')} error={errors.username} isValidating={validatingFields.username} isValid={validFields.username} />
                <InputField label="Adresse email" name="email" type="email" placeholder="jean@exemple.com" icon="envelope" value={form.email} onChange={set('email')} error={errors.email} isValidating={validatingFields.email} isValid={validFields.email} />
                <div className="rp-grid">
                  <InputField label="Téléphone" name="telephone" type="tel" placeholder="+228 90 00 00 00" icon="telephone" value={form.telephone} onChange={set('telephone')} error={errors.telephone} isValidating={validatingFields.telephone} isValid={validFields.telephone} />
                  <InputField label="Adresse" name="adresse" placeholder="Lomé, Togo" icon="geo-alt" value={form.adresse} onChange={set('adresse')} error={errors.adresse} />
                </div>
              </div>
            )}

            {/* ── Step 1 : Profil pro ── */}
            {step === 1 && (
              <div className="rp-step">
                <div className="rp-step-title"><i className="bi bi-briefcase-fill"></i> Profil professionnel</div>
                <div className="rp-field">
                  <label className="rp-label" htmlFor="rp-specialite">Spécialité *</label>
                  <div className={`rp-input-wrap${errors.specialite ? ' error' : ''}`}>
                    <i className="bi bi-tools rp-icon"></i>
                    <select
                      id="rp-specialite"
                      className="rp-input"
                      value={form.specialite}
                      onChange={set('specialite')}
                      style={{ background: 'transparent', color: 'var(--bg-primary)' }}
                    >
                      <option value="" style={{ background: '#0b1219', color: 'var(--text-muted, #475569)' }}>
                        {categoriesLoading ? 'Chargement...' : 'Choisir une spécialité...'}
                      </option>
                      {(categories || []).map(c => (
                        <option key={c.id ?? c.nom} value={c.nom} style={{ background: '#0b1219', color: 'var(--bg-primary)' }}>
                          {c.nom}
                        </option>
                      ))}
                      <option value="autre" style={{ background: '#0b1219', color: 'var(--bg-primary)' }}>Autre</option>
                    </select>
                  </div>
                  {errors.specialite && (
                    <span className="rp-err"><i className="bi bi-exclamation-circle-fill"></i> {errors.specialite}</span>
                  )}
                </div>

                <div className="rp-field">
                  <label className="rp-label">Biographie (optionnel)</label>
                  <textarea 
                    className="rp-input" 
                    style={{ 
                      border: '1.5px solid #1e293b', 
                      borderRadius: 16, 
                      padding: '14px 16px', 
                      width: '100%', 
                      resize: 'vertical', 
                      background: '#0b1219', 
                      fontFamily: 'inherit',
                      color: 'var(--bg-primary)',
                      outline: 'none',
                      transition: 'all 0.25s ease'
                    }}
                    rows={4} 
                    placeholder="Décrivez votre expérience, vos compétences, vos certifications..."
                    value={form.bio} 
                    onChange={e => setForm(p => ({ ...p, bio: e.target.value }))}
                    onFocus={e => { 
                      e.target.style.borderColor = '#10b981'; 
                      e.target.style.boxShadow = '0 0 0 4px rgba(16, 185, 129, 0.15)'; 
                      e.target.style.background = '#0f1c16'; 
                    }}
                    onBlur={e => { 
                      e.target.style.borderColor = 'var(--text-dark, #1e293b)'; 
                      e.target.style.boxShadow = 'none'; 
                      e.target.style.background = '#0b1219'; 
                    }} 
                  />
                </div>

                <div className="rp-info-box">
                  <i className="bi bi-patch-check-fill"></i>
                  <div>Un profil détaillé augmente vos chances d'être choisi. Les clients vérifient la spécialité et la bio avant de réserver.</div>
                </div>
              </div>
            )}

            {/* ── Step 2 : Paiement ── */}
            {step === 2 && (
              <div className="rp-step">
                <div className="rp-step-title"><i className="bi bi-phone-fill"></i> Coordonnées de paiement</div>
                <div className="rp-info-box">
                  <i className="bi bi-info-circle-fill"></i>
                  <div>Ces numéros servent à recevoir vos paiements via Mobile Money. Renseignez au moins l'un d'eux.</div>
                </div>

                <div className="rp-pay-grid">
                  <div className={`rp-pay-card ${form.numero_flooz ? 'active-flooz' : ''}`}>
                    <i className="bi bi-phone-fill" style={{ color: '#10b981' }}></i>
                    <span>Flooz (Moov)</span>
                  </div>
                  <div className={`rp-pay-card ${form.numero_mix ? 'active-tmoney' : ''}`}>
                    <i className="bi bi-phone-fill" style={{ color: '#3b82f6' }}></i>
                    <span>TMoney (Togocel)</span>
                  </div>
                </div>

                <div style={{ marginTop: 18 }}>
                  <div className="rp-grid">
                    <InputField label="Numéro Flooz (Moov)" name="numero_flooz" type="tel" placeholder="+228 99 00 00 00" icon="phone" value={form.numero_flooz} onChange={set('numero_flooz')} error={errors.numero_flooz} />
                    <InputField label="Numéro TMoney (Togocel)" name="numero_mix" type="tel" placeholder="+228 90 00 00 00" icon="phone" value={form.numero_mix} onChange={set('numero_mix')} error={errors.numero_mix} />
                  </div>
                </div>
              </div>
            )}

            {/* ── Step 3 : Sécurité ── */}
            {step === 3 && (
              <div className="rp-step">
                <div className="rp-step-title"><i className="bi bi-shield-lock-fill"></i> Sécurité du compte</div>

                <div className="rp-field">
                  <label className="rp-label" htmlFor="rp-password">Mot de passe</label>
                  <div className={`rp-input-wrap${errors.password ? ' error' : ''}`}>
                    <i className="bi bi-lock-fill rp-icon"></i>
                    <input id="rp-password" type={showPwd ? 'text' : 'password'} className="rp-input"
                      placeholder="Minimum 8 caractères" value={form.password}
                      onChange={set('password')} autoComplete="new-password" />
                    <button type="button" className="rp-eye" onClick={() => setShowPwd(v => !v)}>
                      <i className={`bi bi-eye${showPwd ? '-slash' : ''}`}></i>
                    </button>
                  </div>
                  {errors.password && <span className="rp-err"><i className="bi bi-exclamation-circle-fill"></i> {errors.password}</span>}
                </div>

                <div className="rp-field">
                  <label className="rp-label" htmlFor="rp-password2">Confirmer le mot de passe</label>
                  <div className={`rp-input-wrap${errors.password_confirm ? ' error' : ''}`}>
                    <i className="bi bi-lock-fill rp-icon"></i>
                    <input id="rp-password2" type={showPwd2 ? 'text' : 'password'} className="rp-input"
                      placeholder="Répétez votre mot de passe" value={form.password_confirm}
                      onChange={set('password_confirm')} autoComplete="new-password" />
                    <button type="button" className="rp-eye" onClick={() => setShowPwd2(v => !v)}>
                      <i className={`bi bi-eye${showPwd2 ? '-slash' : ''}`}></i>
                    </button>
                  </div>
                  {errors.password_confirm && <span className="rp-err"><i className="bi bi-exclamation-circle-fill"></i> {errors.password_confirm}</span>}
                </div>

                <div className="rp-terms">
                  <input type="checkbox" id="rp-terms" checked={terms}
                    onChange={e => { setTerms(e.target.checked); setErrors(p => ({ ...p, terms: null })); }} />
                  <label htmlFor="rp-terms">
                    J'accepte les conditions d'utilisation et la <Link to="/politique-confidentialite" target="_blank" style={{ textDecoration: 'underline', color: 'var(--primary-color)' }}>politique de confidentialité</Link> de Service Market.
                  </label>
                </div>
                {errors.terms && <span className="rp-err" style={{ marginBottom: 12, display: 'flex' }}><i className="bi bi-exclamation-circle-fill"></i> {errors.terms}</span>}
              </div>
            )}

            {/* Navigation */}
            <div className="rp-nav">
              {step > 0 && (
                <button className="rp-btn-back" onClick={() => setStep(s => s - 1)}>
                  <i className="bi bi-arrow-left"></i> Retour
                </button>
              )}
              <button className="rp-btn-next" onClick={nextStep} disabled={loading}>
                {loading
                  ? <><span className="rp-spinner"></span> Création…</>
                  : step < STEPS.length - 1
                    ? <>Continuer <i className="bi bi-arrow-right"></i></>
                    : <><i className="bi bi-check-circle-fill"></i> Créer mon compte pro</>
                }
              </button>
            </div>

            <div className="rp-footer">
              Déjà inscrit ? <Link to="/login">Se connecter</Link>
              {' · '}
              <Link to="/inscription-client">Compte client</Link>
            </div>
          </div>
        </div>
      </div>
      )}
    </>
  );
}