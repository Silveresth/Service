import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import MobileHeader from '../components/MobileHeader';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { Capacitor } from '@capacitor/core';

// ─── Dynamic problems per category (slug-based)
const PROBLEMS_BY_CATEGORY = {
  plomberie: ['Fuite d\'eau', 'Robinet cassé', 'WC bouché', 'Chauffe-eau HS', 'Canalisation bouchée', 'Tuyau éclaté', 'Pression d\'eau faible'],
  electricite: ['Prise morte', 'Coupure partielle', 'Disjoncteur sauté', 'Court-circuit', 'Éclairage défaillant', 'Tableau électrique HS', 'Câblage à refaire'],
  carrelage: ['Carrelage cassé', 'Pose de carrelage sol', 'Pose carrelage mural', 'Rénovation salle de bain', 'Jointoiement', 'Pose de faïence', 'Carrelage extérieur'],
  peinture: ['Peinture intérieure', 'Peinture extérieure', 'Fissures à reboucher', 'Enduit de lissage', 'Décoration murale', 'Refaire un plafond'],
  menuiserie: ['Porte qui coince', 'Serrure à changer', 'Placard à installer', 'Fenêtre à réparer', 'Parquet abîmé', 'Pose de cuisine'],
  climatisation: ['Clim qui ne refroidit plus', 'Fuite de gaz frigorigène', 'Nettoyage filtre', 'Installation climatiseur', 'Bruit anormal', 'Télécommande HS'],
  jardinage: ['Tonte de gazon', 'Élagage d\'arbres', 'Désherbage', 'Aménagement jardin', 'Arrosage automatique', 'Abattage arbre'],
  nettoyage: ['Ménage complet', 'Nettoyage vitres', 'Désinfection', 'Nettoyage canapé/matelas', 'Après chantier', 'Nettoyage bureau'],
  informatique: ['PC lent', 'Virus / malware', 'Écran cassé', 'Installation logiciels', 'Récupération données', 'Réseau Wi-Fi', 'Imprimante HS'],
  soudure: ['Grille de sécurité', 'Porte métallique', 'Portail à réparer', 'Soudure châssis', 'Garde-corps balcon', 'Réparation métal'],
  default: ['Problème général', 'Réparation urgente', 'Installation', 'Entretien régulier', 'Remplacement pièce', 'Diagnostic et devis', 'Travaux de rénovation'],
};

function getProblemsForService(service) {
  if (!service) return PROBLEMS_BY_CATEGORY.default;
  const cat = (service.categorie?.nom || service.categorie?.slug || '').toLowerCase();
  for (const [key, probs] of Object.entries(PROBLEMS_BY_CATEGORY)) {
    if (cat.includes(key)) return probs;
  }
  return PROBLEMS_BY_CATEGORY.default;
}

function ensureScript(src, id) {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') return reject(new Error('No window'));
    if (id) { const e = document.getElementById(id); if (e?.dataset.loaded === 'true') return resolve(); }
    const existing = src ? document.querySelector(`script[src="${src}"]`) : null;
    if (existing?.dataset.loaded === 'true') return resolve();
    const s = document.createElement('script');
    if (id) s.id = id;
    if (src) s.src = src;
    s.async = true; s.defer = true;
    s.onload = () => { s.dataset.loaded = 'true'; resolve(); };
    s.onerror = () => reject(new Error(`Failed to load: ${src}`));
    document.head.appendChild(s);
  });
}
function ensureStyle(href, id) {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve();
    if (id && document.getElementById(id)) return resolve();
    const l = document.createElement('link');
    if (id) l.id = id; l.rel = 'stylesheet'; l.href = href;
    l.onload = resolve; l.onerror = resolve;
    document.head.appendChild(l);
  });
}

