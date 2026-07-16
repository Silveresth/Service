import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import Onboarding from '../../components/Onboarding';
import GoogleLoginButton from '../../components/GoogleLoginButton';
import '../../styles/register.css';
import { STEPS } from './register.constants';

/* ─── InputField hors du parent (évite la perte de focus) ─── */
function InputField({ label, name, type = 'text', placeholder, icon, value, onChange, error, isValidating, isValid }) {
  return (
    <div className="rf-field">
      <label className="rf-label" htmlFor={`rf-${name}`}>{label}</label>
      <div className={`rf-input-wrap${error ? ' error' : ''}${isValid ? ' is-valid' : ''}`}>
        <i className={`bi bi-${icon} rf-icon`}></i>
        <input
          id={`rf-${name}`}
          type={type}
          className="rf-input"
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          autoComplete={type === 'password' ? 'new-password' : 'off'}
        />
        {isValidating && (
          <span className="rf-input-spinner" style={{ display: 'flex', alignItems: 'center', paddingRight: '16px' }}>
            <span className="spinner-border spinner-border-sm text-info" role="status" style={{ width: '1rem', height: '1rem', borderWidth: '0.15em' }}></span>
          </span>
        )}
        {!isValidating && isValid && (
          <i className="bi bi-check-circle-fill text-success rf-input-success-icon" style={{ fontSize: '1rem', paddingRight: '16px' }}></i>
        )}
      </div>
      {error && <span className="rf-err"><i className="bi bi-exclamation-circle-fill"></i> {error}</span>}
    </div>
  );
}


