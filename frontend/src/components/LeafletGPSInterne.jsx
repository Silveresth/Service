import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Geolocation } from '@capacitor/geolocation';

import api from '../api/axios';

const DEFAULT_CENTER = { lat: 6.125580, lng: 1.232456 };

function parseCoord(v) {
  const n = typeof v === 'string' ? parseFloat(v) : v;
  return Number.isFinite(n) ? n : null;
}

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

export default function LeafletGPSInterne({ atelier, onClose }) {
  const [leafletErr, setLeafletErr] = useState('');
  const [navStarted, setNavStarted] = useState(false);
  const [routeSummary, setRouteSummary] = useState(null);
  const [mapReady, setMapReady] = useState(false);
  const [liveLocation, setLiveLocation] = useState(() => {
    const lat = parseCoord(atelier?.start_latitude);
    const lng = parseCoord(atelier?.start_longitude);
    return lat !== null && lng !== null ? { lat, lng } : null;
  });

  const mapRef = useRef(null);
  const containerRef = useRef(null);
  const userMarkerRef = useRef(null);
  const destMarkerRef = useRef(null);
  const watchIdRef = useRef(null);

  const dest = useMemo(() => {
    const lat = parseCoord(atelier?.latitude);
    const lng = parseCoord(atelier?.longitude);
    return lat !== null && lng !== null ? { lat, lng } : null;
  }, [atelier?.latitude, atelier?.longitude]);

  const center = useMemo(() => dest || DEFAULT_CENTER, [dest]);

  // Auto-start tracking if moving person opens the map
  useEffect(() => {
    if (mapReady && atelier.is_deplacant && !navStarted) {
      startNavigation();
    }
  }, [mapReady, atelier.is_deplacant, navStarted]);

  // Effect to load MapLibre Map
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLeafletErr('');
      try {
        await ensureStyle('https://unpkg.com/maplibre-gl@4.5.0/dist/maplibre-gl.css', 'maplibre-css');
        await ensureScript('https://unpkg.com/maplibre-gl@4.5.0/dist/maplibre-gl.js', 'maplibre-js');
        if (cancelled) return;
        if (!window.maplibregl) { setLeafletErr('MapLibre GL JS introuvable.'); return; }
        if (!containerRef.current) return;
        if (!mapRef.current) {
          const map = new window.maplibregl.Map({
            container: containerRef.current,
            style: 'https://tiles.openfreemap.org/styles/liberty',
            center: [center.lng, center.lat],
            zoom: 14
          });

          // Contrôles de navigation
          map.addControl(new window.maplibregl.NavigationControl());

          // Marqueur destination stylé
          if (dest) {
            const destIcon = document.createElement('div');
            destIcon.style.width = '36px';
            destIcon.style.height = '36px';
            destIcon.style.borderRadius = '50%';
            destIcon.style.border = '3px solid white';
            destIcon.style.boxShadow = '0 4px 12px rgba(0,0,0,0.25)';
            destIcon.style.display = 'flex';
            destIcon.style.alignItems = 'center';
            destIcon.style.justifyContent = 'center';

            if (atelier.client_se_deplace) {
              // Destination is Prestataire (Atelier)
              destIcon.style.background = '#b4532a';
              destIcon.style.boxShadow = '0 4px 12px rgba(180, 83, 42,0.45)';
              destIcon.innerHTML = `<svg width="18" height="18" fill="white" viewBox="0 0 16 16"><path d="M2.97 1.35A1 1 0 0 1 3.73 1h8.54a1 1 0 0 1 .76.35l2.609 3.044A1.5 1.5 0 0 1 16 5.37v.855a2.5 2.5 0 0 1-2.5 2.5h-.05a2.5 2.5 0 0 1-2.45-2h-2a2.5 2.5 0 0 1-2.45 2h-.05A2.5 2.5 0 0 1 4 6.225v-.855a1.5 1.5 0 0 1 .378-.976L2.97 1.35zM2 7.375h.002a3.5 3.5 0 0 0 3.498 3.5h.05a3.5 3.5 0 0 0 3.447-3h.006a3.5 3.5 0 0 0 3.447 3h.05A3.5 3.5 0 0 0 16 7.375v4.25a2.375 2.375 0 0 1-2.375 2.375H2.375A2.375 2.375 0 0 1 0 11.625v-4.25h2z"/></svg>`;
            } else {
              // Destination is Client (pin / home)
              destIcon.style.background = '#9c2f22';
              destIcon.style.boxShadow = '0 4px 12px rgba(180, 35, 24,0.45)';
              destIcon.innerHTML = `<svg width="18" height="18" fill="white" viewBox="0 0 16 16"><path d="M8.354 1.146a.5.5 0 0 0-.708 0l-6 6A.5.5 0 0 0 1.5 7.5v7a.5.5 0 0 0 .5.5h4.5a.5.5 0 0 0 .5-.5v-4h2v4a.5.5 0 0 0 .5.5H14a.5.5 0 0 0 .5-.5v-7a.5.5 0 0 0-.146-.354L8.354 1.146z"/></svg>`;
            }
            destMarkerRef.current = new window.maplibregl.Marker({ element: destIcon })
              .setLngLat([dest.lng, dest.lat])
              .setPopup(new window.maplibregl.Popup({ offset: 25 }).setDOMContent((() => {
                // Texte fourni par les prestataires : inséré via textContent (jamais en HTML) → pas de XSS
                const box = document.createElement('div');
                const titre = document.createElement('strong');
                titre.style.color = '#221c15';
                titre.textContent = atelier?.nom || '';
                const adresse = document.createElement('small');
                adresse.textContent = atelier?.adresse || '';
                box.append(titre, document.createElement('br'), adresse);
                return box;
              })()))
              .addTo(map);
          }

          mapRef.current = map;
          setMapReady(true);
        }
      } catch (e) {
        console.error(e);
        if (!cancelled) setLeafletErr('Erreur de chargement de la carte MapLibre');
      }
    };
    load();
    return () => { cancelled = true; };
  }, [center.lat, center.lng, dest, atelier?.nom, atelier?.adresse, atelier?.client_se_deplace]);

  // Observer Effect: Start polling live location from server
  useEffect(() => {
    if (atelier.is_deplacant || !mapReady) return;
    
    const pollInterval = setInterval(async () => {
      try {
        const res = await api.get(`/reservations/${atelier.id}/live-location/`);
        if (res.data && res.data.latitude_live && res.data.longitude_live) {
          const lat = parseFloat(res.data.latitude_live);
          const lng = parseFloat(res.data.longitude_live);
          setLiveLocation({ lat, lng });
        }
      } catch (e) {
        console.error("Failed to poll live location:", e);
      }
    }, 3000);

    const initialFetch = async () => {
      try {
        const res = await api.get(`/reservations/${atelier.id}/live-location/`);
        if (res.data && res.data.latitude_live && res.data.longitude_live) {
          const lat = parseFloat(res.data.latitude_live);
          const lng = parseFloat(res.data.longitude_live);
          setLiveLocation({ lat, lng });
        }
      } catch (e) {
        console.error("Failed initial live location fetch:", e);
      }
    };
    initialFetch();

    return () => clearInterval(pollInterval);
  }, [atelier.is_deplacant, atelier.id, mapReady]);

  // Observer / Moving Effect: Update route line & moving marker on map when liveLocation changes
  useEffect(() => {
    if (!liveLocation || !mapRef.current) return;
    const map = mapRef.current;

    // Create or update moving marker
    if (userMarkerRef.current) {
      userMarkerRef.current.setLngLat([liveLocation.lng, liveLocation.lat]);
    } else {
      const movingIcon = document.createElement('div');
      movingIcon.style.width = '36px';
      movingIcon.style.height = '36px';
      movingIcon.style.borderRadius = '50%';
      movingIcon.style.border = '3px solid white';
      movingIcon.style.display = 'flex';
      movingIcon.style.alignItems = 'center';
      movingIcon.style.justifyContent = 'center';

      if (atelier.client_se_deplace) {
        // Client is moving -> Client icon
        movingIcon.style.background = '#b42318';
        movingIcon.style.boxShadow = '0 4px 12px rgba(180, 35, 24,0.45)';
        movingIcon.innerHTML = `<svg width="18" height="18" fill="white" viewBox="0 0 16 16"><path d="M3 14s-1 0-1-1 1-4 6-4 6 3 6 4-1 1-1 1zm5-6a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"/></svg>`;
      } else {
        // Prestataire is moving -> Motorcycle icon
        movingIcon.style.background = '#c98a1f';
        movingIcon.style.boxShadow = '0 4px 12px rgba(181, 118, 27,0.45)';
        movingIcon.innerHTML = `<svg width="18" height="18" fill="white" viewBox="0 0 16 16"><path d="M8 1a2 2 0 0 1 2 2v4H6V3a2 2 0 0 1 2-2zm3.11 3.05a2.5 2.5 0 0 0-3.61-.1L4.72 6.55a.5.5 0 0 0 .36.85h5.84a.5.5 0 0 0 .36-.85l-2.17-2.5zM5.002 9.5a1.5 1.5 0 0 1 2.92-.49L8 9.5h3v1h-3a1.5 1.5 0 1 1-2.998 0H4v-1h1.002z"/></svg>`;
      }
      userMarkerRef.current = new window.maplibregl.Marker({ element: movingIcon })
        .setLngLat([liveLocation.lng, liveLocation.lat])
        .addTo(map);
    }

    // Centrer la carte pour inclure les deux marqueurs
    const bounds = new window.maplibregl.LngLatBounds();
    bounds.extend([liveLocation.lng, liveLocation.lat]);
    if (dest) bounds.extend([dest.lng, dest.lat]);
    map.fitBounds(bounds, { padding: 50, maxZoom: 15 });

    // Fetch OSRM route from liveLocation to dest
    const updateRoute = async () => {
      try {
        const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${liveLocation.lng},${liveLocation.lat};${dest.lng},${dest.lat}?overview=full&geometries=geojson`);
        if (res.ok) {
          const data = await res.json();
          if (data.routes && data.routes[0]) {
            const route = data.routes[0];
            setRouteSummary({
              distanceKm: route.distance ? route.distance / 1000 : null,
              durationMin: route.duration ? route.duration / 60 : null,
            });

            const geojson = {
              type: 'Feature',
              properties: {},
              geometry: route.geometry
            };

            if (map.getSource('route')) {
              map.getSource('route').setData(geojson);
            } else {
              map.addSource('route', {
                type: 'geojson',
                data: geojson
              });
              map.addLayer({
                id: 'route',
                type: 'line',
                source: 'route',
                layout: {
                  'line-join': 'round',
                  'line-cap': 'round'
                },
                paint: {
                  'line-color': '#b4532a',
                  'line-width': 5,
                  'line-opacity': 0.8
                }
              });
            }
          }
        }
      } catch (e) {
        console.error("OSRM Routing error:", e);
      }
    };
    updateRoute();

  }, [liveLocation, dest, atelier.client_se_deplace]);

  const startNavigation = async () => {
    if (!dest) { setLeafletErr('Coordonnées de destination invalides.'); return; }
    if (!mapRef.current) { setLeafletErr('Carte non prête, attendez un instant.'); return; }
    setLeafletErr('');
    setNavStarted(true);

    try {
      const waitId = await Geolocation.watchPosition(
        { enableHighAccuracy: true, timeout: 15000 },
        async (pos, err) => {
          if (err) {
            console.error('GPS Watch Error:', err);
            let msg = 'Erreur GPS inconnue';
            if (err.code === 1) msg = 'Permission GPS refusée. Activez la géolocalisation.';
            else if (err.code === 2) msg = 'Position indisponible. GPS activé ?';
            else if (err.code === 3) msg = 'Délai dépassé. Placez-vous à l\'air libre.';
            setLeafletErr(msg);
            return;
          }
          if (!pos) return;

          const user = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          
          // Send live coordinates to the server
          api.post(`/reservations/${atelier.id}/update-live-location/`, {
            latitude: user.lat,
            longitude: user.lng
          }).catch(console.error);

          setLiveLocation(user);
        }
      );
      watchIdRef.current = waitId;
    } catch (e) {
      console.warn('Capacitor watchPosition failed, fallback to Web API:', e);
      if (navigator.geolocation) {
        watchIdRef.current = navigator.geolocation.watchPosition(
          async (pos) => {
            const user = { lat: pos.coords.latitude, lng: pos.coords.longitude };
            
            // Send live coordinates to the server
            api.post(`/reservations/${atelier.id}/update-live-location/`, {
              latitude: user.lat,
              longitude: user.lng
            }).catch(console.error);

            setLiveLocation(user);
          },
          (err) => { setLeafletErr(err.message); },
          { enableHighAccuracy: true, timeout: 15000 }
        );
      }
    }
  };

  const stopNavigation = () => {
    if (watchIdRef.current) {
      if (typeof watchIdRef.current === 'string') {
        Geolocation.clearWatch({ id: watchIdRef.current });
      } else {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    }
    setNavStarted(false);
    setRouteSummary(null);
    setLeafletErr('');

    if (userMarkerRef.current) {
      userMarkerRef.current.remove();
      userMarkerRef.current = null;
    }

    if (mapRef.current) {
      if (mapRef.current.getLayer('route')) {
        mapRef.current.removeLayer('route');
      }
      if (mapRef.current.getSource('route')) {
        mapRef.current.removeSource('route');
      }
      if (dest) {
        mapRef.current.setCenter([dest.lng, dest.lat]);
        mapRef.current.setZoom(14);
      }
    }
  };

  useEffect(() => {
    return () => { 
      if (watchIdRef.current) {
        if (typeof watchIdRef.current === 'string') Geolocation.clearWatch({ id: watchIdRef.current });
        else navigator.geolocation.clearWatch(watchIdRef.current);
      }
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  return (
    <div style={{
      position: 'fixed', inset: 0,
      background: 'rgba(34, 28, 21,0.75)',
      backdropFilter: 'blur(4px)',
      zIndex: 9999, display: 'flex',
      alignItems: 'center', justifyContent: 'center',
      padding: 16,
    }}>
      <div style={{
        background: 'var(--bg-secondary)',
        borderRadius: 20,
        width: 'min(96vw, 720px)',
        maxHeight: '90vh',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 24px 64px rgba(0,0,0,0.35)',
      }}>

        {/* ── Header ── */}
        <div style={{
          background: 'linear-gradient(135deg, #221c15 0%, #b4532a 100%)',
          padding: '16px 20px',
          color: 'white',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
        }}>
          <div style={{
            width: 42, height: 42, borderRadius: 12,
            background: 'rgba(255,255,255,0.15)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0,
          }}>
            <i className="bi bi-compass-fill" style={{ fontSize: '1.3rem' }} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: '1rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {atelier?.nom}
            </div>
            <div style={{ fontSize: '0.78rem', opacity: 0.8, display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
              <i className="bi bi-geo-alt" />
              <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{atelier?.adresse}</span>
            </div>
          </div>
          <button onClick={onClose} style={{
            background: 'rgba(255,255,255,0.15)',
            border: '1.5px solid rgba(255,255,255,0.25)',
            color: 'white', borderRadius: 10,
            width: 36, height: 36,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', flexShrink: 0,
            transition: 'background 0.15s',
          }}
            onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.25)'}
            onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.15)'}
          >
            <i className="bi bi-x-lg" style={{ fontSize: '0.95rem' }} />
          </button>
        </div>

        {/* ── Stats de navigation (inline) ── */}
        {navStarted && (
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            borderBottom: '1px solid #e4dbcc',
          }}>
            {[
              {
                icon: 'bi-arrows-expand',
                label: 'Distance',
                val: routeSummary?.distanceKm != null ? `${routeSummary.distanceKm.toFixed(1)} km` : '…',
                color: '#b4532a',
                bg: '#f6e5d9',
              },
              {
                icon: 'bi-clock',
                label: 'Durée estimée',
                val: routeSummary?.durationMin != null ? `${Math.round(routeSummary.durationMin)} min` : '…',
                color: '#4f6d8f',
                bg: '#faf5ff',
              },
            ].map((item, i) => (
              <div key={i} style={{
                padding: '12px 16px',
                background: item.bg,
                borderRight: i === 0 ? '1px solid #e4dbcc' : 'none',
                display: 'flex', alignItems: 'center', gap: 12,
              }}>
                <div style={{
                  width: 38, height: 38, borderRadius: 10,
                  background: item.color + '18',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  flexShrink: 0,
                }}>
                  <i className={item.icon} style={{ fontSize: '1.1rem', color: item.color }} />
                </div>
                <div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-dark)', lineHeight: 1.1 }}>{item.val}</div>
                  <div style={{ fontSize: '0.72rem', color: '#a2968a', fontWeight: 600, marginTop: 2 }}>{item.label}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── Carte ── */}
        <div style={{ position: 'relative', flex: 1 }}>
          {!mapReady && (
            <div style={{
              position: 'absolute', inset: 0,
              background: 'var(--bg-tertiary)',
              display: 'flex', flexDirection: 'column',
              alignItems: 'center', justifyContent: 'center',
              gap: 12, zIndex: 1,
            }}>
              <div style={{
                width: 44, height: 44, borderRadius: '50%',
                border: '3px solid #e4dbcc',
                borderTopColor: '#b4532a',
                animation: 'spin 0.8s linear infinite',
              }} />
              <span style={{ fontSize: '0.85rem', color: '#a2968a' }}>Chargement de la carte…</span>
              <style>{`
                @keyframes spin { to { transform: rotate(360deg) } }
                @keyframes ping {
                  0% { transform: scale(0.85); opacity: 0.5; }
                  50% { transform: scale(1.15); opacity: 1; }
                  100% { transform: scale(0.85); opacity: 0.5; }
                }
              `}</style>
            </div>
          )}
          <div ref={containerRef} style={{ height: 300 }} />
        </div>
 
        {/* ── Bas : erreur + actions ── */}
        <div style={{ padding: '14px 16px', borderTop: '1px solid #e4dbcc', background: '#f7f3ec' }}>
          {leafletErr && (
            <div style={{
              marginBottom: 10, padding: '9px 12px',
              background: '#fae3df', border: '1px solid #fecdd3',
              borderRadius: 10, fontSize: '0.82rem', color: '#be123c',
              display: 'flex', alignItems: 'center', gap: 8,
            }}>
              <i className="bi bi-exclamation-circle-fill" style={{ flexShrink: 0 }} />
              {leafletErr}
            </div>
          )}
 
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {/* Bouton GPS principal (seulement si la personne se déplace) */}
            {atelier.is_deplacant ? (
              !navStarted ? (
                <button onClick={startNavigation} style={{
                  flex: 1, padding: '11px 16px',
                  background: 'linear-gradient(135deg, #b4532a, #8e3c1a)',
                  color: 'white', border: 'none', borderRadius: 12,
                  fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                  boxShadow: '0 4px 12px rgba(180, 83, 42,0.3)',
                  transition: 'transform 0.15s, box-shadow 0.15s',
                }}
                  onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 6px 16px rgba(180, 83, 42,0.4)'; }}
                  onMouseLeave={e => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = '0 4px 12px rgba(180, 83, 42,0.3)'; }}
                >
                  <i className="bi bi-compass-fill" />
                  Démarrer la navigation
                </button>
              ) : (
                <button onClick={stopNavigation} style={{
                  flex: 1, padding: '11px 16px',
                  background: 'var(--bg-tertiary)',
                  color: 'var(--text-muted)', border: '1.5px solid var(--border-light)',
                  borderRadius: 12, fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                  transition: 'background 0.15s',
                }}
                  onMouseEnter={e => e.currentTarget.style.background = '#e4dbcc'}
                  onMouseLeave={e => e.currentTarget.style.background = '#f0eadf'}
                >
                  <i className="bi bi-stop-circle-fill" style={{ color: '#b42318' }} />
                  Arrêter le GPS
                </button>
              )
            ) : (
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 8, color: '#b4532a', fontWeight: 700, fontSize: '0.88rem' }}>
                <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#b4532a', animation: 'ping 1.5s infinite', display: 'inline-block' }} />
                Suivi GPS en temps réel activé...
              </div>
            )}
 
            {/* Appel Interne (VoIP) */}
            {atelier?.telephone && (
              <button 
                onClick={() => {
                  window.dispatchEvent(new CustomEvent('trigger_internal_call', { 
                    detail: { name: atelier.nom || 'Prestataire', phone: atelier.telephone } 
                  }));
                }}
                style={{
                  width: 46, height: 46, borderRadius: 12, flexShrink: 0,
                  background: 'rgba(180, 83, 42,0.1)', border: '1.5px solid rgba(180, 83, 42,0.2)',
                  color: '#b4532a', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '1.1rem', cursor: 'pointer'
                }}
                title="Appel Interne"
              >
                <i className="bi bi-telephone-fill" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}