export default function BookingWizardMobile() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const serviceId = searchParams.get('service');

  const [step, setStep] = useState(1);
  const [service, setService] = useState(null);
  const [loadingService, setLoadingService] = useState(!!serviceId);
  const [errorMsg, setErrorMsg] = useState('');
  const [popup, setPopup] = useState({ show: false, type: 'info', title: '', message: '', callback: null });

  // Step 1
  const [typeDemande, setTypeDemande] = useState('urgente');
  const [selDate, setSelDate] = useState(new Date().toISOString().split('T')[0]);
  const [selHeure, setSelHeure] = useState('09:00');

  // Step 2
  const [selectedProblems, setSelectedProblems] = useState([]);
  const [description, setDescription] = useState('');

  // Step 3 – Localisation + real map
  const [seDeplacer, setSeDeplacer] = useState(false);
  const [lieu, setLieu] = useState('Lomé, Togo');
  const [precisionsLieu, setPrecisionsLieu] = useState('');
  const [latitude, setLatitude] = useState(6.1256);
  const [longitude, setLongitude] = useState(1.2254);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);

  // Step 4 – Media (real file inputs)
  const [photos, setPhotos] = useState([]); // actual File objects
  const [video, setVideo] = useState(null);  // File object
  const [isRecording, setIsRecording] = useState(false);
  const [voiceBlob, setVoiceBlob] = useState(null);
  const [voiceDuration, setVoiceDuration] = useState(0);
  const recorderRef = useRef(null);
  const recTimerRef = useRef(null);
  const galleryPhotoInputRef = useRef(null);
  const cameraPhotoInputRef = useRef(null);
  const galleryVideoInputRef = useRef(null);
  const cameraVideoInputRef = useRef(null);
  const audioInputRef = useRef(null);

  // Step 5
  const [moyenPaiement, setMoyenPaiement] = useState('TMoney');
  const [showPaymentSheet, setShowPaymentSheet] = useState(false);
  const [coupon, setCoupon] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!serviceId) return;
    api.get(`/services/${serviceId}/`)
      .then(res => setService(res.data))
      .catch(err => console.error(err))
      .finally(() => setLoadingService(false));
  }, [serviceId]);

  // When reaching step 3, load maplibre and initialise map
  useEffect(() => {
    if (step !== 3 || seDeplacer) return;
    let cancelled = false;
    const initMap = async () => {
      try {
        await ensureStyle('https://unpkg.com/maplibre-gl@4.5.0/dist/maplibre-gl.css', 'maplibre-css');
        await ensureScript('https://unpkg.com/maplibre-gl@4.5.0/dist/maplibre-gl.js', 'maplibre-js');
        if (cancelled || !window.maplibregl || !mapContainerRef.current) return;
        if (mapRef.current) { mapRef.current.remove(); mapRef.current = null; }

        const map = new window.maplibregl.Map({
          container: mapContainerRef.current,
          style: 'https://tiles.openfreemap.org/styles/liberty',
          center: [longitude, latitude],
          zoom: 13
        });
        map.addControl(new window.maplibregl.NavigationControl(), 'top-right');

        const marker = new window.maplibregl.Marker({ draggable: true, color: '#10b981' })
          .setLngLat([longitude, latitude])
          .addTo(map);
        markerRef.current = marker;

        marker.on('dragend', () => {
          const { lat, lng } = marker.getLngLat();
          setLatitude(lat);
          setLongitude(lng);
          reverseGeocode(lat, lng);
        });

        map.on('click', e => {
          const { lat, lng } = e.lngLat;
          setLatitude(lat);
          setLongitude(lng);
          marker.setLngLat([lng, lat]);
          reverseGeocode(lat, lng);
        });

        mapRef.current = map;
        setMapReady(true);
      } catch (e) { console.error('Map init error:', e); }
    };
    const t = setTimeout(initMap, 200);
    return () => { cancelled = true; clearTimeout(t); if (mapRef.current) { mapRef.current.remove(); mapRef.current = null; } };
  // eslint-disable-next-line
  }, [step, seDeplacer]);

  const reverseGeocode = async (lat, lng) => {
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`);
      if (res.ok) {
        const data = await res.json();
        if (data?.display_name) setLieu(data.display_name);
        else setLieu(`Lomé, Togo (${lat.toFixed(5)}, ${lng.toFixed(5)})`);
      }
    } catch { setLieu(`Lomé, Togo (${lat.toFixed(5)}, ${lng.toFixed(5)})`); }
  };

  const handleUseCurrentPosition = async () => {
    setGpsLoading(true);
    try {
      let lat = 6.1256;
      let lng = 1.2254;

      try {
        const { Geolocation } = await import('@capacitor/geolocation');
        const perm = await Geolocation.checkPermissions();
        if (perm.location !== 'granted' && perm.coarseLocation !== 'granted') {
          await Geolocation.requestPermissions();
        }
        const coords = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 8000 });
        lat = coords.coords.latitude;
        lng = coords.coords.longitude;
      } catch (capErr) {
        console.warn('Capacitor Geolocation failed, trying web fallback', capErr);
        const pos = await new Promise((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 8000 })
        );
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
      }

      setLatitude(lat);
      setLongitude(lng);
      reverseGeocode(lat, lng);
      if (mapRef.current) {
        mapRef.current.setCenter([lng, lat]);
        mapRef.current.setZoom(15);
        if (markerRef.current) markerRef.current.setLngLat([lng, lat]);
      }
    } catch (e) {
      showPopup('Géolocalisation', 'Impossible de récupérer votre position. Pincez-déplacez le marqueur sur la carte.', 'warning');
    } finally { setGpsLoading(false); }
  };

  // Voice recording
  const handleToggleRecord = async () => {
    if (isRecording) {
      recorderRef.current?.stop();
      clearInterval(recTimerRef.current);
      setIsRecording(false);
      return;
    }
    const isNative = Capacitor.isNativePlatform();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (isNative && audioInputRef.current) {
        audioInputRef.current.click();
      } else {
        showPopup('Microphone', 'L\'API Microphone n\'est pas disponible sur ce navigateur.', 'warning');
      }
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks = [];
      recorder.ondataavailable = e => chunks.push(e.data);
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'audio/webm' });
        setVoiceBlob(blob);
        stream.getTracks().forEach(t => t.stop());
      };
      recorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setVoiceDuration(0);
      recTimerRef.current = setInterval(() => setVoiceDuration(d => d + 1), 1000);
    } catch (err) {
      if (isNative && audioInputRef.current) {
        audioInputRef.current.click();
      } else {
        showPopup('Microphone', 'Autorisez l\'accès au microphone dans les paramètres de l\'application.', 'warning');
      }
    }
  };

  const handlePhotosSelected = (e) => {
    const files = Array.from(e.target.files || []);
    setPhotos(prev => [...prev, ...files].slice(0, 5));
  };

  const handleVideoSelected = (e) => {
    const file = e.target.files?.[0];
    if (file) setVideo(file);
  };

  const showPopup = (title, message, type = 'info', callback = null) => {
    setPopup({ show: true, title, message, type, callback });
  };

  const handleNext = () => {
    setErrorMsg('');
    if (step === 1) {
      if (typeDemande === 'planifiee' && (!selDate || !selHeure)) { setErrorMsg('Spécifiez la date et l\'heure.'); return; }
      setStep(2); return;
    }
    if (step === 2) {
      if (selectedProblems.length === 0 && !description.trim()) { setErrorMsg('Sélectionnez au moins un problème ou décrivez votre besoin.'); return; }
      setStep(3); return;
    }
    if (step === 3) {
      if (!seDeplacer && !lieu.trim()) { setErrorMsg('Précisez l\'adresse d\'intervention.'); return; }
      setStep(4); return;
    }
    if (step === 4) { setStep(5); return; }
    if (step === 5) { setShowPaymentSheet(true); }
  };

  const handlePrev = () => { step > 1 ? setStep(step - 1) : navigate(-1); };

  const handleSubmitBooking = async () => {
    if (!user) { showPopup('Connexion requise', 'Veuillez vous connecter.', 'warning', () => navigate('/login')); return; }
    setSubmitting(true); setErrorMsg('');
    try {
      const formData = new FormData();
      formData.append('service_id', serviceId);
      formData.append('type_demande', typeDemande);
      formData.append('date_debut', typeDemande === 'planifiee' ? `${selDate}T${selHeure}:00` : new Date().toISOString());
      formData.append('lieu', seDeplacer ? 'Déplacement chez le prestataire' : lieu);
      formData.append('client_se_deplace', seDeplacer ? 'true' : 'false');
      formData.append('precisions_lieu', precisionsLieu);
      formData.append('notes', `${selectedProblems.join(', ')}${description ? '\n' + description : ''}`);
      formData.append('latitude', latitude || '');
      formData.append('longitude', longitude || '');
      formData.append('moyen_paiement', moyenPaiement);
      photos.forEach(f => formData.append('photos', f));
      if (video) formData.append('video', video);
      if (voiceBlob) formData.append('note_vocale', voiceBlob, 'note.webm');

      await api.post('/reservations/reserver/', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      setShowPaymentSheet(false);
      showPopup('Demande Envoyée ! 🎉', 'Votre demande a été enregistrée. Le prestataire va la consulter et vous confirmer dans les plus brefs délais.', 'success', () => navigate('/reservations'));
    } catch (err) {
      console.error(err);
      const msg = err.response?.data?.error || err.response?.data?.detail || err.response?.data?.non_field_errors?.[0] || 'Erreur lors de l\'envoi. Vérifiez votre connexion.';
      if (err.response?.status === 403 && (msg.toLowerCase().includes('limit') || msg.toLowerCase().includes('quota') || msg.toLowerCase().includes('abonnement') || msg.toLowerCase().includes('pack') || msg.toLowerCase().includes('abonner'))) {
        setShowPaymentSheet(false);
        showPopup('Limite atteinte 🔒', msg + '\n\nPassez au Pack Drive Client pour des réservations illimitées.', 'warning', () => navigate('/client/abonnement'));
        return;
      }
      if (err.response?.status === 400) {
        const errData = err.response.data;
        const errMsg = typeof errData === 'object' ? (errData.error || errData.detail || JSON.stringify(errData)) : String(errData);
        if (errMsg.toLowerCase().includes('abonner') || errMsg.toLowerCase().includes('limit') || errMsg.toLowerCase().includes('quota')) {
          setShowPaymentSheet(false);
          showPopup('Limite atteinte 🔒', errMsg + '\n\nPassez au Pack Drive Client pour des réservations illimitées.', 'warning', () => navigate('/client/abonnement'));
          return;
        }
      }
      setErrorMsg(msg);
    } finally { 
      setSubmitting(false); 
    }
  };

  const toggleProblem = (prob) => {
    setSelectedProblems(prev => prev.includes(prob) ? prev.filter(p => p !== prob) : [...prev, prob]);
  };

  const problems = getProblemsForService(service);

  if (loadingService) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--mb-bg)', flexDirection: 'column', gap: 16 }}>
      <div className="spinner" style={{ width: 40, height: 40, borderRadius: '50%', border: '4px solid rgba(16,185,129,0.2)', borderTopColor: '#10b981', animation: 'spin 0.8s linear infinite' }} />
      <span style={{ color: '#94a3b8', fontSize: '0.9rem' }}>Chargement...</span>
    </div>
  );

  const stepsList = [
    { num: 1, label: 'Type' }, { num: 2, label: 'Problème' }, { num: 3, label: 'Lieu' },
    { num: 4, label: 'Médias' }, { num: 5, label: 'Récap' }
  ];

  return (
    <div style={{ minHeight: '100vh', background: 'var(--mb-bg)', color: 'var(--mb-text-main)', paddingBottom: 120 }}>
      <MobileHeader title={service ? `Réservation — ${service.nom}` : 'Nouvelle Demande'} showBack={true} />

      <div style={{ padding: '16px 20px' }}>
        {/* Progress Stepper */}
        <div className="mb-stepper" style={{ margin: '12px 10px 24px' }}>
          <div className="mb-stepper-line">
            <div className="mb-stepper-line-fill" style={{ width: `${((step - 1) / (stepsList.length - 1)) * 100}%` }} />
          </div>
          {stepsList.map(s => {
            const isDone = s.num < step, isActive = s.num === step;
            return (
              <div key={s.num} className={`mb-step-item ${isActive ? 'active' : ''} ${isDone ? 'completed' : ''}`}>
                <div className="mb-step-circle" style={{
                  background: isDone || isActive ? '#10b981' : 'var(--mb-card)',
                  borderColor: isDone || isActive ? '#10b981' : 'rgba(255,255,255,0.08)',
                  color: isDone || isActive ? '#fff' : '#94a3b8',
                  boxShadow: isActive ? '0 0 18px rgba(16,185,129,0.45)' : 'none'
                }}>
                  {isDone ? <i className="bi bi-check-lg" /> : s.num}
                </div>
                <span className="mb-step-label" style={{ color: isActive ? '#10b981' : 'var(--mb-text-sub)' }}>{s.label}</span>
              </div>
            );
          })}
        </div>

        {errorMsg && (
          <div style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid #ef4444', borderRadius: 14, padding: '12px 16px', marginBottom: 16, color: '#fca5a5', fontSize: '0.85rem' }}>
            ⚠ {errorMsg}
          </div>
        )}

        {/* ── STEP 1: TYPE ── */}
        {step === 1 && (
          <div className="mb-card animate-slideUp" style={{ background: 'var(--mb-card)', padding: 20 }}>
            <h3 style={{ fontFamily: 'Outfit', fontSize: '1.1rem', color: 'var(--mb-text-main)', marginBottom: 6, fontWeight: 800 }}>Type de demande</h3>
            <p style={{ color: 'var(--mb-text-muted)', fontSize: '0.8rem', marginBottom: 18 }}>Votre besoin est-il urgent ou pouvez-vous planifier ?</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {[
                { key: 'urgente', label: 'Urgente', sub: 'Intervention dès que possible', icon: 'bi-lightning-charge-fill', color: '#ef4444' },
                { key: 'planifiee', label: 'Planifiée', sub: 'Choisissez un créneau dans les prochains jours', icon: 'bi-calendar-event-fill', color: '#3b82f6' }
              ].map(opt => (
                <div key={opt.key} onClick={() => setTypeDemande(opt.key)} style={{
                  background: 'var(--mb-bg)', border: `2px solid ${typeDemande === opt.key ? '#10b981' : 'var(--mb-border)'}`,
                  borderRadius: 16, padding: 16, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 14, transition: 'all 0.2s',
                  boxShadow: typeDemande === opt.key ? '0 4px 16px rgba(16,185,129,0.15)' : 'none'
                }}>
                  <div style={{ width: 44, height: 44, borderRadius: 12, background: `${opt.color}18`, color: opt.color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.25rem' }}>
                    <i className={`bi ${opt.icon}`} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 800, fontSize: '0.95rem', color: 'var(--mb-text-main)' }}>{opt.label}</div>
                    <div style={{ color: 'var(--mb-text-sub)', fontSize: '0.78rem', marginTop: 2 }}>{opt.sub}</div>
                  </div>
                  <div style={{ width: 20, height: 20, borderRadius: '50%', border: '2px solid', borderColor: typeDemande === opt.key ? '#10b981' : 'var(--mb-text-sub)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {typeDemande === opt.key && <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#10b981' }} />}
                  </div>
                </div>
              ))}
            </div>
            {typeDemande === 'planifiee' && (
              <div className="animate-slideUp" style={{ marginTop: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <label style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginBottom: 6 }}>Date</label>
                  <input type="date" value={selDate} min={new Date().toISOString().split('T')[0]} onChange={e => setSelDate(e.target.value)}
                    style={{ width: '100%', padding: '12px 14px', background: 'var(--mb-bg)', border: '1.5px solid var(--mb-input-border)', borderRadius: 12, color: 'var(--mb-text-main)', fontSize: '0.9rem' }} />
                </div>
                <div>
                  <label style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'block', marginBottom: 6 }}>Créneau horaire</label>
                  <select value={selHeure} onChange={e => setSelHeure(e.target.value)}
                    style={{ width: '100%', padding: '12px 14px', background: 'var(--mb-bg)', border: '1.5px solid var(--mb-input-border)', borderRadius: 12, color: 'var(--mb-text-main)', fontSize: '0.9rem' }}>
                    {['08:00', '09:00', '10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00', '18:00'].map(h => <option key={h} value={h}>{h}</option>)}
                  </select>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── STEP 2: PROBLÈME DYNAMIQUE ── */}
        {step === 2 && (
          <div className="mb-card animate-slideUp" style={{ background: 'var(--mb-card)', padding: 20 }}>
            <h3 style={{ fontFamily: 'Outfit', fontSize: '1.1rem', color: 'var(--mb-text-main)', marginBottom: 4, fontWeight: 800 }}>
              Quel est le problème ?
            </h3>
            {service && <p style={{ color: '#10b981', fontSize: '0.78rem', fontWeight: 700, marginBottom: 4 }}>Service : {service.nom} · {service.categorie?.nom}</p>}
            <p style={{ color: '#94a3b8', fontSize: '0.78rem', marginBottom: 16 }}>Sélectionnez un ou plusieurs problèmes correspondant à votre situation.</p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 20 }}>
              {problems.map(prob => {
                const isSelected = selectedProblems.includes(prob);
                return (
                  <button key={prob} type="button" onClick={() => toggleProblem(prob)} style={{
                    padding: '10px 16px', borderRadius: 50, border: isSelected ? 'none' : '1px solid rgba(255,255,255,0.08)',
                    background: isSelected ? '#10b981' : 'var(--mb-bg)', color: isSelected ? '#fff' : 'var(--mb-text-muted)',
                    fontSize: '0.82rem', fontWeight: 700, cursor: 'pointer',
                    boxShadow: isSelected ? '0 4px 10px rgba(16,185,129,0.25)' : 'none',
                    transition: 'all 0.15s', transform: isSelected ? 'scale(1.04)' : 'scale(1)'
                  }}>
                    {isSelected && '✓ '}{prob}
                  </button>
                );
              })}
            </div>

            <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: 16 }}>
              <label style={{ fontSize: '0.82rem', color: 'var(--mb-text-muted)', fontWeight: 700, display: 'block', marginBottom: 8 }}>
                Détails supplémentaires (optionnel)
              </label>
              <textarea rows={4} value={description} onChange={e => setDescription(e.target.value)}
                placeholder="Décrivez votre problème en détail pour aider l'artisan à mieux se préparer..."
                style={{ width: '100%', padding: '14px', background: 'var(--mb-input-bg)', border: '1.5px solid var(--mb-input-border)', borderRadius: 14, color: 'var(--mb-text-main)', fontSize: '0.88rem', outline: 'none', resize: 'none', fontFamily: 'inherit' }} />
            </div>
          </div>
        )}

        {/* ── STEP 3: LOCALISATION (vraie carte MapLibre) ── */}
        {step === 3 && (
          <div className="animate-slideUp" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="mb-card" style={{ background: 'var(--mb-card)', padding: 20 }}>
              <h3 style={{ fontFamily: 'Outfit', fontSize: '1.1rem', color: 'var(--mb-text-main)', marginBottom: 6, fontWeight: 800 }}>Localisation</h3>
              <p style={{ color: '#94a3b8', fontSize: '0.78rem', marginBottom: 14 }}>Indiquez l'adresse d'intervention ou sélectionnez-la sur la carte.</p>

              {/* Checkbox se déplacer */}
              <div onClick={() => setSeDeplacer(!seDeplacer)} style={{
                background: seDeplacer ? 'rgba(16,185,129,0.06)' : 'var(--mb-bg)',
                border: `1.5px solid ${seDeplacer ? '#10b981' : 'rgba(255,255,255,0.06)'}`,
                borderRadius: 14, padding: 14, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14, transition: 'all 0.2s'
              }}>
                <div style={{ width: 38, height: 38, borderRadius: 10, background: 'rgba(16,185,129,0.1)', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.1rem' }}>
                  <i className="bi bi-shop" />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 800, fontSize: '0.88rem', color: 'var(--mb-text-main)' }}>Je me déplacerai chez le prestataire</div>
                  <div style={{ color: 'var(--mb-text-sub)', fontSize: '0.75rem', marginTop: 2 }}>En atelier ou salon. L'artisan partagera son adresse.</div>
                </div>
                <div style={{ width: 20, height: 20, borderRadius: 4, border: '2px solid', borderColor: seDeplacer ? '#10b981' : 'var(--mb-text-sub)', background: seDeplacer ? '#10b981' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: '0.75rem' }}>
                  {seDeplacer && <i className="bi bi-check-lg" />}
                </div>
              </div>

              {!seDeplacer ? (
                <div className="animate-fadeIn">
                  {/* Nominatim search */}
                  <div style={{ position: 'relative', marginBottom: 12 }}>
                    <input type="text" placeholder="Adresse (ex: Hedzranawoé, Lomé, Togo)" value={lieu} onChange={e => setLieu(e.target.value)}
                      style={{ width: '100%', padding: '12px 14px 12px 38px', background: 'var(--mb-input-bg)', border: '1.5px solid var(--mb-input-border)', borderRadius: 12, color: 'var(--mb-text-main)', fontSize: '0.88rem', outline: 'none' }} />
                    <i className="bi bi-geo-alt" style={{ position: 'absolute', left: 13, top: 13, color: 'var(--mb-text-sub)' }} />
                  </div>

                  {/* Real MapLibre map */}
                  <div style={{ position: 'relative', borderRadius: 16, overflow: 'hidden', marginBottom: 12 }}>
                    <div ref={mapContainerRef} style={{ height: 200, width: '100%', background: 'var(--mb-input-bg)' }} />
                    {!mapReady && (
                      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--mb-input-bg)', color: 'var(--mb-text-sub)', fontSize: '0.85rem' }}>
                        <div style={{ textAlign: 'center' }}>
                          <div style={{ fontSize: '1.6rem', marginBottom: 6 }}>🗺️</div>
                          <div>Chargement de la carte…</div>
                        </div>
                      </div>
                    )}
                    <button onClick={handleUseCurrentPosition} type="button" style={{
                      position: 'absolute', bottom: 10, right: 10, background: '#10b981', border: 'none', color: '#fff',
                      width: 36, height: 36, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.4)', cursor: 'pointer', zIndex: 10
                    }}>
                      {gpsLoading ? <div style={{ width: 16, height: 16, borderRadius: '50%', border: '2px solid #fff8', borderTopColor: '#fff', animation: 'spin 0.8s linear infinite' }} /> : <i className="bi bi-geo-fill" />}
                    </button>
                  </div>
                  <div style={{ color: 'var(--mb-text-sub)', fontSize: '0.72rem', textAlign: 'center' }}>
                    Pincez pour déplacer le marqueur vert sur la carte ou appuyez sur <i className="bi bi-geo-fill" style={{ color: '#10b981' }} /> pour votre position GPS
                  </div>
                </div>
              ) : (
                <div className="animate-fadeIn" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)', padding: 12, borderRadius: 12, color: '#10b981', fontSize: '0.8rem', fontWeight: 600 }}>
                    <i className="bi bi-info-circle-fill" style={{ marginRight: 6 }} />
                    Le prestataire vous communiquera son adresse après confirmation.
                  </div>
                  <div>
                    <label style={{ fontSize: '0.8rem', color: 'var(--mb-text-muted)', fontWeight: 700, display: 'block', marginBottom: 6 }}>Précisions (optionnel)</label>
                    <textarea rows={3} value={precisionsLieu} onChange={e => setPrecisionsLieu(e.target.value)}
                      placeholder="Repère, quartier, instructions d'accès..."
                      style={{ width: '100%', padding: '12px', background: 'var(--mb-input-bg)', border: '1.5px solid #10b981', borderRadius: 12, color: 'var(--mb-text-main)', fontSize: '0.88rem', outline: 'none', resize: 'none', fontFamily: 'inherit' }} />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── STEP 4: MÉDIAS RÉELS ── */}
        {step === 4 && (
          <div className="animate-slideUp" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Hidden real file inputs */}
            <input ref={galleryPhotoInputRef} type="file" accept="image/*" multiple style={{ display: 'none' }} onChange={handlePhotosSelected} />
            <input ref={cameraPhotoInputRef} type="file" accept="image/*" capture="environment" style={{ display: 'none' }} onChange={handlePhotosSelected} />
            <input ref={galleryVideoInputRef} type="file" accept="video/*" style={{ display: 'none' }} onChange={handleVideoSelected} />
            <input ref={cameraVideoInputRef} type="file" accept="video/*" capture="environment" style={{ display: 'none' }} onChange={handleVideoSelected} />

            {/* Photos */}
            <div className="mb-card" style={{ background: 'var(--mb-card)', padding: 20 }}>
              <h3 style={{ fontFamily: 'Outfit', fontSize: '1.05rem', color: 'var(--mb-text-main)', marginBottom: 4, fontWeight: 800 }}>📷 Photos</h3>
              <p style={{ color: '#94a3b8', fontSize: '0.78rem', marginBottom: 14 }}>Jusqu'à 5 photos (galerie ou appareil photo)</p>

              {/* Preview thumbnails */}
              {photos.length > 0 && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
                  {photos.map((f, idx) => (
                    <div key={idx} style={{ position: 'relative', width: 60, height: 60, borderRadius: 10, overflow: 'hidden', border: '2px solid #10b981' }}>
                      <img src={URL.createObjectURL(f)} alt="preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      <button onClick={() => setPhotos(prev => prev.filter((_, i) => i !== idx))} style={{ position: 'absolute', top: 1, right: 1, background: 'rgba(0,0,0,0.6)', border: 'none', color: '#fff', width: 18, height: 18, borderRadius: '50%', fontSize: '0.65rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justify: 'center' }}>✕</button>
                    </div>
                  ))}
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <button type="button" onClick={() => galleryPhotoInputRef.current?.click()}
                  style={{ background: 'var(--mb-bg)', border: '1.5px dashed rgba(16,185,129,0.4)', borderRadius: 14, padding: 16, color: '#94a3b8', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                  <i className="bi bi-images" style={{ fontSize: '1.6rem', color: '#10b981' }} />
                  <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>Galerie</span>
                </button>
                <button type="button" onClick={() => cameraPhotoInputRef.current?.click()}
                  style={{ background: 'var(--mb-bg)', border: '1.5px dashed rgba(16,185,129,0.4)', borderRadius: 14, padding: 16, color: '#94a3b8', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                  <i className="bi bi-camera-fill" style={{ fontSize: '1.6rem', color: '#10b981' }} />
                  <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>Appareil</span>
                </button>
              </div>
              <div style={{ marginTop: 10, color: photos.length >= 5 ? '#ef4444' : '#94a3b8', fontSize: '0.75rem', fontWeight: 700 }}>
                {photos.length}/5 photos sélectionnées
              </div>
            </div>

            {/* Vidéo */}
            <div className="mb-card" style={{ background: 'var(--mb-card)', padding: 20 }}>
              <h3 style={{ fontFamily: 'Outfit', fontSize: '1.05rem', color: 'var(--mb-text-main)', marginBottom: 4, fontWeight: 800 }}>🎥 Vidéo</h3>
              <p style={{ color: '#94a3b8', fontSize: '0.78rem', marginBottom: 14 }}>Une vidéo de 30s max pour mieux expliquer le problème</p>
              {video ? (
                <div style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 12, padding: 12, display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                  <i className="bi bi-file-earmark-play-fill" style={{ color: '#10b981', fontSize: '1.4rem' }} />
                  <div style={{ flex: 1 }}>
                    <div style={{ color: 'var(--mb-text-main)', fontSize: '0.82rem', fontWeight: 700 }}>{video.name}</div>
                    <div style={{ color: '#94a3b8', fontSize: '0.72rem' }}>{(video.size / 1024 / 1024).toFixed(1)} Mo</div>
                  </div>
                  <button onClick={() => setVideo(null)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', fontSize: '1rem' }}>✕</button>
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <button type="button" onClick={() => galleryVideoInputRef.current?.click()}
                    style={{ background: 'var(--mb-bg)', border: '1.5px dashed rgba(59,130,246,0.4)', borderRadius: 14, padding: 16, color: '#94a3b8', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                    <i className="bi bi-collection-play-fill" style={{ fontSize: '1.6rem', color: '#3b82f6' }} />
                    <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>Galerie</span>
                  </button>
                  <button type="button" onClick={() => cameraVideoInputRef.current?.click()}
                    style={{ background: 'var(--mb-bg)', border: '1.5px dashed rgba(59,130,246,0.4)', borderRadius: 14, padding: 16, color: '#94a3b8', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                    <i className="bi bi-camera-video-fill" style={{ fontSize: '1.6rem', color: '#3b82f6' }} />
                    <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>Caméra</span>
                  </button>
                </div>
              )}
            </div>

            {/* Note vocale */}
            <div className="mb-card" style={{ background: 'var(--mb-card)', padding: 20 }}>
              <h3 style={{ fontFamily: 'Outfit', fontSize: '1.05rem', color: 'var(--mb-text-main)', marginBottom: 4, fontWeight: 800 }}>🎙️ Note Vocale</h3>
              <p style={{ color: '#94a3b8', fontSize: '0.78rem', marginBottom: 14 }}>Enregistrez ou importez un mémo vocal pour expliquer votre besoin</p>
              
              {/* Hidden file input for native audio recording */}
              <input ref={audioInputRef} type="file" accept="audio/*" capture="microphone" style={{ display: 'none' }} onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  setVoiceBlob(file);
                  setVoiceDuration(0); // non-déterminée par défaut pour un fichier importé
                }
              }} />

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <button type="button" onClick={handleToggleRecord} style={{
                  width: '100%', padding: 18, borderRadius: 16, border: 'none',
                  background: isRecording ? 'rgba(239,68,68,0.15)' : 'rgba(168,85,247,0.1)',
                  color: isRecording ? '#ef4444' : '#a855f7',
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, cursor: 'pointer',
                  animation: isRecording ? 'mbBounce 1.2s infinite ease-in-out' : 'none'
                }}>
                  <i className={`bi ${isRecording ? 'bi-stop-circle-fill' : 'bi-mic-fill'}`} style={{ fontSize: '2rem' }} />
                  <span style={{ fontWeight: 800, fontSize: '0.88rem' }}>
                    {isRecording ? `Enregistrement… ${voiceDuration}s (cliquez pour arrêter)` : 'Appuyer pour enregistrer'}
                  </span>
                </button>

                <button type="button" onClick={() => audioInputRef.current?.click()} style={{
                  width: '100%', padding: 12, borderRadius: 12, border: '1px solid rgba(168,85,247,0.2)',
                  background: 'transparent', color: '#a855f7', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer'
                }}>
                  <i className="bi bi-folder-fill" style={{ marginRight: 6 }} /> Choisir un enregistrement audio
                </button>
              </div>

              {voiceBlob && !isRecording && (
                <div style={{ marginTop: 10, background: 'rgba(168,85,247,0.08)', border: '1px solid rgba(168,85,247,0.2)', borderRadius: 12, padding: 12, display: 'flex', alignItems: 'center', gap: 10 }}>
                  <i className="bi bi-waveform" style={{ color: '#a855f7', fontSize: '1.2rem' }} />
                  <div style={{ flex: 1 }}>
                    <div style={{ color: 'var(--mb-text-main)', fontSize: '0.82rem', fontWeight: 700 }}>Note vocale enregistrée</div>
                    <div style={{ color: '#94a3b8', fontSize: '0.72rem' }}>{voiceDuration > 0 ? `${voiceDuration}s` : 'Fichier Audio'}</div>
                  </div>
                  <button onClick={() => { setVoiceBlob(null); setVoiceDuration(0); }} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }}>✕</button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── STEP 5: RÉCAPITULATIF ── */}
        {step === 5 && (
          <div className="animate-slideUp" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="mb-card" style={{ background: 'var(--mb-card)', padding: 20 }}>
              <h3 style={{ fontFamily: 'Outfit', fontSize: '1.15rem', color: 'var(--mb-text-main)', marginBottom: 16, fontWeight: 800 }}>
                📋 Récapitulatif de la demande
              </h3>
              {[
                { icon: 'bi-briefcase', label: 'Service', value: service?.nom || 'Service général' },
                { icon: 'bi-lightning-charge-fill', label: 'Type', value: typeDemande === 'urgente' ? '⚡ Urgente' : `📅 Planifiée — ${selDate} à ${selHeure}` },
                { icon: 'bi-tag', label: 'Problèmes', value: selectedProblems.length > 0 ? selectedProblems.join(', ') : 'Description libre' },
                { icon: 'bi-geo-alt', label: 'Lieu', value: seDeplacer ? 'Déplacement chez le prestataire' : lieu },
                { icon: 'bi-paperclip', label: 'Médias', value: `${photos.length} photo(s)${video ? ', 1 vidéo' : ''}${voiceBlob ? ', note vocale' : ''}` },
              ].map((row, idx) => (
                <div key={idx} style={{ display: 'flex', gap: 12, borderBottom: '1px solid rgba(255,255,255,0.04)', paddingBottom: 10, marginBottom: 10 }}>
                  <i className={`bi ${row.icon}`} style={{ color: '#10b981', fontSize: '1rem', marginTop: 2 }} />
                  <div>
                    <div style={{ color: 'var(--mb-text-sub)', fontSize: '0.72rem', fontWeight: 700 }}>{row.label}</div>
                    <div style={{ color: 'var(--mb-text-main)', fontSize: '0.85rem', fontWeight: 600, marginTop: 2 }}>{row.value}</div>
                  </div>
                </div>
              ))}

              {description && (
                <div style={{ background: 'var(--mb-input-bg)', border: '1px solid rgba(255,255,255,0.04)', borderRadius: 12, padding: 12, marginBottom: 12 }}>
                  <div style={{ color: 'var(--mb-text-sub)', fontSize: '0.72rem', fontWeight: 700, marginBottom: 4 }}>Description</div>
                  <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.82rem', lineHeight: 1.5 }}>{description}</div>
                </div>
              )}

              <button type="button" onClick={() => setShowPaymentSheet(true)} style={{
                width: '100%', padding: 16, borderRadius: 16, border: '2px solid rgba(16,185,129,0.3)',
                background: 'rgba(16,185,129,0.06)', color: '#10b981', display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer', marginTop: 8
              }}>
                <i className="bi bi-credit-card-fill" style={{ fontSize: '1.2rem' }} />
                <div style={{ flex: 1, textAlign: 'left' }}>
                  <div style={{ fontWeight: 800, fontSize: '0.88rem' }}>Mode de paiement</div>
                  <div style={{ fontSize: '0.75rem', opacity: 0.8, marginTop: 1 }}>{moyenPaiement}</div>
                </div>
                <i className="bi bi-chevron-right" />
              </button>
            </div>

            <div style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.15)', borderRadius: 16, padding: 14 }}>
              <i className="bi bi-info-circle-fill" style={{ color: '#10b981', marginRight: 8 }} />
              <span style={{ color: '#94a3b8', fontSize: '0.8rem', lineHeight: 1.5 }}>
                Le prestataire recevra votre demande et vous <strong style={{ color: 'var(--mb-text-main)' }}>confirmera sa disponibilité</strong> avant de valider l'intervention.
              </span>
            </div>
          </div>
        )}

        {/* Navigation buttons */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 20 }}>
          <button onClick={handlePrev} className="mb-btn mb-btn-secondary" style={{ borderRadius: 14 }}>
            <i className="bi bi-arrow-left" /> {step === 1 ? 'Retour' : 'Précédent'}
          </button>
          <button onClick={handleNext} disabled={submitting} className="mb-btn mb-btn-primary" style={{ borderRadius: 14 }}>
            {step === 5 ? (submitting ? 'Envoi…' : <><i className="bi bi-send-fill" /> Envoyer</>) : <>Suivant <i className="bi bi-arrow-right" /></>}
          </button>
        </div>
      </div>

      {/* ── BOTTOM SHEET: PAIEMENT ── */}
      {showPaymentSheet && (
        <>
          <div className="mb-sheet-overlay" onClick={() => setShowPaymentSheet(false)} />
          <div className="mb-sheet-content animate-slideUp">
            <div className="mb-sheet-handle" />
            <h3 style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.15rem', color: 'var(--mb-text-main)', marginBottom: 6 }}>💳 Moyen de paiement</h3>
            <p style={{ color: '#94a3b8', fontSize: '0.82rem', marginBottom: 20 }}>Choisissez comment vous réglerez le prestataire après intervention.</p>
            {[
              { key: 'TMoney', label: 'TMoney (Togocel)', sub: 'Transfert mobile sécurisé', icon: '📱', color: '#f59e0b' },
              { key: 'Flooz', label: 'Flooz (Moov Africa)', sub: 'Transfert mobile sécurisé', icon: '📲', color: '#3b82f6' },
              { key: 'Cash', label: 'Espèces', sub: 'Paiement en main propre', icon: '💵', color: '#10b981' },
            ].map(opt => (
              <div key={opt.key} onClick={() => setMoyenPaiement(opt.key)} style={{
                background: moyenPaiement === opt.key ? `${opt.color}18` : 'var(--mb-bg)',
                border: `2px solid ${moyenPaiement === opt.key ? opt.color : 'rgba(255,255,255,0.06)'}`,
                borderRadius: 16, padding: 14, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 14, marginBottom: 10, transition: 'all 0.2s'
              }}>
                <div style={{ fontSize: '1.6rem' }}>{opt.icon}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 800, fontSize: '0.9rem', color: 'var(--mb-text-main)' }}>{opt.label}</div>
                  <div style={{ color: 'var(--mb-text-sub)', fontSize: '0.75rem', marginTop: 1 }}>{opt.sub}</div>
                </div>
                {moyenPaiement === opt.key && <i className="bi bi-check-circle-fill" style={{ color: opt.color, fontSize: '1.2rem' }} />}
              </div>
            ))}
            <div style={{ marginTop: 8 }}>
              <label style={{ fontSize: '0.78rem', color: '#94a3b8', display: 'block', marginBottom: 6 }}>Code promo (optionnel)</label>
              <input type="text" value={coupon} onChange={e => setCoupon(e.target.value)} placeholder="PROMO10"
                style={{ width: '100%', padding: '10px 14px', background: 'var(--mb-input-bg)', border: '1px solid var(--mb-input-border)', borderRadius: 12, color: 'var(--mb-text-main)', fontSize: '0.88rem', outline: 'none' }} />
            </div>
            <button onClick={handleSubmitBooking} disabled={submitting} className="mb-btn mb-btn-primary" style={{ marginTop: 20, borderRadius: 16 }}>
              {submitting ? 'Envoi en cours…' : <><i className="bi bi-send-fill" /> Confirmer et envoyer la demande</>}
            </button>
          </div>
        </>
      )}

      {/* Custom Popup */}
      {popup.show && (
        <>
          <div className="mb-sheet-overlay" style={{ zIndex: 9999 }} />
          <div style={{
            position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%,-50%)',
            background: 'var(--mb-card)', width: '85%', maxWidth: 340, borderRadius: 24, padding: 22, zIndex: 10000,
            boxShadow: '0 20px 50px rgba(0,0,0,0.5)', border: '1.5px solid rgba(255,255,255,0.08)', textAlign: 'center',
            animation: 'mbScaleUpCenter 0.25s cubic-bezier(0.34,1.56,0.64,1)'
          }}>
            <div style={{
              width: 56, height: 56, borderRadius: '50%', margin: '0 auto 14px',
              background: popup.type === 'success' ? 'rgba(16,185,129,0.12)' : popup.type === 'warning' ? 'rgba(239,68,68,0.12)' : 'rgba(59,130,246,0.12)',
              color: popup.type === 'success' ? '#10b981' : popup.type === 'warning' ? '#ef4444' : '#3b82f6',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.8rem'
            }}>
              <i className={`bi ${popup.type === 'success' ? 'bi-check-lg' : popup.type === 'warning' ? 'bi-exclamation-triangle-fill' : 'bi-info-circle-fill'}`} />
            </div>
            <h4 style={{ margin: '0 0 8px', fontSize: '1.1rem', fontWeight: 800, color: 'var(--mb-text-main)', fontFamily: 'Outfit' }}>{popup.title}</h4>
            <p style={{ margin: '0 0 20px', fontSize: '0.85rem', color: 'var(--mb-text-muted)', lineHeight: 1.5 }}>{popup.message}</p>
            <button onClick={() => { setPopup({ show: false }); if (popup.callback) popup.callback(); }}
              style={{ width: '100%', padding: 12, borderRadius: 14, border: 'none', background: '#10b981', color: '#fff', fontWeight: 700, fontSize: '0.88rem', cursor: 'pointer' }}>
              OK
            </button>
          </div>
        </>
      )}

      <style>{`@keyframes spin{to{transform:rotate(360deg)}} @keyframes mbScaleUpCenter{from{opacity:0;transform:translate(-50%,-50%) scale(0.88)} to{opacity:1;transform:translate(-50%,-50%) scale(1)}}`}</style>
    </div>
  );
}