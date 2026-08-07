import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import api from '../api/axios';
import GoogleLoginButton from '../components/GoogleLoginButton';
import { useAuth } from '../context/AuthContext';

export default function RegisterMobile() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { login } = useAuth();
  const initialRole = searchParams.get('role') || 'client';

  const [step, setStep] = useState(1); // Commence bien à l'étape 1 !
  const [typeCompte, setTypeCompte] = useState(initialRole); // 'client' | 'prestataire'
  const [form, setForm] = useState({
    prenom: '',
    nom: '',
    username: '',
    email: '',
    telephone: '',
    adresse: '',
    specialite: '',
    password: '',
    confirm_password: '',
    acceptTerms: true
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [categories, setCategories] = useState([]);
  const [usernameTouched, setUsernameTouched] = useState(false);

  // --- Vérification des champs en temps réel (username / email / téléphone) ---
  // { checking: bool, valid: bool|null, error: string }
  const [fieldStatus, setFieldStatus] = useState({
    username: { checking: false, valid: null, error: '' },
    email: { checking: false, valid: null, error: '' },
    telephone: { checking: false, valid: null, error: '' },
  });
  const debounceRefs = useRef({});

  const checkFieldRealtime = (field, value) => {
    if (debounceRefs.current[field]) clearTimeout(debounceRefs.current[field]);
    if (!value || !value.trim()) {
      setFieldStatus(prev => ({ ...prev, [field]: { checking: false, valid: null, error: '' } }));
      return;
    }
    setFieldStatus(prev => ({ ...prev, [field]: { ...prev[field], checking: true } }));
    debounceRefs.current[field] = setTimeout(async () => {
      try {
        const res = await api.post('/auth/validate_field/', { field, value: value.trim() });
        setFieldStatus(prev => ({
          ...prev,
          [field]: { checking: false, valid: !!res.data.valid, error: res.data.valid ? '' : (res.data.error || '') }
        }));
      } catch (err) {
        // En cas d'erreur réseau, on ne bloque pas l'utilisateur : la vérification
        // finale se fera de toute façon côté serveur à la soumission.
        setFieldStatus(prev => ({ ...prev, [field]: { checking: false, valid: null, error: '' } }));
      }
    }, 500);
  };

  // Suggère automatiquement un nom d'utilisateur à partir du prénom/nom tant que
  // l'utilisateur n'a pas lui-même modifié le champ.
  useEffect(() => {
    if (usernameTouched) return;
    const base = `${form.prenom}${form.nom}`.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (base) {
      const suggestion = base.substring(0, 20);
      setForm(f => ({ ...f, username: suggestion }));
      checkFieldRealtime('username', suggestion);
    }
  }, [form.prenom, form.nom]);

  const renderFieldStatus = (field) => {
    const s = fieldStatus[field];
    if (!s || (!s.checking && s.valid === null)) return null;
    if (s.checking) {
      return <span style={{ fontSize: '0.78rem', color: 'var(--mb-text-muted)', marginTop: 6, display: 'block' }}>Vérification...</span>;
    }
    if (s.valid) {
      return (
        <span style={{ fontSize: '0.78rem', color: '#34d399', marginTop: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
          <i className="bi bi-check-circle-fill" /> Disponible
        </span>
      );
    }
    return (
      <span style={{ fontSize: '0.78rem', color: '#fca5a5', marginTop: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
        <i className="bi bi-exclamation-circle-fill" /> {s.error}
      </span>
    );
  };

  useEffect(() => {
    api.get('/categories/')
      .then(res => {
        setCategories(Array.isArray(res.data) ? res.data : []);
      })
      .catch(err => {
        console.error("Erreur chargement catégories:", err);
      });
  }, []);

  useEffect(() => {
    const roleParam = searchParams.get('role');
    if (roleParam === 'client' || roleParam === 'prestataire') {
      setTypeCompte(roleParam);
    }
  }, [searchParams]);

  const steps = [
    { id: 1, label: 'Profil type' },
    { id: 2, label: 'Identité' },
    { id: 3, label: 'Contact' },
    { id: 4, label: 'Sécurité' }
  ];

  const handleNext = () => {
    setError('');

    // --- ÉTAPE 1 : CHOIX DU TYPE DE COMPTE ---
    if (step === 1) {
      if (!typeCompte) {
        setError('Veuillez choisir un type de compte pour continuer.');
        return;
      }
      setStep(2);
      return;
    }

    // --- ÉTAPE 2 : IDENTITÉ ---
    if (step === 2) {
      if (!form.prenom.trim()) {
        setError('Le prénom est obligatoire.');
        return;
      }
      if (!form.nom.trim()) {
        setError('Le nom de famille est obligatoire.');
        return;
      }
      if (!form.username.trim()) {
        setError("Le nom d'utilisateur est obligatoire.");
        return;
      }
      if (fieldStatus.username.valid === false) {
        setError(fieldStatus.username.error || "Ce nom d'utilisateur est déjà pris.");
        return;
      }
      setStep(3);
      return;
    }

    // --- ÉTAPE 3 : CONTACT ---
    if (step === 3) {
      // Email ET téléphone sont TOUS LES DEUX obligatoires côté serveur :
      // ne pas les rendre optionnels ici sous peine de voir l'inscription
      // rejetée par l'API (ex: "email: ce champ est obligatoire").
      if (!form.email.trim()) {
        setError('L\'adresse email est obligatoire.');
        return;
      }
      if (!/\S+@\S+\.\S+/.test(form.email)) {
        setError('Format de l\'adresse email invalide.');
        return;
      }
      if (fieldStatus.email.valid === false) {
        setError(fieldStatus.email.error || 'Un compte existe déjà avec cet email.');
        return;
      }
      if (!form.telephone.trim()) {
        setError('Le numéro de téléphone est obligatoire.');
        return;
      }
      if (form.telephone.replace(/\D/g, '').length < 8) {
        setError('Le numéro de téléphone doit contenir au moins 8 chiffres.');
        return;
      }
      if (fieldStatus.telephone.valid === false) {
        setError(fieldStatus.telephone.error || 'Ce numéro de téléphone est déjà utilisé.');
        return;
      }
      if (!form.adresse.trim()) {
        setError('L\'adresse / quartier est obligatoire.');
        return;
      }
      if (typeCompte === 'prestataire' && !form.specialite) {
        setError('Veuillez sélectionner une spécialité.');
        return;
      }
      setStep(4);
      return;
    }

    // --- ÉTAPE 4 : SÉCURITÉ ---
    if (step === 4) {
      if (form.password.length < 4) {
        setError('Le mot de passe doit contenir au moins 4 caractères.');
        return;
      }
      if (form.password !== form.confirm_password) {
        setError('Les mots de passe ne correspondent pas.');
        return;
      }
      if (!form.acceptTerms) {
        setError('Vous devez accepter les conditions d\'utilisation.');
        return;
      }
      handleSubmitRegister();
    }
  };

  const handlePrev = () => {
    if (step > 1) {
      setStep(step - 1);
    } else {
      navigate('/login');
    }
  };

  const handleSubmitRegister = async () => {
    setLoading(true);
    setError('');

    const username = form.username.trim().substring(0, 30);

    try {
      const payload = {
        username: username,
        email: form.email || '',
        telephone: form.telephone || '',
        adresse: form.adresse,
        password: form.password,
        first_name: form.prenom,
        last_name: form.nom,
        type_compte: typeCompte
      };
      if (typeCompte === 'prestataire') {
        payload.specialite = form.specialite;
      }
      await api.post('/auth/register/', payload);
      await finishAfterRegister(username);
    } catch (err) {
      console.error('Erreur inscription:', err.response?.data || err);

      // Si ce n'est PAS une erreur de validation (status 400), le compte a pu être créé
      // malgré une erreur de passerelle (ex: 502, 504), un timeout, ou un problème réseau.
      // Dans ce cas, on tente une connexion directe.
      const isValidationError = err.response?.status === 400;
      if (!isValidationError) {
        try {
          await finishAfterRegister(username);
          return;
        } catch (retryErr) {
          // Si l'auto-connexion échoue aussi, le flux continue vers l'affichage de l'erreur réseau.
        }
      }

      // Parser les erreurs DRF qui peuvent être sous forme d'objet de champs
      const data = err.response?.data;
      if (data && typeof data === 'object') {
        // Chercher le premier message d'erreur disponible
        const msg =
          data.detail ||
          data.message ||
          data.non_field_errors?.[0] ||
          data.username?.[0] ||
          data.email?.[0] ||
          data.telephone?.[0] ||
          data.password?.[0] ||
          Object.values(data).flat()[0] ||
          'Erreur lors de l\'inscription. Veuillez réessayer.';
        setError(String(msg));
      } else {
        setError('Erreur lors de l\'inscription. Vérifiez votre connexion et réessayez.');
      }
    } finally {
      setLoading(false);
    }
  };

  // Connexion automatique juste après l'inscription (ou après un timeout où le
  // compte a probablement déjà été créé côté serveur) pour enchaîner
  // directement sur la suite du parcours.
  const finishAfterRegister = async (username) => {
    try {
      const loginRes = await api.post('/auth/login/', { username, password: form.password });
      login(loginRes.data);
      if (typeCompte === 'prestataire') {
        navigate('/prestataire/atelier', { state: { fromRegister: true } });
      } else {
        navigate('/', { state: { registered: true } });
      }
    } catch (loginErr) {
      // Si l'auto-connexion échoue pour une raison quelconque, on retombe
      // sur l'écran de connexion classique sans bloquer l'inscription.
      navigate('/login', { state: { registered: true } });
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'var(--mb-bg)',
      color: 'var(--mb-text-main)',
      padding: '24px 20px',
      display: 'flex',
      flexDirection: 'column'
    }}>
      {/* Top Bar Back button */}
      <div style={{ marginBottom: 12 }}>
        <button
          onClick={handlePrev}
          style={{
            background: 'none',
            border: 'none',
            color: 'var(--mb-text-main)',
            fontSize: '1.4rem',
            cursor: 'pointer',
            padding: 0
          }}
        >
          <i className="bi bi-arrow-left" />
        </button>
      </div>

      {/* Service Market Logo */}
      <div style={{ textAlign: 'center', marginBottom: 16 }}>
        <h1 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.7rem', fontWeight: 800, color: 'var(--mb-text-main)', margin: '0 0 4px' }}>
          Créer un compte
        </h1>
        <p style={{ color: 'var(--mb-text-muted)', fontSize: '0.85rem', margin: 0, padding: '0 10px', lineHeight: 1.4 }}>
          Rejoignez Service Market pour réserver des prestations ou proposer vos services.
        </p>
      </div>

      {/* Stepper progress */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '12px 10px 24px', position: 'relative' }}>
        <div style={{
          position: 'absolute', top: 16, left: 30, right: 30, height: 2, background: '#1e293b', zIndex: 1
        }} />

        {steps.map((s) => {
          const isDone = s.id < step;
          const isActive = s.id === step;
          return (
            <div key={s.id} style={{ zIndex: 2, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
              <div style={{
                width: 32, height: 32, borderRadius: '50%',
                background: isDone || isActive ? 'linear-gradient(135deg, #0284c7, #4f46e5)' : 'var(--mb-card)',
                border: isDone || isActive ? 'none' : '1.5px solid #1e293b',
                color: isDone || isActive ? '#ffffff' : '#475569',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontWeight: 800, fontSize: '0.85rem',
                boxShadow: isActive ? '0 0 12px rgba(2, 132, 199, 0.4)' : 'none',
                transition: 'all 0.2s'
              }}>
                {isDone ? <i className="bi bi-check-lg" /> : s.id}
              </div>
              <span style={{ fontSize: '0.72rem', color: isActive ? '#38bdf8' : '#475569', fontWeight: 700 }}>
                {s.label}
              </span>
            </div>
          );
        })}
      </div>

      {error && (
        <div style={{
          background: 'rgba(239, 68, 68, 0.1)',
          border: '1px solid rgba(239, 68, 68, 0.2)',
          borderRadius: 14,
          padding: '12px 16px',
          marginBottom: 16,
          color: '#fca5a5',
          fontSize: '0.88rem'
        }}>
          {error}
        </div>
      )}

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        {/* --- STEP 1: TYPE DE COMPTE (écran plein dédié, comme sur la maquette) --- */}
        {step === 1 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <p style={{ color: 'var(--mb-text-muted)', fontSize: '0.85rem', margin: '0 0 4px', textAlign: 'center' }}>
              Comment souhaitez-vous utiliser Service Market ?
            </p>

            {/* Carte Client */}
            <div
              onClick={() => setTypeCompte('client')}
              style={{
                background: typeCompte === 'client' ? 'linear-gradient(135deg, rgba(2,132,199,0.18), rgba(79,70,229,0.18))' : 'var(--mb-card)',
                border: typeCompte === 'client' ? '2px solid #38bdf8' : '2px solid rgba(255,255,255,0.06)',
                borderRadius: 20,
                padding: '20px 18px',
                display: 'flex',
                alignItems: 'center',
                gap: 16,
                cursor: 'pointer',
                transition: 'all 0.2s'
              }}
            >
              <div style={{
                width: 52, height: 52, borderRadius: 16, flexShrink: 0,
                background: 'linear-gradient(135deg, #0284c7, #4f46e5)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.5rem', color: '#fff'
              }}>
                <i className="bi bi-person-fill" />
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={{ margin: '0 0 3px', fontSize: '1rem', fontWeight: 800, color: 'var(--mb-text-main)' }}>Client / Particulier</h3>
                <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--mb-text-muted)', lineHeight: 1.35 }}>
                  Je cherche un artisan ou une prestation à domicile.
                </p>
              </div>
              {typeCompte === 'client' && <i className="bi bi-check-circle-fill" style={{ color: '#38bdf8', fontSize: '1.3rem' }} />}
            </div>

            {/* Carte Prestataire */}
            <div
              onClick={() => setTypeCompte('prestataire')}
              style={{
                background: typeCompte === 'prestataire' ? 'linear-gradient(135deg, rgba(2,132,199,0.18), rgba(79,70,229,0.18))' : 'var(--mb-card)',
                border: typeCompte === 'prestataire' ? '2px solid #38bdf8' : '2px solid rgba(255,255,255,0.06)',
                borderRadius: 20,
                padding: '20px 18px',
                display: 'flex',
                alignItems: 'center',
                gap: 16,
                cursor: 'pointer',
                transition: 'all 0.2s'
              }}
            >
              <div style={{
                width: 52, height: 52, borderRadius: 16, flexShrink: 0,
                background: 'linear-gradient(135deg, #0284c7, #4f46e5)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.5rem', color: '#fff'
              }}>
                <i className="bi bi-tools" />
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={{ margin: '0 0 3px', fontSize: '1rem', fontWeight: 800, color: 'var(--mb-text-main)' }}>Prestataire Pro</h3>
                <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--mb-text-muted)', lineHeight: 1.35 }}>
                  Je propose mes services et je veux trouver des clients.
                </p>
              </div>
              {typeCompte === 'prestataire' && <i className="bi bi-check-circle-fill" style={{ color: '#38bdf8', fontSize: '1.3rem' }} />}
            </div>
          </div>
        )}

        {/* --- STEP 2: IDENTITÉ --- */}
        {step === 2 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--mb-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
                Prénom
              </label>
              <input
                type="text"
                placeholder="Ex: Jean"
                value={form.prenom}
                onChange={(e) => setForm({ ...form, prenom: e.target.value })}
                style={{
                  width: '100%', padding: '14px 16px', background: 'var(--mb-bg)', border: '1.5px solid var(--mb-input-border)', borderRadius: 14, color: 'var(--mb-text-main)', fontSize: '0.95rem', outline: 'none'
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--mb-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
                Nom de famille
              </label>
              <input
                type="text"
                placeholder="Ex: Dupont"
                value={form.nom}
                onChange={(e) => setForm({ ...form, nom: e.target.value })}
                style={{
                  width: '100%', padding: '14px 16px', background: 'var(--mb-bg)', border: '1.5px solid var(--mb-input-border)', borderRadius: 14, color: 'var(--mb-text-main)', fontSize: '0.95rem', outline: 'none'
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--mb-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
                Nom d'utilisateur <span style={{ color: '#38bdf8' }}>*</span>
              </label>
              <input
                type="text"
                placeholder="Ex: jean.dupont"
                value={form.username}
                onChange={(e) => {
                  setUsernameTouched(true);
                  const value = e.target.value;
                  setForm({ ...form, username: value });
                  checkFieldRealtime('username', value);
                }}
                autoCapitalize="none"
                autoCorrect="off"
                style={{
                  width: '100%', padding: '14px 16px', background: 'var(--mb-bg)',
                  border: `1.5px solid ${fieldStatus.username.valid === false ? '#ef4444' : fieldStatus.username.valid === true ? '#34d399' : '#1e293b'}`,
                  borderRadius: 14, color: 'var(--mb-text-main)', fontSize: '0.95rem', outline: 'none'
                }}
              />
              {renderFieldStatus('username')}
            </div>
          </div>
        )}

        {/* --- STEP 3: CONTACT --- */}
        {step === 3 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--mb-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
                Adresse email <span style={{ color: '#38bdf8' }}>*</span>
              </label>
              <input
                type="email"
                placeholder="Ex: jean.dupont@gmail.com"
                value={form.email}
                onChange={(e) => {
                  const value = e.target.value;
                  setForm({ ...form, email: value });
                  checkFieldRealtime('email', value);
                }}
                autoCapitalize="none"
                autoCorrect="off"
                style={{
                  width: '100%', padding: '14px 16px', background: 'var(--mb-bg)',
                  border: `1.5px solid ${fieldStatus.email.valid === false ? '#ef4444' : fieldStatus.email.valid === true ? '#34d399' : '#1e293b'}`,
                  borderRadius: 14, color: 'var(--mb-text-main)', fontSize: '0.95rem', outline: 'none'
                }}
              />
              {renderFieldStatus('email')}
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--mb-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
                Numéro de téléphone (+228) <span style={{ color: '#38bdf8' }}>*</span>
              </label>
              <input
                type="tel"
                placeholder="Ex: 90 12 34 56"
                value={form.telephone}
                onChange={(e) => {
                  const value = e.target.value;
                  setForm({ ...form, telephone: value });
                  checkFieldRealtime('telephone', value);
                }}
                style={{
                  width: '100%', padding: '14px 16px', background: 'var(--mb-bg)',
                  border: `1.5px solid ${fieldStatus.telephone.valid === false ? '#ef4444' : fieldStatus.telephone.valid === true ? '#34d399' : '#1e293b'}`,
                  borderRadius: 14, color: 'var(--mb-text-main)', fontSize: '0.95rem', outline: 'none'
                }}
              />
              {renderFieldStatus('telephone')}
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--mb-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
                Adresse / Quartier
              </label>
              <input
                type="text"
                placeholder="Ex: Hédzranawoé, Lomé"
                value={form.adresse}
                onChange={(e) => setForm({ ...form, adresse: e.target.value })}
                style={{
                  width: '100%', padding: '14px 16px', background: 'var(--mb-bg)', border: '1.5px solid var(--mb-input-border)', borderRadius: 14, color: 'var(--mb-text-main)', fontSize: '0.95rem', outline: 'none'
                }}
              />
            </div>

            {typeCompte === 'prestataire' && (
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--mb-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
                  Spécialité / Métier
                </label>
                <select
                  value={form.specialite}
                  onChange={(e) => setForm({ ...form, specialite: e.target.value })}
                  style={{
                    width: '100%', padding: '14px 16px', background: 'var(--mb-bg)', border: '1.5px solid var(--mb-input-border)', borderRadius: 14, color: 'var(--mb-text-main)', fontSize: '0.95rem', outline: 'none', appearance: 'none'
                  }}
                >
                  <option value="" style={{ background: 'var(--mb-bg)' }}>Choisir une spécialité...</option>
                  {categories.map((cat) => (
                    <option key={cat.id || cat.nom} value={cat.nom} style={{ background: 'var(--mb-bg)' }}>
                      {cat.nom}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        {/* --- STEP 4: SÉCURITÉ --- */}
        {step === 4 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--mb-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
                Mot de passe
              </label>
              <div style={{ position: 'relative' }}>
                <i className="bi bi-lock" style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: '#475569', fontSize: '1.1rem' }} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Minimum 4 caractères"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  style={{
                    width: '100%', padding: '14px 44px', background: 'var(--mb-bg)', border: '1.5px solid var(--mb-input-border)', borderRadius: 14, color: 'var(--mb-text-main)', fontSize: '0.95rem', outline: 'none'
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{ position: 'absolute', right: 16, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#475569', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                >
                  <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`} />
                </button>
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--mb-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
                Confirmer le mot de passe
              </label>
              <div style={{ position: 'relative' }}>
                <i className="bi bi-lock" style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: '#475569', fontSize: '1.1rem' }} />
                <input
                  type={showConfirm ? 'text' : 'password'}
                  placeholder="Ressaisir le mot de passe"
                  value={form.confirm_password}
                  onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
                  style={{
                    width: '100%', padding: '14px 44px', background: 'var(--mb-bg)', border: '1.5px solid var(--mb-input-border)', borderRadius: 14, color: 'var(--mb-text-main)', fontSize: '0.95rem', outline: 'none'
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  style={{ position: 'absolute', right: 16, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#475569', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                >
                  <i className={`bi ${showConfirm ? 'bi-eye-slash' : 'bi-eye'}`} />
                </button>
              </div>
            </div>

            {/* Terms Checkbox */}
            <div
              onClick={() => setForm({ ...form, acceptTerms: !form.acceptTerms })}
              style={{
                background: 'var(--mb-card)',
                border: '1px solid var(--mb-border)',
                borderRadius: 16,
                padding: '14px 16px',
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                cursor: 'pointer',
                marginTop: 8
              }}
            >
              <div style={{
                width: 22, height: 22, borderRadius: 6,
                border: form.acceptTerms ? 'none' : '2px solid #64748b',
                background: form.acceptTerms ? '#38bdf8' : 'transparent',
                color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '0.85rem'
              }}>
                {form.acceptTerms && <i className="bi bi-check-lg" />}
              </div>
              <span style={{ fontSize: '0.82rem', color: 'var(--mb-text-muted)', lineHeight: 1.4 }}>
                J'accepte les <span style={{ color: '#38bdf8', fontWeight: 700 }}>Conditions générales</span> et la <span style={{ color: '#38bdf8', fontWeight: 700 }}>Politique de confidentialité</span>
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Navigation Buttons */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: 12, marginTop: 24 }}>
        <button
          type="button"
          onClick={handlePrev}
          className="mb-btn mb-btn-secondary"
          style={{ padding: '14px', borderRadius: 14 }}
        >
          <i className="bi bi-arrow-left" /> Précédent
        </button>
        <button
          type="button"
          onClick={handleNext}
          disabled={loading}
          className="mb-btn mb-btn-primary mb-btn-pill"
          style={{
            padding: '14px',
            background: 'linear-gradient(135deg, #0284c7 0%, #4f46e5 100%)',
            boxShadow: '0 8px 20px rgba(2, 132, 199, 0.25)'
          }}
        >
          {loading ? (
            'Chargement...'
          ) : step === 4 ? (
            'S\'inscrire'
          ) : (
            <>Suivant <i className="bi bi-arrow-right" /></>
          )}
        </button>
      </div>

      <div style={{ textAlign: 'center', marginTop: 20, fontSize: '0.88rem', color: 'var(--mb-text-muted)' }}>
        Vous avez déjà un compte ?{' '}
        <Link to="/login" style={{ color: '#38bdf8', fontWeight: 700, textDecoration: 'none' }}>
          Se connecter
        </Link>
      </div>

      {/* Divider */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '20px 0 16px' }}>
        <div style={{ flex: 1, height: 1, background: '#1e293b' }} />
        <span style={{ color: '#475569', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>ou continuer avec</span>
        <div style={{ flex: 1, height: 1, background: '#1e293b' }} />
      </div>

      {/* Google Login */}
      <GoogleLoginButton
        typeCompte={typeCompte}
        onSuccess={data => {
          localStorage.setItem('sm_login_method', 'google');
          login(data);
          const type = data?.user?.type_compte;
          if (type === 'prestataire') {
            window.location.replace(data?.is_new ? '/prestataire/atelier' : '/prestataire/dashboard');
          } else {
            window.location.replace('/');
          }
        }}
        onError={setError}
      />
    </div>
  );
}
