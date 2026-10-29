import { useEffect, useState, useMemo, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import '../../styles/services.css';
import '../../styles/home.css';

// Fonds des vignettes sans photo
const PLACEHOLDER_TINTS = ['var(--accent-soft)', 'var(--accent-2-soft)', 'var(--surface-3)', 'var(--warning-soft)', 'var(--success-soft)', 'var(--surface-2)'];

const STEPS = [
  { n: '01', icon: 'search', color: 'var(--accent)', bg: 'var(--accent-soft)', title: 'Recherchez', desc: "Parcourez notre catalogue ou localisez un atelier près de chez vous en quelques secondes." },
  { n: '02', icon: 'calendar-check', color: 'var(--accent)', bg: 'var(--accent-soft)', title: 'Réservez', desc: "Choisissez le créneau de votre choix, échangez en direct et validez la commande." },
  { n: '03', icon: 'credit-card', color: 'var(--accent)', bg: 'var(--accent-soft)', title: 'Payez & Profitez', desc: "Payez en toute sécurité via T-money ou Flooz. Laissez une note après le service." },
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
      (s.prestataire.type_abonnement === 'pro' || s.prestataire.type_abonnement === 'entreprise')
    );
  }, [allServices]);

  const recommendedServices = useMemo(() => {
    const pro = allServices.filter(s => 
      s.prestataire && 
      (s.prestataire.type_abonnement === 'pro' || s.prestataire.type_abonnement === 'entreprise')
    );
    const standard = allServices.filter(s => 
      !s.prestataire || 
      (s.prestataire.type_abonnement !== 'pro' && s.prestataire.type_abonnement !== 'entreprise')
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

  const openExpress = () => {
    if (!user) {
      navigate('/login');
    } else {
      setOpenExpressMatch(true);
      setExpressStep('select');
    }
  };

  const current = testimonials[activeTestimonial];

  return (
    <div className="hm">
      {/* ── Ouverture ── */}
      <section className="hm-hero">
        <div className="hm-wrap hm-hero-grid">
          <div className="hm-hero-copy">
            <p className="hm-kicker"><span className="hm-dot" /> Lomé · Kara · Kpalimé</p>
            <h1 className="hm-title">
              Le bon artisan,<br />
              <span className="hm-title-accent">près de chez vous.</span>
            </h1>
            <p className="hm-lede">
              Plombiers, électriciens, coiffeuses, jardiniers : des prestataires vérifiés,
              des tarifs annoncés à l'avance et un paiement T-Money ou Flooz.
            </p>

            <div className="hm-actions">
              <Link to="/services" className="hm-btn hm-btn-primary">
                <i className="bi bi-search" /> Voir les services
              </Link>
              <button onClick={openExpress} className="hm-btn hm-btn-ghost">
                <i className="bi bi-lightning-charge" /> Trouver vite
              </button>
            </div>
            <div className="hm-actions-sub">
              <Link to="/ateliers" className="hm-textlink"><i className="bi bi-map" /> Explorer la carte</Link>
              <a
                href={`${process.env.REACT_APP_API_URL || 'https://apk-back.onrender.com'}/api/download-apk/`}
                target="_blank"
                rel="noopener noreferrer"
                className="hm-textlink"
              >
                <i className="bi bi-android2" /> Télécharger l'APK
              </a>
            </div>

            <dl className="hm-stats">
              {[['500+', 'artisans vérifiés'], ['2 000+', 'prestations réalisées'], ['98 %', 'clients satisfaits']].map(([n, l]) => (
                <div key={l}>
                  <dt>{n}</dt>
                  <dd>{l}</dd>
                </div>
              ))}
            </dl>
          </div>

          <figure className="hm-hero-visual">
            <img src="/hero_marketplace.jpg" alt="Prestataires au travail au Togo" />
            <figcaption className="hm-tag hm-tag-a">
              <i className="bi bi-star-fill" />
              <span><strong>4,9 / 5</strong> sur plus de 800 avis</span>
            </figcaption>
            <div className="hm-tag hm-tag-b">
              <i className="bi bi-shield-check" />
              <span><strong>Profils vérifiés</strong> pièce d'identité contrôlée</span>
            </div>
          </figure>
        </div>
      </section>

      {/* ── Secteurs ── */}
      {allCategories.length > 0 && (
        <section className="hm-section hm-cats">
          <div className="hm-wrap">
            <header className="hm-head">
              <div>
                <p className="hm-eyebrow">Secteurs</p>
                <h2>Par où commencer ?</h2>
              </div>
              <Link to="/services" className="hm-textlink">Tous les services <i className="bi bi-arrow-right" /></Link>
            </header>
            <div className="hm-cat-grid">
              {allCategories.slice(0, 12).map((cat) => (
                <Link key={cat.id} to={`/services?cat=${cat.id}`} className="hm-cat">
                  <i className={`bi ${cat.icone || 'bi-briefcase'}`} aria-hidden="true" />
                  <span>{cat.nom}</span>
                  <i className="bi bi-arrow-up-right hm-cat-go" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── Sélection Pro & Entreprise ── */}
      {proServices.length > 0 && (
        <section className="hm-section hm-pro">
          <div className="hm-wrap">
            <header className="hm-head">
              <div>
                <p className="hm-eyebrow">Sélection</p>
                <h2>Prestataires Pro & Entreprise</h2>
              </div>
              <p className="hm-head-note">Des comptes certifiés, avec un suivi prioritaire.</p>
            </header>
          </div>
          <div className="hm-rail" role="list">
            {proServices.map((s) => {
              const isEnt = s.prestataire?.type_abonnement === 'entreprise';
              return (
                <Link key={s.id} to={`/services/${s.id}`} className="hm-pro-card" role="listitem">
                  <div className="hm-pro-img">
                    {s.image_url ? (
                      <img src={s.image_url} alt={s.nom} />
                    ) : (
                      <i className={`bi ${s.categorie?.icone || 'bi-briefcase'}`} aria-hidden="true" />
                    )}
                    <span className={`hm-pill ${isEnt ? 'is-ent' : 'is-pro'}`}>{isEnt ? 'Entreprise' : 'Pro'}</span>
                  </div>
                  <div className="hm-pro-body">
                    <h3>{s.nom}</h3>
                    <p><i className="bi bi-person" /> {s.prestataire?.user?.first_name || s.prestataire?.user?.username}</p>
                    <div className="hm-pro-foot">
                      <span className="hm-price">
                        {s.tarif ? `${parseFloat(s.tarif).toLocaleString('fr-FR')} F` : 'Sur devis'}
                      </span>
                      <span className="hm-go">Réserver <i className="bi bi-arrow-right" /></span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* ── Services les plus demandés ── */}
      <section className="hm-section">
        <div className="hm-wrap">
          <header className="hm-head">
            <div>
              <p className="hm-eyebrow">Recommandations</p>
              <h2>Les plus demandés cette semaine</h2>
            </div>
            <Link to="/services" className="hm-btn hm-btn-outline">Voir tout le catalogue <i className="bi bi-arrow-right" /></Link>
          </header>

          {loading ? (
            <div className="home-sv-grid">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="hm-skel-card">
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
                const isPremium = abonneTier === 'pro' || abonneTier === 'entreprise';
                const tintIdx = (s.id || 0) % PLACEHOLDER_TINTS.length;
                return (
                  <div
                    key={s.id}
                    className={`sv-card ${abonneTier !== 'gratuit' ? `sv-premium-${abonneTier}` : ''}`}
                    style={{ animationDelay: `${Math.min(i, 8) * 0.045}s` }}
                  >
                    <div className="sv-card-img">
                      {s.image_url ? (
                        <img src={s.image_url} alt={s.nom} />
                      ) : (
                        <div className="sv-card-img-placeholder" style={{ background: PLACEHOLDER_TINTS[tintIdx] }}>
                          <i className={`bi ${s.categorie?.icone || 'bi-briefcase'}`} />
                        </div>
                      )}

                      {isPremium && (
                        <span className={`sv-tier-badge badge-${abonneTier}`}>
                          {abonneTier === 'entreprise' ? (
                            <><i className="bi bi-building-check" /> Entreprise</>
                          ) : (
                            <><i className="bi bi-patch-check-fill" /> Pro</>
                          )}
                        </span>
                      )}
                    </div>

                    <div className="sv-card-body">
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

      {/* ── Comment ça marche ── */}
      <section className="hm-section hm-how">
        <div className="hm-wrap">
          <header className="hm-head hm-head-stack">
            <p className="hm-eyebrow">Comment ça marche</p>
            <h2>Trois étapes, sans détour.</h2>
          </header>
          <ol className="hm-steps">
            {STEPS.map((step) => (
              <li key={step.n} className="hm-step">
                <span className="hm-step-n">{step.n}</span>
                <i className={`bi bi-${step.icon} hm-step-icon`} aria-hidden="true" />
                <h3>{step.title}</h3>
                <p>{step.desc}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ── Témoignages ── */}
      <section className="hm-section hm-quotes">
        <div className="hm-wrap hm-quote-grid">
          <header className="hm-head hm-head-stack">
            <p className="hm-eyebrow">Ils en parlent</p>
            <h2>Ce que disent clients et artisans.</h2>
            <div className="hm-quote-nav">
              <button
                aria-label="Témoignage précédent"
                onClick={() => setActiveTestimonial(prev => (prev - 1 + testimonials.length) % testimonials.length)}
              >
                <i className="bi bi-arrow-left" />
              </button>
              <span className="hm-quote-count">
                {String(activeTestimonial + 1).padStart(2, '0')} / {String(testimonials.length).padStart(2, '0')}
              </span>
              <button
                aria-label="Témoignage suivant"
                onClick={() => setActiveTestimonial(prev => (prev + 1) % testimonials.length)}
              >
                <i className="bi bi-arrow-right" />
              </button>
            </div>
          </header>

          {current && (
            <figure key={activeTestimonial} className="hm-quote">
              <div className="hm-stars" aria-label={`${current.rating} étoiles sur 5`}>
                {[...Array(5)].map((_, starIdx) => (
                  <i key={starIdx} className={`bi ${starIdx < current.rating ? 'bi-star-fill' : 'bi-star'}`} />
                ))}
              </div>
              <blockquote>« {current.text} »</blockquote>
              <figcaption>
                <span className="hm-quote-avatar">{current.avatar}</span>
                <span>
                  <strong>{current.name}</strong>
                  <small>{current.role}</small>
                </span>
              </figcaption>
              <div className="hm-dots">
                {testimonials.map((_, dotIdx) => (
                  <button
                    key={dotIdx}
                    aria-label={`Témoignage ${dotIdx + 1}`}
                    className={activeTestimonial === dotIdx ? 'is-on' : ''}
                    onClick={() => setActiveTestimonial(dotIdx)}
                  />
                ))}
              </div>
            </figure>
          )}
        </div>
      </section>

      {/* ── Questions fréquentes ── */}
      <section className="hm-section">
        <div className="hm-wrap hm-faq-grid">
          <header className="hm-head hm-head-stack">
            <p className="hm-eyebrow">Questions fréquentes</p>
            <h2>Avant de réserver.</h2>
            <p className="hm-head-note">Une autre question ? L'assistant en bas à droite répond à toute heure.</p>
          </header>
          <div className="hm-faq">
            {FAQS.map((faq, idx) => (
              <div key={idx} className={`faq-item ${openFaq === idx ? 'is-open' : ''}`}>
                <button className="faq-question" onClick={() => toggleFaq(idx)} aria-expanded={openFaq === idx}>
                  <span>{faq.q}</span>
                  <i className={`bi bi-plus-lg faq-icon ${openFaq === idx ? 'open' : ''}`} />
                </button>
                <div className={`faq-answer ${openFaq === idx ? 'open' : ''}`}>
                  {faq.a}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Appel aux prestataires ── */}
      <section className="hm-cta">
        <div className="hm-wrap hm-cta-inner">
          <div>
            <p className="hm-eyebrow">Pour les prestataires</p>
            <h2>Vous avez un métier ? Trouvez vos prochains clients ici.</h2>
            <p>Inscription gratuite. Une commission seulement quand vous êtes payé, à Lomé, Kara ou Kpalimé.</p>
          </div>
          <Link to="/inscription-prestataire" className="hm-btn hm-btn-light">
            <i className="bi bi-person-plus" /> Créer mon profil prestataire
          </Link>
        </div>
      </section>

      {/* Express Match Modal (Gozem-Style) for Web */}
      {openExpressMatch && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(var(--shade-rgb), 0.95)', zIndex: 1000,
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
          backdropFilter: 'blur(10px)'
        }}>
          <div style={{
            background: 'var(--inverse)', border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: 'var(--r-xl)', padding: 24, width: '100%', maxWidth: 420, position: 'relative',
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
                border: 2px solid var(--warning);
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
                background: var(--warning);
                border-radius: 50%;
                display: flex;
                align-items: center;
                justify-content: center;
                box-shadow: var(--shadow-md);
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
                  border: 'none', borderRadius: '50%', width: 32, height: 32, color: 'var(--ink-3)',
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
                    width: 50, height: 50, borderRadius: 'var(--r-lg)', background: 'var(--warning)',
                    color: 'var(--on-accent)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: '1.5rem', margin: '0 auto 10px', boxShadow: 'var(--shadow-md)'
                  }}>
                    <i className="bi bi-lightning-fill" />
                  </div>
                  <h3 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, color: 'var(--on-inverse)', margin: '0 0 4px' }}>Trouver vite</h3>
                  <p style={{ color: 'var(--ink-3)', fontSize: '0.8rem', margin: 0 }}>Quel type de prestataire recherchez-vous en urgence ?</p>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12, maxHeight: 300, overflowY: 'auto', paddingRight: 4 }}>
                  {allCategories.map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => handleLaunchExpressMatch(cat.id)}
                      style={{
                        background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)',
                        borderRadius: 'var(--r-lg)', padding: '14px 10px', display: 'flex', flexDirection: 'column',
                        alignItems: 'center', gap: 8, cursor: 'pointer', transition: 'all 0.2s', color: 'var(--on-inverse)'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(var(--warning-rgb), 0.1)';
                        e.currentTarget.style.borderColor = 'rgba(var(--warning-rgb), 0.3)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'rgba(255,255,255,0.03)';
                        e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)';
                      }}
                    >
                      <i className={`bi ${cat.icone || 'bi-grid'}`} style={{ fontSize: '1.6rem', color: 'var(--primary-color)' }} aria-hidden="true" />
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
                  <h3 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, color: 'var(--on-inverse)', margin: '0 0 4px' }}>Lieu d'intervention</h3>
                  <p style={{ color: 'var(--ink-3)', fontSize: '0.8rem', margin: '0 0 16px' }}>
                    Confirmez votre adresse et votre position sur la carte pour « Trouver vite ».
                  </p>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <button
                    type="button"
                    onClick={handleUseCurrentPositionExpress}
                    disabled={loadingGPS}
                    style={{
                      width: '100%', padding: '12px', borderRadius: 'var(--r-md)', border: '1px solid var(--warning)',
                      background: 'rgba(var(--warning-rgb), 0.1)', color: 'var(--warning)', fontWeight: '800',
                      fontSize: '0.85rem', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      gap: '8px', cursor: 'pointer', transition: 'all 0.2s', fontFamily: 'inherit'
                    }}
                  >
                    <i className="bi bi-cursor-fill" /> {loadingGPS ? 'Géolocalisation...' : 'Utiliser ma position actuelle'}
                  </button>

                  <div style={{ position: 'relative' }}>
                    <div id="express-map" style={{ height: 200, borderRadius: 'var(--r-md)', border: '1px solid rgba(255,255,255,0.1)', zIndex: 1 }}></div>
                    <small style={{ color: 'var(--text-muted)', fontSize: '0.72rem', display: 'block', marginTop: 6, fontWeight: 500 }}>
                      <i className="bi bi-info-circle me-1" /> Faites glisser le marqueur pour affiner votre position.
                    </small>
                  </div>

                  <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 'var(--r-md)', padding: 12 }}>
                    <label style={{ display: 'block', color: 'var(--ink-3)', fontSize: '0.72rem', fontWeight: 700, marginBottom: 4, textTransform: 'uppercase' }}>Adresse précise</label>
                    <input
                      type="text"
                      value={expressLieu}
                      onChange={e => setExpressLieu(e.target.value)}
                      placeholder="Ex: Quartier Tokoin, Lomé"
                      style={{
                        width: '100%', background: 'transparent', border: 'none', outline: 'none',
                        color: 'var(--on-inverse)', fontSize: '0.88rem', padding: 0, boxSizing: 'border-box'
                      }}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 12, marginTop: 10 }}>
                  <button
                    onClick={() => setExpressStep('select')}
                    style={{
                      flex: 1, padding: '14px', borderRadius: 'var(--r-lg)', border: '1.5px solid rgba(255,255,255,0.1)',
                      background: 'transparent', color: 'var(--ink-3)', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer'
                    }}
                  >
                    Retour
                  </button>
                  <button
                    onClick={handleStartRadarMatch}
                    disabled={loadingGPS || !expressLieu.trim() || !expressLat || !expressLon}
                    style={{
                      flex: 2, padding: '14px', borderRadius: 'var(--r-lg)', border: 'none',
                      background: (loadingGPS || !expressLieu.trim() || !expressLat || !expressLon) ? 'var(--inverse-2)' : 'var(--warning)',
                      color: (loadingGPS || !expressLieu.trim() || !expressLat || !expressLon) ? 'var(--ink-3)' : 'var(--on-accent)',
                      fontWeight: 800, fontSize: '0.85rem', cursor: (loadingGPS || !expressLieu.trim() || !expressLat || !expressLon) ? 'not-allowed' : 'pointer',
                      boxShadow: (loadingGPS || !expressLieu.trim() || !expressLat || !expressLon) ? 'none' : '0 4px 15px rgba(var(--warning-rgb), 0.3)'
                    }}
                  >
                    Rechercher 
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
                    <i className="bi bi-geo-alt-fill" style={{ color: 'var(--on-accent)', fontSize: '1.6rem' }} />
                  </div>
                </div>
                <div>
                  <h4 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, color: 'var(--on-inverse)', margin: '0 0 6px' }}>Recherche en cours...</h4>
                  <p style={{ color: 'var(--ink-3)', fontSize: '0.82rem', margin: 0, minHeight: 40 }}>{expressLoadingText}</p>
                </div>
              </div>
            )}

            {/* Step 3: Proposal Screen */}
            {expressStep === 'proposal' && expressMatches[currentMatchIdx] && (
              <>
                <div style={{ textAlign: 'center' }}>
                  <span style={{
                    background: 'rgba(var(--warning-rgb), 0.15)', color: 'var(--warning)', fontSize: '0.72rem',
                    fontWeight: 800, padding: '4px 10px', borderRadius: 'var(--r-xl)', textTransform: 'uppercase', letterSpacing: 1
                  }}>
                    Prestataire Trouvé ! 
                  </span>
                  <h3 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, color: 'var(--on-inverse)', margin: '10px 0 2px' }}>
                    {expressMatches[currentMatchIdx].prestataire?.user?.first_name || expressMatches[currentMatchIdx].prestataire?.user?.username}
                  </h3>
                  <p style={{ color: 'var(--ink-3)', fontSize: '0.8rem', margin: 0 }}>
                    {expressMatches[currentMatchIdx].prestataire?.specialite}
                  </p>
                </div>

                <div style={{
                  background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)',
                  borderRadius: 'var(--r-lg)', padding: 16, display: 'flex', flexDirection: 'column', gap: 12
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ color: 'var(--ink-3)', fontSize: '0.8rem' }}>Distance de l'atelier :</span>
                    <strong style={{ color: 'var(--success)', fontSize: '0.85rem' }}>
                      {parseFloat(expressMatches[currentMatchIdx].distance).toFixed(1)} km
                    </strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ color: 'var(--ink-3)', fontSize: '0.8rem' }}>Note moyenne :</span>
                    <strong style={{ color: 'var(--warning)', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: 4 }}>
                      <i className="bi bi-star-fill" /> {expressMatches[currentMatchIdx].prestataire?.note_moyenne || '4.8'}
                    </strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ color: 'var(--ink-3)', fontSize: '0.8rem' }}>Tarif estimé :</span>
                    <strong style={{ color: 'var(--on-inverse)', fontSize: '0.85rem' }}>
                      {expressMatches[currentMatchIdx].tarif_estimation || 'Sur devis (ou 10 000 FCFA)'}
                    </strong>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 12 }}>
                  {currentMatchIdx + 1 < expressMatches.length && (
                    <button
                      onClick={() => setCurrentMatchIdx(idx => idx + 1)}
                      style={{
                        flex: 1, padding: '14px', borderRadius: 'var(--r-lg)', border: '1.5px solid rgba(255,255,255,0.1)',
                        background: 'transparent', color: 'var(--ink-3)', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer'
                      }}
                    >
                      Suivant 
                    </button>
                  )}
                  <button
                    onClick={handleConfirmExpressMatch}
                    style={{
                      flex: 2, padding: '14px', borderRadius: 'var(--r-lg)', border: 'none',
                      background: 'var(--warning)', color: 'var(--on-accent)',
                      fontWeight: 800, fontSize: '0.85rem', cursor: 'pointer',
                      boxShadow: 'var(--shadow-md)'
                    }}
                  >
                    Accepter & Commander 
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
                    border: '4px solid rgba(var(--warning-rgb), 0.1)', borderTopColor: 'var(--warning)',
                    animation: 'spinSlot 1.5s linear infinite'
                  }} />
                  <span style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--warning)' }}>{expressCountdown}s</span>
                </div>
                <div>
                  <h4 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, color: 'var(--on-inverse)', margin: '0 0 6px' }}>
                    Attente de confirmation...
                  </h4>
                  <p style={{ color: 'var(--ink-3)', fontSize: '0.8rem', margin: 0 }}>
                    Le prestataire reçoit la demande urgente. S'il ne répond pas rapidement, nous proposerons le prestataire suivant.
                  </p>
                </div>
              </div>
            )}

            {/* Step 5: Success */}
            {expressStep === 'success' && (
              <div style={{ textAlign: 'center', padding: '10px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20 }}>
                <div style={{
                  width: 64, height: 64, borderRadius: '50%', background: 'rgba(var(--success-rgb), 0.15)',
                  color: 'var(--success)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem'
                }}>
                  <i className="bi bi-check-lg" />
                </div>
                <div>
                  <h3 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, color: 'var(--success)', margin: '0 0 6px' }}>Réservation Confirmée !</h3>
                  <p style={{ color: 'var(--ink-3)', fontSize: '0.82rem', margin: 0 }}>
                    Le prestataire a accepté votre demande express. Discutez dès maintenant avec lui via le chat interne pour organiser sa venue.
                  </p>
                </div>
                <button
                  onClick={() => {
                    setOpenExpressMatch(false);
                    navigate(`/chat/${expressBookingId}`);
                  }}
                  style={{
                    width: '100%', padding: '14px', borderRadius: 'var(--r-lg)', border: 'none',
                    background: 'var(--success)', color: 'var(--on-accent)',
                    fontWeight: 800, fontSize: '0.85rem', cursor: 'pointer',
                    boxShadow: 'var(--shadow-md)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8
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
                  width: 64, height: 64, borderRadius: '50%', background: 'rgba(var(--danger-rgb), 0.15)',
                  color: 'var(--danger)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem'
                }}>
                  <i className="bi bi-exclamation-triangle-fill" />
                </div>
                <div>
                  <h3 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, color: 'var(--danger)', margin: '0 0 6px' }}>Recherche infructueuse</h3>
                  <p style={{ color: 'var(--ink-3)', fontSize: '0.82rem', margin: 0 }}>
                    {expressError || "Nous n'avons pas pu trouver de prestataires disponibles à proximité."}
                  </p>
                </div>
                <button
                  onClick={() => setExpressStep('select')}
                  style={{
                    width: '100%', padding: '14px', borderRadius: 'var(--r-lg)', border: 'none',
                    background: 'rgba(255,255,255,0.06)', color: 'var(--on-inverse)',
                    fontWeight: 800, fontSize: '0.85rem', cursor: 'pointer'
                  }}
                >
                  Réessayer 
                </button>
              </div>
            )}

          </div>
        </div>
      )}
    </div>
  );
}
