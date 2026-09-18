import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import MobileHeader from '../components/MobileHeader';
import MobileBottomNav from '../components/MobileBottomNav';
import api from '../api/axios';
import { Geolocation } from '@capacitor/geolocation';

const CAT_COLORS = ['#10b981', '#0284c7', '#a855f7', '#f59e0b', '#ec4899', '#3b82f6'];

const getCategoryEmoji = (icone) => {
  if (!icone) return '💼';
  const icon = icone.toLowerCase();
  if (icon.includes('scissors') || icon.includes('cut') || icon.includes('coiff')) return '✂️';
  if (icon.includes('camera') || icon.includes('image') || icon.includes('photo')) return '📷';
  if (icon.includes('car') || icon.includes('truck') || icon.includes('auto')) return '🚗';
  if (icon.includes('tools') || icon.includes('wrench') || icon.includes('gear') || icon.includes('bricolage')) return '🛠️';
  if (icon.includes('house') || icon.includes('building') || icon.includes('paint') || icon.includes('menage')) return '🧹';
  if (icon.includes('heart') || icon.includes('health') || icon.includes('medical') || icon.includes('soin')) return '❤️';
  if (icon.includes('book') || icon.includes('education') || icon.includes('hat') || icon.includes('cours')) return '📚';
  if (icon.includes('laptop') || icon.includes('code') || icon.includes('phone') || icon.includes('tech')) return '💻';
  if (icon.includes('brush') || icon.includes('palette') || icon.includes('design') || icon.includes('art')) return '🎨';
  if (icon.includes('chef') || icon.includes('food') || icon.includes('cup') || icon.includes('egg') || icon.includes('restau') || icon.includes('cuis')) return '🍳';
  if (icon.includes('music') || icon.includes('mic')) return '🎵';
  if (icon.includes('briefcase')) return '💼';
  if (icon.includes('basket') || icon.includes('cart') || icon.includes('shop') || icon.includes('achat')) return '🛒';
  if (icon.includes('globe') || icon.includes('map')) return '🌐';
  if (icon.includes('hammer')) return '🔨';
  if (icon.includes('broom') || icon.includes('clean') || icon.includes('nettoyage')) return '🧹';
  if (icon.includes('plug') || icon.includes('bolt') || icon.includes('electr')) return '⚡';
  if (icon.includes('flower') || icon.includes('tree') || icon.includes('jardin')) return '🌸';
  return '💼';
};

