import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import MobileHeader from '../components/MobileHeader';
import MobileBottomNav from '../components/MobileBottomNav';
import { useAuth } from '../context/AuthContext';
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

export default function HomeMobile() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [error, setError] = useState(null);
  const [services, setServices] = useState(() => {
    const cached = localStorage.getItem('sm_cached_services');
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  });
  const [categories, setCategories] = useState(() => {
    const cached = localStorage.getItem('sm_cached_categories');
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  });
  const [loading, setLoading] = useState(() => {
    return !localStorage.getItem('sm_cached_services') || !localStorage.getItem('sm_cached_categories');
  });
  // Rafraîchissement silencieux (bouton "Actualiser") : on ne touche PAS à
  // `loading` ici, pour ne jamais réafficher les skeletons/loader — l'utilisateur
  // ne doit rien voir de différent pendant que les données se mettent à jour.
  const [refreshing, setRefreshing] = useState(false);
  const [shakeModal, setShakeModal] = useState(false);
  const [shakeMatching, setShakeMatching] = useState(false);
  const [matchedService, setMatchedService] = useState(null);
  const [slotIndex, setSlotIndex] = useState(0);
  const [shakeCategory, setShakeCategory] = useState('all');

  // Express Match (Gozem-style) States
  const [openExpressMatch, setOpenExpressMatch] = useState(false);
  const [expressStep, setExpressStep] = useState('select'); // select | radar | proposal | waiting | success | failure
  const [expressSelectedCat, setExpressSelectedCat] = useState('');
  const [expressMatches, setExpressMatches] = useState([]);
  const [currentMatchIdx, setCurrentMatchIdx] = useState(0);
  const [expressLoadingText, setExpressLoadingText] = useState('Localisation GPS...');
  const [expressCountdown, setExpressCountdown] = useState(30);
  const [expressBookingId, setExpressBookingId] = useState(null);
  const [expressError, setExpressError] = useState('');
  const [expressLat, setExpressLat] = useState(6.1256);
  const [expressLon, setExpressLon] = useState(1.2254);
  const expressLatRef = React.useRef(6.1256);
  const expressLonRef = React.useRef(1.2254);


  const triggerShakeMatch = React.useCallback(() => {
    const pool = shakeCategory === 'all' 
      ? services 
      : services.filter(s => String(s.categorie?.id || s.categorie) === String(shakeCategory));

    if (pool.length === 0) {
      alert("Aucun prestataire n'est disponible dans cette catégorie pour le moment.");
      return;
    }

    setShakeModal(true);
    setShakeMatching(true);
    setMatchedService(null);

    let count = 0;
    const interval = setInterval(() => {
      const randomIdx = Math.floor(Math.random() * pool.length);
      const origIdx = services.findIndex(s => s.id === pool[randomIdx].id);
      setSlotIndex(origIdx >= 0 ? origIdx : 0);
      count++;
      if (count > 15) {
        clearInterval(interval);
        // Smart Matcher: Trier les candidats par note moyenne pour favoriser la qualité
        const sortedPool = [...pool].sort((a, b) => {
          const ratingA = parseFloat(a.prestataire?.note_moyenne || 4.5);
          const ratingB = parseFloat(b.prestataire?.note_moyenne || 4.5);
          return ratingB - ratingA;
        });

        // Prendre les meilleurs (ex: top 3) et en choisir un aléatoirement pour garder du fun
        const topLimit = Math.max(1, Math.min(3, sortedPool.length));
        const bestCandidates = sortedPool.slice(0, topLimit);
        const chosen = { ...bestCandidates[Math.floor(Math.random() * bestCandidates.length)] };

        // Calculer un pourcentage d'affinité intelligent (entre 88% et 99%)
        const baseRating = parseFloat(chosen.prestataire?.note_moyenne || 4.5);
        chosen.matchScore = Math.floor(75 + (baseRating / 5) * 20 + Math.random() * 5);

        setMatchedService(chosen);
        setShakeMatching(false);
        if (navigator.vibrate) {
          navigator.vibrate([100, 50, 100]);
        }
      }
    }, 100);
  }, [services, shakeMatching, shakeCategory]);

  useEffect(() => {
    let lastX = null, lastY = null, lastZ = null;
    const threshold = 15;

    const handleMotionEvent = (event) => {
      const acc = event.accelerationIncludingGravity;
      if (!acc) return;
      const { x, y, z } = acc;
      if (lastX !== null) {
        const deltaX = Math.abs(lastX - x);
        const deltaY = Math.abs(lastY - y);
        const deltaZ = Math.abs(lastZ - z);
        if ((deltaX > threshold && deltaY > threshold) || (deltaX > threshold && deltaZ > threshold) || (deltaY > threshold && deltaZ > threshold)) {
          triggerShakeMatch();
        }
      }
      lastX = x;
      lastY = y;
      lastZ = z;
    };

    window.addEventListener('devicemotion', handleMotionEvent);
    return () => window.removeEventListener('devicemotion', handleMotionEvent);
  }, [triggerShakeMatch]);

  const isClient = user && !(user.type_compte === 'prestataire' || user.is_prestataire);

  const sortedServices = React.useMemo(() => {
    const listServices = Array.isArray(services) ? services : [];
    return [...listServices].sort((a, b) => {
      const planA = a.prestataire?.type_abonnement || 'standard';
      const planB = b.prestataire?.type_abonnement || 'standard';
      const rank = { prestige: 3, pro: 2, standard: 1, gratuit: 1 };
      return (rank[planB] || 1) - (rank[planA] || 1);
    });
  }, [services]);

  // Slider State
  const [currentSlide, setCurrentSlide] = useState(0);
  // Category grid pagination (6 per page = 3 columns × 2 rows)
  const [catPage, setCatPage] = useState(0);
  const CAT_PER_PAGE = 6;
  const slides = [
    {
      title: "Des artisans qualifiés à votre service",
      subtitle: "Plomberie, Électricité, Maçonnerie & plus",
      btnText: "Découvrir nos services",
      onClick: () => navigate('/services'),
      gradient: "linear-gradient(135deg, rgba(2, 132, 199, 0.15) 0%, var(--mb-card) 100%)",
      icon: "🛠️"
    },
    {
      title: "Besoin d'un dépannage en urgence ?",
      subtitle: "Trouvez un prestataire disponible immédiatement à Lomé",
      btnText: "Lancer Smart Match",
      onClick: () => navigate('/smart-match'),
      gradient: "linear-gradient(135deg, rgba(16, 185, 129, 0.15) 0%, var(--mb-card) 100%)",
      icon: "⚡"
    },
    {
      title: "Votre avis compte pour la communauté",
      subtitle: "Évaluez vos prestations et aidez les autres clients",
      btnText: "Mes Réservations",
      onClick: () => navigate('/reservations'),
      gradient: "linear-gradient(135deg, rgba(124, 58, 237, 0.15) 0%, var(--mb-card) 100%)",
      icon: "⭐️"
    }
  ];

  // fetchHomeData(silent) : silent=true -> utilisé par le bouton "Actualiser",
  // ne déclenche AUCUN état de chargement visible (pas de skeleton, pas de spinner).
  // Les données sont simplement remplacées une fois arrivées, sans que
  // l'utilisateur ne remarque quoi que ce soit à l'écran.
  const fetchHomeData = React.useCallback((silent = false) => {
    if (silent) {
      setRefreshing(true);
    } else if (services.length === 0 || categories.length === 0) {
      setLoading(true);
    }
    setError(null);
    return Promise.all([
      api.get('/services/'),
      api.get('/categories/')
    ])
      .then(([sRes, cRes]) => {
        const sData = sRes.data || [];
        const cData = cRes.data || [];
        setServices(sData);
        setCategories(cData);
        localStorage.setItem('sm_cached_services', JSON.stringify(sData));
        localStorage.setItem('sm_cached_categories', JSON.stringify(cData));
      })
      .catch(err => {
        console.error("Erreur de chargement home:", err);
        setError("Erreur de connexion. Impossible de charger les données.");
        if (err.response?.status === 401 || err.response?.status === 403) {
          navigate('/login');
        }
      })
      .finally(() => {
        setRefreshing(false);
        setLoading(false);
      });
  }, [services.length, categories.length, navigate]);

  useEffect(() => {
    fetchHomeData(false);
  }, [fetchHomeData]);

  const handleLaunchExpressMatch = async (catId) => {
    setExpressSelectedCat(catId);
    setExpressStep('radar');
    setExpressError('');
    setExpressLoadingText('Localisation GPS...');
    
    let lat = 6.1256;
    let lon = 1.2254;
    try {
      const permStatus = await Geolocation.checkPermissions();
      if (permStatus.location !== 'granted' && permStatus.coarseLocation !== 'granted') {
        await Geolocation.requestPermissions();
      }
      const coordinates = await Geolocation.getCurrentPosition({ timeout: 6000 });
      lat = coordinates.coords.latitude;
      lon = coordinates.coords.longitude;
    } catch (err) {
      console.warn("GPS non disponible, utilisation de Lomé par défaut");
    }
    expressLatRef.current = lat;
    expressLonRef.current = lon;
    setExpressLat(lat);
    setExpressLon(lon);

    setExpressLoadingText('Recherche du prestataire le plus proche (Ateliers)...');
    try {
      const res = await api.post('/smart-match/match/', {
        lat: parseFloat(lat),
        lon: parseFloat(lon),
        categories: [String(catId)],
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
        // Auto-launch match proposal immediately
        setTimeout(() => {
          handleConfirmExpressMatch(matches, 0, lat, lon);
        }, 1500);
      }
    } catch (err) {
      console.error(err);
      setExpressError("Une erreur est survenue lors de la recherche.");
      setExpressStep('failure');
    }
  };

  const handleConfirmExpressMatch = async (matchesList = null, idx = null, latVal = null, lonVal = null) => {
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
      formData.append('lieu', 'Demande Express (Localisation Client)');
      formData.append('client_se_deplace', 'false');
      formData.append('moyen_paiement', 'cash');
      formData.append('latitude', String(latVal !== null ? latVal : expressLatRef.current));
      formData.append('longitude', String(lonVal !== null ? lonVal : expressLonRef.current));
      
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
        formData.append('lieu', 'Demande Express (Localisation Client)');
        formData.append('client_se_deplace', 'false');

        formData.append('moyen_paiement', 'cash');
        formData.append('latitude', String(expressLatRef.current));
        formData.append('longitude', String(expressLonRef.current));
        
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




  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentSlide(prev => (prev + 1) % slides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [slides.length]);

  return (
    <>
      <MobileHeader onRefresh={() => fetchHomeData(true)} />

      <main className="mb-page">
        {error && (
          <div style={{
            background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)',
            borderRadius: 16, padding: '14px 18px', color: '#fca5a5', fontSize: '0.88rem',
            marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <i className="bi bi-wifi-off" style={{ color: '#ef4444', fontSize: '1.2rem' }} />
              <span>{error}</span>
            </div>
            <button onClick={() => fetchHomeData(false)} style={{
              background: '#ef4444', color: '#fff', border: 'none', borderRadius: 8,
              padding: '6px 12px', fontSize: '0.78rem', fontWeight: 800, cursor: 'pointer'
            }}>
              Réessayer
            </button>
          </div>
        )}

        {/* Dynamic Image Slider Banner */}
        <div style={{
          position: 'relative',
          height: 140,
          borderRadius: 20,
          overflow: 'hidden',
          marginBottom: 18,
          boxShadow: '0 8px 24px rgba(0,0,0,0.25)',
          border: '1.5px solid rgba(255,255,255,0.06)'
        }}>
          {slides.map((slide, index) => (
            <div
              key={index}
              style={{
                position: 'absolute',
                inset: 0,
                background: slide.gradient,
                padding: '18px 20px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                opacity: currentSlide === index ? 1 : 0,
                transform: `scale(${currentSlide === index ? 1 : 0.96})`,
                transition: 'opacity 0.6s ease, transform 0.6s ease',
                pointerEvents: currentSlide === index ? 'auto' : 'none',
                zIndex: currentSlide === index ? 2 : 1
              }}
            >
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <span style={{ fontSize: '2rem' }}>{slide.icon}</span>
                <div style={{ minWidth: 0 }}>
                  <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.05rem', fontWeight: 800, color: 'var(--mb-text-main)', margin: '0 0 3px', lineHeight: 1.25 }}>
                    {slide.title}
                  </h3>
                  <p style={{ color: 'var(--mb-text-muted)', fontSize: '0.78rem', margin: 0, lineHeight: 1.35, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {slide.subtitle}
                  </p>
                </div>
              </div>
              <button
                onClick={slide.onClick}
                style={{
                  background: 'rgba(255,255,255,0.12)',
                  border: '1px solid rgba(255,255,255,0.15)',
                  borderRadius: 10,
                  color: '#fff',
                  fontWeight: 700,
                  fontSize: '0.75rem',
                  padding: '6px 12px',
                  width: 'fit-content',
                  cursor: 'pointer',
                  transition: 'background 0.2s'
                }}
              >
                {slide.btnText} <i className="bi bi-arrow-right" />
              </button>
            </div>
          ))}

          {/* Dots Indicator */}
          <div style={{ position: 'absolute', bottom: 10, right: 16, display: 'flex', gap: 6, zIndex: 10 }}>
            {slides.map((_, idx) => (
              <div
                key={idx}
                onClick={() => setCurrentSlide(idx)}
                style={{
                  width: currentSlide === idx ? 16 : 6,
                  height: 6,
                  borderRadius: 3,
                  background: currentSlide === idx ? '#10b981' : 'rgba(255,255,255,0.3)',
                  transition: 'all 0.3s ease',
                  cursor: 'pointer'
                }}
              />
            ))}
          </div>
        </div>

        {/* Raccourcis & Assistant IA Hub */}
        <div style={{ marginBottom: 20 }}>
          <h2 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.1rem', fontWeight: 800, color: 'var(--mb-text-main)', marginBottom: 12 }}>
            Actions Rapides IA & Services
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
            {/* Smart Match */}
            <div
              onClick={() => navigate('/smart-match')}
              style={{
                background: 'linear-gradient(135deg, rgba(2, 132, 199, 0.15) 0%, rgba(13, 21, 39, 0.4) 100%)',
                border: '1px solid rgba(2, 132, 199, 0.25)',
                borderRadius: 18,
                padding: 14,
                cursor: 'pointer',
                transition: 'all 0.2s',
                display: 'flex',
                flexDirection: 'column',
                gap: 10
              }}
              onMouseEnter={(e) => e.currentTarget.style.transform = 'translateY(-2px)'}
              onMouseLeave={(e) => e.currentTarget.style.transform = 'translateY(0)'}
            >
              <div style={{
                width: 38, height: 38, borderRadius: 12,
                background: 'linear-gradient(135deg, #0284c7, #0369a1)',
                color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '1.2rem', boxShadow: '0 4px 10px rgba(2, 132, 199, 0.3)'
              }}>
                <i className="bi bi-cpu-fill" />
              </div>
              <div>
                <strong style={{ display: 'block', fontSize: '0.85rem', fontWeight: 800, color: 'var(--mb-text-main)' }}>Smart Match AI</strong>
                <span style={{ fontSize: '0.72rem', color: 'var(--mb-text-muted)' }}>Recherche express vocale</span>
              </div>
            </div>

            {/* Express Match Gozem-Style */}
            <div
              onClick={() => {
                if (!user) {
                  navigate('/login');
                } else {
                  setOpenExpressMatch(true);
                  setExpressStep('select');
                }
              }}
              style={{
                background: 'linear-gradient(135deg, rgba(249, 115, 22, 0.15) 0%, rgba(13, 21, 39, 0.4) 100%)',
                border: '1px solid rgba(249, 115, 22, 0.25)',
                borderRadius: 18,
                padding: 14,
                cursor: 'pointer',
                transition: 'all 0.2s',
                display: 'flex',
                flexDirection: 'column',
                gap: 10
              }}
              onMouseEnter={(e) => e.currentTarget.style.transform = 'translateY(-2px)'}
              onMouseLeave={(e) => e.currentTarget.style.transform = 'translateY(0)'}
            >
              <div style={{
                width: 38, height: 38, borderRadius: 12,
                background: 'linear-gradient(135deg, #f97316, #ea580c)',
                color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '1.2rem', boxShadow: '0 4px 10px rgba(249, 115, 22, 0.3)'
              }}>
                <i className="bi bi-lightning-fill" />
              </div>
              <div>
                <strong style={{ display: 'block', fontSize: '0.85rem', fontWeight: 800, color: 'var(--mb-text-main)' }}>Express Match</strong>
                <span style={{ fontSize: '0.72rem', color: 'var(--mb-text-muted)' }}>Dépannage Gozem en 1 clic</span>
              </div>
            </div>


            {/* Estimateur IA */}
            <div
              onClick={() => {
                if (!user) {
                  navigate('/login');
                } else {
                  window.dispatchEvent(new CustomEvent('open_chatbot_query', { detail: { query: 'Je souhaite estimer le coût moyen de travaux à Lomé' } }));
                }
              }}
              style={{
                background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.15) 0%, rgba(13, 21, 39, 0.4) 100%)',
                border: '1px solid rgba(16, 185, 129, 0.25)',
                borderRadius: 18,
                padding: 14,
                cursor: 'pointer',
                transition: 'all 0.2s',
                display: 'flex',
                flexDirection: 'column',
                gap: 10
              }}
              onMouseEnter={(e) => e.currentTarget.style.transform = 'translateY(-2px)'}
              onMouseLeave={(e) => e.currentTarget.style.transform = 'translateY(0)'}
            >
              <div style={{
                width: 38, height: 38, borderRadius: 12,
                background: 'linear-gradient(135deg, #10b981, #047857)',
                color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '1.2rem', boxShadow: '0 4px 10px rgba(16, 185, 129, 0.3)'
              }}>
                <i className="bi bi-calculator-fill" />
              </div>
              <div>
                <strong style={{ display: 'block', fontSize: '0.85rem', fontWeight: 800, color: 'var(--mb-text-main)' }}>Estimateur Budget</strong>
                <span style={{ fontSize: '0.72rem', color: 'var(--mb-text-muted)' }}>Tarifs moyens à Lomé</span>
              </div>
            </div>

            {/* Carte Ateliers */}
            <div
              onClick={() => navigate('/ateliers')}
              style={{
                background: 'linear-gradient(135deg, rgba(168, 85, 247, 0.15) 0%, rgba(13, 21, 39, 0.4) 100%)',
                border: '1px solid rgba(168, 85, 247, 0.25)',
                borderRadius: 18,
                padding: 14,
                cursor: 'pointer',
                transition: 'all 0.2s',
                display: 'flex',
                flexDirection: 'column',
                gap: 10
              }}
              onMouseEnter={(e) => e.currentTarget.style.transform = 'translateY(-2px)'}
              onMouseLeave={(e) => e.currentTarget.style.transform = 'translateY(0)'}
            >
              <div style={{
                width: 38, height: 38, borderRadius: 12,
                background: 'linear-gradient(135deg, #a855f7, #7e22ce)',
                color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '1.2rem', boxShadow: '0 4px 10px rgba(16, 185, 129, 0.3)'
              }}>
                <i className="bi bi-geo-alt-fill" />
              </div>
              <div>
                <strong style={{ display: 'block', fontSize: '0.85rem', fontWeight: 800, color: 'var(--mb-text-main)' }}>Carte Ateliers</strong>
                <span style={{ fontSize: '0.72rem', color: 'var(--mb-text-muted)' }}>Trouvez autour de vous</span>
              </div>
            </div>
          </div>
        </div>

        {/* Secteurs / Categories Section */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '14px 0 12px' }}>
          <h2 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.15rem', fontWeight: 800, color: 'var(--mb-text-main)' }}>
            Secteurs de services
          </h2>
          <button
            onClick={() => navigate('/secteurs')}
            style={{ background: 'none', border: 'none', color: '#38bdf8', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer' }}
          >
            Voir tout
          </button>
        </div>

        {/* Categories Paginated Grid (3×2) */}
        {loading ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 20 }}>
            {[1,2,3,4,5,6].map(i => (
              <div key={i} style={{ background: 'var(--mb-card)', borderRadius: 16, height: 76, opacity: 0.5 }} />
            ))}
          </div>
        ) : (() => {
          const listCategories = Array.isArray(categories) ? categories : [];
          const totalPages = Math.ceil(listCategories.length / CAT_PER_PAGE);
          const pageCategories = listCategories.slice(catPage * CAT_PER_PAGE, (catPage + 1) * CAT_PER_PAGE);
          return (
            <div style={{ marginBottom: 20 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
                {pageCategories.map((cat, idx) => {
                  const color = CAT_COLORS[(catPage * CAT_PER_PAGE + idx) % CAT_COLORS.length];
                  return (
                    <div
                      key={cat.id}
                      onClick={() => navigate(`/services?cat=${cat.id}`)}
                      style={{
                        background: 'var(--mb-card)',
                        border: `1px solid ${color}22`,
                        borderRadius: 16,
                        padding: '12px 8px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 7,
                        cursor: 'pointer',
                        transition: 'transform 0.15s, box-shadow 0.15s',
                        textAlign: 'center'
                      }}
                    >
                      <div style={{
                        width: 34,
                        height: 34,
                        borderRadius: 10,
                        background: `${color}18`,
                        color: color,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '1.1rem'
                      }}>
                        <i className={`bi ${cat.icone || 'bi-briefcase'}`} />
                      </div>
                      <span style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 700, fontSize: '0.72rem', color: 'var(--mb-text-main)', lineHeight: 1.2 }}>
                        {cat.nom}
                      </span>
                    </div>
                  );
                })}
              </div>
              {/* Page dots */}
              {totalPages > 1 && (
                <div style={{ display: 'flex', justifyContent: 'center', gap: 7, marginTop: 14 }}>
                  {Array.from({ length: totalPages }).map((_, i) => (
                    <button
                      key={i}
                      onClick={() => setCatPage(i)}
                      style={{
                        width: catPage === i ? 20 : 7,
                        height: 7,
                        borderRadius: 4,
                        background: catPage === i ? '#10b981' : 'rgba(255,255,255,0.2)',
                        border: 'none',
                        cursor: 'pointer',
                        padding: 0,
                        transition: 'all 0.3s ease'
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })()}

        {/* 📳 Shake & Match Innovative Widget */}
        <div style={{
          background: 'linear-gradient(135deg, #1e1b4b 0%, #311042 100%)',
          borderRadius: 20,
          padding: '16px 20px',
          marginBottom: 20,
          border: '1.5px solid rgba(168, 85, 247, 0.25)',
          boxShadow: '0 8px 32px rgba(168, 85, 247, 0.15)',
          position: 'relative',
          overflow: 'hidden'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{
              width: 50,
              height: 50,
              borderRadius: 14,
              background: 'rgba(168, 85, 247, 0.18)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.6rem',
              animation: 'shakeWobble 2s infinite'
            }}>
              📳
            </div>
            <div style={{ flexGrow: 1, textAlign: 'left' }}>
              <h3 style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: '0.95rem', color: '#f5f3ff', margin: '0 0 4px' }}>
                Secouez pour matcher !
              </h3>
              <p style={{ color: '#c084fc', fontSize: '0.75rem', margin: 0, fontWeight: 500 }}>
                Filtrez par catégorie puis secouez votre mobile ou cliquez pour matcher !
              </p>
            </div>
          </div>

          {/* Category Dropdown Selector */}
          <div style={{ position: 'relative', marginTop: 14, marginBottom: 4 }}>
            <select
              value={shakeCategory}
              onChange={(e) => setShakeCategory(e.target.value)}
              style={{
                width: '100%',
                padding: '12px 16px',
                background: '#130d22',
                border: '1.5px solid rgba(168, 85, 247, 0.4)',
                borderRadius: 14,
                color: 'white',
                fontSize: '0.85rem',
                fontWeight: 700,
                outline: 'none',
                cursor: 'pointer',
                appearance: 'none',
                WebkitAppearance: 'none',
                backgroundImage: `url("data:image/svg+xml;utf8,<svg fill='white' height='24' viewBox='0 0 24 24' width='24' xmlns='http://www.w3.org/2000/svg'><path d='M7 10l5 5 5-5z'/><path d='M0 0h24v24H0z' fill='none'/></svg>")`,
                backgroundRepeat: 'no-repeat',
                backgroundPosition: 'right 16px center',
                backgroundSize: '20px',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.25)',
                fontFamily: 'inherit',
                transition: 'all 0.2s'
              }}
            >
              <option value="all" style={{ background: '#1c1236', color: 'white' }}>🎲 Toutes les catégories</option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.id} style={{ background: '#1c1236', color: 'white' }}>
                  {getCategoryEmoji(cat.icone)} {cat.nom}
                </option>
              ))}
            </select>
          </div>
          <button
            onClick={triggerShakeMatch}
            style={{
              width: '100%',
              marginTop: 14,
              background: 'linear-gradient(90deg, #a855f7 0%, #ec4899 100%)',
              color: 'white',
              border: 'none',
              borderRadius: 12,
              padding: '10px 14px',
              fontFamily: 'Outfit, sans-serif',
              fontWeight: 800,
              fontSize: '0.85rem',
              cursor: 'pointer',
              boxShadow: '0 4px 14px rgba(236, 72, 153, 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              transition: 'transform 0.2s'
            }}
          >
            Lancer le Shake Matcher 🎲
          </button>
        </div>

        {/* Recommended Services Section */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '14px 0 12px' }}>
          <h2 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.15rem', fontWeight: 800, color: 'var(--mb-text-main)' }}>
            Sélection de prestataires
          </h2>
          <button
            onClick={() => navigate('/services')}
            style={{ background: 'none', border: 'none', color: '#38bdf8', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer' }}
          >
            Explorer
          </button>
        </div>

        {/* Services List Vertical cards */}
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[1, 2].map(i => (
              <div key={i} style={{ background: 'var(--mb-card)', borderRadius: 16, height: 100, opacity: 0.5 }} />
            ))}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {sortedServices.slice(0, 5).map((svc) => {
              const isPres = svc.prestataire?.type_abonnement === 'prestige';
              const isPro = svc.prestataire?.type_abonnement === 'pro';
              const isPremium = isPres || isPro;
              return (
                <div
                  key={svc.id}
                  onClick={() => navigate(`/services/${svc.id}`)}
                  style={{
                    background: isPremium ? 'linear-gradient(145deg, var(--mb-input-bg), var(--mb-card))' : 'var(--mb-card)',
                    border: isPres ? '1px solid #fbbf24' : (isPro ? '1px solid #22c55e' : '1px solid var(--mb-border)'),
                    boxShadow: isPres ? '0 4px 15px rgba(251, 191, 36, 0.15)' : (isPro ? '0 4px 15px rgba(34, 197, 94, 0.1)' : 'none'),
                    borderRadius: 18,
                    padding: 14,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    cursor: 'pointer'
                  }}
                >
                  {/* Image Placeholder */}
                  <div style={{
                    width: 50,
                    height: 50,
                    borderRadius: 14,
                    background: 'linear-gradient(135deg, #0f172a, #0284c7)',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '1.3rem',
                    flexShrink: 0
                  }}>
                    <i className={`bi ${svc.categorie?.icone || 'bi-briefcase'}`} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <h4 style={{ margin: '0 0 4px', fontSize: '0.92rem', fontWeight: 800, color: 'var(--mb-text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {svc.nom}
                    </h4>
                    <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.74rem', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span>{svc.prestataire_nom || svc.prestataire?.user?.first_name || 'Artisan certifié'}</span>
                      {isPres && (
                        <span style={{ background: 'rgba(251,191,36,0.15)', color: '#fbbf24', padding: '1px 5px', borderRadius: 4, fontSize: '0.6rem', fontWeight: 800 }}>
                          <i className="bi bi-gem" style={{ marginRight: 2 }} />Prestige
                        </span>
                      )}
                      {isPro && (
                        <span style={{ background: 'rgba(34,197,94,0.15)', color: '#22c55e', padding: '1px 5px', borderRadius: 4, fontSize: '0.6rem', fontWeight: 800 }}>
                          <i className="bi bi-patch-check-fill" style={{ marginRight: 2 }} />Pro
                        </span>
                      )}
                      {svc.note_avg && (
                        <span style={{ color: '#f59e0b', display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                          <i className="bi bi-star-fill" style={{ fontSize: '0.68rem' }} /> {parseFloat(svc.note_avg).toFixed(1)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <span style={{ fontWeight: 800, color: '#38bdf8', fontSize: '0.9rem' }}>
                      {svc.tarif ? `${parseFloat(svc.tarif).toLocaleString('fr-FR')} F` : 'Sur devis'}
                    </span>
                    <i className="bi bi-chevron-right" style={{ color: '#475569', fontSize: '0.85rem', display: 'block', marginTop: 4 }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      <MobileBottomNav />

      {/* ─── SHAKE & MATCH MODAL OVERLAY ─── */}
      {shakeModal && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 100000,
          background: 'rgba(9, 5, 20, 0.85)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: 24, animation: 'popupFadeIn 0.3s ease'
        }}>
          <div style={{
            background: 'linear-gradient(145deg, #130b24 0%, #0c0817 100%)',
            border: '2px solid rgba(168, 85, 247, 0.4)',
            borderRadius: 28, width: '100%', maxWidth: 360,
            padding: '28px 24px', textAlign: 'center',
            boxShadow: '0 25px 60px rgba(168, 85, 247, 0.25)',
            position: 'relative',
            animation: 'popupZoomIn 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)'
          }}>
            <button 
              onClick={() => setShakeModal(false)}
              style={{
                position: 'absolute', top: 16, right: 16, background: 'none',
                border: 'none', color: '#94a3b8', fontSize: '1.6rem', cursor: 'pointer'
              }}
            >
              ×
            </button>

            {shakeMatching ? (
              <div>
                <div style={{
                  width: 80, height: 80, borderRadius: '50%',
                  background: 'rgba(168, 85, 247, 0.15)',
                  display: 'flex', alignItems: 'center',
                  justifyContent: 'center', margin: '0 auto 20px',
                  fontSize: '2.5rem', animation: 'spinSlot 0.15s infinite'
                }}>
                  🎲
                </div>
                <h3 style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: '1.2rem', color: '#f5f3ff', marginBottom: 8 }}>
                  Recherche en cours...
                </h3>
                <p style={{ color: '#a855f7', fontSize: '0.8rem', fontWeight: 600, margin: '0 0 20px' }}>
                  Sélection aléatoire d'un prestataire qualifié
                </p>

                <div style={{
                  background: '#1a103c', borderRadius: 20, padding: 16,
                  border: '1px solid rgba(168,85,247,0.2)', minHeight: 110,
                  display: 'flex', flexDirection: 'column', justifyContent: 'center'
                }}>
                  <strong style={{ color: '#fff', fontSize: '1.05rem' }}>
                    {services[slotIndex]?.nom}
                  </strong>
                  <span style={{ color: '#a855f7', fontSize: '0.8rem', marginTop: 4 }}>
                    {services[slotIndex]?.categorie?.nom || 'Service local'}
                  </span>
                </div>
              </div>
            ) : matchedService && (
              <div>
                <div style={{
                  width: 70, height: 70, borderRadius: '50%',
                  background: '#d1fae5', color: '#10b981',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  margin: '0 auto 16px', fontSize: '2.2rem',
                  boxShadow: '0 0 20px rgba(16, 185, 129, 0.3)'
                }}>
                  🎉
                </div>
                <h3 style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: '1.35rem', color: '#f5f3ff', marginBottom: 4 }}>
                  Match Trouvé !
                </h3>
                <p style={{ color: '#c084fc', fontSize: '0.82rem', marginBottom: 20 }}>
                  Voici l'artisan sélectionné pour vous :
                </p>

                <div style={{
                  background: '#1c1236', borderRadius: 20, padding: 20,
                  border: '1.5px solid rgba(16,185,129,0.3)', marginBottom: 24,
                  textAlign: 'left'
                }}>
                  <strong style={{ color: '#fff', fontSize: '1.15rem', display: 'block', marginBottom: 6 }}>
                    {matchedService.nom}
                  </strong>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span style={{ color: '#10b981', fontSize: '0.82rem', fontWeight: 700, background: 'rgba(16,185,129,0.1)', padding: '2px 8px', borderRadius: 8 }}>
                      {matchedService.categorie?.nom || 'Prestataire'}
                    </span>
                    <span style={{ color: '#a855f7', fontSize: '0.82rem', fontWeight: 800, background: 'rgba(168,85,247,0.1)', padding: '2px 8px', borderRadius: 8, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      ⚡ {matchedService.matchScore || 96}% Adéquation
                    </span>
                  </div>
                  
                  <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{
                      width: 36, height: 36, borderRadius: '50%',
                      background: '#10b981', color: 'white', fontWeight: 700,
                      display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.85rem'
                    }}>
                      {matchedService.prestataire?.user?.username?.[0]?.toUpperCase() || 'P'}
                    </div>
                    <div>
                      <div style={{ color: '#f8fafc', fontSize: '0.85rem', fontWeight: 600 }}>
                        {matchedService.prestataire?.user?.username}
                      </div>
                      <div style={{ color: '#f59e0b', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: 3 }}>
                        <i className="bi bi-star-fill"></i>
                        {matchedService.prestataire?.note_moyenne || '4.8'} ( Lomé )
                      </div>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 12 }}>
                  <button
                    onClick={triggerShakeMatch}
                    style={{
                      flex: 1, padding: '12px', borderRadius: 14, border: '1.5px solid rgba(168, 85, 247, 0.4)',
                      background: 'transparent', color: '#c084fc', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer'
                    }}
                  >
                    Re-secouer 🔄
                  </button>
                  <button
                    onClick={() => {
                      setShakeModal(false);
                      navigate(`/services/${matchedService.id}`);
                    }}
                    style={{
                      flex: 1, padding: '12px', borderRadius: 14, border: 'none',
                      background: 'linear-gradient(90deg, #10b981 0%, #059669 100%)', color: 'white',
                      fontWeight: 800, fontSize: '0.85rem', cursor: 'pointer',
                      boxShadow: '0 4px 14px rgba(16, 185, 129, 0.3)'
                    }}
                  >
                    Voir Détails 👉
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}


      {/* Express Match Modal (Gozem-Style) */}
      {openExpressMatch && (
        <div className="express-modal-overlay">
          <div className="express-modal-container">
            {/* Close Button */}
            {['select', 'proposal', 'failure'].includes(expressStep) && (
              <button onClick={() => setOpenExpressMatch(false)} className="express-modal-close-btn">
                <i className="bi bi-x-lg" />
              </button>
            )}

            {/* Step 1: Select Category */}
            {expressStep === 'select' && (
              <>
                <div className="express-modal-header">
                  <div className="express-modal-icon">
                    <i className="bi bi-lightning-fill" />
                  </div>
                  <h3 className="express-modal-title">Express Match</h3>
                  <p className="express-modal-subtitle">Quel type de prestataire recherchez-vous en urgence ?</p>
                </div>

                <div className="express-modal-grid">
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => handleLaunchExpressMatch(cat.id)}
                      className="express-modal-cat-btn"
                    >
                      <span style={{ fontSize: '1.8rem' }}>{getCategoryEmoji(cat.icone || cat.nom)}</span>
                      <strong style={{ fontSize: '0.8rem', fontWeight: 700, textAlign: 'center' }}>{cat.nom}</strong>
                    </button>
                  ))}
                </div>
              </>
            )}

            {/* Step 2: Radar Animation */}
            {expressStep === 'radar' && (
              <div style={{ textAlign: 'center', padding: '20px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20 }}>
                <div className="express-radar-container">
                  <div className="express-radar-pulse ring-1" />
                  <div className="express-radar-pulse ring-2" />
                  <div className="express-radar-pulse ring-3" />
                  <div className="express-radar-center">
                    <i className="bi bi-geo-alt-fill" style={{ color: '#fff', fontSize: '1.6rem' }} />
                  </div>
                </div>
                <div>
                  <h4 className="express-modal-title" style={{ margin: '0 0 6px' }}>Recherche en cours...</h4>
                  <p className="express-modal-subtitle" style={{ minHeight: 40 }}>{expressLoadingText}</p>
                </div>
              </div>
            )}

            {/* Step 3: Proposal Screen */}
            {expressStep === 'proposal' && expressMatches[currentMatchIdx] && (
              <>
                <div style={{ textAlign: 'center' }}>
                  <span className="express-proposal-badge">
                    Prestataire Trouvé ! ⚡
                  </span>
                  <h3 className="express-modal-title" style={{ margin: '10px 0 2px' }}>
                    {expressMatches[currentMatchIdx].prestataire?.user?.first_name || expressMatches[currentMatchIdx].prestataire?.user?.username}
                  </h3>
                  <p className="express-modal-subtitle">
                    {expressMatches[currentMatchIdx].prestataire?.specialite}
                  </p>
                </div>

                <div className="express-proposal-details">
                  <div className="express-proposal-row">
                    <span className="express-proposal-row-label">Distance de l'atelier :</span>
                    <strong className="express-proposal-row-value" style={{ color: '#10b981' }}>
                      {parseFloat(expressMatches[currentMatchIdx].distance).toFixed(1)} km
                    </strong>
                  </div>
                  <div className="express-proposal-row">
                    <span className="express-proposal-row-label">Note moyenne :</span>
                    <strong className="express-proposal-row-value" style={{ color: '#f59e0b', display: 'flex', alignItems: 'center', gap: 4 }}>
                      <i className="bi bi-star-fill" /> {expressMatches[currentMatchIdx].prestataire?.note_moyenne || '4.8'}
                    </strong>
                  </div>
                  <div className="express-proposal-row">
                    <span className="express-proposal-row-label">Tarif estimé :</span>
                    <strong className="express-proposal-row-value">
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
                        background: 'transparent', color: 'var(--mb-text-muted)', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer'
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
                <div className="express-waiting-spinner">
                  <div className="express-waiting-spinner-ring" />
                  <span className="express-waiting-countdown">{expressCountdown}s</span>
                </div>
                <div>
                  <h4 className="express-modal-title" style={{ margin: '0 0 6px' }}>
                    Attente de confirmation...
                  </h4>
                  <p className="express-modal-subtitle">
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
                  <h3 className="express-modal-title" style={{ color: '#10b981', margin: '0 0 6px' }}>Réservation Confirmée !</h3>
                  <p className="express-modal-subtitle">
                    Le prestataire a accepté votre demande express. Discutez dès maintenant avec lui via le chat interne pour organiser sa venue.
                  </p>
                </div>
                <button
                  onClick={() => {
                    setOpenExpressMatch(false);
                    navigate(`/chat?reservation=${expressBookingId}`);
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
                  <h3 className="express-modal-title" style={{ color: '#ef4444', margin: '0 0 6px' }}>Recherche infructueuse</h3>
                  <p className="express-modal-subtitle">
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