export default function Register() {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({
    first_name: '', last_name: '', username: '',
    email: '', telephone: '', adresse: '',
    password: '', password_confirm: ''
  });
  const [errors, setErrors]         = useState({});
  const [globalError, setGlobalError] = useState('');
  const [loading, setLoading]       = useState(false);
  const [terms, setTerms]           = useState(false);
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
      if (errors.username)         errs.username   = errors.username;
    }
    if (step === 1) {
      if (!form.email.trim()) {
        errs.email = 'Email requis.';
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
        errs.email = 'Format d\'email invalide.';
      }
      if (errors.email)            errs.email      = errors.email;
      if (errors.telephone)        errs.telephone  = errors.telephone;
    }
    if (step === 2) {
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

  const handleSubmit = async () => {
    setGlobalError(''); setLoading(true);
    try {
      const { password_confirm, ...payload } = form;
      await api.post('/auth/register/', { ...payload, type_compte: 'client' });
      // Marquer l'onboarding comme déjà vu pour cet username
      // (même clé que dans App.js → évite le doublon à la première connexion)
      localStorage.setItem(`onboarding_done_${form.username}`, 'true');
      // Afficher le tutoriel client juste après l'inscription
      setShowOnboarding(true);
      setLoading(false);
    } catch (err) {
      const status = err.response?.status;
      const data = err.response?.data;

      // Erreur serveur ou timeout/pas de réponse : sur Render (plan gratuit),
      // le cold start peut faire dépasser le délai côté client alors que la
      // requête a fini de s'exécuter côté serveur (le compte est donc souvent
      // bien créé). On ne bloque pas l'utilisateur sur le formulaire : on le
      // redirige vers la connexion avec un message informatif, il lui suffit
      // de se connecter avec les identifiants qu'il vient de saisir.
      if (!status || status >= 500) {
        setLoading(false);
        navigate('/login');
        return;
      }

      // Si le corps n'est pas un objet JSON exploitable (ex: string), on ne l'affiche jamais.
      if (!data || typeof data !== 'object') {
        setGlobalError('Une erreur est survenue. Vérifiez vos informations.');
        setLoading(false);
        return;
      }

      let msg = '';
      if (data.non_field_errors) {
        msg = Array.isArray(data.non_field_errors) ? data.non_field_errors[0] : data.non_field_errors;
      } else if (data.detail) {
        msg = data.detail;
      } else {
        const fieldErrors = Object.entries(data).map(([k, v]) => `${k}: ${Array.isArray(v) ? v[0] : v}`).join(' | ');
        msg = fieldErrors || 'Une erreur est survenue. Vérifiez vos informations.';
        setErrors(data);

        // Repositionne sur l'étape contenant l'erreur pour que l'utilisateur la voie
        if (data.username || data.email || data.first_name || data.last_name) {
          setStep(0);
        } else if (data.telephone || data.adresse) {
          setStep(1);
        } else if (data.password || data.password_confirm) {
          setStep(2);
        }
      }
      setGlobalError(msg || 'Une erreur est survenue. Vérifiez vos informations.');
    } finally { setLoading(false); }
  };

  const pct = Math.round(((step) / STEPS.length) * 100);

  // Afficher le tutoriel client juste après l'inscription
  if (showOnboarding) {
    return (
      <Onboarding
        initialRole="client"
        onFinish={() => navigate('/login')}
      />
    );
  }

  return (
    <>
      <div className="rf-page">
        <div className="rf-glow-1"></div>
        <div className="rf-glow-2"></div>
        
        <div className="rf-card">

          {/* Header */}
          <div className="rf-header">
            <div className="rf-header-icon"><i className="bi bi-person-plus-fill"></i></div>
            <h2>Créer un compte</h2>
            <p>Rejoignez Service Market en quelques étapes</p>
          </div>

          {/* Type tabs */}
          <div className="rf-type-tabs">
            <span className="rf-type-tab active">
              <i className="bi bi-person-fill"></i> Compte Client
            </span>
            <Link to="/inscription-prestataire" className="rf-type-tab">
              <i className="bi bi-briefcase-fill"></i> Compte Prestataire
            </Link>
          </div>

          {/* Inscription rapide via Google */}
          <div style={{ padding: '0 24px', marginTop: '20px', marginBottom: '8px', textAlign: 'center' }}>
            <GoogleLoginButton
              typeCompte="client"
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
          <div className="rf-progress">
            <div className="rf-progress-track">
              <div className="rf-progress-fill" style={{ width: `${pct + 33}%` }}></div>
            </div>
            <div className="rf-progress-label">Étape {step + 1} sur {STEPS.length} — {STEPS[step].title}</div>
          </div>

          {/* Body */}
          <div className="rf-body">
            {globalError && (
              <div className="rf-global-error">
                <i className="bi bi-exclamation-triangle-fill"></i> {globalError}
              </div>
            )}

            {/* ── Step 0 : Identité ── */}
            {step === 0 && (
              <div className="rf-step">
                <div className="rf-step-title"><i className="bi bi-person-fill"></i> Informations personnelles</div>
                <div className="rf-grid">
                  <InputField label="Prénom" name="first_name" placeholder="Jean" icon="person" value={form.first_name} onChange={set('first_name')} error={errors.first_name} />
                  <InputField label="Nom" name="last_name" placeholder="Dupont" icon="person-badge" value={form.last_name} onChange={set('last_name')} error={errors.last_name} />
                </div>
                <InputField label="Nom d'utilisateur" name="username" placeholder="jean_dupont" icon="at" value={form.username} onChange={set('username')} error={errors.username} isValidating={validatingFields.username} isValid={validFields.username} />
              </div>
            )}

            {/* ── Step 1 : Contact ── */}
            {step === 1 && (
              <div className="rf-step">
                <div className="rf-step-title"><i className="bi bi-telephone-fill"></i> Coordonnées</div>
                <InputField label="Adresse email" name="email" type="email" placeholder="jean@exemple.com" icon="envelope" value={form.email} onChange={set('email')} error={errors.email} isValidating={validatingFields.email} isValid={validFields.email} />
                <div className="rf-grid">
                  <InputField label="Téléphone" name="telephone" type="tel" placeholder="+22890000000" icon="telephone" value={form.telephone} onChange={set('telephone')} error={errors.telephone} isValidating={validatingFields.telephone} isValid={validFields.telephone} />
                  <InputField label="Adresse" name="adresse" placeholder="Lomé, Togo" icon="geo-alt" value={form.adresse} onChange={set('adresse')} error={errors.adresse} />
                </div>
              </div>
            )}

            {/* ── Step 2 : Sécurité ── */}
            {step === 2 && (
              <div className="rf-step">
                <div className="rf-step-title"><i className="bi bi-shield-lock-fill"></i> Sécurité du compte</div>

                {/* Mot de passe */}
                <div className="rf-field">
                  <label className="rf-label" htmlFor="rf-password">Mot de passe</label>
                  <div className={`rf-input-wrap${errors.password ? ' error' : ''}`}>
                    <i className="bi bi-lock-fill rf-icon"></i>
                    <input id="rf-password" type={showPwd ? 'text' : 'password'} className="rf-input"
                      placeholder="Minimum 8 caractères" value={form.password}
                      onChange={set('password')} autoComplete="new-password" />
                    <button type="button" className="rf-eye" onClick={() => setShowPwd(v => !v)}>
                      <i className={`bi bi-eye${showPwd ? '-slash' : ''}`}></i>
                    </button>
                  </div>
                  {errors.password && <span className="rf-err"><i className="bi bi-exclamation-circle-fill"></i> {errors.password}</span>}
                </div>

                {/* Confirmation */}
                <div className="rf-field">
                  <label className="rf-label" htmlFor="rf-password2">Confirmer le mot de passe</label>
                  <div className={`rf-input-wrap${errors.password_confirm ? ' error' : ''}`}>
                    <i className="bi bi-lock-fill rf-icon"></i>
                    <input id="rf-password2" type={showPwd2 ? 'text' : 'password'} className="rf-input"
                      placeholder="Répétez votre mot de passe" value={form.password_confirm}
                      onChange={set('password_confirm')} autoComplete="new-password" />
                    <button type="button" className="rf-eye" onClick={() => setShowPwd2(v => !v)}>
                      <i className={`bi bi-eye${showPwd2 ? '-slash' : ''}`}></i>
                    </button>
                  </div>
                  {errors.password_confirm && <span className="rf-err"><i className="bi bi-exclamation-circle-fill"></i> {errors.password_confirm}</span>}
                </div>

                {/* CGU */}
                <div className="rf-terms">
                  <input type="checkbox" id="rf-terms" checked={terms}
                    onChange={e => { setTerms(e.target.checked); setErrors(p => ({ ...p, terms: null })); }} />
                  <label htmlFor="rf-terms">
                    J'accepte les conditions d'utilisation et la <Link to="/politique-confidentialite" target="_blank" style={{ textDecoration: 'underline', color: 'var(--primary-color)' }}>politique de confidentialité</Link>.
                  </label>
                </div>
                {errors.terms && <span className="rf-err" style={{ marginBottom: 12, display: 'flex' }}><i className="bi bi-exclamation-circle-fill"></i> {errors.terms}</span>}
              </div>
            )}

            {/* Navigation */}
            <div className="rf-nav">
              {step > 0 && (
                <button className="rf-btn-back" onClick={() => setStep(s => s - 1)}>
                  <i className="bi bi-arrow-left"></i> Retour
                </button>
              )}
              <button className="rf-btn-next" onClick={nextStep} disabled={loading}>
                {loading
                  ? <><span className="rf-spinner"></span> Création…</>
                  : step < STEPS.length - 1
                    ? <>Continuer <i className="bi bi-arrow-right"></i></>
                    : <><i className="bi bi-check-circle-fill"></i> Créer mon compte</>
                }
              </button>
            </div>

            <div className="rf-footer">
              Déjà inscrit ? <Link to="/login">Se connecter</Link>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}