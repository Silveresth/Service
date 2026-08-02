import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Geolocation } from '@capacitor/geolocation';
import MobileHeader from '../components/MobileHeader';
import MobileBottomNav from '../components/MobileBottomNav';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import LeafletGPSInterne from '../components/LeafletGPSInterne';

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
    if (id) l.id = id;
    l.rel = 'stylesheet';
    if (href) l.href = href;
    l.onload = () => resolve();
    l.onerror = () => reject(new Error(`Failed to load stylesheet: ${href || id}`));
    document.head.appendChild(l);
  });
}

export default function AteliersMobile() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [ateliers, setAteliers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  // Drive subscription check
  const isDriveSubscriber = user?.client_abonnement?.type_abonnement === 'drive';

  // Filters
  const [search, setSearch] = useState('');
  const [catFiltre, setCatFiltre] = useState('all');
  const [filtreVille, setFiltreVille] = useState('all');
  const [selectedAtelier, setSelectedAtelier] = useState(null);
  const [gpsAtelier, setGpsAtelier] = useState(null);
  const [geoError, setGeoError] = useState('');

  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const userMarkerRef = useRef(null);

  // Togo cities list for mobile dropdown
  const VILLES = ['all', 'Lomé', 'Kara', 'Kpalimé', 'Atakpamé', 'Sokodé', 'Tsévié', 'Dapaong'];

  useEffect(() => {
    Promise.all([
      api.get('/ateliers/'),
      api.get('/categories/'),
    ])
      .then(([aRes, cRes]) => {
        setAteliers(aRes.data || []);
        setCategories(cRes.data || []);
      })
      .catch(err => console.error('Erreur chargement ateliers:', err))
      .finally(() => setLoading(false));
  }, []);

  // Filter ateliers
  const ateliersFiltres = useMemo(() => {
    return ateliers.filter(a => {
      const query = search.toLowerCase().trim();
      const matchSearch = !query ||
        a.nom.toLowerCase().includes(query) ||
        a.adresse.toLowerCase().includes(query) ||
        (a.prestataire?.user?.first_name || '').toLowerCase().includes(query) ||
        (a.prestataire?.user?.last_name || '').toLowerCase().includes(query) ||
        (a.prestataire?.specialite || '').toLowerCase().includes(query);

      const matchCat = catFiltre === 'all' ||
        (a.prestataire?.specialite && a.prestataire.specialite.toLowerCase() === catFiltre.toLowerCase()) ||
        (a.prestataire?.user?.username && a.prestataire.user.username.toLowerCase().includes(catFiltre.toLowerCase()));

      const matchCity = filtreVille === 'all' ||
        a.adresse?.toLowerCase().includes(filtreVille.toLowerCase()) ||
        a.nom?.toLowerCase().includes(filtreVille.toLowerCase());

      return matchSearch && matchCat && matchCity;
    });
  }, [ateliers, search, catFiltre, filtreVille]);

  // Init Leaflet map
  useEffect(() => {
    let mapInstance = null;
    const initMap = async () => {
      try {
        await ensureStyle('https://unpkg.com/leaflet@1.9.4/dist/leaflet.css', 'leaflet-css');
        await ensureScript('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js', 'leaflet-js');
        if (!window.L) return;

        const container = document.getElementById('ateliers-map-container');
        if (!container) return;

        // Lomé, Togo
        const defaultCenter = [6.125580, 1.232456];
        mapInstance = window.L.map('ateliers-map-container', {
          zoomControl: false
        }).setView(defaultCenter, 8);

        window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap'
        }).addTo(mapInstance);

        window.L.control.zoom({ position: 'bottomright' }).addTo(mapInstance);

        mapRef.current = mapInstance;
      } catch (err) {
        console.error('Error loading Leaflet map:', err);
      }
    };
    initMap();

    return () => {
      if (mapInstance) mapInstance.remove();
    };
  }, []);

  // Update map markers
  useEffect(() => {
    if (!mapRef.current || !window.L) return;

    // Clear old markers
    markersRef.current.forEach(m => m.remove());
    markersRef.current = [];

    const bounds = [];
    ateliersFiltres.forEach(a => {
      if (!a.latitude || !a.longitude) return;
      const lat = parseFloat(a.latitude);
      const lng = parseFloat(a.longitude);
      if (isNaN(lat) || isNaN(lng)) return;

      const customIcon = window.L.divIcon({
        className: 'custom-div-icon',
        html: `<div style="background-color: #10b981; width: 32px; height: 32px; border-radius: 50%; border: 2.5px solid #fff; box-shadow: 0 4px 10px rgba(0,0,0,0.35); display: flex; align-items: center; justify-content: center; color: white;"><i class="bi bi-shop" style="font-size: 0.95rem;"></i></div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 32],
        popupAnchor: [0, -32]
      });

      const marker = window.L.marker([lat, lng], { icon: customIcon })
        .addTo(mapRef.current)
        .bindPopup(`
          <div style="color: #0f172a; font-family: system-ui; font-size: 0.82rem; padding: 2px;">
            <b style="font-size: 0.9rem; color: #0284c7; display: block; margin-bottom: 2px;">${a.nom}</b>
            <span style="color: #475569; display: block; margin-bottom: 4px;">${a.adresse}</span>
            <span style="color: #94a3b8; font-size: 0.72rem; display: block;">Tél : ${a.telephone || '—'}</span>
          </div>
        `);

      marker.on('click', () => {
        setSelectedAtelier(a);
        mapRef.current.setView([lat, lng], 14);
      });

      markersRef.current.push(marker);
      bounds.push([lat, lng]);
    });

    if (bounds.length > 0 && mapRef.current) {
      mapRef.current.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
    }
  }, [ateliersFiltres]);

  const handleLocateMe = async () => {
    try {
      const coordinates = await Geolocation.getCurrentPosition();
      const lat = coordinates.coords.latitude;
      const lng = coordinates.coords.longitude;
      if (mapRef.current && window.L) {
        mapRef.current.setView([lat, lng], 14);
        if (userMarkerRef.current) userMarkerRef.current.remove();

        userMarkerRef.current = window.L.circleMarker([lat, lng], {
          radius: 8,
          fillColor: '#38bdf8',
          color: '#fff',
          weight: 2,
          opacity: 1,
          fillOpacity: 0.8
        }).addTo(mapRef.current).bindPopup('Votre position').openPopup();
      }
    } catch (err) {
      setGeoError('Impossible de vous géolocaliser : ' + err.message);
      setTimeout(() => setGeoError(''), 4000);
    }
  };

  const selectCardAtelier = (a) => {
    setSelectedAtelier(a);
    if (a.latitude && a.longitude && mapRef.current) {
      mapRef.current.setView([parseFloat(a.latitude), parseFloat(a.longitude)], 15);
      const marker = markersRef.current.find(m => {
        const pos = m.getLatLng();
        return Math.abs(pos.lat - parseFloat(a.latitude)) < 0.0001 && Math.abs(pos.lng - parseFloat(a.longitude)) < 0.0001;
      });
      if (marker) marker.openPopup();
    }
  };

  // Paywall: redirect non-Drive users
  if (!isDriveSubscriber) {
    return (
      <>
        <MobileHeader title="Carte des Ateliers" />
        <main className="mb-page animate-fadeIn" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', gap: 0 }}>
          <div style={{
            width: '100%', maxWidth: 340, margin: '0 auto',
            background: 'var(--mb-card)', borderRadius: 24,
            padding: '32px 24px', border: '1px solid var(--mb-border)',
            boxShadow: '0 20px 60px rgba(0,0,0,0.3)'
          }}>
            {/* Lock icon with gradient background */}
            <div style={{
              width: 80, height: 80, borderRadius: 24, margin: '0 auto 20px',
              background: 'linear-gradient(135deg, rgba(16,185,129,0.15) 0%, rgba(2,132,199,0.15) 100%)',
              border: '2px solid rgba(16,185,129,0.3)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2.2rem'
            }}>
              🔒
            </div>

            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              background: 'linear-gradient(135deg, rgba(16,185,129,0.15), rgba(2,132,199,0.15))',
              border: '1px solid rgba(16,185,129,0.3)', borderRadius: 20,
              padding: '4px 14px', marginBottom: 16, fontSize: '0.72rem', fontWeight: 800,
              color: 'var(--mb-primary)', textTransform: 'uppercase', letterSpacing: '0.05em'
            }}>
              <i className="bi bi-stars" /> Fonctionnalité Pack Drive
            </div>

            <h2 style={{ fontFamily: 'Outfit', fontSize: '1.35rem', fontWeight: 900, color: 'var(--mb-text-main)', margin: '0 0 10px' }}>
              Carte des Ateliers
            </h2>
            <p style={{ color: 'var(--mb-text-muted)', fontSize: '0.85rem', lineHeight: 1.6, margin: '0 0 22px' }}>
              Accédez à la carte interactive de tous les ateliers avec localisation GPS en temps réel, réservée aux abonnés Pack Drive.
            </p>

            {/* Benefits */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 24, textAlign: 'left' }}>
              {[
                { icon: 'bi-map-fill', text: 'Carte interactive de tous les ateliers du Togo', color: '#10b981' },
                { icon: 'bi-geo-alt-fill', text: 'Géolocalisation GPS de votre position en temps réel', color: '#38bdf8' },
                { icon: 'bi-lightning-charge-fill', text: 'Réservations illimitées (vs 2/jour en gratuit)', color: '#f59e0b' },
                { icon: 'bi-shield-check-fill', text: 'Artisans certifiés prioritaires', color: '#a855f7' },
              ].map((item, i) => (
                <div key={i} style={{
                  display: 'flex', alignItems: 'center', gap: 12,
                  background: 'var(--mb-bg)', borderRadius: 12, padding: '10px 12px',
                  border: '1px solid var(--mb-border)'
                }}>
                  <i className={`bi ${item.icon}`} style={{ color: item.color, fontSize: '1.1rem', flexShrink: 0 }} />
                  <span style={{ color: 'var(--mb-text-muted)', fontSize: '0.8rem', fontWeight: 600 }}>{item.text}</span>
                </div>
              ))}
            </div>

            <button
              onClick={() => navigate('/client/abonnement')}
              className="mb-btn mb-btn-primary"
              style={{ width: '100%', borderRadius: 14, marginBottom: 10, fontSize: '0.92rem', padding: '14px' }}
            >
              <i className="bi bi-stars" style={{ marginRight: 6 }} />
              Voir les offres Pack Drive
            </button>
            <button
              onClick={() => navigate(-1)}
              className="mb-btn mb-btn-secondary"
              style={{ width: '100%', borderRadius: 14, fontSize: '0.88rem' }}
            >
              Retour
            </button>
          </div>
        </main>
        <MobileBottomNav />
      </>
    );
  }

  return (
    <>
      <MobileHeader title="Carte des Ateliers" />

      <main className="mb-page animate-fadeIn" style={{ paddingBottom: 90, display: 'flex', flexDirection: 'column', gap: 12 }}>

        {/* Geo Error Toast */}
        {geoError && (
          <div style={{
            position: 'fixed', top: 70, left: '50%', transform: 'translateX(-50%)',
            zIndex: 9999, background: 'rgba(239,68,68,0.95)', color: '#fff',
            padding: '10px 20px', borderRadius: 14, fontSize: '0.82rem', fontWeight: 700,
            boxShadow: '0 4px 16px rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', gap: 8,
            animation: 'mbSlideDown 0.3s ease', maxWidth: 340, textAlign: 'center',
            backdropFilter: 'blur(8px)'
          }}>
            <i className="bi bi-exclamation-triangle-fill" />
            {geoError}
          </div>
        )}

        {/* Filters Row */}
        <div style={{ display: 'flex', gap: 10 }}>
          {/* Search box */}
          <div className="mb-search-box" style={{ flex: 2, marginBottom: 0, position: 'relative' }}>
            <i className="bi bi-search mb-search-icon" />
            <input
              type="text"
              className="mb-search-input"
              placeholder="Nom, prestataire, spécialité..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#64748b', cursor: 'pointer' }}
              >
                <i className="bi bi-x-lg" />
              </button>
            )}
          </div>
          {/* City Selector */}
          <select
            value={filtreVille}
            onChange={e => setFiltreVille(e.target.value)}
            style={{
              flex: 1,
              padding: '0 12px',
              background: 'var(--mb-card)',
              border: '1px solid var(--mb-border)',
              borderRadius: 14,
              color: 'var(--mb-text-main)',
              fontSize: '0.85rem',
              outline: 'none'
            }}
          >
            {VILLES.map(v => (
              <option key={v} value={v}>{v === 'all' ? 'Toutes villes' : v}</option>
            ))}
          </select>
        </div>

        {/* Categories Horizontal scroll */}
        <div className="mb-chips-row" style={{ margin: '4px 0 8px' }}>
          <div className={`mb-chip ${catFiltre === 'all' ? 'active' : ''}`} onClick={() => setCatFiltre('all')}>
            Tous
          </div>
          {categories.map(cat => (
            <div
              key={cat.id}
              className={`mb-chip ${catFiltre.toLowerCase() === cat.nom.toLowerCase() ? 'active' : ''}`}
              onClick={() => setCatFiltre(catFiltre.toLowerCase() === cat.nom.toLowerCase() ? 'all' : cat.nom)}
            >
              <i className={`bi ${cat.icone || 'bi-tag'}`} style={{ marginRight: 4 }} />
              {cat.nom}
            </div>
          ))}
        </div>

        {/* Leaflet Map container */}
        <div style={{ position: 'relative', width: '100%', height: 260, borderRadius: 20, overflow: 'hidden', border: '1px solid var(--mb-border)', boxShadow: '0 8px 24px rgba(0,0,0,0.3)' }}>
          <div id="ateliers-map-container" style={{ width: '100%', height: '100%', zIndex: 1 }} />
          
          {/* Map floating controls */}
          <button
            onClick={handleLocateMe}
            style={{
              position: 'absolute',
              top: 14, right: 14,
              width: 42, height: 42,
              borderRadius: 12,
              background: 'var(--mb-card)',
              border: '1px solid var(--mb-border)',
              color: '#38bdf8',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '1.2rem',
              boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
              cursor: 'pointer',
              zIndex: 10
            }}
            title="Ma position"
          >
            <i className="bi bi-crosshair" />
          </button>
        </div>

        {/* Bottom results list */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1rem', color: 'var(--mb-text-main)' }}>
              Ateliers trouvés ({ateliersFiltres.length})
            </span>
            {(search || catFiltre !== 'all' || filtreVille !== 'all') && (
              <button
                onClick={() => { setSearch(''); setCatFiltre('all'); setFiltreVille('all'); }}
                style={{ background: 'none', border: 'none', color: '#f87171', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer' }}
              >
                Réinitialiser
              </button>
            )}
          </div>

          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '30px 0' }}>
              <div style={{ width: 32, height: 32, borderRadius: '50%', border: '3px solid #1e293b', borderTopColor: '#10b981', animation: 'spin .8s linear infinite' }} />
            </div>
          ) : ateliersFiltres.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 10px', background: 'var(--mb-card)', borderRadius: 20, border: '1px solid var(--mb-border)' }}>
              <div style={{ fontSize: '2.2rem', marginBottom: 8 }}>📍</div>
              <p style={{ color: 'var(--mb-text-muted)', fontSize: '0.85rem' }}>Aucun atelier ne correspond à votre recherche.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {ateliersFiltres.map(a => {
                const isSelected = selectedAtelier?.id === a.id;
                return (
                  <div
                    key={a.id}
                    onClick={() => selectCardAtelier(a)}
                    className="mb-card"
                    style={{
                      background: isSelected ? 'rgba(16, 185, 129, 0.05)' : 'var(--mb-card)',
                      borderColor: isSelected ? 'var(--mb-primary)' : 'var(--mb-border)',
                      marginBottom: 0,
                      padding: 16,
                      cursor: 'pointer'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
                      <div>
                        <h4 style={{ margin: 0, fontFamily: 'Outfit', fontSize: '1rem', fontWeight: 800, color: 'var(--mb-text-main)' }}>
                          {a.nom}
                        </h4>
                        <span style={{ fontSize: '0.75rem', color: 'var(--mb-primary)', fontWeight: 700 }}>
                          {a.prestataire?.specialite || 'Prestataire'} {a.prestataire?.user?.first_name ? `• ${a.prestataire.user.first_name}` : ''}
                        </span>
                      </div>
                      {a.prestataire?.type_abonnement && a.prestataire.type_abonnement !== 'gratuit' && (
                        <span style={{
                          background: a.prestataire.type_abonnement === 'prestige' ? 'rgba(251,191,36,0.15)' : 'rgba(16,185,129,0.15)',
                          color: a.prestataire.type_abonnement === 'prestige' ? '#fbbf24' : '#10b981',
                          padding: '2px 6px', borderRadius: 6, fontSize: '0.62rem', fontWeight: 800, textTransform: 'uppercase'
                        }}>
                          {a.prestataire.type_abonnement}
                        </span>
                      )}
                    </div>

                    <p style={{ fontSize: '0.8rem', color: 'var(--mb-text-muted)', lineHeight: 1.4, margin: '6px 0 10px' }}>
                      <i className="bi bi-geo-alt-fill" style={{ color: '#ef4444', marginRight: 4 }} />
                      {a.adresse}
                    </p>

                    {isSelected && (
                      <div style={{
                        display: 'flex', gap: 8, marginTop: 12, borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: 12,
                        animation: 'mbFadeIn 0.2s ease-out'
                      }}>
                        <button
                          onClick={(e) => { e.stopPropagation(); setGpsAtelier(a); }}
                          className="mb-btn mb-btn-primary"
                          style={{ flex: 1.2, padding: '10px', fontSize: '0.78rem', borderRadius: 10, background: 'linear-gradient(135deg,#0284c7,#0369a1)', border: 'none' }}
                        >
                          <i className="bi bi-compass-fill" /> GPS (Y aller)
                        </button>
                        {a.telephone && (
                          <a
                            href={`tel:${a.telephone}`}
                            onClick={(e) => e.stopPropagation()}
                            className="mb-btn mb-btn-secondary"
                            style={{ flex: 0.8, padding: '10px', fontSize: '0.78rem', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                          >
                            <i className="bi bi-telephone-fill" style={{ marginRight: 4 }} /> Appeler
                          </a>
                        )}
                        {a.telephone && (
                          <a
                            href={`https://wa.me/228${a.telephone}`}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            style={{
                              width: 38,
                              height: 38,
                              borderRadius: 10,
                              background: '#25D366',
                              color: 'white',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '1rem',
                              textDecoration: 'none'
                            }}
                          >
                            <i className="bi bi-whatsapp" />
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

      </main>

      <MobileBottomNav />

      {gpsAtelier && (
        <LeafletGPSInterne
          atelier={gpsAtelier}
          onClose={() => setGpsAtelier(null)}
        />
      )}
    </>
  );
}