export default function SmartMatchMobile() {
  const navigate = useNavigate();

  const [step, setStep] = useState('wizard'); // wizard | loading | done | error
  const [wizardStep, setWizardStep] = useState(1); // 1 = category, 2 = distance, 3 = options
  const [categories, setCategories] = useState([]);
  const [selectedCat, setSelectedCat] = useState('');
  const [distanceMax, setDistanceMax] = useState(20);
  const [mieuxNote, setMieuxNote] = useState(false);
  const [disponibleMaintenant, setDisponibleMaintenant] = useState(false);
  const [loadingTextIndex, setLoadingTextIndex] = useState(0);

  // NLP matching states
  const [isNlpMode, setIsNlpMode] = useState(false);
  const [nlpQuery, setNlpQuery] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [recognition, setRecognition] = useState(null);
  const [nlpFilters, setNlpFilters] = useState(null);

  const [matches, setMatches] = useState([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [latitude, setLatitude] = useState(null);
  const [longitude, setLongitude] = useState(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [popup, setPopup] = useState({ show: false, type: 'info', title: '', message: '' });
  
  const showPopup = (title, message, type = 'info') => {
    setPopup({ show: true, title, message, type });
  };

  useEffect(() => {
    // Load categories
    api.get('/categories/')
      .then(res => setCategories(res.data || []))
      .catch(err => console.error("Erreur de chargement categories:", err));
  }, []);

  // Web Speech API configuration with Capacitor fallback
  useEffect(() => {
    import('@capacitor-community/speech-recognition')
      .then(({ SpeechRecognition }) => {
        SpeechRecognition.available().then((avail) => {
          if (avail.available) {
            console.log("SpeechRecognition: Plugin disponible");
            setRecognition({
              isPlugin: true,
              start: async () => {
                const permStatus = await SpeechRecognition.checkPermissions();
                if (permStatus.speechRecognition !== 'granted') {
                  const requested = await SpeechRecognition.requestPermissions();
                  if (requested.speechRecognition !== 'granted') {
                    setIsListening(false);
                    showPopup('Micro non autorisé', "L'accès au microphone est nécessaire pour la recherche vocale. Autorisez-le dans les réglages de l'application.", 'error');
                    return;
                  }
                }
                console.log("SpeechRecognition Plugin: Écoute démarrée");
                setIsListening(true);
                SpeechRecognition.start({
                  language: "fr-FR",
                  partialResults: false,
                  popup: false
                }).then((result) => {
                  console.log("SpeechRecognition Plugin Result:", result);
                  if (result.matches && result.matches.length > 0) {
                    setNlpQuery(result.matches[0]);
                  }
                  setIsListening(false);
                }).catch((err) => {
                  console.error("SpeechRecognition Plugin Error:", err);
                  setIsListening(false);
                });
              },
              stop: async () => {
                console.log("SpeechRecognition Plugin: Écoute stoppée");
                await SpeechRecognition.stop();
                setIsListening(false);
              }
            });
          } else {
            console.log("SpeechRecognition: Plugin non disponible, fallback Web Speech API");
            initWebSpeech();
          }
        }).catch((e) => {
          console.error("SpeechRecognition check error, fallback Web Speech:", e);
          initWebSpeech();
        });
      })
      .catch((e) => {
        console.error("SpeechRecognition import error, fallback Web Speech:", e);
        initWebSpeech();
      });

    function initWebSpeech() {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRecognition) {
        const rec = new SpeechRecognition();
        rec.continuous = false;
        rec.lang = 'fr-FR';
        rec.interimResults = false;

        rec.onstart = () => {
          console.log("Web Speech API: Écoute démarrée");
          setIsListening(true);
        };
        rec.onresult = (event) => {
          const transcript = event.results[0][0].transcript;
          console.log("Web Speech API: Texte détecté ->", transcript);
          if (transcript) setNlpQuery(transcript);
        };
        rec.onerror = (err) => {
          console.error("Web Speech API Error:", err.error, err);
          setIsListening(false);
        };
        rec.onend = () => {
          console.log("Web Speech API: Écoute terminée");
          setIsListening(false);
        };

        setRecognition({
          isPlugin: false,
          start: () => rec.start(),
          stop: () => rec.stop()
        });
      }
    }
  }, []);

  // Animate loading text
  useEffect(() => {
    if (step === 'loading') {
      const interval = setInterval(() => {
        setLoadingTextIndex(prev => (prev + 1) % 3);
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [step]);

  const toggleListening = async () => {
    if (!recognition) {
      showPopup("Reconnaissance vocale", "La reconnaissance vocale n'est pas supportée sur ce navigateur ou appareil.", "warning");
      return;
    }
    if (isListening) {
      recognition.stop();
    } else {
      try {
        if (!recognition.isPlugin) {
          await navigator.mediaDevices.getUserMedia({ audio: true });
        }
        recognition.start();
      } catch (err) {
        console.error("Accès micro refusé:", err);
        showPopup("Accès micro", "L'accès au microphone est nécessaire pour la recherche vocale. Veuillez l'activer dans les réglages.", "warning");
      }
    }
  };

  const handleLocateUser = async () => {
    setGpsLoading(true);
    try {
      const permStatus = await Geolocation.checkPermissions();
      if (permStatus.location !== 'granted' && permStatus.coarseLocation !== 'granted') {
        await Geolocation.requestPermissions();
      }
      const coordinates = await Geolocation.getCurrentPosition({ timeout: 6000 });
      setLatitude(coordinates.coords.latitude);
      setLongitude(coordinates.coords.longitude);
      showPopup("Localisation GPS", `Localisation GPS réussie : ${coordinates.coords.latitude.toFixed(4)}, ${coordinates.coords.longitude.toFixed(4)}`, "success");
    } catch (err) {
      showPopup("Localisation GPS", "Impossible d'obtenir votre position GPS. Par défaut, Lomé sera utilisé.", "info");
      setLatitude(6.1256);
      setLongitude(1.2254);
    } finally {
      setGpsLoading(false);
    }
  };

  const handleLaunchMatch = async () => {
    setStep('loading');
    setErrorMsg('');
    setLoadingTextIndex(0);

    // --- Auto-fetch GPS if not already acquired ---
    let lat = latitude;
    let lon = longitude;
    if (!lat || !lon) {
      try {
        const permStatus = await Geolocation.checkPermissions();
        if (permStatus.location !== 'granted' && permStatus.coarseLocation !== 'granted') {
          await Geolocation.requestPermissions();
        }
        const coordinates = await Geolocation.getCurrentPosition({ timeout: 6000 });
        lat = coordinates.coords.latitude;
        lon = coordinates.coords.longitude;
        setLatitude(lat);
        setLongitude(lon);
      } catch (_gpsErr) {
        // Fallback to Lomé centre
        lat = 6.1256;
        lon = 1.2254;
        setLatitude(lat);
        setLongitude(lon);
      }
    }

    try {
      let res;
      if (isNlpMode) {
        // Envoi au service NLP du backend
        res = await api.post('/smart-match/nlp_match/', {
          query: nlpQuery.trim(),
          lat: parseFloat(lat),
          lon: parseFloat(lon)
        });
      } else {
        // Envoi au service Wizard classique
        const payload = {
          lat: parseFloat(lat),
          lon: parseFloat(lon),
          categories: selectedCat ? [selectedCat] : [],
          distance_max: parseFloat(distanceMax),
          mieux_note: mieuxNote,
          disponible: disponibleMaintenant,
          debug: true
        };
        res = await api.post('/smart-match/match/', payload);
      }

      setTimeout(() => {
        const results = res.data?.top_matches || [];
        setMatches(results);
        // Store parsed filters for info display
        if (res.data?.filters) setNlpFilters(res.data.filters);
        setStep('done');
      }, 1200);

    } catch (err) {
      console.error('[SmartMatch] error:', err);
      const serverMsg = err.response?.data?.error || err.response?.data?.message;
      setErrorMsg(serverMsg || err.message || 'Erreur de connexion. Vérifiez votre réseau.');
      setStep('error');
    }
  };

  const handleNext = () => {
    if (wizardStep === 1 && !selectedCat && !isNlpMode) {
      showPopup('Sélection requise', 'Veuillez sélectionner une catégorie pour continuer.', 'warning');
      return;
    }
    if (wizardStep < 3) {
      setWizardStep(prev => prev + 1);
    } else {
      handleLaunchMatch();
    }
  };

  const handlePrev = () => {
    if (wizardStep > 1) {
      setWizardStep(prev => prev - 1);
    } else {
      navigate(-1);
    }
  };

  const resetWizard = () => {
    setStep('wizard');
    setWizardStep(1);
    setMatches([]);
    setNlpQuery('');
    setNlpFilters(null);
    setErrorMsg('');
  };

  const stepsList = [
    { num: 1, label: 'Catégorie' },
    { num: 2, label: 'Zone' },
    { num: 3, label: 'Critères' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', background: 'var(--mb-bg)', color: 'var(--mb-text-main)', overflowY: 'auto' }}>
      <MobileHeader title="Smart Match IA" showBack={true} />

      {step === 'wizard' && (
        <div style={{ padding: '16px 20px', paddingBottom: 'calc(var(--mb-nav-height, 68px) + 100px)' }}>
          
          {/* Tabs to toggle mode: Wizard vs NLP */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            background: 'var(--mb-card)',
            borderRadius: 14,
            padding: 4,
            marginBottom: 20
          }}>
            <button
              onClick={() => setIsNlpMode(false)}
              style={{
                padding: '10px',
                borderRadius: 10,
                border: 'none',
                background: !isNlpMode ? 'linear-gradient(135deg, #0284c7 0%, #4f46e5 100%)' : 'transparent',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '0.85rem',
                cursor: 'pointer'
              }}
            >
              Filtres par Étapes
            </button>
            <button
              onClick={() => setIsNlpMode(true)}
              style={{
                padding: '10px',
                borderRadius: 10,
                border: 'none',
                background: isNlpMode ? 'linear-gradient(135deg, #0284c7 0%, #4f46e5 100%)' : 'transparent',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '0.85rem',
                cursor: 'pointer'
              }}
            >
              Recherche Vocale NLP ✨
            </button>
          </div>

          {!isNlpMode ? (
            <>
              {/* Stepper Progress */}
              <div className="mb-stepper" style={{ margin: '12px 10px 24px', position: 'relative' }}>
                <div className="mb-stepper-line">
                  <div className="mb-stepper-line-fill" style={{ width: `${((wizardStep - 1) / (stepsList.length - 1)) * 100}%` }} />
                </div>
                {stepsList.map((s) => {
                  const isDone = s.num < wizardStep;
                  const isActive = s.num === wizardStep;
                  return (
                    <div key={s.num} className={`mb-step-item ${isActive ? 'active' : ''} ${isDone ? 'completed' : ''}`}>
                      <div className="mb-step-circle">
                        {isDone ? <i className="bi bi-check-lg" /> : s.num}
                      </div>
                      <span className="mb-step-label">{s.label}</span>
                    </div>
                  );
                })}
              </div>

              {/* STEP 1: CATEGORY SELECTION — dropdown */}
              {wizardStep === 1 && (
                <div>
                  <div style={{ marginBottom: 18, textAlign: 'center' }}>
                    <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.2rem', fontWeight: 800, color: 'var(--mb-text-main)', marginBottom: 6 }}>
                      De quel type de service avez-vous besoin ?
                    </h3>
                    <p style={{ fontSize: '0.82rem', color: 'var(--mb-text-muted)' }}>
                      Sélectionnez un secteur d'activité ou lancez une recherche globale.
                    </p>
                  </div>

                  <div style={{ position: 'relative', marginBottom: 16 }}>
                    <i className="bi bi-grid-3x3-gap-fill" style={{
                      position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)',
                      color: 'var(--mb-primary)', fontSize: '1rem', pointerEvents: 'none', zIndex: 1
                    }} />
                    <select
                      value={selectedCat}
                      onChange={e => setSelectedCat(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '14px 42px 14px 42px',
                        background: 'var(--mb-card)',
                        border: `2px solid ${selectedCat !== '' ? 'var(--mb-primary)' : 'var(--mb-border)'}`,
                        borderRadius: 16,
                        color: 'var(--mb-text-main)',
                        fontSize: '0.92rem',
                        fontWeight: 600,
                        outline: 'none',
                        appearance: 'none',
                        cursor: 'pointer',
                        transition: 'border-color 0.2s',
                        boxShadow: selectedCat !== '' ? '0 0 0 3px rgba(16,185,129,0.12)' : 'none'
                      }}
                    >
                      <option value="" disabled>Sélectionnez une catégorie...</option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={String(cat.id)}>
                          {getCategoryEmoji(cat.icone)} {cat.nom}
                        </option>
                      ))}
                    </select>
                    <i className="bi bi-chevron-down" style={{
                      position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)',
                      color: 'var(--mb-text-muted)', pointerEvents: 'none'
                    }} />
                  </div>

                  {selectedCat !== '' && (
                    <div style={{
                      background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.25)',
                      borderRadius: 12, padding: '10px 14px', marginBottom: 12,
                      display: 'flex', alignItems: 'center', gap: 8,
                      fontSize: '0.8rem', color: 'var(--mb-primary)'
                    }}>
                      <i className="bi bi-check-circle-fill" />
                      <span>Catégorie : <b>{categories.find(c => String(c.id) === selectedCat)?.nom || ''}</b></span>
                      <button
                        onClick={() => setSelectedCat('')}
                        style={{ marginLeft: 'auto', background: 'none', border: 'none', color: 'var(--mb-text-muted)', cursor: 'pointer', fontSize: '1rem' }}
                      ><i className="bi bi-x" /></button>
                    </div>
                  )}
                </div>
              )}

              {/* STEP 2: DISTANCE & LOCATION */}
              {wizardStep === 2 && (
                <div className="mb-card" style={{ background: 'var(--mb-card)', padding: 20 }}>
                  <div style={{ textAlign: 'center', marginBottom: 20 }}>
                    <i className="bi bi-geo-alt-fill" style={{ fontSize: '2rem', color: '#10b981', display: 'block', marginBottom: 10 }} />
                    <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.15rem', fontWeight: 800, color: 'var(--mb-text-main)' }}>
                      Zone de recherche
                    </h3>
                    <p style={{ fontSize: '0.8rem', color: 'var(--mb-text-muted)', marginTop: 4 }}>
                      Déterminez la distance maximale de l'artisan par rapport à vous.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleLocateUser}
                    disabled={gpsLoading}
                    className="mb-btn mb-btn-secondary"
                    style={{ marginBottom: 24, fontSize: '0.88rem' }}
                  >
                    <i className="bi bi-crosshair" style={{ color: '#10b981' }} />
                    {gpsLoading ? 'Localisation en cours...' : (latitude && longitude ? 'Position GPS configurée ✓' : 'Partager ma position GPS exacte')}
                  </button>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
                    <span style={{ fontSize: '0.82rem', color: '#94a3b8', fontWeight: 600 }}>Rayon maximum :</span>
                    <span style={{ fontSize: '1.8rem', fontWeight: 900, color: '#10b981' }}>
                      {distanceMax} <span style={{ fontSize: '0.9rem', color: '#64748b' }}>km</span>
                    </span>
                  </div>

                  <input
                    type="range"
                    min="1"
                    max="80"
                    value={distanceMax}
                    onChange={(e) => setDistanceMax(Number(e.target.value))}
                    style={{
                      width: '100%',
                      height: 6,
                      borderRadius: 3,
                      outline: 'none',
                      background: 'rgba(255,255,255,0.1)',
                      accentColor: '#10b981',
                      marginBottom: 10
                    }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', color: '#64748b', fontWeight: 700 }}>
                    <span>1 km</span>
                    <span>20 km</span>
                    <span>40 km</span>
                    <span>80 km</span>
                  </div>
                </div>
              )}

              {/* STEP 3: PREFERENCES & LAUNCH */}
              {wizardStep === 3 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div className="mb-card" style={{ background: 'var(--mb-card)', padding: 20 }}>
                    <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.1rem', color: 'var(--mb-text-main)', marginBottom: 14 }}>
                      Préférences de l'IA
                    </h3>

                    <div
                      onClick={() => setMieuxNote(!mieuxNote)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '12px 14px',
                        borderRadius: 14,
                        border: '1px solid',
                        borderColor: mieuxNote ? 'rgba(16, 185, 129, 0.3)' : 'rgba(255,255,255,0.06)',
                        background: mieuxNote ? 'rgba(16, 185, 129, 0.08)' : 'var(--mb-bg)',
                        cursor: 'pointer',
                        marginBottom: 12
                      }}
                    >
                      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                        <span style={{ fontSize: '1.4rem' }}>⭐</span>
                        <div>
                          <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--mb-text-main)' }}>Mieux notés en priorité</div>
                          <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Artisans qualifiés 4 étoiles ou +</div>
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={mieuxNote}
                        onChange={() => {}}
                        style={{ accentColor: '#10b981', width: 18, height: 18 }}
                      />
                    </div>

                    <div
                      onClick={() => setDisponibleMaintenant(!disponibleMaintenant)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '12px 14px',
                        borderRadius: 14,
                        border: '1px solid',
                        borderColor: disponibleMaintenant ? 'rgba(16, 185, 129, 0.3)' : 'rgba(255,255,255,0.06)',
                        background: disponibleMaintenant ? 'rgba(16, 185, 129, 0.08)' : 'var(--mb-bg)',
                        cursor: 'pointer'
                      }}
                    >
                      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                        <span style={{ fontSize: '1.4rem' }}>🟢</span>
                        <div>
                          <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--mb-text-main)' }}>Disponible immédiatement</div>
                          <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Garantie de réponse rapide</div>
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={disponibleMaintenant}
                        onChange={() => {}}
                        style={{ accentColor: '#10b981', width: 18, height: 18 }}
                      />
                    </div>
                  </div>

                  <div style={{ background: 'var(--mb-surface)', border: '1px solid var(--mb-border)', borderRadius: 14, padding: 14, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    <span style={{ background: 'rgba(255,255,255,0.06)', padding: '4px 10px', borderRadius: 8, fontSize: '0.7rem', fontWeight: 700 }}>
                      📍 Rayon: {distanceMax} km
                    </span>
                    <span style={{ background: 'rgba(255,255,255,0.06)', padding: '4px 10px', borderRadius: 8, fontSize: '0.7rem', fontWeight: 700 }}>
                      📂 Categorie: {selectedCat ? 'Spécifique' : 'Toutes'}
                    </span>
                    {mieuxNote && (
                      <span style={{ background: 'rgba(245, 158, 11, 0.1)', color: '#f59e0b', padding: '4px 10px', borderRadius: 8, fontSize: '0.7rem', fontWeight: 700 }}>
                        ★ Top Notés
                      </span>
                    )}
                    {disponibleMaintenant && (
                      <span style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#10b981', padding: '4px 10px', borderRadius: 8, fontSize: '0.7rem', fontWeight: 700 }}>
                        🟢 Dispo
                      </span>
                    )}
                  </div>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: 12, marginTop: 24 }}>
                <button
                  type="button"
                  onClick={handlePrev}
                  className="mb-btn mb-btn-secondary"
                >
                  Retour
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  className="mb-btn mb-btn-primary"
                >
                  {wizardStep === 3 ? (
                    <>Lancer Smart Match <i className="bi bi-stars" /></>
                  ) : 'Continuer'}
                </button>
              </div>
            </>
          ) : (
            /* NLP TEXT AND SPEECH ENTRY MODE */
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="mb-card" style={{ background: 'var(--mb-card)', padding: 22 }}>
                {/* Header */}
                <div style={{ textAlign: 'center', marginBottom: 18 }}>
                  <i className="bi bi-robot" style={{ fontSize: '2rem', color: '#38bdf8', display: 'block', marginBottom: 8 }} />
                  <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.15rem', fontWeight: 800, color: 'var(--mb-text-main)', margin: '0 0 6px' }}>
                    Recherche intelligente IA
                  </h3>
                  <p style={{ fontSize: '0.78rem', color: 'var(--mb-text-muted)', lineHeight: 1.45, margin: 0 }}>
                    Parlez ou écrivez en français naturel — l'IA comprend votre besoin.
                  </p>
                </div>

                {/* Mic button with pulse animation when listening */}
                <div style={{ textAlign: 'center', marginBottom: 16, position: 'relative' }}>
                  {isListening && (
                    <div style={{
                      position: 'absolute', top: '50%', left: '50%',
                      transform: 'translate(-50%,-50%)',
                      width: 90, height: 90, borderRadius: '50%',
                      background: 'rgba(239,68,68,0.2)',
                      animation: 'smPulse 1s ease-in-out infinite'
                    }} />
                  )}
                  <button
                    type="button"
                    onClick={toggleListening}
                    style={{
                      width: 72, height: 72, borderRadius: '50%', position: 'relative', zIndex: 1,
                      background: isListening ? 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)' : 'linear-gradient(135deg, #0284c7 0%, #4f46e5 100%)',
                      border: `3px solid ${isListening ? 'rgba(239,68,68,0.5)' : 'rgba(56,189,248,0.3)'}`,
                      color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '1.8rem', cursor: 'pointer',
                      boxShadow: isListening ? '0 0 24px rgba(239,68,68,0.5)' : '0 8px 24px rgba(2,132,199,0.4)',
                      transition: 'all 0.25s'
                    }}
                  >
                    <i className={`bi ${isListening ? 'bi-stop-fill' : 'bi-mic-fill'}`} />
                  </button>
                  <div style={{ marginTop: 8, fontSize: '0.72rem', color: isListening ? '#ef4444' : '#64748b', fontWeight: 700 }}>
                    {isListening ? '🔴 Écoute en cours… (tapez Stop quand fini)' : 'Appuyez pour parler'}
                  </div>
                </div>

                {/* Text area */}
                <textarea
                  value={nlpQuery}
                  onChange={(e) => setNlpQuery(e.target.value)}
                  placeholder={isListening ? 'Parlez maintenant...' : 'Ex: "Je cherche un électricien urgent pas cher" ou "Un bon plombier disponible maintenant"'}
                  rows={3}
                  style={{
                    width: '100%', boxSizing: 'border-box',
                    padding: '12px 14px',
                    background: 'var(--mb-bg)',
                    border: `1.5px solid ${nlpQuery.trim() ? 'rgba(16,185,129,0.5)' : 'var(--mb-input-border)'}`,
                    borderRadius: 14, color: 'var(--mb-text-main)', fontSize: '0.88rem',
                    outline: 'none', resize: 'none', fontFamily: 'inherit',
                    transition: 'border-color 0.2s'
                  }}
                />

                {/* Example chips */}
                {!nlpQuery.trim() && (
                  <div style={{ marginTop: 10, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {['Plombier urgent', 'Électricien pas cher', 'Bon coiffeur proche', 'Nettoyage de maison'].map(ex => (
                      <button
                        key={ex}
                        type="button"
                        onClick={() => setNlpQuery(ex)}
                        style={{
                          padding: '5px 10px', borderRadius: 20,
                          background: 'rgba(56,189,248,0.08)', border: '1px solid rgba(56,189,248,0.2)',
                          color: '#38bdf8', fontSize: '0.72rem', fontWeight: 600, cursor: 'pointer'
                        }}
                      >
                        {ex}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* GPS location status row */}
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                background: 'var(--mb-card)', borderRadius: 12, padding: '10px 14px',
                border: `1px solid ${latitude ? 'rgba(16,185,129,0.3)' : 'var(--mb-border)'}`
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.78rem', color: '#94a3b8' }}>
                  <i className={`bi ${latitude ? 'bi-geo-alt-fill' : 'bi-geo-alt'}`} style={{ color: latitude ? '#10b981' : '#64748b', fontSize: '1rem' }} />
                  <span>{latitude ? `Position GPS : ${latitude.toFixed(4)}, ${longitude.toFixed(4)}` : 'Position GPS non configurée (Lomé par défaut)'}</span>
                </div>
                <button
                  type="button"
                  onClick={handleLocateUser}
                  disabled={gpsLoading}
                  style={{
                    padding: '5px 10px', borderRadius: 8,
                    background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.3)',
                    color: '#10b981', fontSize: '0.7rem', fontWeight: 700, cursor: 'pointer'
                  }}
                >
                  {gpsLoading ? '…' : (latitude ? '✓ OK' : 'Partager')}
                </button>
              </div>

              {/* Action buttons */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: 12 }}>
                <button
                  type="button"
                  onClick={() => navigate(-1)}
                  className="mb-btn mb-btn-secondary"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={handleLaunchMatch}
                  disabled={!nlpQuery.trim()}
                  className="mb-btn mb-btn-primary"
                  style={{ opacity: nlpQuery.trim() ? 1 : 0.5 }}
                >
                  <i className="bi bi-stars" /> Trouver l'artisan idéal
                </button>
              </div>

              <style>{`
                @keyframes smPulse {
                  0%, 100% { transform: translate(-50%,-50%) scale(1); opacity: 0.6; }
                  50% { transform: translate(-50%,-50%) scale(1.3); opacity: 0; }
                }
              `}</style>
            </div>
          )}
        </div>
      )}

      {step === 'loading' && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', padding: 24, textAlign: 'center' }}>
          <div style={{
            width: 72,
            height: 72,
            borderRadius: '50%',
            border: '4.5px solid rgba(16, 185, 129, 0.1)',
            borderTopColor: '#10b981',
            animation: 'smSpin 0.95s linear infinite',
            marginBottom: 24
          }} />
          <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.25rem', fontWeight: 800, color: 'var(--mb-text-main)', marginBottom: 8 }}>
            {['Analyse géolocalisée...', 'Recherche des prestataires...', 'Calcul de pertinence IA...'][loadingTextIndex]}
          </h3>
          <p style={{ color: 'var(--mb-text-muted)', fontSize: '0.88rem' }}>
            Veuillez patienter pendant que notre algorithme identifie les meilleurs artisans.
          </p>

          <style>{`
            @keyframes smSpin {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
          `}</style>
        </div>
      )}

      {step === 'done' && (
        <div style={{ padding: '16px 20px' }}>
          <div style={{ textAlign: 'center', marginBottom: 20 }}>
            <div style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              background: 'rgba(16, 185, 129, 0.15)',
              color: '#10b981',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.8rem',
              margin: '0 auto 12px'
            }}>
              ✓
            </div>
            <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.2rem', fontWeight: 800, color: 'var(--mb-text-main)' }}>
              {matches.length} artisans recommandés
            </h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--mb-text-muted)' }}>
              Classés selon vos critères et la proximité.
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 24 }}>
            {matches.length === 0 ? (
              <div className="mb-card" style={{ background: 'var(--mb-card)', padding: 24, textAlign: 'center' }}>
                <i className="bi bi-search" style={{ fontSize: '2.2rem', color: '#64748b', display: 'block', marginBottom: 12 }} />
                <h4 style={{ color: 'var(--mb-text-main)', fontWeight: 800, marginBottom: 8, fontSize: '1rem' }}>Aucun prestataire trouvé</h4>
                {nlpFilters && nlpFilters.categories && nlpFilters.categories.length > 0 && (
                  <p style={{ fontSize: '0.78rem', color: 'var(--mb-text-muted)', marginBottom: 12 }}>
                    L'IA a cherché dans les catégories : <strong style={{ color: '#38bdf8' }}>{nlpFilters.categories.join(', ')}</strong>
                    {nlpFilters.distance_max && ` dans un rayon de ${nlpFilters.distance_max} km`}.
                  </p>
                )}
                <p style={{ fontSize: '0.75rem', color: '#64748b', marginBottom: 16 }}>
                  Essayez d'élargir la zone ou de modifier votre description.
                </p>
                <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
                  <button onClick={resetWizard} className="mb-btn mb-btn-secondary" style={{ flex: 1, fontSize: '0.82rem' }}>
                    Nouvelle recherche
                  </button>
                </div>
              </div>
            ) : (
              matches.map((m) => {
                const pct = Math.min(100, Math.max(0, Math.round((m.similarity || 0) * 100)));
                return (
                  <div
                    key={m.service_id}
                    className="mb-card"
                    style={{
                      background: 'var(--mb-card)',
                      border: '1.5px solid rgba(16, 185, 129, 0.15)',
                      padding: 14,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 12
                    }}
                  >
                    <div style={{ display: 'flex', justifycontent: 'space-between', alignItems: 'flex-start' }}>
                      <div style={{ flex: 1, minWidth: 0, paddingRight: 10 }}>
                        <h4 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: 'var(--mb-text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.nom}</h4>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4, fontSize: '0.78rem', color: 'var(--mb-text-muted)' }}>
                          <span>{m.prestataire}</span>
                          {m.note_moyenne > 0 && (
                            <span style={{ color: '#f59e0b', fontWeight: 700 }}>
                              ★ {m.note_moyenne.toFixed(1)}
                            </span>
                          )}
                        </div>
                      </div>
                      <div style={{
                        background: 'rgba(16, 185, 129, 0.12)',
                        color: '#10b981',
                        fontWeight: 800,
                        fontSize: '0.72rem',
                        padding: '4px 8px',
                        borderRadius: 8,
                        flexShrink: 0
                      }}>
                        {pct}% Match
                      </div>
                    </div>

                    <div style={{ height: 4, background: 'rgba(255,255,255,0.06)', borderRadius: 2, overflow: 'hidden' }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: '#10b981' }} />
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', color: 'var(--mb-text-muted)', paddingTop: 4 }}>
                      <div style={{ display: 'flex', gap: 10 }}>
                        {m.distance != null && (
                          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                            <i className="bi bi-geo-alt-fill" style={{ color: '#10b981' }} />
                            {m.distance.toFixed(1)} km
                          </span>
                        )}
                        {m.categorie && (
                          <span style={{ background: 'rgba(56, 189, 248, 0.12)', color: '#38bdf8', padding: '2px 8px', borderRadius: 4, fontSize: '0.7rem', fontWeight: 700 }}>
                            {m.categorie}
                          </span>
                        )}
                      </div>

                      <button
                        onClick={() => navigate(`/booking-wizard?service=${m.service_id}`)}
                        className="mb-btn mb-btn-primary"
                        style={{
                          width: 'auto',
                          padding: '8px 16px',
                          fontSize: '0.8rem',
                          borderRadius: 8
                        }}
                      >
                        Réserver
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <button
            onClick={resetWizard}
            className="mb-btn mb-btn-secondary"
            style={{ width: '100%' }}
          >
            Nouvelle recherche
          </button>
        </div>
      )}

      {step === 'error' && (
        <div style={{ padding: '16px 20px', textAlign: 'center' }}>
          <div className="mb-card" style={{ background: 'var(--mb-card)', padding: 24, border: '1px solid rgba(239, 68, 68, 0.2)' }}>
            <i className="bi bi-exclamation-triangle" style={{ fontSize: '2.5rem', color: '#ef4444', display: 'block', marginBottom: 12 }} />
            <h4 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--mb-text-main)', marginBottom: 8 }}>Échec du matching</h4>
            <p style={{ fontSize: '0.85rem', color: 'var(--mb-text-muted)', lineHeight: 1.45 }}>
              {errorMsg || 'Une erreur réseau est survenue. Veuillez vérifier votre connexion.'}
            </p>
          </div>

          <div style={{ display: 'flex', gap: 12, marginTop: 18 }}>
            <button onClick={resetWizard} className="mb-btn mb-btn-primary" style={{ flex: 1 }}>
              Réessayer
            </button>
          </div>
        </div>
      )}

      {/* Custom Popup Dialog */}
      {popup.show && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div className="mb-sheet-overlay" onClick={() => setPopup(p => ({ ...p, show: false }))} style={{ position: 'absolute', inset: 0 }} />
          <div style={{
            position: 'relative', background: 'var(--mb-card)', width: '100%', maxWidth: 340, borderRadius: 24, padding: 22, zIndex: 10000,
            boxShadow: '0 20px 50px rgba(0,0,0,0.5)', border: '1.5px solid rgba(255,255,255,0.08)', textAlign: 'center',
            animation: 'mbScaleUp 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)'
          }}>
            <div style={{
              width: 52, height: 52, borderRadius: '50%', margin: '0 auto 14px',
              background: popup.type === 'success' ? 'rgba(16,185,129,0.12)' : popup.type === 'warning' ? 'rgba(239,68,68,0.12)' : 'rgba(59,130,246,0.12)',
              color: popup.type === 'success' ? '#10b981' : popup.type === 'warning' ? '#ef4444' : '#3b82f6',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.6rem'
            }}>
              <i className={`bi ${popup.type === 'success' ? 'bi-check-lg' : popup.type === 'warning' ? 'bi-exclamation-triangle-fill' : 'bi-info-circle-fill'}`} />
            </div>
            <h4 style={{ margin: '0 0 8px', fontSize: '1.05rem', fontWeight: 800, color: 'var(--mb-text-main)', fontFamily: 'Outfit' }}>{popup.title}</h4>
            <p style={{ margin: '0 0 20px', fontSize: '0.82rem', color: 'var(--mb-text-muted)', lineHeight: 1.5 }}>{popup.message}</p>
            <button onClick={() => setPopup({ show: false })}
              style={{ width: '100%', padding: 12, borderRadius: 12, border: 'none', background: '#10b981', color: '#fff', fontWeight: 700, fontSize: '0.88rem', cursor: 'pointer' }}>
              OK
            </button>
          </div>
        </div>
      )}

      <MobileBottomNav />
    </div>
  );
}