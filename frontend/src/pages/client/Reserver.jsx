import { useEffect, useState, useRef } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { Geolocation } from '@capacitor/geolocation';
import api from '../../api/axios';
import { useNotification } from '../../context/NotificationContext';

const JOURS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
const MOIS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
const CRENEAUX = ['08:00', '09:00', '10:00', '11:00', '14:00', '15:00', '16:00', '17:00', '18:00'];

function buildCalendar(year, month) {
  const first = new Date(year, month, 1);
  const days = [];
  const start = new Date(first);
  start.setDate(start.getDate() - first.getDay());
  for (let i = 0; i < 42; i++) {
    days.push(new Date(start));
    start.setDate(start.getDate() + 1);
  }
  return days;
}

const fmtDate = d => d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : '';
const fmtDateFr = d => d ? `${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]} ${d.getFullYear()}` : '-';

const ETAPES = [
  { key: 'type', label: 'Type', icon: 'lightning-charge' },
  { key: 'calendrier', label: 'Date & Heure', icon: 'calendar3' },
  { key: 'probleme', label: 'Problème', icon: 'exclamation-circle' },
  { key: 'details', label: 'Lieu', icon: 'geo-alt' },
  { key: 'medias', label: 'Médias', icon: 'camera' },
  { key: 'recap', label: 'Récapitulatif', icon: 'receipt' },
];

const PROBLEMS_BY_CATEGORY = {
  plomberie: ['Fuite d\'eau', 'Robinet cassé', 'WC bouché', 'Chauffe-eau HS', 'Canalisation bouchée'],
  electricite: ['Prise morte', 'Coupure partielle', 'Disjoncteur sauté', 'Éclairage défaillant', 'Tableau électrique HS'],
  carrelage: ['Carrelage cassé', 'Pose de carrelage sol', 'Rénovation salle de bain', 'Jointoiement'],
  peinture: ['Peinture intérieure', 'Peinture extérieure', 'Fissures à reboucher', 'Décoration murale'],
  menuiserie: ['Porte qui coince', 'Serrure à changer', 'Placard à installer', 'Fenêtre à réparer'],
  jardinage: ['Tonte de gazon', 'Élagage d\'arbres', 'Désherbage', 'Aménagement jardin'],
  nettoyage: ['Ménage complet', 'Nettoyage vitres', 'Désinfection', 'Nettoyage canapé/matelas'],
  informatique: ['PC lent', 'Virus / malware', 'Écran cassé', 'Installation logiciels'],
  default: ['Problème général', 'Réparation urgente', 'Installation', 'Entretien régulier', 'Diagnostic et devis'],
};

function getProblemsForService(service) {
  if (!service) return PROBLEMS_BY_CATEGORY.default;
  const cat = (service.categorie?.nom || '').toLowerCase();
  for (const [key, probs] of Object.entries(PROBLEMS_BY_CATEGORY)) {
    if (cat.includes(key)) return probs;
  }
  return PROBLEMS_BY_CATEGORY.default;
}

const CSS = `
@keyframes fadeUp  { from{opacity:0;transform:translateY(24px)} to{opacity:1;transform:translateY(0)} }
@keyframes fadeIn  { from{opacity:0} to{opacity:1} }
@keyframes spin    { to{transform:rotate(360deg)} }
@keyframes success { 0%{transform:scale(.8);opacity:0} 60%{transform:scale(1.15)} 100%{transform:scale(1);opacity:1} }

.rv-day { transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1); }
.rv-day:hover:not(:disabled) { background: var(--accent-soft) !important; color: var(--accent-strong) !important; transform: scale(1.12); }

.rv-slot { transition: all 0.2s; }
.rv-slot:hover:not(:disabled) { transform: translateY(-2px); border-color: var(--accent) !important; box-shadow: var(--shadow-md); }

.rv-input-wrap { transition: all 0.2s; }
.rv-input-wrap:focus-within { border-color: var(--accent) !important; box-shadow: 0 0 0 4px rgba(var(--accent-rgb), 0.12) !important; background: var(--surface) !important; }

/* Custom radio */
.custom-radio { cursor: pointer; border: 2px solid var(--line); border-radius: var(--r-md); padding: 16px; transition: all 0.2s; display: flex; align-items: center; gap: 16px; background: var(--surface); }
.custom-radio:hover { border-color: var(--accent-line); }
.custom-radio.active { border-color: var(--accent); background: var(--accent-soft); box-shadow: var(--shadow-md); }
`;

function ensureScript(src, id) {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') return reject(new Error('window is undefined'));
    if (id) {
      const existing = document.getElementById(id);
      if (existing && existing.dataset.loaded === 'true') return resolve();
    }
    const existingBySrc = src ? document.querySelector(`script[src="${src}"]`) : null;
    if (existingBySrc && existingBySrc.dataset.loaded === 'true') return resolve();
    const s = document.createElement('script');
    if (id) s.id = id;
    if (src) s.src = src;
    s.async = true; s.defer = true;
    s.onload = () => { s.dataset.loaded = 'true'; resolve(); };
    s.onerror = () => reject(new Error(`Failed to load script: ${src || id}`));
    document.head.appendChild(s);
  });
}

function ensureStyle(href, id) {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') return reject(new Error('window is undefined'));
    if (id) { const existing = document.getElementById(id); if (existing) return resolve(); }
    const existingByHref = href ? document.querySelector(`link[href="${href}"]`) : null;
    if (existingByHref) return resolve();
    const l = document.createElement('link');
    if (id) l.id = id; l.rel = 'stylesheet'; l.href = href;
    l.onload = () => resolve();
    l.onerror = () => reject(new Error(`Failed to load css: ${href || id}`));
    document.head.appendChild(l);
  });
}

