import React, { useState, useEffect } from 'react';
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
    { id: 1, label: 'Profil' },
    { id: 2, label: 'Contact' },
    { id: 3, label: 'Sécurité' }
  ];

  const handleNext = () => {
    setError('');
    
    if (step === 1) {
      if (!form.prenom.trim()) {
        setError('Le prénom est obligatoire.');
        return;
      }
      if (!form.nom.trim()) {
        setError('Le nom de famille est obligatoire.');
        return;
      }
      setStep(2);
      return;
    }

    if (step === 2) {
      if (!form.email.trim() && !form.telephone.trim()) {
        setError('Veuillez renseigner au moins un email ou un numéro de téléphone.');
        return;
      }
      // Simple regex checks
      if (form.email && !/\S+@\S+\.\S+/.test(form.email)) {
        setError('Format de l\'adresse email invalide.');
        return;
      }
      if (!form.adresse.trim()) {
        setError('L\'adresse est obligatoire.');
        return;
      }
      if (typeCompte === 'prestataire' && !form.specialite) {
        setError('Veuillez sélectionner une spécialité.');
        return;
      }
      setStep(3);
      return;
    }

    if (step === 3) {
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

    // Générer un username robuste: préfixe email ou partie du téléphone + timestamp court
    const emailPrefix = form.email ? form.email.split('@')[0].replace(/[^a-zA-Z0-9_]/g, '') : '';
    const phoneClean = form.telephone ? form.telephone.replace(/\s/g, '') : '';
    const base = emailPrefix || phoneClean || `user${Date.now().toString().slice(-6)}`;
    const username = base.substring(0, 30); // DRF limite à 150 chars mais on est prudent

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
      navigate('/login', { state: { registered: true } });
    } catch (err) {
      console.error('Erreur inscription:', err.response?.data || err);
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

  return (
    <div style={{
      minHeight: '100vh',
      background: '#0d1527',
      color: '#f8fafc',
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
            color: '#f8fafc',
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
        <h1 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.7rem', fontWeight: 800, color: '#f8fafc', margin: '0 0 4px' }}>
          Créer un compte
        </h1>
        <p style={{ color: '#94a3b8', fontSize: '0.85rem', margin: 0, padding: '0 10px', lineHeight: 1.4 }}>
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
                background: isDone || isActive ? 'linear-gradient(135deg, #0284c7, #4f46e5)' : '#172133',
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
        {/* --- STEP 1: INFOS --- */}
        {step === 1 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Account Type Toggle */}
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
                Type de compte
              </label>
              <div style={{
                background: '#0b1329', border: '1.5px solid #1e293b', borderRadius: 16, padding: 4, display: 'flex', gap: 4
              }}>
                <button
                  type="button"
                  onClick={() => setTypeCompte('client')}
                  style={{
                    flex: 1, padding: '12px', borderRadius: 12, border: 'none',
                    background: typeCompte === 'client' ? 'linear-gradient(135deg, #0284c7, #4f46e5)' : 'transparent',
                    color: typeCompte === 'client' ? '#fff' : '#475569', fontWeight: 700, fontSize: '0.85rem',
                    cursor: 'pointer', transition: 'all 0.2s'
                  }}
                >
                  Client / Particulier
                </button>
                <button
                  type="button"
                  onClick={() => setTypeCompte('prestataire')}
                  style={{
                    flex: 1, padding: '12px', borderRadius: 12, border: 'none',
                    background: typeCompte === 'prestataire' ? 'linear-gradient(135deg, #0284c7, #4f46e5)' : 'transparent',
                    color: typeCompte === 'prestataire' ? '#fff' : '#475569', fontWeight: 700, fontSize: '0.85rem',
                    cursor: 'pointer', transition: 'all 0.2s'
                  }}
                >
                  Prestataire Pro
                </button>
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
                Prénom
              </label>
              <input
                type="text"
                placeholder="Ex: Jean"
                value={form.prenom}
                onChange={(e) => setForm({ ...form, prenom: e.target.value })}
                style={{
                  width: '100%', padding: '14px 16px', background: '#0b1329', border: '1.5px solid #1e293b', borderRadius: 14, color: '#f8fafc', fontSize: '0.95rem', outline: 'none'
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
                Nom de famille
              </label>
              <input
                type="text"
                placeholder="Ex: Dupont"
                value={form.nom}
                onChange={(e) => setForm({ ...form, nom: e.target.value })}
                style={{
                  width: '100%', padding: '14px 16px', background: '#0b1329', border: '1.5px solid #1e293b', borderRadius: 14, color: '#f8fafc', fontSize: '0.95rem', outline: 'none'
                }}
              />
            </div>
          </div>
        )}

        {/* --- STEP 2: CONTACT --- */}
        {step === 2 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
                Adresse email
              </label>
              <input
                type="email"
                placeholder="Ex: jean.dupont@gmail.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                style={{
                  width: '100%', padding: '14px 16px', background: '#0b1329', border: '1.5px solid #1e293b', borderRadius: 14, color: '#f8fafc', fontSize: '0.95rem', outline: 'none'
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
                Numéro de téléphone (+228)
              </label>
              <input
                type="tel"
                placeholder="Ex: 90 12 34 56"
                value={form.telephone}
                onChange={(e) => setForm({ ...form, telephone: e.target.value })}
                style={{
                  width: '100%', padding: '14px 16px', background: '#0b1329', border: '1.5px solid #1e293b', borderRadius: 14, color: '#f8fafc', fontSize: '0.95rem', outline: 'none'
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
                Adresse / Quartier
              </label>
              <input
                type="text"
                placeholder="Ex: Hédzranawoé, Lomé"
                value={form.adresse}
                onChange={(e) => setForm({ ...form, adresse: e.target.value })}
                style={{
                  width: '100%', padding: '14px 16px', background: '#0b1329', border: '1.5px solid #1e293b', borderRadius: 14, color: '#f8fafc', fontSize: '0.95rem', outline: 'none'
                }}
              />
            </div>

            {typeCompte === 'prestataire' && (
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
                  Spécialité / Métier
                </label>
                <select
                  value={form.specialite}
                  onChange={(e) => setForm({ ...form, specialite: e.target.value })}
                  style={{
                    width: '100%', padding: '14px 16px', background: '#0b1329', border: '1.5px solid #1e293b', borderRadius: 14, color: '#f8fafc', fontSize: '0.95rem', outline: 'none', appearance: 'none'
                  }}
                >
                  <option value="" style={{ background: '#0d1527' }}>Choisir une spécialité...</option>
                  {categories.map((cat) => (
                    <option key={cat.id || cat.nom} value={cat.nom} style={{ background: '#0d1527' }}>
                      {cat.nom}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        {/* --- STEP 3: SÉCURITÉ --- */}
        {step === 3 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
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
                    width: '100%', padding: '14px 44px', background: '#0b1329', border: '1.5px solid #1e293b', borderRadius: 14, color: '#f8fafc', fontSize: '0.95rem', outline: 'none'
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
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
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
                    width: '100%', padding: '14px 44px', background: '#0b1329', border: '1.5px solid #1e293b', borderRadius: 14, color: '#f8fafc', fontSize: '0.95rem', outline: 'none'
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
                background: '#172133',
                border: '1px solid rgba(255,255,255,0.08)',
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
              <span style={{ fontSize: '0.82rem', color: '#cbd5e1', lineHeight: 1.4 }}>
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
          ) : step === 3 ? (
            'S\'inscrire'
          ) : (
            <>Suivant <i className="bi bi-arrow-right" /></>
          )}
        </button>
      </div>

      <div style={{ textAlign: 'center', marginTop: 20, fontSize: '0.88rem', color: '#94a3b8' }}>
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
        onSuccess={data => {
          login(data);
          const type = data?.user?.type_compte;
          if (type === 'prestataire') {
            navigate('/prestataire/dashboard');
          } else {
            navigate('/');
          }
        }}
        onError={setError}
      />
    </div>
  );
}
