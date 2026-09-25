import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import MobileHeader from '../components/MobileHeader';
import MobileBottomNav from '../components/MobileBottomNav';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import { Geolocation } from '@capacitor/geolocation';

import { useTheme } from '../context/ThemeContext';

export default function MonCompteMobile() {
  const navigate = useNavigate();
  const { user, logout, updateUser } = useAuth();
  const { themeId, setTheme, themes } = useTheme();

  const [editMode, setEditMode] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  // Fidélité (clients)
  const [fidelitePoints, setFidelitePoints] = useState(null);

  // Form states
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    telephone: '',
    adresse: ''
  });

  const [pwdForm, setPwdForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: ''
  });

  // App Settings & Authorizations States (persisted in localStorage)
  const [gpsAuthorized, setGpsAuthorized] = useState(() => localStorage.getItem('sm_perm_gps') === 'true');
  const [micAuthorized, setMicAuthorized] = useState(() => localStorage.getItem('sm_perm_mic') === 'true');
  const [cameraAuthorized, setCameraAuthorized] = useState(() => localStorage.getItem('sm_perm_camera') === 'true');
  const [pushEnabled, setPushEnabled] = useState(() => localStorage.getItem('sm_perm_push') !== 'false');
  const [soundEffects, setSoundEffects] = useState(() => localStorage.getItem('sm_perm_sound') !== 'false');
  const [appLanguage, setAppLanguage] = useState(() => localStorage.getItem('sm_perm_lang') || 'fr');

  // Profile photo upload
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const fileInputRef = useRef(null);

  // Custom Modal/Popup State
  const [popup, setPopup] = useState({ show: false, type: 'info', title: '', message: '', callback: null });

  const showPopup = (title, message, type = 'info', callback = null) => {
    setPopup({ show: true, title, message, type, callback });
  };

  // Favorites Modal States
  const [showFavorites, setShowFavorites] = useState(false);
  const [favoritesList, setFavoritesList] = useState([]);
  const [loadingFavorites, setLoadingFavorites] = useState(false);

  // Reviews Modal States
  const [showReviews, setShowReviews] = useState(false);
  const [reviewsList, setReviewsList] = useState([]);
  const [loadingReviews, setLoadingReviews] = useState(false);

  // Transactions Modal States
  const [showTransactions, setShowTransactions] = useState(false);
  const [transactionsList, setTransactionsList] = useState([]);
  const [loadingTransactions, setLoadingTransactions] = useState(false);

  // Legal Modal State
  const [showLegal, setShowLegal] = useState(false);


  const fetchFavorites = () => {
    setLoadingFavorites(true);
    api.get('/favoris/')
      .then(res => setFavoritesList(res.data || []))
      .catch(err => console.error("Erreur favoris:", err))
      .finally(() => setLoadingFavorites(false));
  };

  const removeFavorite = async (prestataireId) => {
    try {
      await api.post('/favoris/toggle/', { prestataire: prestataireId });
      setFavoritesList(prev => prev.filter(f => f.prestataire !== prestataireId));
    } catch (err) {
      console.error("Erreur retrait favori:", err);
    }
  };

  const fetchReviews = () => {
    setLoadingReviews(true);
    api.get('/evaluations/mes_evaluations/')
      .then(res => setReviewsList(res.data || []))
      .catch(err => console.error("Erreur évaluations:", err))
      .finally(() => setLoadingReviews(false));
  };

  const fetchTransactions = () => {
    setLoadingTransactions(true);
    api.get('/paiements/')
      .then(res => setTransactionsList(res.data?.results || res.data || []))
      .catch(err => console.error("Erreur transactions:", err))
      .finally(() => setLoadingTransactions(false));
  };

  useEffect(() => {
    if (showFavorites) {
      fetchFavorites();
    }
  }, [showFavorites]);

  useEffect(() => {
    if (showReviews) {
      fetchReviews();
    }
  }, [showReviews]);

  useEffect(() => {
    if (showTransactions) {
      fetchTransactions();
    }
  }, [showTransactions]);

  useEffect(() => {
    if (user) {
      setForm({
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        email: user.email || '',
        telephone: user.telephone || '',
        adresse: user.adresse || ''
      });

      // Charger les points fidélité pour les clients
      if (user.type_compte !== 'prestataire' && !user.is_prestataire) {
        api.get('/fidelite/mes-points/')
          .then(res => setFidelitePoints(res.data))
          .catch(() => {});
      }
    }

    // Check system permissions on mount
    checkPermissionsOnMount();
  }, [user]);
  const checkPermissionsOnMount = async () => {
    try {
      // Pour le GPS - sécurisé sur appareil natif
      if (Geolocation && typeof Geolocation.checkPermissions === 'function') {
        const gpsPerm = await Geolocation.checkPermissions().catch(() => null);
        if (gpsPerm) {
          const hasGpsSystem = gpsPerm.location === 'granted' || gpsPerm.coarseLocation === 'granted';
          const storedGps = localStorage.getItem('sm_perm_gps');
          if (storedGps === 'false') {
            setGpsAuthorized(false);
          } else {
            setGpsAuthorized(hasGpsSystem || storedGps === 'true');
          }
        }
      }

      // Pour la Caméra et le Micro
      if (navigator.permissions && typeof navigator.permissions.query === 'function') {
        const camPerm = await navigator.permissions.query({ name: 'camera' }).catch(() => null);
        if (camPerm) {
          const storedCam = localStorage.getItem('sm_perm_camera');
          if (storedCam === 'false') {
            setCameraAuthorized(false);
          } else {
            setCameraAuthorized(camPerm.state === 'granted' || storedCam === 'true');
          }
        }
        const micPerm = await navigator.permissions.query({ name: 'microphone' }).catch(() => null);
        if (micPerm) {
          const storedMic = localStorage.getItem('sm_perm_mic');
          if (storedMic === 'false') {
            setMicAuthorized(false);
          } else {
            setMicAuthorized(micPerm.state === 'granted' || storedMic === 'true');
          }
        }
      }
    } catch (e) {
      console.warn("Permission check failed safely without crashing", e);
    }
  };
  if (!user) {
    return (
      <>
        <MobileHeader title="Mon Compte" />
        <main className="mb-page animate-fadeIn" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '70vh', textAlign: 'center', padding: '0 24px' }}>
          <div style={{
            width: 80, height: 80, borderRadius: '50%',
            background: 'rgba(16,185,129,0.1)', color: '#10b981',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '2.5rem', marginBottom: 20,
            boxShadow: '0 8px 24px rgba(16,185,129,0.15)'
          }}>
            <i className="bi bi-person-fill-lock" />
          </div>
          
          <h2 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.4rem', fontWeight: 800, color: 'var(--mb-text-main)', marginBottom: 10 }}>
            Rejoignez Service Market Togo
          </h2>
          
          <p style={{ fontSize: '0.88rem', color: 'var(--mb-text-muted)', lineHeight: 1.5, marginBottom: 28, maxWidth: 300 }}>
            Connectez-vous pour gérer vos réservations, discuter avec les prestataires et accéder à vos paramètres personnalisés.
          </p>
          
          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <button
              onClick={() => navigate('/login')}
              className="mb-btn mb-btn-primary mb-btn-pill"
            >
              Se connecter
            </button>
            <button
              onClick={() => navigate('/register')}
              className="mb-btn mb-btn-secondary mb-btn-pill"
            >
              Créer un compte
            </button>
          </div>
        </main>
        <MobileBottomNav />
      </>
    );
  }

  const isPrestataire = user.type_compte === 'prestataire' || user.is_prestataire;

  const toggleRole = async () => {
    const newRole = isPrestataire ? 'client' : 'prestataire';
    setLoading(true);
    try {
      const res = await api.patch('/comptes/me/', { type_compte: newRole });
      updateUser(res.data);
      // Notifier toutes les pages montées de vider leur cache et recharger les données
      window.dispatchEvent(new CustomEvent('role_switched', { detail: { newRole } }));
      showPopup('Changement de mode', `Basculement réussi en mode ${newRole === 'prestataire' ? 'Prestataire Partner' : 'Client Particulier'}`, 'success');
      
      setTimeout(() => {
        if (newRole === 'prestataire') {
          navigate('/prestataire/dashboard');
        } else {
          navigate('/');
        }
      }, 1500);
    } catch (err) {
      showPopup('Erreur', 'Impossible de changer de mode.', 'warning');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      const res = await api.patch('/comptes/me/', form);
      updateUser(res.data);
      setEditMode(false);
      showPopup('Succès', 'Votre profil a été mis à jour.', 'success');
    } catch (err) {
      setError(err.response?.data?.detail || 'Erreur lors de la mise à jour.');
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (pwdForm.new_password !== pwdForm.confirm_password) {
      showPopup('Mots de passe', 'Les mots de passe ne correspondent pas.', 'warning');
      return;
    }
    setLoading(true);
    try {
      await api.post('/auth/password_change/', {
        old_password: pwdForm.current_password,
        new_password: pwdForm.new_password
      });
      setPwdForm({ current_password: '', new_password: '', confirm_password: '' });
      setShowPwd(false);
      showPopup('Sécurité', 'Mot de passe modifié avec succès !', 'success');
    } catch (err) {
      showPopup('Erreur', 'Mot de passe actuel incorrect.', 'warning');
    } finally {
      setLoading(false);
    }
  };

  // Settings Toggles
  const handleToggleGPS = async () => {
    if (gpsAuthorized) {
      setGpsAuthorized(false);
      localStorage.setItem('sm_perm_gps', 'false');
      showPopup('GPS désactivé', 'La localisation automatique est coupée dans l’application.', 'info');
    } else {
      try {
        const req = await Geolocation.requestPermissions();
        if (req.location === 'granted' || req.coarseLocation === 'granted') {
          setGpsAuthorized(true);
          localStorage.setItem('sm_perm_gps', 'true');
          showPopup('GPS autorisé', 'L’application peut accéder à votre position pour localiser les prestataires.', 'success');
        }
      } catch (e) {
        setGpsAuthorized(true);
        localStorage.setItem('sm_perm_gps', 'true');
        showPopup('GPS autorisé', 'Position GPS simulée sur navigateur.', 'success');
      }
    }
  };

  const handleToggleMic = async () => {
    if (micAuthorized) {
      setMicAuthorized(false);
      localStorage.setItem('sm_perm_mic', 'false');
      showPopup('Microphone désactivé', 'La dictée et recherche vocale sont désactivées.', 'info');
    } else {
      try {
        await navigator.mediaDevices.getUserMedia({ audio: true });
        setMicAuthorized(true);
        localStorage.setItem('sm_perm_mic', 'true');
        showPopup('Microphone autorisé', 'L’application peut accéder à votre micro pour les notes vocales et le match NLP.', 'success');
      } catch (e) {
        showPopup('Erreur', 'Impossible d’accéder au microphone.', 'warning');
      }
    }
  };

  const handleToggleCamera = async () => {
    if (cameraAuthorized) {
      setCameraAuthorized(false);
      localStorage.setItem('sm_perm_camera', 'false');
      showPopup('Caméra désactivée', 'L’accès à la caméra est désactivé.', 'info');
    } else {
      try {
        await navigator.mediaDevices.getUserMedia({ video: true });
        setCameraAuthorized(true);
        localStorage.setItem('sm_perm_camera', 'true');
        showPopup('Caméra autorisée', 'L’application peut accéder à votre caméra pour les photos de profil et portfolio.', 'success');
      } catch (e) {
        showPopup('Erreur', 'Impossible d’accéder à la caméra.', 'warning');
      }
    }
  };

  const handleTogglePush = () => {
    const next = !pushEnabled;
    setPushEnabled(next);
    localStorage.setItem('sm_perm_push', String(next));
  };

  const handleToggleSound = () => {
    const next = !soundEffects;
    setSoundEffects(next);
    localStorage.setItem('sm_perm_sound', String(next));
  };

  const handleChangeLang = (val) => {
    setAppLanguage(val);
    localStorage.setItem('sm_perm_lang', val);
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const formData = new FormData();
      formData.append('photo_profil', file);
      const res = await api.patch('/comptes/me/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      updateUser(res.data);
      showPopup('Photo mise à jour', 'Votre photo de profil a été changée avec succès.', 'success');
    } catch {
      showPopup('Erreur', 'Impossible de mettre à jour la photo.', 'warning');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleClearCache = () => {
    localStorage.removeItem('servicemarket_onboarded');
    showPopup('Cache vidé', 'Les préférences locales et fichiers temporaires ont été nettoyés avec succès.', 'success');
  };

  const initials = (user.first_name?.[0] || user.username?.[0] || 'U').toUpperCase();

  return (
    <>
      <MobileHeader title="Mon Compte & Paramètres" />

      <main className="mb-page animate-fadeIn" style={{ paddingBottom: 100 }}>
        
        {success && (
          <div style={{ background: 'rgba(16,185,129,0.12)', border: '1px solid #10b981', color: '#10b981', padding: 12, borderRadius: 14, marginBottom: 16, fontSize: '0.85rem' }}>
            ✓ {success}
          </div>
        )}
        
        {error && (
          <div style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid #ef4444', color: '#fca5a5', padding: 12, borderRadius: 14, marginBottom: 16, fontSize: '0.85rem' }}>
            ⚠ {error}
          </div>
        )}

        {/* User Card */}
        <div className="mb-card mb-card-green-glow" style={{ background: 'var(--mb-card)', padding: 20, marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            {/* Avatar with photo upload */}
            <div style={{ position: 'relative', flexShrink: 0 }}>
              {user.photo_profil ? (
                <img
                  src={user.photo_profil}
                  alt="Photo de profil"
                  style={{
                    width: 64, height: 64, borderRadius: 20,
                    objectFit: 'cover',
                    boxShadow: '0 6px 18px rgba(16,185,129,0.35)',
                    border: '2px solid #10b981'
                  }}
                />
              ) : (
                <div style={{
                  width: 64, height: 64, borderRadius: 20,
                  background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  color: '#ffffff', display: 'flex', alignItems: 'center',
                  justifyContent: 'center', fontSize: '1.6rem', fontWeight: 800,
                  boxShadow: '0 6px 18px rgba(16,185,129,0.35)'
                }}>
                  {initials}
                </div>
              )}
              {/* Upload overlay button */}
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingPhoto}
                style={{
                  position: 'absolute', bottom: -6, right: -6,
                  width: 26, height: 26, borderRadius: '50%',
                  background: '#10b981', border: '2px solid var(--mb-bg)',
                  color: '#fff', display: 'flex', alignItems: 'center',
                  justifyContent: 'center', cursor: 'pointer', padding: 0
                }}
              >
                {uploadingPhoto
                  ? <i className="bi bi-hourglass-split" style={{ fontSize: '0.65rem' }} />
                  : <i className="bi bi-camera-fill" style={{ fontSize: '0.65rem' }} />
                }
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handlePhotoUpload}
              />
            </div>

            <div style={{ flex: 1 }}>
              <h2 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.25rem', fontWeight: 800, color: 'var(--mb-text-main)', margin: '0 0 2px' }}>
                {user.first_name || user.username}
              </h2>
              <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.82rem' }}>
                {user.email || 'Pas d\'adresse email'}
              </div>
              <span style={{
                display: 'inline-block', marginTop: 6,
                padding: '3px 10px', borderRadius: 8,
                background: isPrestataire ? 'rgba(16,185,129,0.15)' : 'rgba(59,130,246,0.15)',
                color: isPrestataire ? '#10b981' : '#3b82f6',
                fontWeight: 800, fontSize: '0.72rem'
              }}>
                {isPrestataire ? 'Prestataire Service Market Partner' : 'Client Particulier'}
              </span>
            </div>
          </div>

          {/* Switch Role Card */}
          <div style={{
            marginTop: 18,
            paddingTop: 16,
            borderTop: '1px solid var(--mb-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--mb-text-main)' }}>
                Mode {isPrestataire ? 'Client' : 'Prestataire'}
              </div>
              <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.78rem' }}>
                Basculez votre type de compte
              </div>
            </div>
            <button
              onClick={toggleRole}
              disabled={loading}
              style={{
                padding: '8px 16px',
                borderRadius: 50,
                border: 'none',
                background: '#10b981',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '0.82rem',
                cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(16,185,129,0.3)'
              }}
            >
              Changer
            </button>
          </div>
        </div>

        {/* ── Widget Fidélité (clients uniquement) ── */}
        {!isPrestataire && fidelitePoints !== null && (
          <div className="mb-card" style={{
            background: 'linear-gradient(135deg, var(--mb-input-bg) 0%, var(--mb-card) 100%)',
            padding: 18,
            marginBottom: 16,
            border: '1px solid rgba(245,158,11,0.2)',
            position: 'relative',
            overflow: 'hidden'
          }}>
            {/* Decorative glow */}
            <div style={{
              position: 'absolute', top: -20, right: -20,
              width: 100, height: 100, borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(245,158,11,0.12) 0%, transparent 70%)'
            }} />

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{
                  width: 38, height: 38, borderRadius: 12,
                  background: 'rgba(245,158,11,0.15)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>
                  <i className="bi bi-trophy-fill" style={{ color: '#f59e0b', fontSize: '1.1rem' }} />
                </div>
                <div>
                  <div style={{ fontWeight: 800, fontSize: '0.92rem', color: 'var(--mb-text-main)', fontFamily: 'Outfit' }}>Points Fidélité</div>
                  <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.72rem' }}>Cumulez des points à chaque réservation</div>
                </div>
              </div>
              <div style={{
                padding: '4px 12px', borderRadius: 50,
                background: fidelitePoints.points >= 10
                  ? 'rgba(99,102,241,0.18)' : fidelitePoints.points >= 5
                  ? 'rgba(217,119,6,0.18)' : 'rgba(146,64,14,0.18)',
                color: fidelitePoints.points >= 10 ? '#818cf8'
                  : fidelitePoints.points >= 5 ? '#d97706' : '#b45309',
                fontWeight: 800, fontSize: '0.72rem'
              }}>
                {fidelitePoints.points >= 10 ? '💎 Platine'
                  : fidelitePoints.points >= 5 ? '🏆 Or' : '🥉 Bronze'}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, marginBottom: 10 }}>
              <span style={{
                fontFamily: 'Outfit, sans-serif', fontSize: '2.4rem',
                fontWeight: 900, color: '#f59e0b', lineHeight: 1
              }}>{fidelitePoints.points}</span>
              <span style={{ color: 'var(--mb-text-muted)', fontSize: '0.82rem', marginBottom: 4 }}>points</span>
            </div>

            {/* Progress bar to next level */}
            {(() => {
              const pts = fidelitePoints.points;
              const nextLevel = pts < 5 ? 5 : pts < 10 ? 10 : null;
              if (!nextLevel) return (
                <div style={{ color: '#818cf8', fontSize: '0.78rem', fontWeight: 700 }}>
                  🎉 Niveau maximum — Platine atteint !
                </div>
              );
              const prevLevel = nextLevel === 5 ? 0 : 5;
              const pct = Math.min(100, Math.round(((pts - prevLevel) / (nextLevel - prevLevel)) * 100));
              return (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: 'var(--mb-text-sub)', marginBottom: 5 }}>
                    <span>Prochain niveau</span>
                    <span>{pts}/{nextLevel} pts</span>
                  </div>
                  <div style={{ height: 5, borderRadius: 3, background: 'var(--mb-border)', overflow: 'hidden' }}>
                    <div style={{
                      height: '100%', width: `${pct}%`,
                      background: 'linear-gradient(90deg, #f59e0b, #fcd34d)',
                      borderRadius: 3, transition: 'width 0.5s ease'
                    }} />
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* Profile details or form */}
        {!editMode ? (
          <div className="mb-card" style={{ background: 'var(--mb-card)', padding: 20, marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.05rem', fontWeight: 800, color: 'var(--mb-text-main)', margin: 0 }}>
                Informations Personnelles
              </h3>
              <button
                onClick={() => setEditMode(true)}
                style={{ background: 'none', border: 'none', color: '#38bdf8', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer' }}
              >
                Modifier
              </button>
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {[
                { label: 'Prénom', value: user.first_name || '—' },
                { label: 'Nom', value: user.last_name || '—' },
                { label: 'Téléphone', value: user.telephone || '—' },
                { label: 'Adresse', value: user.adresse || '—' }
              ].map((item, idx) => (
                <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--mb-border)', paddingBottom: 8 }}>
                  <span style={{ color: 'var(--mb-text-sub)', fontSize: '0.82rem' }}>{item.label}</span>
                  <span style={{ color: 'var(--mb-text-main)', fontSize: '0.85rem', fontWeight: 600 }}>{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <form onSubmit={handleUpdateProfile} className="mb-card" style={{ background: 'var(--mb-card)', padding: 20, marginBottom: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.05rem', fontWeight: 800, color: 'var(--mb-text-main)', margin: 0 }}>
              Modifier le Profil
            </h3>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label style={{ fontSize: '0.75rem', color: 'var(--mb-text-muted)', display: 'block', marginBottom: 4 }}>Prénom</label>
                <input type="text" value={form.first_name} onChange={e => setForm({...form, first_name: e.target.value})} style={{ width: '100%', padding: 10, background: 'var(--mb-input-bg)', border: '1px solid var(--mb-input-border)', borderRadius: 12, color: 'var(--mb-text-main)', fontSize: '0.85rem' }} />
              </div>
              <div>
                <label style={{ fontSize: '0.75rem', color: 'var(--mb-text-muted)', display: 'block', marginBottom: 4 }}>Nom</label>
                <input type="text" value={form.last_name} onChange={e => setForm({...form, last_name: e.target.value})} style={{ width: '100%', padding: 10, background: 'var(--mb-input-bg)', border: '1px solid var(--mb-input-border)', borderRadius: 12, color: 'var(--mb-text-main)', fontSize: '0.85rem' }} />
              </div>
            </div>

            <div>
              <label style={{ fontSize: '0.75rem', color: 'var(--mb-text-muted)', display: 'block', marginBottom: 4 }}>Email</label>
              <input type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} style={{ width: '100%', padding: 10, background: 'var(--mb-input-bg)', border: '1px solid var(--mb-input-border)', borderRadius: 12, color: 'var(--mb-text-main)', fontSize: '0.85rem' }} />
            </div>

            <div>
              <label style={{ fontSize: '0.75rem', color: 'var(--mb-text-muted)', display: 'block', marginBottom: 4 }}>Téléphone</label>
              <input type="text" value={form.telephone} onChange={e => setForm({...form, telephone: e.target.value})} style={{ width: '100%', padding: 10, background: 'var(--mb-input-bg)', border: '1px solid var(--mb-input-border)', borderRadius: 12, color: 'var(--mb-text-main)', fontSize: '0.85rem' }} />
            </div>

            <div>
              <label style={{ fontSize: '0.75rem', color: 'var(--mb-text-muted)', display: 'block', marginBottom: 4 }}>Adresse</label>
              <input type="text" value={form.adresse} onChange={e => setForm({...form, adresse: e.target.value})} style={{ width: '100%', padding: 10, background: 'var(--mb-input-bg)', border: '1px solid var(--mb-input-border)', borderRadius: 12, color: 'var(--mb-text-main)', fontSize: '0.85rem' }} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 6 }}>
              <button type="button" onClick={() => setEditMode(false)} className="mb-btn mb-btn-secondary" style={{ padding: 10, borderRadius: 12 }}>
                Annuler
              </button>
              <button type="submit" disabled={loading} className="mb-btn mb-btn-primary" style={{ padding: 10, borderRadius: 12 }}>
                Enregistrer
              </button>
            </div>
          </form>
        )}

        {/* Change Password Panel */}
        <div className="mb-card" style={{ background: 'var(--mb-card)', padding: 20, marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: showPwd ? 14 : 0 }}>
            <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.05rem', fontWeight: 800, color: 'var(--mb-text-main)', margin: 0 }}>
              Sécurité & Mot de passe
            </h3>
            <button
              onClick={() => setShowPwd(!showPwd)}
              style={{ background: 'none', border: 'none', color: '#38bdf8', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer' }}
            >
              {showPwd ? 'Fermer' : 'Modifier'}
            </button>
          </div>

          {showPwd && (
            <form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ fontSize: '0.75rem', color: 'var(--mb-text-muted)', display: 'block', marginBottom: 4 }}>Mot de passe actuel</label>
                <input type="password" required value={pwdForm.current_password} onChange={e => setPwdForm({...pwdForm, current_password: e.target.value})} style={{ width: '100%', padding: 10, background: 'var(--mb-input-bg)', border: '1px solid var(--mb-input-border)', borderRadius: 12, color: 'var(--mb-text-main)', fontSize: '0.85rem' }} />
              </div>
              <div>
                <label style={{ fontSize: '0.75rem', color: 'var(--mb-text-muted)', display: 'block', marginBottom: 4 }}>Nouveau mot de passe</label>
                <input type="password" required value={pwdForm.new_password} onChange={e => setPwdForm({...pwdForm, new_password: e.target.value})} style={{ width: '100%', padding: 10, background: 'var(--mb-input-bg)', border: '1px solid var(--mb-input-border)', borderRadius: 12, color: 'var(--mb-text-main)', fontSize: '0.85rem' }} />
              </div>
              <div>
                <label style={{ fontSize: '0.75rem', color: 'var(--mb-text-muted)', display: 'block', marginBottom: 4 }}>Confirmer le mot de passe</label>
                <input type="password" required value={pwdForm.confirm_password} onChange={e => setPwdForm({...pwdForm, confirm_password: e.target.value})} style={{ width: '100%', padding: 10, background: 'var(--mb-input-bg)', border: '1px solid var(--mb-input-border)', borderRadius: 12, color: 'var(--mb-text-main)', fontSize: '0.85rem' }} />
              </div>
              <button type="submit" disabled={loading} className="mb-btn mb-btn-primary" style={{ padding: 11, borderRadius: 12, marginTop: 6 }}>
                Enregistrer le mot de passe
              </button>
            </form>
          )}
        </div>

        {/* --- APP SETTINGS & AUTHORIZATIONS --- */}
        <div className="mb-card" style={{ background: 'var(--mb-card)', padding: 20, marginBottom: 16 }}>
          <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.05rem', fontWeight: 800, color: 'var(--mb-text-main)', marginBottom: 16 }}>
            Autorisations & Paramètres App
          </h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* GPS Auth */}
            <div onClick={handleToggleGPS} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--mb-border)', paddingBottom: 10, cursor: 'pointer', borderRadius: 12, padding: '10px 8px 10px', margin: '0 -8px', transition: 'background 0.15s' }}
              onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--mb-text-main)' }}>
                  <i className="bi bi-geo-alt" style={{ marginRight: 6, color: '#10b981' }} /> Accès GPS / Localisation
                </div>
                <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.72rem', marginTop: 2 }}>Nécessaire pour situer les artisans les plus proches.</div>
              </div>
              <div onClick={e => e.stopPropagation()} style={{ flexShrink: 0, pointerEvents: 'none' }}>
                <div style={{ width: 48, height: 26, borderRadius: 13, background: gpsAuthorized ? '#10b981' : '#334155', position: 'relative', transition: 'background 0.25s' }}>
                  <div style={{ width: 20, height: 20, borderRadius: '50%', background: '#fff', position: 'absolute', top: 3, left: gpsAuthorized ? 25 : 3, transition: 'left 0.25s', boxShadow: '0 1px 4px rgba(0,0,0,0.3)' }} />
                </div>
              </div>
            </div>

            {/* Microphone Auth */}
            <div onClick={handleToggleMic} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--mb-border)', paddingBottom: 10, cursor: 'pointer', borderRadius: 12, padding: '10px 8px 10px', margin: '0 -8px', transition: 'background 0.15s' }}
              onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--mb-text-main)' }}>
                  <i className="bi bi-mic" style={{ marginRight: 6, color: '#10b981' }} /> Microphone (Dictée Vocale)
                </div>
                <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.72rem', marginTop: 2 }}>Permet de décrire verbalement votre recherche.</div>
              </div>
              <div onClick={e => e.stopPropagation()} style={{ flexShrink: 0, pointerEvents: 'none' }}>
                <div style={{ width: 48, height: 26, borderRadius: 13, background: micAuthorized ? '#10b981' : '#334155', position: 'relative', transition: 'background 0.25s' }}>
                  <div style={{ width: 20, height: 20, borderRadius: '50%', background: '#fff', position: 'absolute', top: 3, left: micAuthorized ? 25 : 3, transition: 'left 0.25s', boxShadow: '0 1px 4px rgba(0,0,0,0.3)' }} />
                </div>
              </div>
            </div>

            {/* Camera Auth */}
            <div onClick={handleToggleCamera} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--mb-border)', paddingBottom: 10, cursor: 'pointer', borderRadius: 12, padding: '10px 8px 10px', margin: '0 -8px', transition: 'background 0.15s' }}
              onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--mb-text-main)' }}>
                  <i className="bi bi-camera-video" style={{ marginRight: 6, color: '#10b981' }} /> Caméra (Photos & Portfolio)
                </div>
                <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.72rem', marginTop: 2 }}>Pour les photos de profil et les photos de chantier.</div>
              </div>
              <div onClick={e => e.stopPropagation()} style={{ flexShrink: 0, pointerEvents: 'none' }}>
                <div style={{ width: 48, height: 26, borderRadius: 13, background: cameraAuthorized ? '#10b981' : '#334155', position: 'relative', transition: 'background 0.25s' }}>
                  <div style={{ width: 20, height: 20, borderRadius: '50%', background: '#fff', position: 'absolute', top: 3, left: cameraAuthorized ? 25 : 3, transition: 'left 0.25s', boxShadow: '0 1px 4px rgba(0,0,0,0.3)' }} />
                </div>
              </div>
            </div>

            {/* Push Notifications Switch */}
            <div onClick={handleTogglePush} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--mb-border)', paddingBottom: 10, cursor: 'pointer', borderRadius: 12, padding: '10px 8px 10px', margin: '0 -8px', transition: 'background 0.15s' }}
              onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--mb-text-main)' }}>
                  <i className="bi bi-bell" style={{ marginRight: 6, color: '#10b981' }} /> Notifications Push
                </div>
                <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.72rem', marginTop: 2 }}>Alertes instantanées de devis, messages et rappels.</div>
              </div>
              <div onClick={e => e.stopPropagation()} style={{ flexShrink: 0, pointerEvents: 'none' }}>
                <div style={{ width: 48, height: 26, borderRadius: 13, background: pushEnabled ? '#10b981' : '#334155', position: 'relative', transition: 'background 0.25s' }}>
                  <div style={{ width: 20, height: 20, borderRadius: '50%', background: '#fff', position: 'absolute', top: 3, left: pushEnabled ? 25 : 3, transition: 'left 0.25s', boxShadow: '0 1px 4px rgba(0,0,0,0.3)' }} />
                </div>
              </div>
            </div>

            {/* Language Dropdown Selector */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--mb-border)', paddingBottom: 10 }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--mb-text-main)' }}>
                  <i className="bi bi-translate text-emerald-400" style={{ marginRight: 6 }} /> Langue
                </div>
                <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.72rem', marginTop: 2 }}>Traductions locales du Togo (Éwé, Kabyè...).</div>
              </div>
              <select
                value={appLanguage}
                onChange={(e) => handleChangeLang(e.target.value)}
                style={{
                  background: 'var(--mb-input-bg)', color: 'var(--mb-text-main)',
                  border: '1px solid var(--mb-input-border)', padding: '6px 12px',
                  borderRadius: 8, fontSize: '0.82rem', fontWeight: 700, outline: 'none'
                }}
              >
                <option value="fr">Français</option>
                <option value="ewe">Éwé (Lomé)</option>
                <option value="kab">Kabyè (Kara)</option>
                <option value="en">English</option>
              </select>
            </div>

            {/* Sound & Haptic Switch */}
            <div onClick={handleToggleSound} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--mb-border)', paddingBottom: 10, cursor: 'pointer', borderRadius: 12, padding: '10px 8px 10px', margin: '0 -8px', transition: 'background 0.15s' }}
              onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--mb-text-main)' }}>
                  <i className="bi bi-volume-up" style={{ marginRight: 6, color: '#10b981' }} /> Effets sonores & Retours
                </div>
                <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.72rem', marginTop: 2 }}>Alertes audio lors de l'envoi ou réception.</div>
              </div>
              <div onClick={e => e.stopPropagation()} style={{ flexShrink: 0, pointerEvents: 'none' }}>
                <div style={{ width: 48, height: 26, borderRadius: 13, background: soundEffects ? '#10b981' : '#334155', position: 'relative', transition: 'background 0.25s' }}>
                  <div style={{ width: 20, height: 20, borderRadius: '50%', background: '#fff', position: 'absolute', top: 3, left: soundEffects ? 25 : 3, transition: 'left 0.25s', boxShadow: '0 1px 4px rgba(0,0,0,0.3)' }} />
                </div>
              </div>
            </div>

            {/* Theme Display */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--mb-border)', paddingBottom: 10 }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--mb-text-main)' }}>
                  <i className="bi bi-palette text-emerald-400" style={{ marginRight: 6 }} /> Thème d'affichage
                </div>
                <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.72rem', marginTop: 2 }}>Sélectionnez l'ambiance visuelle.</div>
              </div>
              <select
                value={themeId}
                onChange={(e) => setTheme(e.target.value)}
                style={{
                  background: 'var(--mb-input-bg)',
                  color: 'var(--mb-text-main)',
                  border: '1px solid var(--mb-input-border)',
                  padding: '6px 12px',
                  borderRadius: 8,
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  outline: 'none'
                }}
              >
                {Object.values(themes).map(t => (
                  <option key={t.id} value={t.id}>
                    {t.icon} {t.label}
                  </option>
                ))}
              </select>
            </div>

            {/* App version display & clear cache action */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.82rem', color: 'var(--mb-text-muted)' }}>Version de l'application</div>
                <div style={{ color: 'var(--mb-text-sub)', fontSize: '0.72rem' }}>Service Market Togo Build SM (v2.1.0)</div>
              </div>
              <button
                type="button"
                onClick={handleClearCache}
                style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.2)', padding: '6px 12px', borderRadius: 8, color: '#fca5a5', fontSize: '0.75rem', fontWeight: 800, cursor: 'pointer' }}
              >
                Vider le cache
              </button>
            </div>

          </div>
        </div>

        {/* Menu Sections (Atelier, Abonnement, Support, Chat, SmartMatch, Chatbot, Portfolio, etc.) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* --- COMMON SERVICES (AI & COMMUNICATION) --- */}
          <div
            onClick={() => window.dispatchEvent(new CustomEvent('open_chatbot'))}
            className="mb-card"
            style={{ background: 'var(--mb-card)', padding: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{ width: 40, height: 40, borderRadius: 12, background: 'rgba(2,132,199,0.15)', color: '#0ea5e9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <i className="bi bi-robot" style={{ fontSize: '1.2rem' }} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--mb-text-main)' }}>Assistant Chatbot IA</div>
                <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.78rem' }}>Discuter avec notre assistant virtuel intelligent</div>
              </div>
            </div>
            <i className="bi bi-chevron-right" style={{ color: 'var(--mb-text-sub)' }} />
          </div>

          <div
            onClick={() => navigate('/chat')}
            className="mb-card"
            style={{ background: 'var(--mb-card)', padding: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{ width: 40, height: 40, borderRadius: 12, background: 'rgba(79,70,229,0.15)', color: '#6366f1', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <i className="bi bi-chat-left-text-fill" style={{ fontSize: '1.15rem' }} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--mb-text-main)' }}>Mes Discussions / Chat</div>
                <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.78rem' }}>Retrouver l'historique de vos messages</div>
              </div>
            </div>
            <i className="bi bi-chevron-right" style={{ color: 'var(--mb-text-sub)' }} />
          </div>

          <div
            onClick={() => navigate('/smart-match')}
            className="mb-card"
            style={{ background: 'var(--mb-card)', padding: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{ width: 40, height: 40, borderRadius: 12, background: 'rgba(16,185,129,0.15)', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <i className="bi bi-lightning-charge-fill" style={{ fontSize: '1.2rem' }} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--mb-text-main)' }}>Recherche SmartMatch</div>
                <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.78rem' }}>Mise en relation intelligente par IA</div>
              </div>
            </div>
            <i className="bi bi-chevron-right" style={{ color: 'var(--mb-text-sub)' }} />
          </div>

          {/* --- PRESTATAIRE ONLY OPTIONS --- */}
          {isPrestataire && (
            <>
              <div
                onClick={() => navigate('/prestataire/atelier')}
                className="mb-card"
                style={{ background: 'var(--mb-card)', padding: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div style={{ width: 40, height: 40, borderRadius: 12, background: 'rgba(16,185,129,0.15)', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <i className="bi bi-shop" style={{ fontSize: '1.2rem' }} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--mb-text-main)' }}>Mon Atelier & Horaires</div>
                    <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.78rem' }}>Jours de travail, transport, GPS</div>
                  </div>
                </div>
                <i className="bi bi-chevron-right" style={{ color: 'var(--mb-text-sub)' }} />
              </div>

              <div
                onClick={() => navigate('/prestataire/ajouter-service')}
                className="mb-card"
                style={{ background: 'var(--mb-card)', padding: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div style={{ width: 40, height: 40, borderRadius: 12, background: 'rgba(249,115,22,0.15)', color: '#f97316', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <i className="bi bi-plus-circle-fill" style={{ fontSize: '1.15rem' }} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--mb-text-main)' }}>Ajouter un Service</div>
                    <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.78rem' }}>Publier une nouvelle offre de prestation</div>
                  </div>
                </div>
                <i className="bi bi-chevron-right" style={{ color: 'var(--mb-text-sub)' }} />
              </div>

              <div
                onClick={() => navigate('/prestataire/dashboard?action=portfolio')}
                className="mb-card"
                style={{ background: 'var(--mb-card)', padding: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div style={{ width: 40, height: 40, borderRadius: 12, background: 'rgba(168,85,247,0.15)', color: '#a855f7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <i className="bi bi-images" style={{ fontSize: '1.15rem' }} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--mb-text-main)' }}>Mon Portfolio</div>
                    <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.78rem' }}>Gérer vos photos de réalisations</div>
                  </div>
                </div>
                <i className="bi bi-chevron-right" style={{ color: 'var(--mb-text-sub)' }} />
              </div>

              <div
                onClick={() => navigate('/prestataire/dashboard')}
                className="mb-card"
                style={{ background: 'var(--mb-card)', padding: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div style={{ width: 40, height: 40, borderRadius: 12, background: 'rgba(14,165,233,0.15)', color: '#0ea5e9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <i className="bi bi-calendar-check-fill" style={{ fontSize: '1.15rem' }} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--mb-text-main)' }}>Mes Réservations Prestataire</div>
                    <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.78rem' }}>Gérer vos demandes et devis</div>
                  </div>
                </div>
                <i className="bi bi-chevron-right" style={{ color: 'var(--mb-text-sub)' }} />
              </div>

              <div
                onClick={() => navigate('/prestataire/abonnement')}
                className="mb-card"
                style={{ background: 'var(--mb-card)', padding: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div style={{ width: 40, height: 40, borderRadius: 12, background: 'rgba(245,158,11,0.15)', color: '#f59e0b', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <i className="bi bi-star-fill" style={{ fontSize: '1.2rem' }} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--mb-text-main)' }}>Mon Abonnement Partner</div>
                    <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.78rem' }}>Pass Pro, visibilité prioritaire</div>
                  </div>
                </div>
                <i className="bi bi-chevron-right" style={{ color: 'var(--mb-text-sub)' }} />
              </div>
            </>
          )}

          {/* --- CLIENT ONLY OPTIONS --- */}
          {!isPrestataire && (
            <>
              <div
                onClick={() => navigate('/client/abonnement')}
                className="mb-card"
                style={{ background: 'var(--mb-card)', padding: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div style={{ width: 40, height: 40, borderRadius: 12, background: 'rgba(59,130,246,0.15)', color: '#38bdf8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <i className="bi bi-speedometer2" style={{ fontSize: '1.2rem' }} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--mb-text-main)' }}>Mon Pack Drive Client</div>
                    <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.78rem' }}>10 réservations/jour au lieu de 2</div>
                  </div>
                </div>
                <i className="bi bi-chevron-right" style={{ color: 'var(--mb-text-sub)' }} />
              </div>

              <div
                onClick={() => setShowFavorites(true)}
                className="mb-card"
                style={{ background: 'var(--mb-card)', padding: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div style={{ width: 40, height: 40, borderRadius: 12, background: 'rgba(239,68,68,0.12)', color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <i className="bi bi-heart-fill" style={{ fontSize: '1.1rem' }} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--mb-text-main)' }}>Mes Artisans Favoris</div>
                    <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.78rem' }}>Retrouver et contacter vos favoris</div>
                  </div>
                </div>
                <i className="bi bi-chevron-right" style={{ color: 'var(--mb-text-sub)' }} />
              </div>
            </>
          )}

          {/* --- EVALUATIONS --- */}
          <div
            onClick={() => setShowReviews(true)}
            className="mb-card"
            style={{ background: 'var(--mb-card)', padding: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{ width: 40, height: 40, borderRadius: 12, background: 'rgba(245,158,11,0.12)', color: '#f59e0b', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <i className="bi bi-star-fill" style={{ fontSize: '1.1rem' }} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--mb-text-main)' }}>
                  {isPrestataire ? 'Mes Évaluations reçues' : 'Mes Évaluations laissées'}
                </div>
                <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.78rem' }}>
                  {isPrestataire ? 'Voir les avis des clients' : 'Historique de vos avis et notes'}
                </div>
              </div>
            </div>
            <i className="bi bi-chevron-right" style={{ color: 'var(--mb-text-sub)' }} />
          </div>

          {/* --- PAIEMENTS / TRANSACTIONS --- */}
          <div
            onClick={() => setShowTransactions(true)}
            className="mb-card"
            style={{ background: 'var(--mb-card)', padding: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{ width: 40, height: 40, borderRadius: 12, background: 'rgba(16,185,129,0.15)', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <i className="bi bi-wallet2" style={{ fontSize: '1.15rem' }} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--mb-text-main)' }}>
                  Mon Historique des Paiements
                </div>
                <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.78rem' }}>
                  Suivi de vos transactions et abonnements
                </div>
              </div>
            </div>
            <i className="bi bi-chevron-right" style={{ color: 'var(--mb-text-sub)' }} />
          </div>

          {/* --- HELP & SUPPORT --- */}
          <div
            onClick={() => showPopup('Aide & Support', 'Assistance Client Service Market Togo: +228 90 00 00 00 / info@servicemarket.tg', 'info')}
            className="mb-card"
            style={{ background: 'var(--mb-card)', padding: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{ width: 40, height: 40, borderRadius: 12, background: 'rgba(168,85,247,0.15)', color: '#a855f7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <i className="bi bi-headset" style={{ fontSize: '1.2rem' }} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--mb-text-main)' }}>Aide & Support 24/7</div>
                <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.78rem' }}>Contacter le service client Togo</div>
              </div>
            </div>
            <i className="bi bi-chevron-right" style={{ color: 'var(--mb-text-sub)' }} />
          </div>

          {/* --- LEGAL & CGU --- */}
          <div
            onClick={() => setShowLegal(true)}
            className="mb-card"
            style={{ background: 'var(--mb-card)', padding: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{ width: 40, height: 40, borderRadius: 12, background: 'rgba(59,130,246,0.15)', color: '#38bdf8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <i className="bi bi-shield-check" style={{ fontSize: '1.2rem' }} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--mb-text-main)' }}>Informations Légales & CGU</div>
                <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.78rem' }}>CGU, confidentialité et garanties</div>
              </div>
            </div>
            <i className="bi bi-chevron-right" style={{ color: 'var(--mb-text-sub)' }} />
          </div>


          {/* Logout Button */}
          <button
            type="button"
            onClick={async () => {
              await logout();
            }}
            className="mb-btn mb-btn-secondary"
            style={{
              marginTop: 12,
              background: 'rgba(239,68,68,0.12)',
              border: '1px solid rgba(239,68,68,0.3)',
              color: '#fca5a5'
            }}
          >
            <i className="bi bi-box-arrow-right" /> Se déconnecter
          </button>
        </div>
      </main>

      {/* --- CUSTOM POPUP DIALOG SYSTEM --- */}
      {/* --- MODALE : MES ARTISANS FAVORIS --- */}
      {showFavorites && (
        <div
          onClick={() => setShowFavorites(false)}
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
              width: '100%', maxWidth: 480,
              maxHeight: '80vh', overflowY: 'auto'
            }}
          >
            {/* Drag handle */}
            <div style={{ width: 40, height: 4, borderRadius: 2, background: '#1e293b', margin: '0 auto 20px' }} />

            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20 }}>
              <div style={{
                width: 44, height: 44, borderRadius: 14,
                background: 'rgba(239,68,68,0.12)', color: '#ef4444',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '1.2rem', flexShrink: 0
              }}>
                <i className="bi bi-heart-fill" />
              </div>
              <div>
                <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.1rem', fontWeight: 800, color: 'var(--mb-text-main)', margin: 0 }}>
                  Mes Artisans Favoris
                </h3>
                <p style={{ color: 'var(--mb-text-sub)', fontSize: '0.8rem', margin: '2px 0 0' }}>
                  Liste des prestataires enregistrés
                </p>
              </div>
            </div>

            {loadingFavorites ? (
              <div style={{ textAlign: 'center', padding: '40px 0' }}>
                <div className="mb-spinner" style={{ margin: '0 auto' }} />
              </div>
            ) : favoritesList.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '30px 0', color: 'var(--mb-text-sub)', fontSize: '0.9rem' }}>
                Aucun artisan enregistré dans vos favoris.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20 }}>
                {favoritesList.map(fav => {
                  const p = fav.prestataire_details || {};
                  return (
                    <div
                      key={fav.id}
                      style={{
                        background: 'var(--mb-card)', borderRadius: 16, padding: 14,
                        border: '1px solid rgba(255,255,255,0.04)',
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 800, fontSize: '0.9rem', color: 'var(--mb-text-main)' }}>
                          {p.user?.first_name} {p.user?.last_name || p.user?.username}
                        </div>
                        <div style={{ color: '#38bdf8', fontSize: '0.75rem', marginTop: 2 }}>
                          {p.categorie?.nom || 'Artisan'}
                        </div>
                        <div style={{ color: 'var(--mb-text-sub)', fontSize: '0.72rem', marginTop: 2 }}>
                          {p.user?.adresse || 'Lomé, Togo'}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          onClick={() => {
                            setShowFavorites(false);
                            navigate(`/chat?recipient=${fav.prestataire}`);
                          }}
                          className="mb-btn mb-btn-primary"
                          style={{ padding: '8px 10px', fontSize: '0.75rem', borderRadius: 10 }}
                        >
                          <i className="bi bi-chat-fill" />
                        </button>
                        <button
                          onClick={() => removeFavorite(fav.prestataire)}
                          className="mb-btn mb-btn-secondary"
                          style={{ padding: '8px 10px', fontSize: '0.75rem', borderRadius: 10, background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.2)', color: '#fca5a5' }}
                        >
                          <i className="bi bi-trash-fill" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <button
              className="mb-btn mb-btn-secondary"
              style={{ width: '100%' }}
              onClick={() => setShowFavorites(false)}
            >
              Fermer
            </button>
          </div>
        </div>
      )}

      {/* --- MODALE : MES ÉVALUATIONS ET AVIS --- */}
      {showReviews && (
        <div
          onClick={() => setShowReviews(false)}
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
              width: '100%', maxWidth: 480,
              maxHeight: '80vh', overflowY: 'auto'
            }}
          >
            {/* Drag handle */}
            <div style={{ width: 40, height: 4, borderRadius: 2, background: '#1e293b', margin: '0 auto 20px' }} />

            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20 }}>
              <div style={{
                width: 44, height: 44, borderRadius: 14,
                background: 'rgba(245,158,11,0.12)', color: '#f59e0b',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '1.2rem', flexShrink: 0
              }}>
                <i className="bi bi-star-fill" />
              </div>
              <div>
                <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.1rem', fontWeight: 800, color: 'var(--mb-text-main)', margin: 0 }}>
                  {isPrestataire ? 'Évaluations reçues' : 'Mes Évaluations laissées'}
                </h3>
                <p style={{ color: 'var(--mb-text-sub)', fontSize: '0.8rem', margin: '2px 0 0' }}>
                  {isPrestataire ? 'Avis de vos clients' : 'Historique de vos avis publiés'}
                </p>
              </div>
            </div>

            {loadingReviews ? (
              <div style={{ textAlign: 'center', padding: '40px 0' }}>
                <div className="mb-spinner" style={{ margin: '0 auto' }} />
              </div>
            ) : reviewsList.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '30px 0', color: 'var(--mb-text-sub)', fontSize: '0.9rem' }}>
                Aucune évaluation enregistrée pour le moment.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20 }}>
                {reviewsList.map(rev => (
                  <div
                    key={rev.id}
                    style={{
                      background: 'var(--mb-card)', borderRadius: 16, padding: 14,
                      border: '1px solid rgba(255,255,255,0.04)'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: '0.85rem', color: 'var(--mb-text-main)' }}>
                          {isPrestataire ? `Client : ${rev.client || 'Anonyme'}` : `Artisan : ${rev.prestataire || 'Artisan'}`}
                        </div>
                        <div style={{ color: 'var(--mb-text-sub)', fontSize: '0.7rem', marginTop: 2 }}>
                          Service : {rev.service_nom || 'Prestation'}
                        </div>
                      </div>
                      <span style={{ color: '#f59e0b', fontSize: '0.78rem', fontWeight: 700 }}>
                        {'★'.repeat(rev.note)}{'☆'.repeat(5 - rev.note)}
                      </span>
                    </div>
                    {rev.commentaire && (
                      <p style={{ margin: '6px 0 0', fontSize: '0.8rem', color: 'var(--mb-text-muted)', lineHeight: 1.4, fontStyle: 'italic' }}>
                        « {rev.commentaire} »
                      </p>
                    )}
                    <div style={{ color: '#475569', fontSize: '0.68rem', textAlign: 'right', marginTop: 6 }}>
                      {new Date(rev.date_eval).toLocaleDateString('fr-FR')}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              className="mb-btn mb-btn-secondary"
              style={{ width: '100%' }}
              onClick={() => setShowReviews(false)}
            >
              Fermer
            </button>
          </div>
        </div>
      )}

      {/* --- MODALE : HISTORIQUE DES PAIEMENTS / TRANSACTIONS --- */}
      {showTransactions && (
        <div
          onClick={() => setShowTransactions(false)}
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
              width: '100%', maxWidth: 480,
              maxHeight: '80vh', overflowY: 'auto'
            }}
          >
            {/* Drag handle */}
            <div style={{ width: 40, height: 4, borderRadius: 2, background: '#1e293b', margin: '0 auto 20px' }} />

            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20 }}>
              <div style={{
                width: 44, height: 44, borderRadius: 14,
                background: 'rgba(16,185,129,0.12)', color: '#10b981',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '1.2rem', flexShrink: 0
              }}>
                <i className="bi bi-wallet2" />
              </div>
              <div>
                <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.1rem', fontWeight: 800, color: 'var(--mb-text-main)', margin: 0 }}>
                  Historique des Transactions
                </h3>
                <p style={{ color: 'var(--mb-text-sub)', fontSize: '0.8rem', margin: '2px 0 0' }}>
                  Liste de vos transactions et abonnements
                </p>
              </div>
            </div>

            {loadingTransactions ? (
              <div style={{ textAlign: 'center', padding: '40px 0' }}>
                <div className="mb-spinner" style={{ margin: '0 auto' }} />
              </div>
            ) : transactionsList.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '30px 0', color: 'var(--mb-text-sub)', fontSize: '0.9rem' }}>
                Aucune transaction enregistrée.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20 }}>
                {transactionsList.map(tx => (
                  <div
                    key={tx.id}
                    style={{
                      background: 'var(--mb-card)', borderRadius: 16, padding: 14,
                      border: '1px solid rgba(255,255,255,0.04)'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: '0.85rem', color: 'var(--mb-text-main)' }}>
                          {tx.type_abonnement_vise ? `Abonnement / ${tx.type_abonnement_vise.toUpperCase()}` : 'Paiement Service'}
                        </div>
                        <div style={{ color: 'var(--mb-text-sub)', fontSize: '0.7rem', marginTop: 2 }}>
                          Réf: {tx.transaction_ref || '—'}
                        </div>
                        {tx.telephone && (
                          <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.7rem', marginTop: 2 }}>
                            N°: {tx.telephone} ({tx.methode?.toUpperCase()})
                          </div>
                        )}
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ color: '#10b981', fontSize: '0.9rem', fontWeight: 800 }}>
                          {tx.montant_total} FCFA
                        </div>
                        <span style={{
                          display: 'inline-block', marginTop: 4,
                          padding: '2px 6px', borderRadius: 6,
                          background: tx.statut === 'confirme' ? 'rgba(16,185,129,0.15)' : tx.statut === 'pending' ? 'rgba(245,158,11,0.15)' : 'rgba(239,68,68,0.15)',
                          color: tx.statut === 'confirme' ? '#10b981' : tx.statut === 'pending' ? '#f59e0b' : '#ef4444',
                          fontWeight: 800, fontSize: '0.65rem'
                        }}>
                          {tx.statut?.toUpperCase()}
                        </span>
                      </div>
                    </div>
                    <div style={{ color: '#475569', fontSize: '0.68rem', textAlign: 'right', marginTop: 6 }}>
                      {new Date(tx.date_paiement).toLocaleString('fr-FR')}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              className="mb-btn mb-btn-secondary"
              style={{ width: '100%' }}
              onClick={() => setShowTransactions(false)}
            >
              Fermer
            </button>
          </div>
        </div>
      )}

      {/* --- MODALE : INFORMATIONS LÉGALES & CGU --- */}
      {showLegal && (
        <div
          onClick={() => setShowLegal(false)}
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
              width: '100%', maxWidth: 480,
              maxHeight: '80vh', overflowY: 'auto'
            }}
          >
            {/* Drag handle */}
            <div style={{ width: 40, height: 4, borderRadius: 2, background: '#1e293b', margin: '0 auto 20px' }} />

            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20 }}>
              <div style={{
                width: 44, height: 44, borderRadius: 14,
                background: 'rgba(56,189,248,0.15)', color: '#38bdf8',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '1.2rem', flexShrink: 0
              }}>
                <i className="bi bi-shield-check" />
              </div>
              <div>
                <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.1rem', fontWeight: 800, color: 'var(--mb-text-main)', margin: 0 }}>
                  Cadre Légal & Engagements
                </h3>
                <p style={{ color: 'var(--mb-text-sub)', fontSize: '0.8rem', margin: '2px 0 0' }}>
                  Conformité Togo & République Togolaise
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 24 }}>
              <div style={{ background: 'var(--mb-card)', borderRadius: 16, padding: 16, border: '1px solid rgba(255,255,255,0.04)' }}>
                <h4 style={{ margin: '0 0 6px', fontSize: '0.92rem', fontWeight: 800, color: '#38bdf8' }}>
                  1. Rôle d'intermédiation technique
                </h4>
                <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--mb-text-muted)', lineHeight: 1.5 }}>
                  Service Market connecte les clients avec des prestataires indépendants vérifiés à Lomé et dans tout le Togo. Les prestations sont exécutées sous la responsabilité directe de l'artisan.
                </p>
              </div>

              <div style={{ background: 'var(--mb-card)', borderRadius: 16, padding: 16, border: '1px solid rgba(255,255,255,0.04)' }}>
                <h4 style={{ margin: '0 0 6px', fontSize: '0.92rem', fontWeight: 800, color: '#10b981' }}>
                  2. Paiements Sécurisés & Séquestre
                </h4>
                <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--mb-text-muted)', lineHeight: 1.5 }}>
                  Vos acomptes et règlements T-Money / Moov Flooz sont sécurisés par notre système de séquestre jusqu'à validation de conformité des travaux.
                </p>
              </div>

              <div style={{ background: 'var(--mb-card)', borderRadius: 16, padding: 16, border: '1px solid rgba(255,255,255,0.04)' }}>
                <h4 style={{ margin: '0 0 6px', fontSize: '0.92rem', fontWeight: 800, color: '#f59e0b' }}>
                  3. Remboursements & Arbitrage
                </h4>
                <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--mb-text-muted)', lineHeight: 1.5 }}>
                  En cas d'annulation 2h avant le rendez-vous ou de non-présentation de l'artisan, le montant engagé vous est restitué intégralement sous 24h ouvrées.
                </p>
              </div>
            </div>

            <button
              className="mb-btn mb-btn-secondary"
              style={{ width: '100%' }}
              onClick={() => setShowLegal(false)}
            >
              Fermer
            </button>
          </div>
        </div>
      )}


      {/* --- CUSTOM POPUP DIALOG SYSTEM --- */}
      {popup.show && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div className="mb-sheet-overlay" onClick={() => setPopup(p => ({ ...p, show: false }))} style={{ position: 'absolute', inset: 0 }} />
          <div style={{
            position: 'relative', background: 'var(--mb-card)', width: '100%', maxWidth: 340, borderRadius: 24, padding: 22, zIndex: 10000,
            boxShadow: '0 20px 50px rgba(0,0,0,0.5)', border: '1.5px solid var(--mb-border)', textAlign: 'center',
            animation: 'mbScaleUp 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)'
          }}>
            <div style={{
              width: 50, height: 50, borderRadius: '50%', margin: '0 auto 14px',
              background: popup.type === 'success' ? 'rgba(16,185,129,0.12)' : popup.type === 'warning' ? 'rgba(239,68,68,0.12)' : 'rgba(59,130,246,0.12)',
              color: popup.type === 'success' ? '#10b981' : popup.type === 'warning' ? '#ef4444' : '#3b82f6',
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.6rem'
            }}>
              <i className={`bi ${popup.type === 'success' ? 'bi-check-lg' : popup.type === 'warning' ? 'bi-exclamation-triangle-fill' : 'bi-info-circle-fill'}`} />
            </div>

            <h4 style={{ margin: '0 0 8px', fontSize: '1.1rem', fontWeight: 800, color: 'var(--mb-text-main)', fontFamily: 'Outfit' }}>
              {popup.title}
            </h4>
            <p style={{ margin: '0 0 20px', fontSize: '0.85rem', color: 'var(--mb-text-muted)', lineHeight: 1.4 }}>
              {popup.message}
            </p>

            <button
              onClick={() => {
                setPopup({ show: false, type: 'info', title: '', message: '', callback: null });
                if (popup.callback) popup.callback();
              }}
              style={{
                width: '100%', padding: '12px', borderRadius: 14, border: 'none', background: '#10b981', color: '#fff',
                fontWeight: 700, fontSize: '0.88rem', cursor: 'pointer', boxShadow: '0 4px 12px rgba(16,185,129,0.3)'
              }}
            >
              OK
            </button>
          </div>
        </div>
      )}

      <MobileBottomNav />
    </>
  );
}

