import { useEffect, useState, useMemo, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import '../../styles/services.css';

const GRADIENTS = [
  'linear-gradient(135deg, #0f172a 0%, #0284c7 100%)',
  'linear-gradient(135deg, #0c2340 0%, #4f46e5 100%)',
  'linear-gradient(135deg, #0f172a 0%, #059669 100%)',
  'linear-gradient(135deg, #1e1b4b 0%, #db2777 100%)',
  'linear-gradient(135deg, #1a0a2e 0%, #7c3aed 100%)',
  'linear-gradient(135deg, #0c2340 0%, #d97706 100%)',
];

const ANIM = `
@keyframes fadeUp  { from{opacity:0;transform:translateY(16px)} to{opacity:1;transform:translateY(0)} }
@keyframes float   { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-8px)} }
@keyframes pulse2  { 0%,100%{opacity:1} 50%{opacity:.6} }
@keyframes shimmer { 0%{background-position:-200% 0} 100%{background-position:200% 0} }
.hcat { transition: all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1); }
.hcat:hover { transform: translateY(-6px); box-shadow: 0 15px 30px rgba(12, 35, 64, 0.08) !important; border-color: #0284c7 !important; }
@keyframes bounceIcon {
  0%, 100% { transform: translateY(0) scale(1); }
  50% { transform: translateY(-4px) scale(1.1) rotate(4deg); }
}
.hcat:hover i {
  display: inline-block;
  animation: bounceIcon 0.6s cubic-bezier(0.175, 0.885, 0.32, 1.275) both;
}
.home-search-form:focus-within {
  border-color: #0284c7 !important;
  box-shadow: 0 8px 24px rgba(12, 35, 64, 0.12) !important;
  background: rgba(255, 255, 255, 0.12) !important;
}
.home-search-input::placeholder {
  color: rgba(255, 255, 255, 0.5) !important;
}
:root[data-theme="dark"] .hcat-label {
  color: var(--text-dark) !important;
}
:root[data-theme="dark"] .faq-question {
  color: var(--text-dark) !important;
}
:root[data-theme="dark"] .faq-item {
  border-bottom-color: rgba(56, 189, 248, 0.15) !important;
}
:root[data-theme="dark"] .faq-answer {
  color: var(--text-muted) !important;
}
@keyframes shine {
  100% { left: 125%; }
}
.hsvc {
  position: relative;
  overflow: hidden;
  transition: all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);
}
.hsvc::after {
  content: '';
  position: absolute;
  top: 0; left: -75%;
  width: 50%; height: 100%;
  background: linear-gradient(to right, rgba(255,255,255,0) 0%, rgba(255,255,255,0.3) 100%);
  transform: skewX(-25deg);
  transition: none;
}
.hsvc:hover::after {
  animation: shine 0.8s ease-in-out;
}
.hsvc:hover { transform: translateY(-4px); box-shadow: 0 16px 32px rgba(12, 35, 64, 0.08) !important; border-color: #0284c7 !important; }
.hcta-link { transition: all 0.2s ease; }
.hcta-link:hover { transform: translateY(-2px); box-shadow: 0 8px 20px rgba(12, 35, 64, 0.1) !important; }
.skeleton { background: linear-gradient(90deg, #e0f2fe 25%, #bae6fd 50%, #e0f2fe 75%); background-size: 200% 100%; animation: shimmer 1.4s infinite; border-radius: 12px; }

/* Styles pour le FAQ */
.faq-item { border-bottom: 1px solid rgba(12, 35, 64, 0.08); padding: 20px 0; cursor: pointer; transition: all 0.2s; }
.faq-question { display: flex; justify-content: space-between; align-items: center; font-weight: 600; color: #0c2340; font-size: 1.05rem; letter-spacing: -0.01em; }
.faq-answer { max-height: 0; overflow: hidden; transition: max-height 0.3s ease, margin-top 0.3s ease; color: #64748b; font-size: 0.92rem; line-height: 1.6; }
.faq-answer.open { max-height: 150px; margin-top: 10px; }
.faq-icon { transition: transform 0.3s; color: #0284c7; font-size: 1.1rem; }
.faq-icon.open { transform: rotate(180deg); }

/* Hero section adjustments */
.hero-section { transition: padding 0.3s; }
@media (max-width: 991px) {
  .hero-right-visual { display: none !important; }
}
@media (max-width: 768px) {
  .hero-section { padding: 48px 0 56px !important; }
  .hero-stats { display: none !important; }
}

/* Category adjustments */
.home-cats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 18px;
}
.hcat-icon-box {
  margin: 0 auto 16px;
  width: 62px;
  height: 62px;
  border-radius: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.3s;
}
.hcat-icon-box i {
  font-size: 1.75rem;
}
.hcat-label {
  font-weight: 700;
  color: #0c2340;
  font-size: 0.92rem;
}
@media (max-width: 576px) {
  .home-cats-grid {
    grid-template-columns: repeat(3, 1fr) !important;
    gap: 8px !important;
  }
  .hcat {
    padding: 12px 6px !important;
    border-radius: 14px !important;
  }
  .hcat-icon-box {
    width: 44px !important;
    height: 44px !important;
    border-radius: 12px !important;
    margin-bottom: 8px !important;
  }
  .hcat-icon-box i {
    font-size: 1.2rem !important;
  }
  .hcat-label {
    font-size: 0.72rem !important;
  }
}

/* Comment ça marche adjustments */
.how-it-works-section { transition: padding 0.3s; }
.how-step-icon { transition: all 0.3s; }
.how-step-num { transition: all 0.3s; }
@media (max-width: 768px) {
  .how-it-works-section { padding: 48px 0 !important; }
  .how-step-card { padding: 12px 10px !important; }
  .how-step-icon { width: 62px !important; height: 62px !important; }
  .how-step-icon i { font-size: 1.5rem !important; }
  .how-step-num { width: 22px !important; height: 22px !important; font-size: 0.65rem !important; }
  .how-step-title { font-size: 1rem !important; }
  .how-step-desc { font-size: 0.8rem !important; }
}

.pro-service-card { transition: all 0.25s cubic-bezier(0.25, 0.8, 0.25, 1); }
.pro-service-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 12px 24px rgba(0,0,0,0.3) !important;
  background: #111e3b !important;
}
.pro-slider-track::-webkit-scrollbar { display: none; }

@media (prefers-reduced-motion: reduce) {
  * {
    animation-delay: 0s !important;
    animation-duration: 0s !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0s !important;
    scroll-behavior: auto !important;
  }
}
`;



const STEPS = [
  { n: '01', icon: 'search', color: '#0284c7', bg: '#e0f2fe', title: 'Recherchez', desc: "Parcourez notre catalogue ou localisez un atelier près de chez vous en quelques secondes." },
  { n: '02', icon: 'calendar-check', color: '#0284c7', bg: '#e0f2fe', title: 'Réservez', desc: "Choisissez le créneau de votre choix, échangez en direct et validez la commande." },
  { n: '03', icon: 'credit-card', color: '#0284c7', bg: '#e0f2fe', title: 'Payez & Profitez', desc: "Payez en toute sécurité via T-money ou Flooz. Laissez une note après le service." },
];

const TESTIMONIALS = [
  { name: 'Koffi Mensah', role: 'Client (Lomé)', text: "J'ai trouvé un électricien certifié en moins de 15 minutes pour dépanner mon compteur. Service client réactif et prestataire très professionnel !", rating: 5, avatar: 'KM' },
  { name: 'Abla Lawson', role: 'Prestataire Coiffure (Kara)', text: "Depuis que j'ai inscrit mon salon de coiffure sur Service Market, mon carnet de rendez-vous est toujours plein. L'application est vraiment simple à utiliser.", rating: 5, avatar: 'AL' },
  { name: 'Folly Amegan', role: 'Client (Kpalimé)', text: "Très pratique pour trouver des artisans de confiance au Togo. Le système de géolocalisation sur carte m'a permis de trouver un plombier juste dans mon quartier.", rating: 4, avatar: 'FA' }
];

const FAQS = [
  { q: "Comment fonctionne la réservation ?", a: "C'est simple ! Recherchez le service souhaité, choisissez un prestataire, sélectionnez la date de rendez-vous, puis effectuez le paiement en ligne sécurisé par Flooz ou T-Money." },
  { q: "Les prestataires sont-ils vérifiés ?", a: "Oui, tous les profils de nos prestataires passent par une vérification administrative stricte. Nous exigeons une pièce d'identité valide et vérifions leurs compétences et avis précédents." },
  { q: "Quels sont les moyens de paiement acceptés ?", a: "Nous acceptons les paiements mobiles locaux largement utilisés au Togo, notamment T-Money (TMix) et Moov Money (Flooz)." },
  { q: "Que faire en cas de problème avec une prestation ?", a: "Notre service client est à votre disposition 24/7. Vous pouvez le contacter via le chatbot intégré ou directement par e-mail/téléphone pour signaler tout incident et réclamer un remboursement." }
];

const getInitials = (name) => {
  if (!name) return 'C';
  const clean = name.trim();
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return clean.substring(0, 2).toUpperCase();
};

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


export default function Home() {
  const navigate = useNavigate();
  const { user } = useAuth();
  
  const [allServices, setAllServices] = useState([]);
  const [allCategories, setAllCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [openFaq, setOpenFaq] = useState(null);
  const [testimonials, setTestimonials] = useState(TESTIMONIALS);
  const [activeTestimonial, setActiveTestimonial] = useState(0);

  // Express Match (Gozem-style) States
  const [openExpressMatch, setOpenExpressMatch] = useState(false);
  const [expressStep, setExpressStep] = useState('select'); // select | confirm_location | radar | proposal | waiting | success | failure
  const [expressSelectedCat, setExpressSelectedCat] = useState('');
  const [expressMatches, setExpressMatches] = useState([]);
  const [currentMatchIdx, setCurrentMatchIdx] = useState(0);
  const [expressLoadingText, setExpressLoadingText] = useState('Localisation GPS...');
  const [expressCountdown, setExpressCountdown] = useState(30);
  const [expressBookingId, setExpressBookingId] = useState(null);
  const [expressError, setExpressError] = useState('');
  const [expressLat, setExpressLat] = useState(6.1256);
  const [expressLon, setExpressLon] = useState(1.2254);
  const [expressLieu, setExpressLieu] = useState('Demande Express (Localisation Client)');
  const [loadingGPS, setLoadingGPS] = useState(false);
  const expressMapRef = useRef(null);
  const expressMarkerRef = useRef(null);


  const proServices = useMemo(() => {
    return allServices.filter(s => 
      s.prestataire && 
      (s.prestataire.type_abonnement === 'pro' || s.prestataire.type_abonnement === 'prestige')
    );
  }, [allServices]);

  const recommendedServices = useMemo(() => {
    const pro = allServices.filter(s => 
      s.prestataire && 
      (s.prestataire.type_abonnement === 'pro' || s.prestataire.type_abonnement === 'prestige')
    );
    const standard = allServices.filter(s => 
      !s.prestataire || 
      (s.prestataire.type_abonnement !== 'pro' && s.prestataire.type_abonnement !== 'prestige')
    );
    return [...pro, ...standard].slice(0, 6);
  }, [allServices]);

  useEffect(() => {
    if (testimonials.length <= 1) return;
    const timer = setInterval(() => {
      setActiveTestimonial(prev => (prev + 1) % testimonials.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [testimonials.length]);

  useEffect(() => {
    api.get('/services/')
      .then(r => {
        setAllServices(r.data);
      })
      .catch(console.error)
      .finally(() => setLoading(false));

    api.get('/categories/')
      .then(r => {
        setAllCategories(Array.isArray(r.data) ? r.data : []);
      })
      .catch(console.error);

    api.get('/evaluations/')
      .then(r => {
        if (r.data && r.data.length > 0) {
          const mapped = r.data.map(evalItem => ({
            name: evalItem.client || 'Client anonyme',
            role: evalItem.service_nom ? `Client (${evalItem.service_nom})` : 'Client',
            text: evalItem.commentaire || 'Aucun commentaire laissé.',
            rating: evalItem.note || 5,
            avatar: getInitials(evalItem.client || 'Client anonyme')
          }));
          
          if (mapped.length < 3) {
            const combined = [...mapped, ...TESTIMONIALS.slice(mapped.length)];
            setTestimonials(combined);
          } else {
            setTestimonials(mapped.slice(0, 6));
          }
        }
      })
      .catch(console.error);
  }, []);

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

  const reverseGeocodeExpress = async (lat, lng) => {
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`);
      if (res.ok) {
        const data = await res.json();
        if (data && data.display_name) {
          setExpressLieu(data.display_name);
        } else {
          setExpressLieu(`Lomé, Togo (${lat.toFixed(6)}, ${lng.toFixed(6)})`);
        }
      } else {
        setExpressLieu(`Lomé, Togo (${lat.toFixed(6)}, ${lng.toFixed(6)})`);
      }
    } catch (err) {
      console.error("Geocoding error:", err);
      setExpressLieu(`Lomé, Togo (${lat.toFixed(6)}, ${lng.toFixed(6)})`);
    }
  };

  const handleUseCurrentPositionExpress = async () => {
    setLoadingGPS(true);
    try {
      let lat = 6.1256;
      let lon = 1.2254;
      if (navigator.geolocation) {
        const position = await new Promise((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 6000 });
        });
        lat = position.coords.latitude;
        lon = position.coords.longitude;
      }
      setExpressLat(lat);
      setExpressLon(lon);
      reverseGeocodeExpress(lat, lon);
      if (expressMapRef.current) {
        expressMapRef.current.setCenter([lon, lat]);
        expressMapRef.current.setZoom(15);
        if (expressMarkerRef.current) {
          expressMarkerRef.current.setLngLat([lon, lat]);
        }
      }
    } catch (err) {
      console.error("GPS retrieval failed:", err);
    } finally {
      setLoadingGPS(false);
    }
  };

  useEffect(() => {
    if (expressStep !== 'confirm_location' || loadingGPS) return;
    let map;
    let marker;
    const timer = setTimeout(async () => {
      try {
        await ensureStyle('https://unpkg.com/maplibre-gl@4.5.0/dist/maplibre-gl.css', 'maplibre-css');
        await ensureScript('https://unpkg.com/maplibre-gl@4.5.0/dist/maplibre-gl.js', 'maplibre-js');
        if (!window.maplibregl) return;
        const container = document.getElementById('express-map');
        if (!container) return;

        map = new window.maplibregl.Map({
          container: 'express-map',
          style: 'https://tiles.openfreemap.org/styles/liberty',
          center: [expressLon, expressLat],
          zoom: 14
        });
        expressMapRef.current = map;

        map.addControl(new window.maplibregl.NavigationControl());

        marker = new window.maplibregl.Marker({ draggable: true })
          .setLngLat([expressLon, expressLat])
          .addTo(map);
        expressMarkerRef.current = marker;

        marker.on('dragend', () => {
          const lngLat = marker.getLngLat();
          setExpressLat(lngLat.lat);
          setExpressLon(lngLat.lng);
          reverseGeocodeExpress(lngLat.lat, lngLat.lng);
        });

        map.on('click', e => {
          const { lng, lat } = e.lngLat;
          setExpressLat(lat);
          setExpressLon(lng);
          reverseGeocodeExpress(lat, lng);
          marker.setLngLat([lng, lat]);
        });

      } catch (err) {
        console.error('Error loading Express Map:', err);
      }
    }, 150);

    return () => {
      clearTimeout(timer);
      if (map) map.remove();
    };
  }, [expressStep, loadingGPS]);

  const handleLaunchExpressMatch = async (catId) => {
    setExpressSelectedCat(catId);
    setExpressStep('confirm_location');
    setLoadingGPS(true);
    
    let lat = 6.1256;
    let lon = 1.2254;

    const getGPS = () => {
      return new Promise((resolve) => {
        if (!navigator.geolocation) {
          return resolve({ lat: 6.1256, lon: 1.2254 });
        }
        navigator.geolocation.getCurrentPosition(
          (position) => {
            resolve({ lat: position.coords.latitude, lon: position.coords.longitude });
          },
          () => {
            resolve({ lat: 6.1256, lon: 1.2254 });
          },
          { timeout: 6000 }
        );
      });
    };

    const coords = await getGPS();
    lat = coords.lat;
    lon = coords.lon;
    setExpressLat(lat);
    setExpressLon(lon);
    setLoadingGPS(false);
    reverseGeocodeExpress(lat, lon);
  };

  const handleStartRadarMatch = async () => {
    setExpressStep('radar');
    setExpressError('');
    setExpressLoadingText('Recherche du prestataire le plus proche (Ateliers)...');
    try {
      const res = await api.post('/smart-match/match/', {
        lat: parseFloat(expressLat),
        lon: parseFloat(expressLon),
        categories: [String(expressSelectedCat)],
        distance_max: 50.0,
        debug: true
      });
      
      const matches = res.data?.top_matches || [];
      if (matches.length === 0) {
        setExpressError("Aucun prestataire actif trouvé dans cette catégorie à proximité.");
        setExpressStep('failure');
      } else {
        setExpressMatches(matches);
        setCurrentMatchIdx(0);
        setTimeout(() => {
          handleConfirmExpressMatch(matches, 0);
        }, 1500);
      }
    } catch (err) {
      console.error(err);
      setExpressError("Une erreur est survenue lors de la recherche.");
      setExpressStep('failure');
    }
  };

  const handleConfirmExpressMatch = async (matchesList = null, idx = null) => {
    const list = matchesList || expressMatches;
    const currentIdx = idx !== null ? idx : currentMatchIdx;
    if (list.length === 0) return;
    const currentMatch = list[currentIdx];
    setExpressStep('waiting');
    setExpressCountdown(30);

    try {
      const formData = new FormData();
      formData.append('service_id', currentMatch.service_id || currentMatch.id);
      formData.append('type_demande', 'urgente');
      formData.append('date_debut', new Date().toISOString());
      formData.append('lieu', expressLieu || 'Demande Express Web (Localisation Client)');
      formData.append('client_se_deplace', 'false');
      formData.append('moyen_paiement', 'cash');
      formData.append('latitude', String(expressLat));
      formData.append('longitude', String(expressLon));
      
      const res = await api.post('/reservations/reserver/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      if (res.data?.id) {
        setExpressBookingId(res.data.id);
      }
    } catch (err) {
      console.error("Erreur de création de réservation express:", err);
    }
  };

  useEffect(() => {
    if (expressStep !== 'waiting') return;

    const handleLaunchNextReservation = async (nextIdx) => {
      const currentMatch = expressMatches[nextIdx];
      if (!currentMatch) return;
      setExpressCountdown(30);
      try {
        const formData = new FormData();
        formData.append('service_id', currentMatch.service_id || currentMatch.id);
        formData.append('type_demande', 'urgente');
        formData.append('date_debut', new Date().toISOString());
        formData.append('lieu', expressLieu || 'Demande Express (Localisation Client)');
        formData.append('client_se_deplace', 'false');
        formData.append('moyen_paiement', 'cash');
        formData.append('latitude', String(expressLat));
        formData.append('longitude', String(expressLon));
        
        const res = await api.post('/reservations/reserver/', formData, {

          headers: { 'Content-Type': 'multipart/form-data' }
        });
        if (res.data?.id) {
          setExpressBookingId(res.data.id);
        }
      } catch (err) {
        console.error("Erreur de création de réservation express cascade:", err);
      }
    };

    const handleTimeoutCascade = async () => {
      if (expressBookingId) {
        try {
          await api.patch(`/reservations/${expressBookingId}/`, { statut: 'annulee' });
        } catch (err) {
          console.error("Erreur lors de l'annulation de la réservation:", err);
        }
      }
      const nextIdx = currentMatchIdx + 1;
      if (nextIdx < expressMatches.length) {
        setCurrentMatchIdx(nextIdx);
        await handleLaunchNextReservation(nextIdx);
      } else {
        setExpressStep('failure');
        setExpressError("Aucun prestataire n'est disponible actuellement.");
      }
    };
    
    const interval = setInterval(() => {
      setExpressCountdown(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          handleTimeoutCascade();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    const pollInterval = setInterval(async () => {
      if (!expressBookingId) return;
      try {
        const res = await api.get(`/reservations/${expressBookingId}/`);
        if (res.data?.statut === 'confirmee') {
          clearInterval(interval);
          clearInterval(pollInterval);
          setExpressStep('success');
        }
      } catch (err) {
        console.error("Erreur lors de la vérification de réservation:", err);
      }
    }, 3000);

    return () => {
      clearInterval(interval);
      clearInterval(pollInterval);
    };
  }, [expressStep, currentMatchIdx, expressMatches, expressBookingId]);

  const toggleFaq = (index) => {
    setOpenFaq(openFaq === index ? null : index);
  };

  return (
    <>
      <style>{ANIM}</style>

      {/* ── HERO SECTION (CONCEPTION PREMIUM 2 COLONNES) ── */}
      <section className="hero-section" style={{ 
        background: 'linear-gradient(135deg, #0c2340 0%, #0a3060 55%, #0284c7 100%)', 
        padding: 'clamp(60px, 10vw, 120px) 0', 
        position: 'relative', 
        overflow: 'hidden' 
      }}>
        {/* Cercles de fond luminescents */}
        <div style={{ position: 'absolute', top: -150, right: -150, width: 600, height: 600, borderRadius: '50%', background: 'radial-gradient(circle, rgba(2,132,199,0.15) 0%, transparent 70%)', pointerEvents: 'none' }} />
        <div style={{ position: 'absolute', bottom: -100, left: -100, width: 450, height: 450, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,255,255,0.05) 0%, transparent 70%)', pointerEvents: 'none' }} />

        <div className="container" style={{ position: 'relative', zIndex: 1, animation: 'fadeUp .7s cubic-bezier(0.22, 1, 0.36, 1)' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', margin: '0 -15px' }}>
            
            {/* Colonne gauche (Texte) */}
            <div style={{ flex: '0 0 100%', maxWidth: '100%', padding: '0 15px', marginBottom: 40 }} className="col-lg-6-custom">
              {/* Badge animé */}
              <div style={{ 
                display: 'inline-flex', 
                alignItems: 'center', 
                gap: 8, 
                background: 'rgba(255,255,255,0.1)', 
                border: '1px solid rgba(255,255,255,0.2)', 
                borderRadius: 50, 
                padding: '6px 16px', 
                marginBottom: 26, 
                backdropFilter: 'blur(10px)' 
              }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#4ade80', animation: 'pulse2 2s infinite', display: 'inline-block' }} />
                <span style={{ color: 'rgba(255,255,255,0.95)', fontSize: '0.82rem', fontWeight: 700, letterSpacing: '0.03em' }}>
                  Plateforme certifiée de services au Togo
                </span>
              </div>

              <h1 style={{ 
                color: '#fff', 
                fontWeight: 800, 
                fontSize: 'clamp(2.2rem, 5vw, 3.4rem)', 
                lineHeight: 1.15, 
                letterSpacing: '-0.02em',
                marginBottom: 24, 
                fontFamily: "'Plus Jakarta Sans', sans-serif",
                textWrap: 'balance'
              }}>
                Trouvez le meilleur <span style={{ color: '#38bdf8' }}>prestataire</span> pour vos besoins quotidiens.
              </h1>
              
              <p style={{ 
                color: 'rgba(255, 255, 255, 0.85)', 
                marginBottom: 32, 
                fontSize: 'clamp(1rem, 2vw, 1.12rem)', 
                lineHeight: 1.6, 
                maxWidth: '65ch',
                textWrap: 'pretty'
              }}>
                Ménage, plomberie, électricité, jardinage et bien plus encore. Commandes fiables, tarifs transparents et prestataires locaux vérifiés.
              </p>



              <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                <Link to="/services" className="btn-primary-custom" style={{ 
                  padding: '14px 32px', 
                  borderRadius: 14, 
                  fontWeight: 700, 
                  fontSize: '0.98rem',
                  boxShadow: '0 8px 25px rgba(2, 132, 199, 0.3)'
                }}>
                  <i className="bi bi-search" style={{ marginRight: 6 }}></i> Voir les services
                </Link>
                <Link to="/ateliers" className="btn-outline-primary-custom" style={{ 
                  padding: '14px 32px', 
                  borderRadius: 14, 
                  fontWeight: 700, 
                  fontSize: '0.98rem',
                  color: '#fff', 
                  borderColor: 'rgba(255,255,255,0.4)',
                  background: 'rgba(255,255,255,0.05)',
                  backdropFilter: 'blur(5px)'
                }}>
                  <i className="bi bi-map" style={{ marginRight: 6 }}></i> Explorer la carte
                </Link>
                <button 
                  onClick={() => {
                    if (!user) {
                      navigate('/login');
                    } else {
                      setOpenExpressMatch(true);
                      setExpressStep('select');
                    }
                  }}
                  style={{
                    padding: '14px 32px', 
                    borderRadius: 14, 
                    fontWeight: 700, 
                    fontSize: '0.98rem',
                    background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)',
                    border: 'none',
                    boxShadow: '0 8px 25px rgba(249, 115, 22, 0.35)',
                    color: '#fff',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6
                  }}
                >
                  <i className="bi bi-lightning-fill"></i> Express Match ⚡
                </button>
              </div>

              {/* Statistiques clés */}
              <div className="hero-stats" style={{ display: 'flex', gap: 40, marginTop: 48, flexWrap: 'wrap', borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: 28 }}>
                {[['500+', 'Artisans Vérifiés'], ['2k+', 'Prestations Réalisées'], ['98.4%', 'Clients Satisfaits']].map(([n, l]) => (
                  <div key={l}>
                    <div style={{ color: '#fff', fontWeight: 800, fontSize: '1.9rem', lineHeight: 1.1, letterSpacing: '-0.015em' }}>{n}</div>
                    <div style={{ color: 'rgba(255,255,255,0.55)', fontSize: '0.82rem', fontWeight: 600, marginTop: 4 }}>{l}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Colonne droite (Visuel Hero) */}
            <div style={{ flex: '0 0 100%', maxWidth: '100%', padding: '0 15px' }} className="col-lg-6-custom hero-right-visual">
              <div style={{ position: 'relative', width: '100%', maxWidth: 480, margin: '0 auto', animation: 'float 6s ease-in-out infinite' }}>
                {/* Cadre de l'image principale */}
                <div style={{ 
                  borderRadius: 28, 
                  overflow: 'hidden', 
                  border: '6px solid rgba(255,255,255,0.1)', 
                  boxShadow: '0 30px 60px rgba(0,0,0,0.3)',
                  aspectRatio: '1/1',
                  background: '#0c2340'
                }}>
                  <img src="/hero_marketplace.jpg" alt="Prestataires Togo" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                </div>

                {/* Badge Flottant 1 (Avis) */}
                <div className="badge-floating-1" style={{ 
                  position: 'absolute', 
                  top: '15%', 
                  right: '-8%', 
                  background: 'rgba(12, 35, 64, 0.85)', 
                  border: '1.5px solid rgba(255,255,255,0.2)', 
                  borderRadius: 18, 
                  padding: '12px 18px', 
                  boxShadow: '0 15px 30px rgba(0,0,0,0.2)',
                  backdropFilter: 'blur(12px)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12
                }}>
                  <div style={{ background: '#fef08a', width: 38, height: 38, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.1rem' }}>⭐</div>
                  <div>
                    <div style={{ color: '#fff', fontWeight: 800, fontSize: '0.88rem' }}>4.9/5 Général</div>
                    <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.72rem', fontWeight: 600 }}>Plus de 800 avis</div>
                  </div>
                </div>

                {/* Badge Flottant 2 (Sécurité) */}
                <div className="badge-floating-2" style={{ 
                  position: 'absolute', 
                  bottom: '12%', 
                  left: '-10%', 
                  background: 'rgba(255, 255, 255, 0.9)', 
                  border: '1.5px solid #bae6fd', 
                  borderRadius: 18, 
                  padding: '12px 18px', 
                  boxShadow: '0 15px 30px rgba(2,132,199,0.15)',
                  backdropFilter: 'blur(8px)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12
                }}>
                  <div style={{ background: '#d1fae5', width: 38, height: 38, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><i className="bi bi-shield-check" style={{ color: '#10b981', fontSize: '1.2rem' }}></i></div>
                  <div>
                    <div style={{ color: '#0c2340', fontWeight: 800, fontSize: '0.88rem' }}>Profils Vérifiés</div>
                    <div style={{ color: '#64748b', fontSize: '0.72rem', fontWeight: 600 }}>Identités 100% sûres</div>
                  </div>
                </div>

              </div>
            </div>

          </div>
        </div>

        {/* Media Queries injectés dynamiquement pour la mise en page responsive */}
        <style>{`
          .col-lg-6-custom { flex: 0 0 100%; maxWidth: 100%; }
          @media (min-width: 992px) {
            .col-lg-6-custom { flex: 0 0 50% !important; maxWidth: 50% !important; }
          }
          @media (max-width: 768px) {
            .badge-floating-1 { right: 0px !important; top: 10% !important; transform: scale(0.9); transform-origin: right top; }
            .badge-floating-2 { left: 0px !important; bottom: 10% !important; transform: scale(0.9); transform-origin: left bottom; }
          }
          @media (max-width: 480px) {
            .badge-floating-1 { right: -6px !important; top: 8% !important; transform: scale(0.78); transform-origin: right top; }
            .badge-floating-2 { left: -6px !important; bottom: 8% !important; transform: scale(0.78); transform-origin: left bottom; }
          }

          .home-services-grid {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
            gap: 24px;
          }
          .hsvc-img-box {
            height: 180px;
          }
          .hsvc-body {
            padding: 20px 22px;
            gap: 10px;
          }
          .hsvc-title {
            font-size: 1.05rem;
          }
          .hsvc-desc {
            display: block;
          }
          .hsvc-price {
            font-size: 1.12rem;
          }
          .hsvc-btn {
            padding: 10px 18px;
            font-size: 0.8rem;
            border-radius: 12px;
          }

          @media (max-width: 576px) {
            .home-services-grid {
              grid-template-columns: repeat(2, 1fr) !important;
              gap: 10px !important;
            }
            .hsvc-img-box {
              height: 110px !important;
            }
            .hsvc-body {
              padding: 10px 12px !important;
              gap: 6px !important;
            }
            .hsvc-title {
              font-size: 0.85rem !important;
            }
            .hsvc-desc {
              display: none !important;
            }
            .hsvc-price {
              font-size: 0.95rem !important;
            }
            .hsvc-btn {
              padding: 8px 10px !important;
              font-size: 0.72rem !important;
              border-radius: 8px !important;
            }
          }
        `}</style>
      </section>

      {/* ── SECTION SECTEURS (CATÉGORIES) – DÉFILEMENT INFINI GAUCHE→DROITE ── */}
      {allCategories.length > 0 && (
        <section style={{ padding: 'clamp(32px, 5vw, 52px) 0', background: '#fff', borderBottom: '1px solid #f1f5f9' }}>
          <div className="container" style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <span style={{ color: '#0284c7', fontSize: '0.88rem', fontWeight: 700, display: 'block', marginBottom: 4 }}>Nos secteurs</span>
                <h2 style={{ fontWeight: 800, fontSize: 'clamp(1.4rem, 3vw, 1.9rem)', color: '#0c2340', margin: 0, fontFamily: "'Plus Jakarta Sans', sans-serif", letterSpacing: '-0.015em' }}>
                  Tous les secteurs de services
                </h2>
              </div>
              <Link to="/services" style={{ textDecoration: 'none', color: '#0284c7', fontWeight: 700, fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                Voir tout <i className="bi bi-arrow-right" />
              </Link>
            </div>
          </div>

          <div className="cat-marquee-container">
            <div className="cat-marquee-track">
              {/* Doubler les catégories pour un défilement infini parfait */}
              {[...allCategories, ...allCategories].map((cat, idx) => {
                const COLORS = ['#0284c7', '#10b981', '#a855f7', '#f59e0b', '#ec4899', '#3b82f6', '#059669', '#dc2626'];
                const color = COLORS[cat.id % COLORS.length];
                return (
                  <Link
                    key={`cat-marquee-${cat.id}-${idx}`}
                    to={`/services?cat=${cat.id}`}
                    style={{
                      textDecoration: 'none',
                      flexShrink: 0,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      background: '#f8fafc',
                      border: `1.5px solid ${color}25`,
                      borderRadius: 50,
                      padding: '10px 20px 10px 12px',
                      transition: 'all 0.2s',
                      whiteSpace: 'nowrap',
                    }}
                    onMouseOver={e => { e.currentTarget.style.background = `${color}12`; e.currentTarget.style.borderColor = color; }}
                    onMouseOut={e => { e.currentTarget.style.background = '#f8fafc'; e.currentTarget.style.borderColor = `${color}25`; }}
                  >
                    <div style={{
                      width: 36, height: 36, borderRadius: '50%',
                      background: `${color}15`,
                      color: color,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '1rem', flexShrink: 0
                    }}>
                      <i className={`bi ${cat.icone || 'bi-briefcase'}`} />
                    </div>
                    <span style={{ fontWeight: 700, color: '#0c2340', fontSize: '0.88rem' }}>{cat.nom}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ── SECTION PRO & PRESTIGE SERVICES (SHOWCASE) ── */}
      {proServices.length > 0 && (
        <section style={{ padding: 'clamp(40px, 6vw, 70px) 0', background: '#0c2340', color: '#fff', position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', top: -50, left: '20%', width: 250, height: 250, borderRadius: '50%', background: 'radial-gradient(circle, rgba(2,132,199,0.2) 0%, transparent 70%)', pointerEvents: 'none' }} />
          
          <div className="container">
            <div style={{ display: 'flex', justifyContent: 'center', textAlign: 'center', marginBottom: 28 }}>
              <div>
                <span style={{ color: '#38bdf8', fontSize: '0.95rem', fontWeight: 700, display: 'block', marginBottom: 8 }}>
                  Sélection Premium
                </span>
                <h2 style={{ fontWeight: 800, fontSize: 'clamp(1.5rem, 3vw, 2.1rem)', color: '#fff', margin: 0, fontFamily: "'Plus Jakarta Sans', sans-serif", letterSpacing: '-0.015em', textWrap: 'balance' }}>
                  Nos Prestataires Certifiés PRO & Prestige
                </h2>
              </div>
            </div>

            <div className="pro-slider-container">
              <div className="pro-slider-track-animated">
                {[...proServices, ...proServices, ...proServices].map((s, idx) => {
                  const isPres = s.prestataire?.type_abonnement === 'prestige';
                  const color = isPres ? '#fbbf24' : '#22c55e';
                  const bgGrad = isPres 
                    ? 'linear-gradient(135deg, #fbbf24 0%, #d97706 100%)'
                    : 'linear-gradient(135deg, #22c55e 0%, #15803d 100%)';
                    
                  return (
                    <Link 
                      key={`${s.id}-marquee-${idx}`} 
                      to={`/services/${s.id}`} 
                      style={{ textDecoration: 'none', flexShrink: 0, width: 280 }}
                    >
                      <div 
                        style={{
                          background: '#0f172a',
                          borderRadius: 20,
                          border: `1.5px solid ${isPres ? 'rgba(251,191,36,0.3)' : 'rgba(34,197,94,0.3)'}`,
                          padding: 16,
                          height: '100%',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 12,
                          transition: 'all 0.25s',
                          boxShadow: `0 8px 24px rgba(0,0,0,0.2)`
                        }}
                        className="pro-service-card"
                      >
                        <div style={{ height: 140, borderRadius: 14, overflow: 'hidden', background: '#1e293b', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
                          {s.image_url ? (
                            <img src={s.image_url} alt={s.nom} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          ) : (
                            <i className={`bi ${s.categorie?.icone || 'bi-briefcase'}`} style={{ fontSize: '2.5rem', color: '#64748b', opacity: 0.5 }} />
                          )}
                          <span style={{ position: 'absolute', top: 10, left: 10, background: bgGrad, color: 'white', padding: '3px 9px', borderRadius: 20, fontSize: '0.65rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.02em', border: '1px solid rgba(255,255,255,0.2)' }}>
                            {isPres ? 'Prestige' : 'Pro'}
                          </span>
                        </div>

                        <div>
                          <h4 style={{ margin: '0 0 6px', fontWeight: 800, fontSize: '0.95rem', color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {s.nom}
                          </h4>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', color: '#94a3b8' }}>
                            <i className="bi bi-person-fill" style={{ color }} />
                            <span style={{ color: '#f8fafc' }}>{s.prestataire?.user?.first_name || s.prestataire?.user?.username}</span>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 12, marginTop: 'auto' }}>
                          <div>
                            <div style={{ fontSize: '0.62rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Tarif</div>
                            <span style={{ fontWeight: 800, color: '#38bdf8', fontSize: '0.92rem' }}>
                              {s.tarif ? `${parseFloat(s.tarif).toLocaleString('fr-FR')} F` : 'Sur devis'}
                            </span>
                          </div>
                          <span style={{ fontSize: '0.75rem', fontWeight: 700, color, display: 'inline-flex', alignItems: 'center', gap: 4, marginLeft: 'auto' }}>
                            Réserver <i className="bi bi-arrow-right" />
                          </span>
                        </div>

                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>

          </div>
        </section>
      )}



      {/* ── SERVICES POPULAIRES ── */}
      <section className="home-sec-gray" style={{ padding: 'clamp(60px, 8vw, 90px) 0', background: '#f8fafc' }}>
        <div className="container">
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 44, flexWrap: 'wrap', gap: 16 }}>
            <div>
              <span style={{ color: '#1d4ed8', fontSize: '0.9rem', fontWeight: 700, display: 'block', marginBottom: 8 }}>Recommandations</span>
              <h2 style={{ fontWeight: 800, fontSize: 'clamp(1.75rem, 4vw, 2.25rem)', color: '#0c2340', margin: 0, fontFamily: "'Plus Jakarta Sans', sans-serif", letterSpacing: '-0.015em', textWrap: 'balance' }}>Services les plus demandés</h2>
            </div>
            <Link to="/services" className="hcta-link home-card-white" style={{ 
              padding: '11px 24px', 
              borderRadius: 14, 
              border: '2px solid #0284c7', 
              color: '#0284c7', 
              textDecoration: 'none', 
              fontWeight: 700, 
              fontSize: '0.9rem', 
              display: 'flex', 
              alignItems: 'center', 
              gap: 8, 
              background: '#fff',
              boxShadow: '0 4px 12px rgba(2,132,199,0.06)'
            }}>
              Voir tout le catalogue <i className="bi bi-arrow-right" />
            </Link>
          </div>

          {loading ? (
            <div className="home-sv-grid">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="home-card-white" style={{ borderRadius: 22, overflow: 'hidden', background: '#fff' }}>
                  <div className="skeleton" style={{ height: 180 }} />
                  <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div className="skeleton" style={{ height: 14, width: '45%' }} />
                    <div className="skeleton" style={{ height: 20, width: '80%' }} />
                    <div className="skeleton" style={{ height: 14, width: '90%' }} />
                    <div className="skeleton" style={{ height: 38 }} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="home-sv-grid">
              {recommendedServices.map((s, i) => {
                const abonneTier = s.prestataire?.type_abonnement || 'gratuit';
                const isPremium = abonneTier === 'pro' || abonneTier === 'prestige';
                const gradIdx = (s.id || 0) % GRADIENTS.length;
                return (
                  <div
                    key={s.id}
                    className={`sv-card ${abonneTier !== 'gratuit' ? `sv-premium-${abonneTier}` : ''}`}
                    style={{ animationDelay: `${Math.min(i, 8) * 0.045}s` }}
                  >
                    {/* Image */}
                    <div className="sv-card-img">
                      {s.image_url ? (
                        <img src={s.image_url} alt={s.nom} />
                      ) : (
                        <div
                          className="sv-card-img-placeholder"
                          style={{ background: GRADIENTS[gradIdx] }}
                        >
                          <i className={`bi ${s.categorie?.icone || 'bi-briefcase'}`} />
                        </div>
                      )}

                      {isPremium && (
                        <span className={`sv-tier-badge badge-${abonneTier}`}>
                          {abonneTier === 'prestige' ? (
                            <><i className="bi bi-gem" /> Prestige</>
                          ) : (
                            <><i className="bi bi-patch-check-fill" /> Pro</>
                          )}
                        </span>
                      )}
                    </div>

                    {/* Body */}
                    <div className="sv-card-body">
                      {/* Provider information */}
                      <div className="sv-provider-row">
                        <div className="sv-provider-avatar-container">
                          {s.prestataire?.photo_url ? (
                            <img src={s.prestataire.photo_url} alt="" className="sv-provider-avatar" />
                          ) : (
                            <div className="sv-provider-avatar-text">
                              {(s.prestataire_nom || s.prestataire?.user?.first_name || s.prestataire?.user?.username || 'P')[0].toUpperCase()}
                            </div>
                          )}
                          {s.disponibilite && (
                            <span className="sv-provider-status-dot" title="Disponible" />
                          )}
                        </div>

                        <span className="sv-provider-name-text">
                          {s.prestataire_nom || s.prestataire?.user?.first_name || s.prestataire?.user?.username || 'Prestataire'}
                        </span>

                        {s.note_avg && (
                          <span className="sv-card-rating-badge">
                            <i className="bi bi-star-fill" /> {parseFloat(s.note_avg).toFixed(1)}
                          </span>
                        )}
                      </div>

                      {/* Category text above title */}
                      <div className="sv-card-category-text">
                        {s.categorie?.nom || 'Général'}
                      </div>

                      <h4 className="sv-card-title">{s.nom}</h4>
                      <p className="sv-card-desc">
                        {s.description || 'Aucune description disponible pour ce service.'}
                      </p>

                      <div className="sv-card-footer">
                        <div>
                          <div className="sv-price-lbl">Tarif</div>
                          <div className="sv-price-val" style={{ fontSize: '0.95rem' }}>
                            Sur devis
                          </div>
                        </div>
                        <Link to={`/services/${s.id}`} className="sv-btn-detail">
                          Réserver <i className="bi bi-arrow-right-short" />
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* ── COMMENT ÇA MARCHE ── */}
      <section className="how-it-works-section home-sec-white" style={{ padding: 'clamp(60px, 8vw, 90px) 0', background: '#fff' }}>
        <div className="container">
          <div style={{ textAlign: 'center', marginBottom: 48 }}>
            <span style={{ color: '#7c3aed', fontSize: '0.9rem', fontWeight: 700, display: 'block', marginBottom: 8 }}>Simplicité</span>
            <h2 style={{ fontWeight: 800, fontSize: 'clamp(1.75rem, 4vw, 2.25rem)', color: '#0c2340', margin: 0, fontFamily: "'Plus Jakarta Sans', sans-serif", letterSpacing: '-0.015em', textWrap: 'balance' }}>Comment fonctionne Service Market ?</h2>
            <p style={{ color: '#64748b', marginTop: 8, fontSize: '0.95rem', textWrap: 'pretty' }}>Une mise en relation rapide et sécurisée en 3 étapes</p>
          </div>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 32 }}>
            {STEPS.map((step, i) => (
              <div key={step.title} className="how-step-card" style={{ textAlign: 'center', padding: '24px 16px', animation: `fadeUp .5s ease ${i * 0.12}s both` }}>
                <div style={{ position: 'relative', display: 'inline-block', marginBottom: 24 }}>
                  <div className="how-step-icon" style={{ width: 84, height: 84, borderRadius: '50%', background: step.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto', boxShadow: `0 8px 24px ${step.color}08` }}>
                    <i className={`bi bi-${step.icon}`} style={{ fontSize: '2.1rem', color: step.color }} />
                  </div>
                  <div className="how-step-num" style={{ position: 'absolute', top: -4, right: -4, width: 26, height: 26, borderRadius: '50%', background: step.color, color: '#fff', fontWeight: 800, fontSize: '0.72rem', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 4px 12px rgba(2, 132, 199, 0.2)` }}>
                    {step.n}
                  </div>
                </div>
                <h4 className="how-step-title" style={{ fontWeight: 700, color: '#0c2340', marginBottom: 10, fontSize: '1.15rem', letterSpacing: '-0.01em' }}>{step.title}</h4>
                <p className="how-step-desc" style={{ color: '#64748b', lineHeight: 1.7, fontSize: '0.9rem', margin: 0, textWrap: 'pretty' }}>{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── NOUVELLE SECTION : TEMOIGNAGES CLIENTS (CARROUSEL DYNAMIQUE) ── */}
      <section className="home-sec-gray" style={{ padding: 'clamp(60px, 8vw, 90px) 0', background: '#f8fafc', borderTop: '1px solid #e2e8f0' }}>
        <div className="container">
          <div style={{ textAlign: 'center', marginBottom: 40 }}>
            <span style={{ color: '#db2777', fontSize: '0.9rem', fontWeight: 700, display: 'block', marginBottom: 8 }}>Témoignages</span>
            <h2 style={{ fontWeight: 800, fontSize: 'clamp(1.75rem, 4vw, 2.25rem)', color: '#0c2340', margin: 0, fontFamily: "'Plus Jakarta Sans', sans-serif", letterSpacing: '-0.015em', textWrap: 'balance' }}>Ce que disent nos utilisateurs</h2>
            <p style={{ color: '#64748b', marginTop: 8, fontSize: '0.95rem', textWrap: 'pretty' }}>Découvrez l'avis des clients et artisans qui utilisent notre plateforme au Togo</p>
          </div>

          <div style={{ maxWidth: 680, margin: '0 auto', position: 'relative', padding: '0 44px' }}>
            {testimonials.length > 0 && (
              <div key={activeTestimonial} className="home-card-white" style={{ 
                background: '#fff', 
                borderRadius: 24, 
                padding: '36px 32px', 
                boxShadow: '0 8px 30px rgba(12, 35, 64, 0.04)',
                border: '1px solid #f1f5f9',
                display: 'flex',
                flexDirection: 'column',
                gap: 20,
                minHeight: 220,
                animation: 'fadeUp 0.4s ease both'
              }}>
                <div style={{ display: 'flex', gap: 3, justifyContent: 'center' }}>
                  {[...Array(5)].map((_, starIdx) => (
                    <i key={starIdx} className="bi bi-star-fill" style={{ color: starIdx < testimonials[activeTestimonial]?.rating ? '#f59e0b' : '#cbd5e1', fontSize: '1.05rem' }} />
                  ))}
                </div>
                
                <p style={{ color: '#334155', fontSize: '1.05rem', lineHeight: 1.7, flex: 1, margin: 0, fontStyle: 'italic', textAlign: 'center', textWrap: 'pretty' }}>
                  "{testimonials[activeTestimonial]?.text}"
                </p>

                <div style={{ display: 'flex', alignItems: 'center', gap: 14, borderTop: '1px solid #f1f5f9', paddingTop: 18, justifyContent: 'center' }}>
                  <div style={{ 
                    width: 46, 
                    height: 46, 
                    borderRadius: '50%', 
                    background: 'linear-gradient(135deg, #0284c7, #0369a1)', 
                    color: '#fff', 
                    fontWeight: 700, 
                    fontSize: '0.92rem', 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center',
                    boxShadow: '0 4px 10px rgba(2,132,199,0.2)'
                  }}>
                    {testimonials[activeTestimonial]?.avatar}
                  </div>
                  <div style={{ textAlign: 'left' }}>
                    <h5 style={{ margin: 0, fontWeight: 700, color: '#0c2340', fontSize: '0.95rem' }}>{testimonials[activeTestimonial]?.name}</h5>
                    <span style={{ color: '#94a3b8', fontSize: '0.78rem', fontWeight: 600 }}>{testimonials[activeTestimonial]?.role}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Arrows */}
            <button 
              onClick={() => setActiveTestimonial(prev => (prev - 1 + testimonials.length) % testimonials.length)}
              style={{
                position: 'absolute', left: 0, top: '50%', transform: 'translateY(-50%)',
                width: 44, height: 44, borderRadius: '50%', background: '#fff', border: '1px solid #f1f5f9',
                display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                boxShadow: '0 4px 10px rgba(0,0,0,0.05)', color: '#64748b', fontSize: '1.1rem', transition: 'all 0.2s',
              }}
              onMouseOver={e => e.currentTarget.style.color = '#0284c7'}
              onMouseOut={e => e.currentTarget.style.color = '#64748b'}
            >
              <i className="bi bi-chevron-left" />
            </button>
            <button 
              onClick={() => setActiveTestimonial(prev => (prev + 1) % testimonials.length)}
              style={{
                position: 'absolute', right: 0, top: '50%', transform: 'translateY(-50%)',
                width: 44, height: 44, borderRadius: '50%', background: '#fff', border: '1px solid #f1f5f9',
                display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                boxShadow: '0 4px 10px rgba(0,0,0,0.05)', color: '#64748b', fontSize: '1.1rem', transition: 'all 0.2s',
              }}
              onMouseOver={e => e.currentTarget.style.color = '#0284c7'}
              onMouseOut={e => e.currentTarget.style.color = '#64748b'}
            >
              <i className="bi bi-chevron-right" />
            </button>

            {/* Dots */}
            <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 20 }}>
              {testimonials.map((_, dotIdx) => (
                <button
                  key={dotIdx}
                  onClick={() => setActiveTestimonial(dotIdx)}
                  style={{
                    width: activeTestimonial === dotIdx ? 24 : 8,
                    height: 8,
                    borderRadius: 4,
                    background: activeTestimonial === dotIdx ? '#0284c7' : '#cbd5e1',
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer',
                    transition: 'all 0.3s'
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── NOUVELLE SECTION : FAQ ACCORDEON INTERACTIVE (REMPLIT L'ESPACE VIDE) ── */}
      <section className="home-sec-white" style={{ padding: 'clamp(60px, 8vw, 90px) 0', background: '#fff' }}>
        <div className="container" style={{ maxWidth: 760 }}>
          <div style={{ textAlign: 'center', marginBottom: 44 }}>
            <span style={{ color: '#059669', fontSize: '0.9rem', fontWeight: 700, display: 'block', marginBottom: 8 }}>Questions fréquentes</span>
            <h2 style={{ fontWeight: 800, fontSize: 'clamp(1.75rem, 4vw, 2.25rem)', color: '#0c2340', margin: 0, fontFamily: "'Plus Jakarta Sans', sans-serif", letterSpacing: '-0.015em', textWrap: 'balance' }}>Foire aux Questions</h2>
            <p style={{ color: '#64748b', marginTop: 8, fontSize: '0.95rem', textWrap: 'pretty' }}>Tout ce que vous devez savoir pour démarrer</p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {FAQS.map((faq, idx) => (
              <div key={idx} className="faq-item" onClick={() => toggleFaq(idx)}>
                <div className="faq-question">
                  <span>{faq.q}</span>
                  <i className={`bi bi-chevron-down faq-icon ${openFaq === idx ? 'open' : ''}`} />
                </div>
                <div className={`faq-answer ${openFaq === idx ? 'open' : ''}`}>
                  {faq.a}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA PRESTATAIRE BANNER (REFAIT HAUT DE GAMME) ── */}
      <section style={{ 
        background: 'linear-gradient(135deg, #0c2340 0%, #0284c7 100%)', 
        padding: 'clamp(60px, 10vw, 100px) 0', 
        position: 'relative', 
        overflow: 'hidden' 
      }}>
        {/* Bulle de fond */}
        <div style={{ position: 'absolute', bottom: -100, right: -100, width: 400, height: 400, borderRadius: '50%', background: 'rgba(255,255,255,0.06)', pointerEvents: 'none' }} />
        
        <div className="container" style={{ textAlign: 'center', position: 'relative', zIndex: 1 }}>
          <div style={{ 
            display: 'inline-flex', 
            alignItems: 'center', 
            gap: 8, 
            background: 'rgba(255,255,255,0.12)', 
            border: '1px solid rgba(255,255,255,0.2)', 
            borderRadius: 50, 
            padding: '6px 16px', 
            marginBottom: 24 
          }}>
            <i className="bi bi-briefcase" style={{ color: '#7dd3fc', fontSize: '0.9rem' }} />
            <span style={{ color: '#fff', fontSize: '0.82rem', fontWeight: 700, letterSpacing: '0.02em' }}>Développez votre activité</span>
          </div>

          <h2 style={{ 
            color: '#fff', 
            fontWeight: 800, 
            fontSize: 'clamp(1.6rem, 4vw, 2.5rem)', 
            lineHeight: 1.25, 
            marginBottom: 16, 
            maxWidth: 700, 
            margin: '0 auto 16px',
            letterSpacing: '-0.02em',
            textWrap: 'balance'
          }}>
            Vous proposez des services au Togo ? Rejoignez l'aventure !
          </h2>
          
          <p style={{ 
            color: 'rgba(255,255,255,0.85)', 
            marginBottom: 40, 
            fontSize: '1.05rem', 
            maxWidth: 580, 
            margin: '0 auto 40px',
            lineHeight: 1.6,
            textWrap: 'pretty'
          }}>
            Inscrivez-vous gratuitement, trouvez de nouveaux clients à Lomé, Kara ou Kpalimé, et augmentez vos revenus simplement.
          </p>

          <Link to="/inscription-prestataire" className="hcta-link" style={{ 
            background: '#fff', 
            color: '#0c2340', 
            padding: '16px 36px', 
            borderRadius: 16, 
            fontWeight: 700, 
            textDecoration: 'none', 
            display: 'inline-flex', 
            alignItems: 'center', 
            gap: 10, 
            fontSize: '1rem', 
            boxShadow: '0 8px 24px rgba(12, 35, 64, 0.2)' 
          }}>
            <i className="bi bi-person-plus-fill" /> Créer mon profil prestataire
          </Link>
        </div>
      </section>

      {/* Express Match Modal (Gozem-Style) for Web */}
      {openExpressMatch && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(9, 13, 22, 0.95)', zIndex: 1000,
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
          backdropFilter: 'blur(10px)'
        }}>
          <div style={{
            background: 'var(--mb-card, #131d31)', border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: 24, padding: 24, width: '100%', maxWidth: 420, position: 'relative',
            boxShadow: '0 20px 50px rgba(0,0,0,0.5)', display: 'flex', flexDirection: 'column', gap: 20
          }}>
            {/* CSS styles injectés */}
            <style>{`
              .radar-container {
                position: relative;
                width: 140px;
                height: 140px;
                display: flex;
                align-items: center;
                justify-content: center;
                margin: 0 auto 10px;
              }
              .radar-pulse {
                position: absolute;
                width: 100%;
                height: 100%;
                border: 2px solid #f97316;
                border-radius: 50%;
                opacity: 0;
                animation: radarPulseAnim 2.5s cubic-bezier(0.215, 0.61, 0.355, 1) infinite;
              }
              .ring-1 { animation-delay: 0s; }
              .ring-2 { animation-delay: 0.8s; }
              .ring-3 { animation-delay: 1.6s; }
              .radar-center {
                width: 50px;
                height: 50px;
                background: linear-gradient(135deg, #f97316, #ea580c);
                border-radius: 50%;
                display: flex;
                align-items: center;
                justify-content: center;
                box-shadow: 0 0 25px rgba(249, 115, 22, 0.6);
                z-index: 2;
              }
              @keyframes radarPulseAnim {
                0% { transform: scale(0.35); opacity: 0; }
                15% { opacity: 0.65; }
                100% { transform: scale(1.2); opacity: 0; }
              }
              @keyframes spinSlot {
                0% { transform: rotate(0deg); }
                100% { transform: rotate(360deg); }
              }
            `}</style>

            {/* Close Button */}
            {['select', 'confirm_location', 'proposal', 'failure'].includes(expressStep) && (
              <button
                onClick={() => setOpenExpressMatch(false)}
                style={{
                  position: 'absolute', top: 16, right: 16, background: 'rgba(255,255,255,0.05)',
                  border: 'none', borderRadius: '50%', width: 32, height: 32, color: '#94a3b8',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer'
                }}
              >
                <i className="bi bi-x-lg" />
              </button>
            )}

            {/* Step 1: Select Category */}
            {expressStep === 'select' && (
              <>
                <div style={{ textAlign: 'center' }}>
                  <div style={{
                    width: 50, height: 50, borderRadius: 16, background: 'linear-gradient(135deg, #f97316, #ea580c)',
                    color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: '1.5rem', margin: '0 auto 10px', boxShadow: '0 4px 15px rgba(249, 115, 22, 0.4)'
                  }}>
                    <i className="bi bi-lightning-fill" />
                  </div>
                  <h3 style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, color: '#fff', margin: '0 0 4px' }}>Express Match</h3>
                  <p style={{ color: '#94a3b8', fontSize: '0.8rem', margin: 0 }}>Quel type de prestataire recherchez-vous en urgence ?</p>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12, maxHeight: 300, overflowY: 'auto', paddingRight: 4 }}>
                  {allCategories.map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => handleLaunchExpressMatch(cat.id)}
                      style={{
                        background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)',
                        borderRadius: 16, padding: '14px 10px', display: 'flex', flexDirection: 'column',
                        alignItems: 'center', gap: 8, cursor: 'pointer', transition: 'all 0.2s', color: '#fff'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(249, 115, 22, 0.1)';
                        e.currentTarget.style.borderColor = 'rgba(249, 115, 22, 0.3)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'rgba(255,255,255,0.03)';
                        e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)';
                      }}
                    >
                      <span style={{ fontSize: '1.8rem' }}>{getCategoryEmoji(cat.icone || cat.nom)}</span>
                      <strong style={{ fontSize: '0.8rem', fontWeight: 700, textAlign: 'center' }}>{cat.nom}</strong>
                    </button>
                  ))}
                </div>
              </>
            )}

            {/* Step 1.5: Confirm Location */}
            {expressStep === 'confirm_location' && (
              <>
                <div style={{ textAlign: 'center' }}>
                  <h3 style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, color: '#fff', margin: '0 0 4px' }}>Lieu d'intervention</h3>
                  <p style={{ color: '#94a3b8', fontSize: '0.8rem', margin: '0 0 16px' }}>
                    Confirmez votre adresse et votre position sur la carte pour l'Express Match.
                  </p>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <button
                    type="button"
                    onClick={handleUseCurrentPositionExpress}
                    disabled={loadingGPS}
                    style={{
                      width: '100%', padding: '12px', borderRadius: '12px', border: '1px solid #f97316',
                      background: 'rgba(249, 115, 22, 0.1)', color: '#f97316', fontWeight: '800',
                      fontSize: '0.85rem', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      gap: '8px', cursor: 'pointer', transition: 'all 0.2s', fontFamily: 'inherit'
                    }}
                  >
                    <i className="bi bi-cursor-fill" /> {loadingGPS ? 'Géolocalisation...' : 'Utiliser ma position actuelle'}
                  </button>

                  <div style={{ position: 'relative' }}>
                    <div id="express-map" style={{ height: 200, borderRadius: 12, border: '1px solid rgba(255,255,255,0.1)', zIndex: 1 }}></div>
                    <small style={{ color: '#64748b', fontSize: '0.72rem', display: 'block', marginTop: 6, fontWeight: 500 }}>
                      <i className="bi bi-info-circle me-1" /> Faites glisser le marqueur pour affiner votre position.
                    </small>
                  </div>

                  <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, padding: 12 }}>
                    <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.72rem', fontWeight: 700, marginBottom: 4, textTransform: 'uppercase' }}>Adresse précise</label>
                    <input
                      type="text"
                      value={expressLieu}
                      onChange={e => setExpressLieu(e.target.value)}
                      placeholder="Ex: Quartier Tokoin, Lomé"
                      style={{
                        width: '100%', background: 'transparent', border: 'none', outline: 'none',
                        color: '#fff', fontSize: '0.88rem', padding: 0, boxSizing: 'border-box'
                      }}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 12, marginTop: 10 }}>
                  <button
                    onClick={() => setExpressStep('select')}
                    style={{
                      flex: 1, padding: '14px', borderRadius: 14, border: '1.5px solid rgba(255,255,255,0.1)',
                      background: 'transparent', color: '#94a3b8', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer'
                    }}
                  >
                    Retour
                  </button>
                  <button
                    onClick={handleStartRadarMatch}
                    disabled={loadingGPS || !expressLieu.trim() || !expressLat || !expressLon}
                    style={{
                      flex: 2, padding: '14px', borderRadius: 14, border: 'none',
                      background: (loadingGPS || !expressLieu.trim() || !expressLat || !expressLon) ? '#334155' : 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)',
                      color: (loadingGPS || !expressLieu.trim() || !expressLat || !expressLon) ? '#94a3b8' : 'white',
                      fontWeight: 800, fontSize: '0.85rem', cursor: (loadingGPS || !expressLieu.trim() || !expressLat || !expressLon) ? 'not-allowed' : 'pointer',
                      boxShadow: (loadingGPS || !expressLieu.trim() || !expressLat || !expressLon) ? 'none' : '0 4px 15px rgba(249, 115, 22, 0.3)'
                    }}
                  >
                    Rechercher ⚡
                  </button>
                </div>
              </>
            )}

            {/* Step 2: Radar Animation */}
            {expressStep === 'radar' && (
              <div style={{ textAlign: 'center', padding: '20px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20 }}>
                <div className="radar-container">
                  <div className="radar-pulse ring-1" />
                  <div className="radar-pulse ring-2" />
                  <div className="radar-pulse ring-3" />
                  <div className="radar-center">
                    <i className="bi bi-geo-alt-fill" style={{ color: '#fff', fontSize: '1.6rem' }} />
                  </div>
                </div>
                <div>
                  <h4 style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, color: '#fff', margin: '0 0 6px' }}>Recherche en cours...</h4>
                  <p style={{ color: '#94a3b8', fontSize: '0.82rem', margin: 0, minHeight: 40 }}>{expressLoadingText}</p>
                </div>
              </div>
            )}

            {/* Step 3: Proposal Screen */}
            {expressStep === 'proposal' && expressMatches[currentMatchIdx] && (
              <>
                <div style={{ textAlign: 'center' }}>
                  <span style={{
                    background: 'rgba(249, 115, 22, 0.15)', color: '#f97316', fontSize: '0.72rem',
                    fontWeight: 800, padding: '4px 10px', borderRadius: 20, textTransform: 'uppercase', letterSpacing: 1
                  }}>
                    Prestataire Trouvé ! ⚡
                  </span>
                  <h3 style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, color: '#fff', margin: '10px 0 2px' }}>
                    {expressMatches[currentMatchIdx].prestataire?.user?.first_name || expressMatches[currentMatchIdx].prestataire?.user?.username}
                  </h3>
                  <p style={{ color: '#94a3b8', fontSize: '0.8rem', margin: 0 }}>
                    {expressMatches[currentMatchIdx].prestataire?.specialite}
                  </p>
                </div>

                <div style={{
                  background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)',
                  borderRadius: 18, padding: 16, display: 'flex', flexDirection: 'column', gap: 12
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>Distance de l'atelier :</span>
                    <strong style={{ color: '#10b981', fontSize: '0.85rem' }}>
                      {parseFloat(expressMatches[currentMatchIdx].distance).toFixed(1)} km
                    </strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>Note moyenne :</span>
                    <strong style={{ color: '#f59e0b', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: 4 }}>
                      <i className="bi bi-star-fill" /> {expressMatches[currentMatchIdx].prestataire?.note_moyenne || '4.8'}
                    </strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>Tarif estimé :</span>
                    <strong style={{ color: '#fff', fontSize: '0.85rem' }}>
                      {expressMatches[currentMatchIdx].tarif_estimation || 'Sur devis (ou 10 000 FCFA)'}
                    </strong>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 12 }}>
                  {currentMatchIdx + 1 < expressMatches.length && (
                    <button
                      onClick={() => setCurrentMatchIdx(idx => idx + 1)}
                      style={{
                        flex: 1, padding: '14px', borderRadius: 14, border: '1.5px solid rgba(255,255,255,0.1)',
                        background: 'transparent', color: '#94a3b8', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer'
                      }}
                    >
                      Suivant ➔
                    </button>
                  )}
                  <button
                    onClick={handleConfirmExpressMatch}
                    style={{
                      flex: 2, padding: '14px', borderRadius: 14, border: 'none',
                      background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: 'white',
                      fontWeight: 800, fontSize: '0.85rem', cursor: 'pointer',
                      boxShadow: '0 4px 15px rgba(249, 115, 22, 0.3)'
                    }}
                  >
                    Accepter & Commander ⚡
                  </button>
                </div>
              </>
            )}

            {/* Step 4: Waiting Screen (Simulated Timeout/Cascade) */}
            {expressStep === 'waiting' && (
              <div style={{ textAlign: 'center', padding: '20px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20 }}>
                <div style={{ position: 'relative', width: 90, height: 90, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <div style={{
                    position: 'absolute', inset: 0, borderRadius: '50%',
                    border: '4px solid rgba(249, 115, 22, 0.1)', borderTopColor: '#f97316',
                    animation: 'spinSlot 1.5s linear infinite'
                  }} />
                  <span style={{ fontSize: '1.5rem', fontWeight: 800, color: '#f97316' }}>{expressCountdown}s</span>
                </div>
                <div>
                  <h4 style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, color: '#fff', margin: '0 0 6px' }}>
                    Attente de confirmation...
                  </h4>
                  <p style={{ color: '#94a3b8', fontSize: '0.8rem', margin: 0 }}>
                    Le prestataire reçoit la demande urgente. S'il ne répond pas rapidement, nous proposerons le prestataire suivant.
                  </p>
                </div>
              </div>
            )}

            {/* Step 5: Success */}
            {expressStep === 'success' && (
              <div style={{ textAlign: 'center', padding: '10px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20 }}>
                <div style={{
                  width: 64, height: 64, borderRadius: '50%', background: 'rgba(16, 185, 129, 0.15)',
                  color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem'
                }}>
                  <i className="bi bi-check-lg" />
                </div>
                <div>
                  <h3 style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, color: '#10b981', margin: '0 0 6px' }}>Réservation Confirmée !</h3>
                  <p style={{ color: '#94a3b8', fontSize: '0.82rem', margin: 0 }}>
                    Le prestataire a accepté votre demande express. Discutez dès maintenant avec lui via le chat interne pour organiser sa venue.
                  </p>
                </div>
                <button
                  onClick={() => {
                    setOpenExpressMatch(false);
                    navigate(`/chat/${expressBookingId}`);
                  }}
                  style={{
                    width: '100%', padding: '14px', borderRadius: 14, border: 'none',
                    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white',
                    fontWeight: 800, fontSize: '0.85rem', cursor: 'pointer',
                    boxShadow: '0 4px 15px rgba(16, 185, 129, 0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8
                  }}
                >
                  <i className="bi bi-chat-dots-fill" /> Ouvrir le Chat Interne
                </button>
              </div>
            )}

            {/* Step 6: Failure */}
            {expressStep === 'failure' && (
              <div style={{ textAlign: 'center', padding: '10px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20 }}>
                <div style={{
                  width: 64, height: 64, borderRadius: '50%', background: 'rgba(239, 72, 72, 0.15)',
                  color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem'
                }}>
                  <i className="bi bi-exclamation-triangle-fill" />
                </div>
                <div>
                  <h3 style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, color: '#ef4444', margin: '0 0 6px' }}>Recherche infructueuse</h3>
                  <p style={{ color: '#94a3b8', fontSize: '0.82rem', margin: 0 }}>
                    {expressError || "Nous n'avons pas pu trouver de prestataires disponibles à proximité."}
                  </p>
                </div>
                <button
                  onClick={() => setExpressStep('select')}
                  style={{
                    width: '100%', padding: '14px', borderRadius: 14, border: 'none',
                    background: 'rgba(255,255,255,0.06)', color: 'white',
                    fontWeight: 800, fontSize: '0.85rem', cursor: 'pointer'
                  }}
                >
                  Réessayer 🔄
                </button>
              </div>
            )}

          </div>
        </div>
      )}
    </>
  );
}