export default function Reserver() {
  const { showMessage } = useNotification();
  const { id } = useParams();
  const navigate = useNavigate();

  const [service, setService] = useState(null);
  const [existantes, setExistantes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [etape, setEtape] = useState('type');

  const [typeDemande, setTypeDemande] = useState('programmee');
  const [clientSeDeplace, setClientSeDeplace] = useState(false);
  
  const today = new Date();
  const [calYear, setCalYear] = useState(today.getFullYear());
  const [calMonth, setCalMonth] = useState(today.getMonth());
  const [selDate, setSelDate] = useState(null);
  const [selHeure, setSelHeure] = useState('');
  
  const [selectedProblems, setSelectedProblems] = useState([]);
  const [description, setDescription] = useState('');
  
  const [lieu, setLieu] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  
  const [photos, setPhotos] = useState([]);
  
  const [moyenPaiement, setMoyenPaiement] = useState('tmoney');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const photoInputRef = useRef(null);

  useEffect(() => {
    Promise.all([
      api.get(`/services/${id}/`),
      api.get(`/reservations/?service=${id}`).catch(() => ({ data: [] })),
    ]).then(([s, r]) => {
      setService(s.data);
      setExistantes(r.data || []);
    })
      .catch(console.error).finally(() => setLoading(false));
  }, [id]);

  const reverseGeocode = async (lat, lng) => {
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`);
      if (res.ok) {
        const data = await res.json();
        if (data && data.display_name) {
          setLieu(data.display_name);
        } else {
          setLieu(`Lomé, Togo (${lat.toFixed(6)}, ${lng.toFixed(6)})`);
        }
      } else {
        setLieu(`Lomé, Togo (${lat.toFixed(6)}, ${lng.toFixed(6)})`);
      }
    } catch (err) {
      console.error("Geocoding error:", err);
      setLieu(`Lomé, Togo (${lat.toFixed(6)}, ${lng.toFixed(6)})`);
    }
  };

  const handleUseCurrentPosition = async () => {
    let lat = null;
    let lng = null;
    try {
      const coordinates = await Geolocation.getCurrentPosition();
      lat = coordinates.coords.latitude;
      lng = coordinates.coords.longitude;
    } catch {
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          pos => {
            const lat2 = pos.coords.latitude;
            const lng2 = pos.coords.longitude;
            setLatitude(lat2.toFixed(6));
            setLongitude(lng2.toFixed(6));
            reverseGeocode(lat2, lng2);
            if (mapRef.current) {
              mapRef.current.setCenter([lng2, lat2]);
              mapRef.current.setZoom(15);
              if (markerRef.current) {
                markerRef.current.setLngLat([lng2, lat2]);
              } else {
                markerRef.current = new window.maplibregl.Marker({ draggable: true })
                  .setLngLat([lng2, lat2])
                  .addTo(mapRef.current);
              }
            }
          },
          err => showMessage('Erreur de localisation : ' + err.message, 'error')
        );
        return;
      } else {
        showMessage("La géolocalisation n'est pas supportée par votre appareil.", 'warning');
        return;
      }
    }
    if (lat && lng) {
      setLatitude(lat.toFixed(6));
      setLongitude(lng.toFixed(6));
      reverseGeocode(lat, lng);
      if (mapRef.current) {
        mapRef.current.setCenter([lng, lat]);
        mapRef.current.setZoom(15);
        if (markerRef.current) {
          markerRef.current.setLngLat([lng, lat]);
        } else {
          markerRef.current = new window.maplibregl.Marker({ draggable: true })
            .setLngLat([lng, lat])
            .addTo(mapRef.current);
        }
      }
    }
  };

  useEffect(() => {
    if (etape !== 'details') return;
    let map;
    let marker;
    const timer = setTimeout(async () => {
      try {
        await ensureStyle('https://unpkg.com/maplibre-gl@4.5.0/dist/maplibre-gl.css', 'maplibre-css');
        await ensureScript('https://unpkg.com/maplibre-gl@4.5.0/dist/maplibre-gl.js', 'maplibre-js');
        if (!window.maplibregl) return;
        const existingContainer = document.getElementById('map-reserver');
        if (!existingContainer) return;
        
        const initialLat = parseFloat(latitude) || 6.125580;
        const initialLng = parseFloat(longitude) || 1.232456;
        
        map = new window.maplibregl.Map({
          container: 'map-reserver',
          style: 'https://tiles.openfreemap.org/styles/liberty',
          center: [initialLng, initialLat],
          zoom: 14
        });
        mapRef.current = map;

        map.addControl(new window.maplibregl.NavigationControl());

        marker = new window.maplibregl.Marker({ draggable: true })
          .setLngLat([initialLng, initialLat])
          .addTo(map);
        markerRef.current = marker;

        marker.on('dragend', () => {
          const lngLat = marker.getLngLat();
          setLatitude(lngLat.lat.toFixed(6));
          setLongitude(lngLat.lng.toFixed(6));
          reverseGeocode(lngLat.lat, lngLat.lng);
        });

        map.on('click', e => {
          const { lng, lat } = e.lngLat;
          setLatitude(lat.toFixed(6));
          setLongitude(lng.toFixed(6));
          reverseGeocode(lat, lng);
          marker.setLngLat([lng, lat]);
        });
      } catch (err) {
        console.error('Error loading MapLibre:', err);
      }
    }, 150);
    return () => {
      clearTimeout(timer);
      if (map) map.remove();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [etape]);

  if (loading) return (
    <div style={{ minHeight: '70vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, background: 'var(--accent-soft)' }}>
      <style>{`.rv-spinner{width:44px;height:44px;border-radius:50%;border:4px solid var(--accent-line);border-top-color:var(--accent);animation:spin .8s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      <div className="rv-spinner"></div>
      <p style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Chargement de la réservation…</p>
    </div>
  );

  if (!service) return (
    <div className="container py-5">
      <div style={{ background: 'var(--danger-soft)', border: '1.5px solid rgba(var(--danger-rgb), .3)', borderRadius: 'var(--r-lg)', padding: '20px 24px', color: 'var(--danger-ink)', display: 'flex', alignItems: 'center', gap: 12 }}>
        <i className="bi bi-exclamation-triangle-fill" style={{ fontSize: '1.5rem' }}></i>
        <div>
          <h4 style={{ margin: 0, fontWeight: 800 }}>Service Introuvable</h4>
          <p style={{ margin: 0, fontSize: '0.9rem', opacity: 0.9 }}>Ce service n'existe pas ou a été supprimé.</p>
        </div>
      </div>
    </div>
  );

  const prix = parseFloat(service.prix) || 0;
  const total = prix;


  const bloques = selDate
    ? existantes
      .filter(
        (r) =>
          r.date_debut?.startsWith(fmtDate(selDate)) &&
          ['en_attente', 'en_attente_paiement', 'confirmee'].includes(r.statut),
      )
      .map((r) => r.date_debut?.split('T')[1]?.slice(0, 5))
    : [];

  const computeBlockedForSlot = (slotHHMM) => {
    if (!selDate) return false;
    const now = new Date();
    const isSameDay = selDate.toDateString() === now.toDateString();
    if (!isSameDay) return bloques.includes(slotHHMM);

    const [hh, mm] = slotHHMM.split(':').map(Number);
    const slotTime = new Date(selDate);
    slotTime.setHours(hh, mm, 0, 0);

    return bloques.includes(slotHHMM) || slotTime.getTime() <= now.getTime();
  };

  const isPast = d => {
    const t = new Date();
    t.setHours(0, 0, 0, 0);
    return d < t;
  };

  const envoyer = async () => {
    if (typeDemande === 'programmee' && (!selDate || !selHeure)) {
      setErrorMsg('Veuillez sélectionner une date et une heure.');
      return;
    }
    if (!lieu.trim()) {
      setErrorMsg('Veuillez préciser le lieu.');
      return;
    }
    setErrorMsg('');
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('service_id', service.id);
      formData.append('type_demande', typeDemande);
      formData.append('client_se_deplace', clientSeDeplace);
      
      const finalDate = typeDemande === 'programmee' 
        ? `${fmtDate(selDate)}T${selHeure}:00` 
        : new Date().toISOString();
        
      formData.append('date_souhaitee', finalDate.split('T')[0]);
      formData.append('heure_souhaitee', finalDate.split('T')[1].slice(0, 8));
      // Keep date_debut for backward compatibility
      formData.append('date_debut', finalDate);

      formData.append('lieu', lieu.trim());
      if (latitude) formData.append('latitude', latitude);
      if (longitude) formData.append('longitude', longitude);
      
      const combinedNotes = [
        selectedProblems.length > 0 ? `Problèmes : ${selectedProblems.join(', ')}` : '',
        description.trim() ? `Description : ${description.trim()}` : ''
      ].filter(Boolean).join('\n');
      
      formData.append('notes', combinedNotes);
      formData.append('moyen_paiement', moyenPaiement);
      
      photos.forEach(f => formData.append('photos', f));

      await api.post('/reservations/reserver/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setEtape('succes');
    } catch (err) {
      const msg = err.response?.data?.error || err.response?.data?.detail || '';
      setErrorMsg(msg || 'Une erreur est survenue lors de l\'envoi.');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleProblem = (prob) => {
    setSelectedProblems(prev => prev.includes(prob) ? prev.filter(p => p !== prob) : [...prev, prob]);
  };
  const handlePhotosSelected = (e) => {
    const files = Array.from(e.target.files || []);
    setPhotos(prev => [...prev, ...files].slice(0, 3));
  };

  const etapeIdx = ETAPES.findIndex(e => e.key === etape);
  const days = buildCalendar(calYear, calMonth);

  const slotsMatin = CRENEAUX.filter(c => parseInt(c) < 12);
  const slotsApresMidi = CRENEAUX.filter(c => parseInt(c) >= 12);
  const currentProblems = getProblemsForService(service);

  const handleNext = () => {
    if (etapeIdx < ETAPES.length - 1) {
      setEtape(ETAPES[etapeIdx + 1].key);
    }
  };
  const handleBack = () => {
    if (etapeIdx > 0) {
      setEtape(ETAPES[etapeIdx - 1].key);
    }
  };

  if (etape === 'succes') return (
    <>
      <style>{CSS}</style>
      <div style={{ minHeight: '75vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, background: 'var(--accent-soft)' }}>
        <div className="rv-card" style={{ background: 'var(--bg-secondary, var(--surface))', borderRadius: 'var(--r-xl)', padding: '48px 40px', maxWidth: 540, width: '100%', textAlign: 'center', boxShadow: 'var(--shadow-md)', animation: 'fadeUp .5s ease' }}>
          <div style={{ width: 84, height: 84, borderRadius: '50%', background: 'var(--success-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px', animation: 'success .5s cubic-bezier(0.175, 0.885, 0.32, 1.275)' }}>
            <i className="bi bi-check-circle-fill" style={{ fontSize: '2.8rem', color: 'var(--success)' }} />
          </div>
          <h3 style={{ fontWeight: 900, color: 'var(--text-dark, var(--ink))', marginBottom: 10, fontSize: '1.4rem' }}>Demande de réservation envoyée !</h3>
          <p style={{ color: 'var(--text-muted, var(--ink-3))', marginBottom: 28, fontSize: '0.95rem', lineHeight: 1.6 }}>
            Votre demande a bien été envoyée à <strong style={{ color: 'var(--text-dark, var(--ink))' }}>{service.prestataire?.user?.username}</strong>. 
            Le prestataire a <strong style={{ color: 'var(--primary-color, var(--accent))' }}>24 heures</strong> pour valider ou rejeter la demande.
          </p>
          <div className="rv-card-inner" style={{ background: 'var(--bg-tertiary, var(--surface-2))', border: '1px solid var(--border-light, var(--accent-line))', borderRadius: 'var(--r-lg)', padding: '18px 20px', textAlign: 'left', marginBottom: 32 }}>
            {[
              ['Service', service.nom],
              ['Date', typeDemande === 'urgente' ? 'Dès que possible' : fmtDateFr(selDate)],
              ['Heure', typeDemande === 'urgente' ? '-' : (selHeure || 'Non précisée')],
              ['Lieu d\'intervention', lieu || '-']
            ].map(([k, v]) => (
              <div key={k} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10, fontSize: '0.88rem' }}>
                <span style={{ color: 'var(--text-muted, var(--ink-3))', fontWeight: 500 }}>{k}</span>
                <span style={{ fontWeight: 700, color: 'var(--text-dark, var(--ink))', maxWidth: 220, textAlign: 'right', wordBreak: 'break-word' }}>{v}</span>
              </div>
            ))}
          </div>
          <button onClick={() => navigate('/mes-reservations')} style={{ 
            width: '100%', 
            padding: '15px', 
            borderRadius: 'var(--r-lg)', 
            border: 'none', 
            background: 'var(--inverse)', 
            color: 'var(--on-accent)', 
            fontWeight: 800, 
            fontSize: '0.98rem', 
            cursor: 'pointer', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center', 
            gap: 8, 
            boxShadow: 'var(--shadow-md)' 
          }}>
            <i className="bi bi-calendar-check-fill" /> Accéder à mes réservations
          </button>
        </div>
      </div>
    </>
  );

  return (
    <>
      <style>{CSS}</style>
      <div className="rv-page" style={{ background: 'var(--accent-soft)', minHeight: '75vh', paddingBottom: 80 }}>
        <div className="container" style={{ paddingTop: 36 }}>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 28, fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 500 }}>
            <Link to="/" style={{ color: 'var(--accent)', textDecoration: 'none' }}>Accueil</Link>
            <i className="bi bi-chevron-right" style={{ fontSize: '0.7rem' }} />
            <Link to="/services" style={{ color: 'var(--accent)', textDecoration: 'none' }}>Services</Link>
            <i className="bi bi-chevron-right" style={{ fontSize: '0.7rem' }} />
            <span style={{ color: 'var(--text-dark, var(--ink))', fontWeight: 700 }}>Réservation</span>
          </div>

          {errorMsg && (
            <div style={{ background: 'var(--danger-soft)', border: '1px solid var(--danger)', color: 'var(--danger)', padding: '12px 16px', borderRadius: 'var(--r-md)', marginBottom: 20, fontWeight: 500 }}>
              <i className="bi bi-exclamation-triangle-fill me-2"></i> {errorMsg}
            </div>
          )}

          <div style={{ display: 'flex', gap: 28, alignItems: 'flex-start', flexWrap: 'wrap' }}>

            <div style={{ flex: '1 1 0', minWidth: 280 }}>
              <div className="rv-card" style={{ background: 'var(--bg-secondary, var(--surface))', borderRadius: 'var(--r-xl)', boxShadow: 'var(--shadow-md)', border: '1.5px solid var(--border-light, var(--accent-line))', overflow: 'hidden', animation: 'fadeUp .5s ease' }}>

                <div style={{ background: 'var(--inverse)', padding: '24px 28px', display: 'flex', alignItems: 'center', gap: 16 }}>
                  <div style={{ width: 56, height: 56, borderRadius: 'var(--r-lg)', background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.2)' }}>
                    {service.image_url
                      ? <img src={service.image_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      : <i className="bi bi-briefcase-fill" style={{ fontSize: '1.6rem', color: 'var(--on-inverse)' }} />
                    }
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <h5 style={{ margin: 0, color: 'var(--on-inverse)', fontWeight: 800, fontSize: '1.1rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{service.nom}</h5>
                    <p style={{ margin: '4px 0 0', color: 'rgba(255,255,255,0.75)', fontSize: '0.82rem', fontWeight: 600 }}>Par {service.prestataire?.user?.username}</p>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div style={{ color: 'var(--on-inverse)', fontWeight: 900, fontSize: '1.25rem', lineHeight: 1.1 }}>{prix.toLocaleString()} F</div>
                    <div style={{ color: 'rgba(255,255,255,0.65)', fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', marginTop: 2 }}>Fcfa</div>
                  </div>
                </div>

                <div style={{ padding: '24px 28px 0', borderBottom: '1.5px solid var(--line)', overflowX: 'auto' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24, minWidth: 500 }}>
                    {ETAPES.map((e, i) => (
                      <div key={e.key} style={{ display: 'flex', alignItems: 'center', flex: 1 }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, cursor: i < etapeIdx ? 'pointer' : 'default' }} onClick={() => i < etapeIdx && setEtape(e.key)}>
                          <div style={{ 
                            width: 36, 
                            height: 36, 
                            borderRadius: '50%', 
                            display: 'flex', 
                            alignItems: 'center', 
                            justifyContent: 'center', 
                            fontSize: '0.9rem', 
                            transition: 'all .3s cubic-bezier(0.4, 0, 0.2, 1)',
                            background: i < etapeIdx ? 'var(--success)' : i === etapeIdx ? 'var(--accent)' : 'var(--surface-2)',
                            color: i <= etapeIdx ? 'var(--on-inverse)' : 'var(--ink-3)',
                            boxShadow: i === etapeIdx ? '0 0 0 4px rgba(var(--accent-rgb),0.2)' : 'none',
                          }}>
                            {i < etapeIdx ? <i className="bi bi-check-lg" style={{ fontSize: '1.1rem' }} /> : <i className={`bi bi-${e.icon}`} />}
                          </div>
                          <span style={{ fontSize: '0.7rem', fontWeight: 700, color: i <= etapeIdx ? 'var(--accent)' : 'var(--ink-3)', whiteSpace: 'nowrap' }}>{e.label}</span>
                        </div>
                        {i < ETAPES.length - 1 && (
                          <div style={{ 
                            flex: 1, 
                            height: 2, 
                            margin: '0 8px', 
                            marginBottom: 20, 
                            background: i < etapeIdx ? 'var(--success)' : 'var(--surface-3)', 
                            transition: 'background .3s' 
                          }} />
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div style={{ padding: '28px' }}>

                  {etape === 'type' && (
                    <div style={{ animation: 'fadeUp .4s ease' }}>
                      <h4 style={{ fontWeight: 800, color: 'var(--text-dark)', marginBottom: 20 }}>Type de demande</h4>
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: 24 }}>Avez-vous besoin d'une intervention immédiate ou souhaitez-vous la planifier ?</p>
                      
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 28 }}>
                        <div className={`custom-radio ${typeDemande === 'urgente' ? 'active' : ''}`} onClick={() => setTypeDemande('urgente')}>
                          <div style={{ width: 48, height: 48, borderRadius: 'var(--r-md)', background: 'rgba(var(--danger-rgb),0.1)', color: 'var(--danger)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.4rem' }}>
                            <i className="bi bi-lightning-charge-fill" />
                          </div>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--text-dark)' }}>Intervention urgente</div>
                            <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Dès que possible</div>
                          </div>
                          <div style={{ width: 22, height: 22, borderRadius: '50%', border: `2px solid ${typeDemande === 'urgente' ? 'var(--accent)' : 'var(--line-strong)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {typeDemande === 'urgente' && <div style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--accent)' }} />}
                          </div>
                        </div>

                        <div className={`custom-radio ${typeDemande === 'programmee' ? 'active' : ''}`} onClick={() => setTypeDemande('programmee')}>
                          <div style={{ width: 48, height: 48, borderRadius: 'var(--r-md)', background: 'rgba(var(--accent-rgb),0.1)', color: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.4rem' }}>
                            <i className="bi bi-calendar-event-fill" />
                          </div>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--text-dark)' }}>Intervention programmée</div>
                            <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Choisissez une date et heure</div>
                          </div>
                          <div style={{ width: 22, height: 22, borderRadius: '50%', border: `2px solid ${typeDemande === 'programmee' ? 'var(--accent)' : 'var(--line-strong)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {typeDemande === 'programmee' && <div style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--accent)' }} />}
                          </div>
                        </div>
                      </div>

                      <h4 style={{ fontWeight: 800, color: 'var(--text-dark)', marginBottom: 20 }}>Mode de déplacement</h4>
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: 24 }}>Qui doit se déplacer pour effectuer ou recevoir ce service ?</p>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                        <div className={`custom-radio ${!clientSeDeplace ? 'active' : ''}`} onClick={() => setClientSeDeplace(false)}>
                          <div style={{ width: 48, height: 48, borderRadius: 'var(--r-md)', background: 'rgba(var(--accent-rgb),0.1)', color: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.4rem' }}>
                            <i className="bi bi-truck" />
                          </div>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--text-dark)' }}>Le prestataire se déplace chez moi</div>
                            <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Le prestataire se rendra à l'adresse que vous indiquerez</div>
                          </div>
                          <div style={{ width: 22, height: 22, borderRadius: '50%', border: `2px solid ${!clientSeDeplace ? 'var(--accent)' : 'var(--line-strong)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {!clientSeDeplace && <div style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--accent)' }} />}
                          </div>
                        </div>

                        <div className={`custom-radio ${clientSeDeplace ? 'active' : ''}`} onClick={() => setClientSeDeplace(true)}>
                          <div style={{ width: 48, height: 48, borderRadius: 'var(--r-md)', background: 'rgba(var(--success-rgb),0.1)', color: 'var(--success)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.4rem' }}>
                            <i className="bi bi-shop" />
                          </div>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--text-dark)' }}>Je me déplacerai chez le prestataire</div>
                            <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Vous vous déplacerez dans l'atelier/boutique du prestataire</div>
                          </div>
                          <div style={{ width: 22, height: 22, borderRadius: '50%', border: `2px solid ${clientSeDeplace ? 'var(--accent)' : 'var(--line-strong)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {clientSeDeplace && <div style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--accent)' }} />}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 28, borderTop: '1.5px solid var(--line)', paddingTop: 20 }}>
                        <button onClick={() => {
                          if (typeDemande === 'urgente') setEtape('probleme');
                          else setEtape('calendrier');
                        }} style={{ padding: '13px 32px', borderRadius: 'var(--r-lg)', border: 'none', background: 'var(--inverse)', color: 'var(--on-accent)', fontWeight: 800, fontSize: '0.92rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, boxShadow: 'var(--shadow-md)' }}>
                          Continuer <i className="bi bi-arrow-right" />
                        </button>
                      </div>
                    </div>
                  )}

                  {etape === 'calendrier' && (
                    <div style={{ animation: 'fadeUp .4s cubic-bezier(0.22, 1, 0.36, 1)' }}>
                      
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
                        <button onClick={() => { if (calMonth === 0) { setCalMonth(11); setCalYear(y => y - 1); } else setCalMonth(m => m - 1); }} style={{ width: 38, height: 38, borderRadius: 'var(--r-md)', border: '1.5px solid var(--border-light, var(--line))', background: 'var(--bg-primary, var(--surface-2))', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted, var(--ink-3))', transition: 'all 0.2s' }}>
                          <i className="bi bi-chevron-left" style={{ fontSize: '0.9rem' }} />
                        </button>
                        <span style={{ fontWeight: 800, color: 'var(--text-dark, var(--ink))', fontSize: '1.05rem' }}>{MOIS[calMonth]} {calYear}</span>
                        <button onClick={() => { if (calMonth === 11) { setCalMonth(0); setCalYear(y => y + 1); } else setCalMonth(m => m + 1); }} style={{ width: 38, height: 38, borderRadius: 'var(--r-md)', border: '1.5px solid var(--border-light, var(--line))', background: 'var(--bg-primary, var(--surface-2))', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted, var(--ink-3))', transition: 'all 0.2s' }}>
                          <i className="bi bi-chevron-right" style={{ fontSize: '0.9rem' }} />
                        </button>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6, marginBottom: 26 }}>
                        {JOURS.map(j => (
                          <div key={j} style={{ textAlign: 'center', fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-muted, var(--ink-3))', padding: '6px 0', textTransform: 'uppercase' }}>{j}</div>
                        ))}
                        {days.map((d, i) => {
                          const isToday = d.toDateString() === today.toDateString();
                          const isSel = selDate && d.toDateString() === selDate.toDateString();
                          const isOther = d.getMonth() !== calMonth;
                          const disabled = isPast(d);
                          return (
                            <button key={i} disabled={disabled} onClick={() => { setSelDate(d); setSelHeure(''); }}
                              className="rv-day"
                              style={{ 
                                padding: '11px 4px', 
                                borderRadius: 'var(--r-md)', 
                                border: '1.5px solid',
                                borderColor: isSel ? 'var(--primary-color, var(--accent))' : isToday ? 'var(--primary-color, var(--accent))' : 'transparent',
                                textAlign: 'center', 
                                fontSize: '0.88rem', 
                                cursor: disabled ? 'not-allowed' : 'pointer', 
                                fontWeight: isSel || isToday ? 800 : 500,
                                background: isSel ? 'var(--primary-color, var(--accent))' : isToday ? 'var(--primary-light, var(--on-inverse-2))' : 'transparent',
                                color: disabled ? 'var(--text-muted, var(--ink-4))' : isSel ? 'var(--on-accent)' : isOther ? 'var(--text-muted, var(--ink-3))' : 'var(--text-dark, var(--ink))',
                                opacity: isOther && !isSel ? 0.45 : 1,
                              }}>
                              {d.getDate()}
                            </button>
                          );
                        })}
                      </div>

                      {selDate && (
                        <div style={{ animation: 'fadeIn .3s ease' }}>
                          <p style={{ fontWeight: 800, fontSize: '0.82rem', color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 14 }}>
                            <i className="bi bi-clock-fill me-1" /> Créneaux — {fmtDateFr(selDate)}
                          </p>
                          
                          <div style={{ marginBottom: 16 }}>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted, var(--ink-3))', fontWeight: 700, textTransform: 'uppercase', marginBottom: 8 }}><i className="bi bi-brightness-high me-1"></i> Matinée</div>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(88px, 1fr))', gap: 10 }}>
                              {slotsMatin.map(h => {
                                const blocked = computeBlockedForSlot(h);
                                const sel = selHeure === h;
                                return (
                                  <button key={h} disabled={blocked} onClick={() => setSelHeure(h)} className="rv-slot"
                                    style={{ 
                                      padding: '11px 6px', 
                                      borderRadius: 'var(--r-md)', 
                                      textAlign: 'center', 
                                      border: '1.5px solid',
                                      borderColor: sel ? 'var(--primary-color, var(--accent))' : blocked ? 'var(--border-light, var(--line))' : 'var(--border-color, var(--line-strong))', 
                                      background: blocked ? 'var(--bg-primary, var(--surface-2))' : sel ? 'var(--primary-color, var(--accent))' : 'var(--bg-tertiary, var(--surface))', 
                                      color: blocked ? 'var(--text-muted, var(--ink-4))' : sel ? 'var(--on-inverse)' : 'var(--text-dark, var(--ink))', 
                                      fontWeight: sel ? 800 : 600, 
                                      fontSize: '0.88rem', 
                                      cursor: blocked ? 'not-allowed' : 'pointer' 
                                    }}>
                                    {h}
                                    {blocked && <div style={{ fontSize: '0.58rem', color: 'var(--danger)', fontWeight: 700, marginTop: 2 }}>Bloqué</div>}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted, var(--ink-3))', fontWeight: 700, textTransform: 'uppercase', marginBottom: 8 }}><i className="bi bi-moon-stars me-1"></i> Après-midi</div>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(88px, 1fr))', gap: 10 }}>
                              {slotsApresMidi.map(h => {
                                const blocked = computeBlockedForSlot(h);
                                const sel = selHeure === h;
                                return (
                                  <button key={h} disabled={blocked} onClick={() => setSelHeure(h)} className="rv-slot"
                                    style={{ 
                                      padding: '11px 6px', 
                                      borderRadius: 'var(--r-md)', 
                                      textAlign: 'center', 
                                      border: '1.5px solid',
                                      borderColor: sel ? 'var(--primary-color, var(--accent))' : blocked ? 'var(--border-light, var(--line))' : 'var(--border-color, var(--line-strong))', 
                                      background: blocked ? 'var(--bg-primary, var(--surface-2))' : sel ? 'var(--primary-color, var(--accent))' : 'var(--bg-tertiary, var(--surface))', 
                                      color: blocked ? 'var(--text-muted, var(--ink-4))' : sel ? 'var(--on-inverse)' : 'var(--text-dark, var(--ink))', 
                                      fontWeight: sel ? 800 : 600, 
                                      fontSize: '0.88rem', 
                                      cursor: blocked ? 'not-allowed' : 'pointer' 
                                    }}>
                                    {h}
                                    {blocked && <div style={{ fontSize: '0.58rem', color: 'var(--danger)', fontWeight: 700, marginTop: 2 }}>Bloqué</div>}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      )}

                      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 28, borderTop: '1.5px solid var(--line)', paddingTop: 20 }}>
                        <button onClick={handleBack} style={{ padding: '13px 24px', borderRadius: 'var(--r-lg)', border: '1.5px solid var(--line-strong)', background: 'var(--bg-secondary)', color: 'var(--text-muted)', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
                          <i className="bi bi-arrow-left" /> Retour
                        </button>
                        <button disabled={!selDate || !selHeure} onClick={handleNext} style={{ 
                          padding: '13px 32px', 
                          borderRadius: 'var(--r-lg)', 
                          border: 'none', 
                          background: !selDate || !selHeure ? 'var(--surface-3)' : 'var(--inverse)', 
                          color: !selDate || !selHeure ? 'var(--ink-3)' : 'var(--on-accent)', 
                          fontWeight: 800, 
                          fontSize: '0.92rem', 
                          cursor: !selDate || !selHeure ? 'not-allowed' : 'pointer', 
                          display: 'flex', 
                          alignItems: 'center', 
                          gap: 8,
                          boxShadow: !selDate || !selHeure ? 'none' : '0 4px 14px rgba(var(--accent-rgb),0.25)'
                        }}>
                          Continuer <i className="bi bi-arrow-right" />
                        </button>
                      </div>
                    </div>
                  )}

                  {etape === 'probleme' && (
                    <div style={{ animation: 'fadeUp .4s ease' }}>
                      <h4 style={{ fontWeight: 800, color: 'var(--text-dark)', marginBottom: 8 }}>Sélectionnez votre problème</h4>
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: 20 }}>Aidez-nous à mieux comprendre votre besoin.</p>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 24 }}>
                        {currentProblems.map(prob => {
                          const isSelected = selectedProblems.includes(prob);
                          return (
                            <button key={prob} type="button" onClick={() => toggleProblem(prob)} style={{
                              padding: '10px 18px', borderRadius: 50, border: `1.5px solid ${isSelected ? 'var(--success)' : 'var(--line-strong)'}`,
                              background: isSelected ? 'var(--success-soft)' : 'var(--surface)', color: isSelected ? 'var(--success-ink)' : 'var(--ink-3)',
                              fontSize: '0.85rem', fontWeight: 700, cursor: 'pointer', transition: 'all 0.2s',
                              boxShadow: isSelected ? '0 4px 10px rgba(var(--success-rgb),0.15)' : 'none'
                            }}>
                              {isSelected && <i className="bi bi-check-lg me-1" />}{prob}
                            </button>
                          );
                        })}
                      </div>

                      <div>
                        <label style={{ display: 'block', fontWeight: 800, fontSize: '0.85rem', color: 'var(--text-dark)', marginBottom: 8 }}>Description (Optionnel)</label>
                        <textarea rows={4} value={description} onChange={e => setDescription(e.target.value)} placeholder="Décrivez votre problème en détail..."
                          style={{ width: '100%', padding: '14px', border: '1.5px solid var(--line-strong)', borderRadius: 'var(--r-lg)', outline: 'none', resize: 'vertical', fontSize: '0.9rem', fontFamily: 'inherit' }}
                          onFocus={e => e.target.style.borderColor = 'var(--accent)'} onBlur={e => e.target.style.borderColor = 'var(--line-strong)'} />
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 28, borderTop: '1.5px solid var(--line)', paddingTop: 20 }}>
                        <button onClick={() => {
                          if (typeDemande === 'urgente') setEtape('type');
                          else setEtape('calendrier');
                        }} style={{ padding: '13px 24px', borderRadius: 'var(--r-lg)', border: '1.5px solid var(--line-strong)', background: 'var(--bg-secondary)', color: 'var(--text-muted)', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
                          <i className="bi bi-arrow-left" /> Retour
                        </button>
                        <button onClick={handleNext} disabled={selectedProblems.length === 0 && !description.trim()} style={{ padding: '13px 32px', borderRadius: 'var(--r-lg)', border: 'none', background: (selectedProblems.length === 0 && !description.trim()) ? 'var(--surface-3)' : 'var(--inverse)', color: (selectedProblems.length === 0 && !description.trim()) ? 'var(--ink-3)' : 'var(--on-accent)', fontWeight: 800, fontSize: '0.92rem', cursor: (selectedProblems.length === 0 && !description.trim()) ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}>
                          Continuer <i className="bi bi-arrow-right" />
                        </button>
                      </div>
                    </div>
                  )}

                  {etape === 'details' && (
                    <div style={{ animation: 'fadeUp .4s ease' }}>
                      
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                        <div>
                          <label style={{ display: 'block', fontWeight: 800, fontSize: '0.8rem', color: 'var(--text-dark, var(--ink))', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '.05em' }}>
                            <i className="bi bi-geo-alt-fill me-1 text-primary" /> Lieu d'intervention *
                          </label>

                          <button
                            type="button"
                            onClick={handleUseCurrentPosition}
                            style={{ width: '100%', padding: '12px', borderRadius: 'var(--r-md)', border: '1.5px solid var(--accent-line)', background: 'var(--accent-soft)', color: 'var(--accent)', fontWeight: '800', fontSize: '0.85rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', cursor: 'pointer', transition: 'all 0.2s', marginBottom: '12px', fontFamily: 'inherit' }}
                          >
                            <i className="bi bi-cursor-fill" /> Utiliser ma position actuelle
                          </button>

                          <div style={{ display: 'flex', gap: 12, marginBottom: '12px' }}>
                            <div style={{ flex: 1 }}>
                              <label style={{ display: 'block', fontWeight: 700, fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: 4 }}>Latitude</label>
                              <input type="text" readOnly value={latitude} placeholder="Non détectée" 
                                style={{ width: '100%', padding: '10px 12px', border: '1.5px solid var(--line-strong)', borderRadius: 'var(--r-md)', background: 'var(--bg-tertiary)', cursor: 'not-allowed', fontSize: '0.85rem', color: 'var(--text-dark)' }} />
                            </div>
                            <div style={{ flex: 1 }}>
                              <label style={{ display: 'block', fontWeight: 700, fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: 4 }}>Longitude</label>
                              <input type="text" readOnly value={longitude} placeholder="Non détectée"
                                style={{ width: '100%', padding: '10px 12px', border: '1.5px solid var(--line-strong)', borderRadius: 'var(--r-md)', background: 'var(--bg-tertiary)', cursor: 'not-allowed', fontSize: '0.85rem', color: 'var(--text-dark)' }} />
                            </div>
                          </div>

                          <div style={{ marginBottom: '14px' }}>
                            <div id="map-reserver" style={{ height: 260, borderRadius: 'var(--r-md)', border: '1.5px solid var(--line-strong)', zIndex: 1 }}></div>
                            <small style={{ color: 'var(--ink-3)', fontSize: '0.75rem', display: 'block', marginTop: 6, fontWeight: 500 }}>
                              <i className="bi bi-info-circle me-1" /> Cliquez sur la carte pour choisir ou affiner précisément le lieu d'intervention.
                            </small>
                          </div>

                          <div className="rv-input-wrap" style={{ border: '1.5px solid var(--border-light, var(--line-strong))', borderRadius: 'var(--r-lg)', overflow: 'hidden', background: 'var(--bg-tertiary, var(--surface-2))' }}>
                            <input type="text" value={lieu} onChange={e => setLieu(e.target.value)} placeholder="Adresse détectée ou saisie (Ex : Quartier Tokoin, Lomé)"
                              style={{ width: '100%', padding: '14px 16px', border: 'none', outline: 'none', fontSize: '0.92rem', color: 'var(--text-dark, var(--ink))', background: 'transparent', boxSizing: 'border-box' }} />
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginTop: 28, borderTop: '1.5px solid var(--line)', paddingTop: 20 }}>
                        <button onClick={handleBack} style={{ padding: '13px 24px', borderRadius: 'var(--r-lg)', border: '1.5px solid var(--line-strong)', background: 'var(--bg-secondary)', color: 'var(--text-muted)', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
                          <i className="bi bi-arrow-left" /> Retour
                        </button>
                        <button disabled={!lieu.trim() || !latitude || !longitude} onClick={handleNext} style={{ 
                          padding: '13px 32px', 
                          borderRadius: 'var(--r-lg)', 
                          border: 'none', 
                          background: (!lieu.trim() || !latitude || !longitude) ? 'var(--surface-3)' : 'var(--inverse)', 
                          color: (!lieu.trim() || !latitude || !longitude) ? 'var(--ink-3)' : 'var(--on-accent)', 
                          fontWeight: 800, 
                          fontSize: '0.92rem', 
                          cursor: (!lieu.trim() || !latitude || !longitude) ? 'not-allowed' : 'pointer', 
                          display: 'flex', 
                          alignItems: 'center', 
                          gap: 8,
                          boxShadow: (!lieu.trim() || !latitude || !longitude) ? 'none' : '0 4px 14px rgba(var(--accent-rgb),0.25)'
                        }}>
                          Continuer <i className="bi bi-arrow-right" />
                        </button>
                      </div>
                    </div>
                  )}

                  {etape === 'medias' && (
                    <div style={{ animation: 'fadeUp .4s ease' }}>
                      <h4 style={{ fontWeight: 800, color: 'var(--text-dark)', marginBottom: 8 }}>Ajouter des photos (Optionnel)</h4>
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: 20 }}>Ajoutez jusqu'à 3 photos pour montrer le problème.</p>
                      
                      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 20 }}>
                        {photos.map((file, idx) => (
                          <div key={idx} style={{ position: 'relative', width: 100, height: 100, borderRadius: 'var(--r-md)', overflow: 'hidden', border: '1px solid var(--line-strong)' }}>
                            <img src={URL.createObjectURL(file)} alt="preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            <button onClick={() => setPhotos(photos.filter((_, i) => i !== idx))} style={{ position: 'absolute', top: 4, right: 4, background: 'rgba(0,0,0,0.6)', border: 'none', color: 'var(--on-inverse)', borderRadius: '50%', width: 24, height: 24, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><i className="bi bi-x" /></button>
                          </div>
                        ))}
                        {photos.length < 3 && (
                          <div onClick={() => photoInputRef.current?.click()} style={{ width: 100, height: 100, borderRadius: 'var(--r-md)', border: '2px dashed var(--line-strong)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', background: 'var(--bg-tertiary)', color: 'var(--text-muted)', transition: 'all 0.2s' }}>
                            <i className="bi bi-camera-fill" style={{ fontSize: '1.5rem', marginBottom: 4 }} />
                            <span style={{ fontSize: '0.75rem', fontWeight: 600 }}>Ajouter</span>
                          </div>
                        )}
                      </div>
                      <input type="file" ref={photoInputRef} style={{ display: 'none' }} accept="image/*" multiple onChange={handlePhotosSelected} />

                      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 28, borderTop: '1.5px solid var(--line)', paddingTop: 20 }}>
                        <button onClick={handleBack} style={{ padding: '13px 24px', borderRadius: 'var(--r-lg)', border: '1.5px solid var(--line-strong)', background: 'var(--bg-secondary)', color: 'var(--text-muted)', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
                          <i className="bi bi-arrow-left" /> Retour
                        </button>
                        <button onClick={handleNext} style={{ padding: '13px 32px', borderRadius: 'var(--r-lg)', border: 'none', background: 'var(--inverse)', color: 'var(--on-accent)', fontWeight: 800, fontSize: '0.92rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}>
                          Continuer <i className="bi bi-arrow-right" />
                        </button>
                      </div>
                    </div>
                  )}

                  {etape === 'recap' && (
                    <div style={{ animation: 'fadeUp .4s ease' }}>
                      <div className="rv-card-inner" style={{ background: 'var(--bg-tertiary)', borderRadius: 'var(--r-lg)', padding: '20px 22px', border: '1px solid var(--border-light)', marginBottom: 24 }}>
                        {[
                          ['Service', service.nom],
                          ['Type de demande', typeDemande === 'urgente' ? 'Urgente' : 'Programmée'],
                          ['Date et Heure', typeDemande === 'urgente' ? 'Dès que possible' : `${fmtDateFr(selDate)} à ${selHeure}`],
                          ['Problèmes', selectedProblems.length > 0 ? selectedProblems.join(', ') : 'Non précisé'],
                          ['Lieu de prestation', lieu],
                        ].map(([k, v]) => (
                          <div key={k} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12, fontSize: '0.9rem' }}>
                            <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>{k}</span>
                            <span style={{ fontWeight: 700, color: 'var(--text-dark)', maxWidth: 240, textAlign: 'right', wordBreak: 'break-word' }}>{v}</span>
                          </div>
                        ))}
                        <div style={{ height: 1.5, background: 'var(--surface-3)', margin: '14px 0' }} />
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.92rem', marginBottom: 20 }}>
                          <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>Montant estimé</span>
                          <span style={{ fontWeight: 700, color: 'var(--text-dark)' }}>{prix.toLocaleString()} FCFA</span>
                        </div>
                        
                        <div style={{ marginBottom: 16 }}>
                          <span style={{ color: 'var(--text-muted)', fontWeight: 700, display: 'block', marginBottom: 12 }}>Moyen de paiement</span>
                          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                            {[
                              { id: 'tmoney', label: 'TMoney' },
                              { id: 'flooz', label: 'Flooz' },
                              { id: 'Cash', label: 'Espèces' }
                            ].map(m => (
                              <label key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', background: moyenPaiement === m.id ? 'var(--accent-soft)' : 'var(--surface)', border: `1.5px solid ${moyenPaiement === m.id ? 'var(--accent)' : 'var(--line-strong)'}`, padding: '10px 16px', borderRadius: 'var(--r-md)', transition: 'all 0.2s' }}>
                                <input type="radio" name="payment" value={m.id} checked={moyenPaiement === m.id} onChange={(e) => setMoyenPaiement(e.target.value)} style={{ display: 'none' }} />
                                <div style={{ width: 18, height: 18, borderRadius: '50%', border: `2px solid ${moyenPaiement === m.id ? 'var(--accent)' : 'var(--line-strong)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                  {moyenPaiement === m.id && <div style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--accent)' }} />}
                                </div>
                                <span style={{ fontWeight: 600, color: moyenPaiement === m.id ? 'var(--accent)' : 'var(--ink-2)', fontSize: '0.9rem' }}>{m.label}</span>
                              </label>
                            ))}
                          </div>
                        </div>

                        {errorMsg && (
                          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                            <i className="bi bi-exclamation-triangle-fill" style={{ color: 'var(--danger)', flexShrink: 0 }} />
                            <span style={{ color: 'var(--danger-ink)', fontSize: '0.88rem', fontWeight: 700 }}>{errorMsg}</span>
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'flex', gap: 12 }}>
                        <button onClick={() => setEtape('details')} style={{ padding: '13px 20px', borderRadius: 'var(--r-lg)', border: '1.5px solid var(--line-strong)', background: 'var(--bg-secondary)', color: 'var(--text-muted)', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, transition: 'all 0.2s' }} onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--line-strong)'} onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--line-strong)'}>
                          <i className="bi bi-arrow-left" /> Retour
                        </button>
                        <button disabled={submitting} onClick={envoyer} style={{ flex: 1, padding: '14px', borderRadius: 'var(--r-lg)', border: 'none', background: 'var(--inverse)', color: 'var(--on-accent)', fontWeight: 800, fontSize: '0.98rem', cursor: submitting ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, boxShadow: 'var(--shadow-md)', opacity: submitting ? 0.75 : 1 }}>
                          {submitting ? (
                            <>
                              <span style={{ width: 18, height: 18, border: '2.5px solid rgba(255,255,255,.4)', borderTop: '2.5px solid var(--surface)', borderRadius: '50%', animation: 'spin .7s linear infinite', display: 'inline-block' }} />
                              Envoi en cours…
                            </>
                          ) : (
                            <>
                              <i className="bi bi-send-check-fill" /> Confirmer & Envoyer la demande
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* ── SIDEBAR DESKTOP (PREMIUM AVEC GRAPHISMES & GARANTIES) ── */}
            <div style={{ width: 280, flexShrink: 0 }} className="rv-sidebar-custom">
              
              {/* Carte Récapitulatif Rapide */}
              <div className="rv-card" style={{ background: 'var(--bg-secondary, var(--surface))', borderRadius: 'var(--r-xl)', padding: '24px 22px', border: '1.5px solid var(--border-light, var(--accent-line))', boxShadow: 'var(--shadow-md)', marginBottom: 20 }}>
                <h5 style={{ fontWeight: 800, color: 'var(--text-dark, var(--ink))', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8, fontSize: '1rem', borderBottom: '1.5px solid var(--border-light, var(--line))', paddingBottom: 10 }}>
                  <i className="bi bi-receipt" style={{ color: 'var(--primary-color, var(--accent))' }} /> Récapitulatif
                </h5>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {[
                    ['Service', service.nom],
                    ...(selDate ? [['Date', fmtDateFr(selDate)]] : []),
                    ...(selHeure ? [['Heure', selHeure]] : []),
                    ...(lieu ? [['Lieu', lieu]] : []),
                  ].map(([k, v]) => (
                    <div key={k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                      <span style={{ color: 'var(--text-muted, var(--ink-3))', fontWeight: 500 }}>{k}</span>
                      <span style={{ fontWeight: 700, color: 'var(--text-dark, var(--ink))', maxWidth: 140, textAlign: 'right', wordBreak: 'break-word', fontSize: '0.82rem' }}>{v}</span>
                    </div>
                  ))}
                </div>
                <div style={{ height: 1.5, background: 'var(--border-light, var(--line))', margin: '14px 0' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 900 }}>
                  <span style={{ fontSize: '0.88rem', color: 'var(--text-dark, var(--ink))' }}>Total</span>
                  <span style={{ color: 'var(--primary-color, var(--accent))', fontSize: '1.1rem' }}>{total.toLocaleString()} F</span>
                </div>
              </div>

              {/* Carte Garanties Sécurité */}
              <div className="rv-card" style={{ background: 'var(--bg-secondary, var(--surface))', borderRadius: 'var(--r-xl)', padding: '24px 22px', border: '1.5px solid var(--border-light, var(--accent-line))', boxShadow: 'var(--shadow-md)', marginBottom: 20 }}>
                <h6 style={{ fontWeight: 800, marginBottom: 16, color: 'var(--text-dark, var(--ink))', fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <i className="bi bi-shield-check-fill text-success" style={{ fontSize: '1.1rem' }} /> Garanties & Sécurité
                </h6>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {[
                    ['shield-fill-check', 'Paiement Sécurisé', 'var(--success)', 'Fonds protégés jusqu\'à la fin du service.'],
                    ['clock-history', 'Réponse sous 24h', 'var(--accent)', 'Annulation automatique si le prestataire tarde.'],
                    ['patch-check-fill', 'Prestataire Vérifié', 'var(--accent-2)', 'Profil contrôlé et évalué par nos soins.']
                  ].map(([ic, lbl, col, desc]) => (
                    <div key={lbl} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                      <i className={`bi bi-${ic}`} style={{ color: col, fontSize: '1rem', marginTop: 2, flexShrink: 0 }} />
                      <div>
                        <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-dark, var(--ink))' }}>{lbl}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted, var(--ink-3))', lineHeight: 1.3, marginTop: 2 }}>{desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Carte d'aide / FAQ rapide (remplit l'espace vide) */}
              <div style={{ background: 'var(--bg-trust-box, var(--success-soft))', borderRadius: 'var(--r-xl)', padding: '20px', border: '1.5px solid var(--border-trust-box, rgba(var(--success-rgb), .3))' }}>
                <h6 style={{ fontWeight: 800, color: 'var(--text-trust-box, var(--success-ink))', fontSize: '0.88rem', marginBottom: 8 }}><i className="bi bi-question-circle-fill me-2" /> Besoin d'aide ?</h6>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-trust-box, var(--success-ink))', lineHeight: 1.5, margin: 0 }}>
                  Notre support client local est basé à Lomé et vous répond immédiatement via le bouton chat vert en bas à droite de votre écran.
                </p>
              </div>

            </div>
          </div>
        </div>
      </div>

      {/* Style responsive pour masquer/adapter la sidebar */}
      <style>{`
        @media (max-width: 991px) {
          .rv-sidebar-custom { display: none !important; }
        }
      `}</style>
    </>
  );
}