import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Geolocation } from '@capacitor/geolocation';
import MobileHeader from '../components/MobileHeader';
import MobileBottomNav from '../components/MobileBottomNav';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';

const JOURS_SEMAINE = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const MOYENS_TRANSPORT = ['Moto', 'Voiture', 'à pied', 'Transport commun'];
const VILLES_TOGO = ['Lomé', 'Kara', 'Kpalimé', 'Atakpamé', 'Sokodé', 'Tsévié', 'Dapaong'];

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

export default function MonAtelierMobile() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const fromRegister = !!location.state?.fromRegister;

  const [typeLieu, setTypeLieu] = useState('Atelier');
  const [nomAtelier, setNomAtelier] = useState('');
  const [adresseAtelier, setAdresseAtelier] = useState('');
  const [ville, setVille] = useState('Lomé');
  const [selectedJours, setSelectedJours] = useState(['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']);
  const [moyenTransport, setMoyenTransport] = useState('Moto');
  const [experienceYears, setExperienceYears] = useState('');
  const [telephoneAtelier, setTelephoneAtelier] = useState('');

  // Coordinates and Atelier IDs
  const [latitude, setLatitude] = useState(6.125580);
  const [longitude, setLongitude] = useState(1.232456);
  const [atelierId, setAtelierId] = useState(null);

  const [saving, setSaving] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [mapErr, setMapErr] = useState('');
  const [mapReady, setMapReady] = useState(false);
  const [toast, setToast] = useState(null); // { type: 'success'|'error', msg: string }

  const showToast = (type, msg) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3500);
  };

  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);

  // 1. Fetch Profile Data & Atelier Data
  useEffect(() => {
    setLoadingProfile(true);
    Promise.all([
      api.get('/prestataire/profil/'),
      api.get('/ateliers/mes_ateliers/')
    ])
      .then(([pRes, aRes]) => {
        // Profile mapping
        const p = pRes.data;
        if (p.type_lieu) setTypeLieu(p.type_lieu);
        if (p.nom_atelier) setNomAtelier(p.nom_atelier);
        if (p.adresse) setAdresseAtelier(p.adresse);
        if (p.ville) setVille(p.ville);
        if (p.jours_travail && Array.isArray(p.jours_travail)) setSelectedJours(p.jours_travail);
        if (p.moyen_transport) setMoyenTransport(p.moyen_transport);
        if (p.annees_experience) setExperienceYears(String(p.annees_experience));

        // Atelier mapping
        const ateliers = aRes.data || [];
        const activeAtelier = ateliers.find(a => a.est_actif);
        if (activeAtelier) {
          setAtelierId(activeAtelier.id);
          if (activeAtelier.latitude) setLatitude(parseFloat(activeAtelier.latitude));
          if (activeAtelier.longitude) setLongitude(parseFloat(activeAtelier.longitude));
          if (activeAtelier.telephone) setTelephoneAtelier(activeAtelier.telephone);
        } else if (ateliers.length > 0) {
          setAtelierId(ateliers[0].id);
          if (ateliers[0].latitude) setLatitude(parseFloat(ateliers[0].latitude));
          if (ateliers[0].longitude) setLongitude(parseFloat(ateliers[0].longitude));
          if (ateliers[0].telephone) setTelephoneAtelier(ateliers[0].telephone);
        }
      })
      .catch(err => {
        console.error('Erreur chargement profil/atelier:', err);
      })
      .finally(() => setLoadingProfile(false));
  }, []);

  // 2. MapLibre GL Integration
  useEffect(() => {
    if (loadingProfile) return;
    let cancelled = false;

    const initMap = async () => {
      try {
        await ensureStyle('https://unpkg.com/maplibre-gl@4.5.0/dist/maplibre-gl.css', 'maplibre-css');
        await ensureScript('https://unpkg.com/maplibre-gl@4.5.0/dist/maplibre-gl.js', 'maplibre-js');
        
        if (cancelled) return;
        if (!window.maplibregl) {
          setMapErr('Bibliothéque MapLibre GL introuvable.');
          return;
        }
        if (!mapContainerRef.current) return;

        // Clean up previous map if exists
        if (mapRef.current) {
          mapRef.current.remove();
          mapRef.current = null;
        }

        const map = new window.maplibregl.Map({
          container: mapContainerRef.current,
          style: 'https://tiles.openfreemap.org/styles/liberty',
          center: [longitude, latitude],
          zoom: 14
        });

        map.addControl(new window.maplibregl.NavigationControl());

        // Custom styled marker
        const el = document.createElement('div');
        el.innerHTML = `<div style="background:#ef4444;width:32px;height:32px;border-radius:50%;border:3px solid white;box-shadow:0 4px 10px rgba(239,68,68,0.45);display:flex;align-items:center;justify-content:center">
          <i class="bi bi-geo-alt-fill" style="color:white;font-size:0.95rem"></i>
        </div>`;

        const marker = new window.maplibregl.Marker({ element: el, draggable: true })
          .setLngLat([longitude, latitude])
          .addTo(map);

        // Update state when marker is dragged
        marker.on('dragend', () => {
          const lngLat = marker.getLngLat();
          setLatitude(parseFloat(lngLat.lat.toFixed(6)));
          setLongitude(parseFloat(lngLat.lng.toFixed(6)));
        });

        // Click to move marker
        map.on('click', (e) => {
          marker.setLngLat(e.lngLat);
          setLatitude(parseFloat(e.lngLat.lat.toFixed(6)));
          setLongitude(parseFloat(e.lngLat.lng.toFixed(6)));
        });

        mapRef.current = map;
        markerRef.current = marker;
        setMapReady(true);
      } catch (e) {
        console.error(e);
        if (!cancelled) setMapErr('Erreur de chargement de la carte.');
      }
    };

    initMap();

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [loadingProfile]);

  // Sync map center if coordinates change (from GPS locate)
  const syncMapLocation = (lat, lng) => {
    if (mapRef.current && markerRef.current) {
      markerRef.current.setLngLat([lng, lat]);
      mapRef.current.setCenter([lng, lat]);
      mapRef.current.setZoom(15);
    }
  };

  // Capacitor / Web GPS Localisation
  const handleUseCurrentPosition = async () => {
    setMapErr('');
    try {
      const coordinates = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 10000 });
      const lat = parseFloat(coordinates.coords.latitude.toFixed(6));
      const lng = parseFloat(coordinates.coords.longitude.toFixed(6));
      setLatitude(lat);
      setLongitude(lng);
      syncMapLocation(lat, lng);
    } catch (e) {
      console.warn('Capacitor Geolocation failed, fallback to Web API', e);
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          pos => {
            const lat = parseFloat(pos.coords.latitude.toFixed(6));
            const lng = parseFloat(pos.coords.longitude.toFixed(6));
            setLatitude(lat);
            setLongitude(lng);
            syncMapLocation(lat, lng);
          },
          err => setMapErr(`Localisation échouée : ${err.message}`),
          { enableHighAccuracy: true, timeout: 10000 }
        );
      } else {
        setMapErr('Géolocalisation non supportée par votre appareil.');
      }
    }
  };

  const toggleJour = (j) => {
    if (selectedJours.includes(j)) {
      setSelectedJours(selectedJours.filter(x => x !== j));
    } else {
      setSelectedJours([...selectedJours, j]);
    }
  };

  // 3. Save Form
  const handleSave = async () => {
    setSaving(true);
    try {
      // Step A: Patch Prestataire profile
      await api.patch('/prestataire/profil/', {
        type_lieu: typeLieu,
        nom_atelier: nomAtelier,
        adresse: adresseAtelier,
        ville,
        jours_travail: selectedJours,
        moyen_transport: moyenTransport,
        annees_experience: experienceYears ? parseInt(experienceYears) : 0,
      });

      // Step B: Save Atelier (if typeLieu !== 'Independant')
      if (typeLieu !== 'Independant') {
        const atelierForm = {
          nom: nomAtelier || `Atelier de ${user?.username || 'Partner'}`,
          adresse: adresseAtelier || `Lomé, Togo`,
          latitude: latitude,
          longitude: longitude,
          telephone: telephoneAtelier || user?.username || '99000000',
          description: `${typeLieu} - ${experienceYears || 0} ans d'expérience`,
          est_actif: true
        };

        if (atelierId) {
          await api.put(`/ateliers/${atelierId}/`, atelierForm);
        } else {
          await api.post('/ateliers/', atelierForm);
        }
      } else if (atelierId) {
        // Deactivate existing workshop if they changed to independent
        await api.patch(`/ateliers/${atelierId}/`, { est_actif: false });
      }

      showToast('success', 'Informations de votre atelier enregistrées avec succés !');
      setTimeout(() => navigate('/prestataire/dashboard'), 1800);
    } catch (err) {
      console.error('Erreur sauvegarde atelier:', err);
      const backendErr = err.response?.data ? JSON.stringify(err.response.data) : '';
      showToast('error', `Erreur lors de l'enregistrement: ${backendErr || 'Vérifiez votre connexion.'}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <MobileHeader title="Mon Atelier & Profil Partner" showBack={true} />

      {/* In-app Toast */}
      {toast && (
        <div style={{
          position: 'fixed', top: 72, left: '50%', transform: 'translateX(-50%)',
          zIndex: 9999, pointerEvents: 'none',
          background: toast.type === 'success'
            ? 'linear-gradient(135deg, #10b981, #34d399)'
            : 'linear-gradient(135deg, #ef4444, #f87171)',
          color: '#fff', borderRadius: 14, padding: '12px 20px',
          boxShadow: '0 8px 32px rgba(0,0,0,0.35)',
          fontSize: '0.88rem', fontWeight: 600, maxWidth: '85vw',
          display: 'flex', alignItems: 'center', gap: 8,
          animation: 'fadeSlideIn 0.3s ease'
        }}>
          <i className={`bi ${toast.type === 'success' ? 'bi-check-circle-fill' : 'bi-exclamation-circle-fill'}`} />
          {toast.msg}
        </div>
      )}

      <main className="mb-page" style={{ paddingBottom: 100 }}>
        {/* Title */}
        {fromRegister && (
          <div style={{
            background: 'linear-gradient(135deg, rgba(16,185,129,0.15), rgba(56,189,248,0.15))',
            border: '1px solid rgba(16,185,129,0.3)',
            borderRadius: 16,
            padding: '14px 16px',
            marginBottom: 16,
            display: 'flex',
            alignItems: 'flex-start',
            gap: 10
          }}>
            <i className="bi bi-stars" style={{ color: '#34d399', fontSize: '1.2rem', marginTop: 2 }} />
            <div>
              <p style={{ margin: 0, color: 'var(--mb-text-main)', fontWeight: 700, fontSize: '0.88rem' }}>
                Bienvenue chez Service Market !
              </p>
              <p style={{ margin: '4px 0 0', color: 'var(--mb-text-muted)', fontSize: '0.8rem', lineHeight: 1.4 }}>
                Encore une étape : complétez votre profil professionnel pour étre visible par les clients.
              </p>
            </div>
          </div>
        )}
        <div style={{ marginBottom: 16 }}>
          <h1 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.35rem', fontWeight: 800, color: 'var(--mb-text-main)', margin: '0 0 4px' }}>
            Informations sur votre atelier
          </h1>
          <p style={{ color: 'var(--mb-text-muted)', fontSize: '0.85rem', margin: 0, lineHeight: 1.4 }}>
            Renseignez votre lieu de travail et vos informations professionnelles pour étre visible par les clients.
          </p>
        </div>

        {loadingProfile ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 200, gap: 12 }}>
            <div style={{ width: 36, height: 36, borderRadius: '50%', border: '3px solid rgba(255,255,255,0.08)', borderTopColor: '#10b981', animation: 'spin 0.8s linear infinite' }} />
            <span style={{ fontSize: '0.85rem', color: 'var(--mb-text-sub)' }}>Chargement de vos informations...</span>
            <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

            {/* 1. Type de lieu */}
            <div className="mb-card" style={{ background: 'var(--mb-card)', padding: 18 }}>
              <label style={{ color: 'var(--mb-text-muted)', fontSize: '0.8rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <i className="bi bi-shop text-emerald-400" /> Type de lieu de travail
              </label>
              <select
                value={typeLieu}
                onChange={(e) => setTypeLieu(e.target.value)}
                style={{
                  width: '100%',
                  padding: '12px 14px',
                  background: 'var(--mb-surface)',
                  border: '1px solid var(--mb-border)',
                  borderRadius: 14,
                  color: 'var(--mb-text-main)',
                  fontSize: '0.92rem',
                  outline: 'none'
                }}
              >
                <option value="Atelier">Atelier / Garage</option>
                <option value="Salon">Salon de coiffure / esthétique</option>
                <option value="Boutique">Boutique / Magasin</option>
                <option value="Independant">Prestataire mobile sans local (Indépendant)</option>
              </select>
            </div>

            {/* 2. Nom de l'atelier */}
            <div className="mb-card" style={{ background: 'var(--mb-card)', padding: 18 }}>
              <label style={{ color: 'var(--mb-text-muted)', fontSize: '0.8rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <i className="bi bi-card-text text-emerald-400" /> Nom de l'atelier ou du commerce
              </label>
              <input
                type="text"
                value={nomAtelier}
                onChange={(e) => setNomAtelier(e.target.value)}
                placeholder="Ex: Lomé Auto-Mécanique"
                style={{
                  width: '100%',
                  padding: '12px 14px',
                  background: 'var(--mb-surface)',
                  border: '1px solid var(--mb-border)',
                  borderRadius: 14,
                  color: 'var(--mb-text-main)',
                  fontSize: '0.92rem',
                  outline: 'none'
                }}
              />
            </div>

            {/* 3. Téléphone de l'atelier (requis pour le modéle Atelier) */}
            {typeLieu !== 'Independant' && (
              <div className="mb-card" style={{ background: 'var(--mb-card)', padding: 18 }}>
                <label style={{ color: 'var(--mb-text-muted)', fontSize: '0.8rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                  <i className="bi bi-telephone text-emerald-400" /> Téléphone de l'atelier
                </label>
                <input
                  type="text"
                  value={telephoneAtelier}
                  onChange={(e) => setTelephoneAtelier(e.target.value)}
                  placeholder="Ex: 90123456"
                  style={{
                    width: '100%',
                    padding: '12px 14px',
                    background: 'var(--mb-surface)',
                    border: '1px solid var(--mb-border)',
                    borderRadius: 14,
                    color: 'var(--mb-text-main)',
                    fontSize: '0.92rem',
                    outline: 'none'
                  }}
                />
              </div>
            )}

            {/* 4. Années d'expérience */}
            <div className="mb-card" style={{ background: 'var(--mb-card)', padding: 18 }}>
              <label style={{ color: 'var(--mb-text-muted)', fontSize: '0.8rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <i className="bi bi-award text-emerald-400" /> Années d'expérience professionnelle
              </label>
              <input
                type="number"
                value={experienceYears}
                onChange={(e) => setExperienceYears(e.target.value)}
                placeholder="Ex: 5"
                min="0"
                style={{
                  width: '100%',
                  padding: '12px 14px',
                  background: 'var(--mb-surface)',
                  border: '1px solid var(--mb-border)',
                  borderRadius: 14,
                  color: 'var(--mb-text-main)',
                  fontSize: '0.92rem',
                  outline: 'none'
                }}
              />
            </div>

            {/* 5. Jours de travail (Chips) */}
            <div className="mb-card" style={{ background: 'var(--mb-card)', padding: 18 }}>
              <label style={{ color: 'var(--mb-text-muted)', fontSize: '0.8rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <i className="bi bi-calendar-week text-emerald-400" /> Jours de travail
              </label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                {JOURS_SEMAINE.map((j) => {
                  const active = selectedJours.includes(j);
                  return (
                    <button
                      key={j}
                      type="button"
                      onClick={() => toggleJour(j)}
                      style={{
                        padding: '8px 14px',
                        borderRadius: 50,
                        border: active ? 'none' : '1px solid rgba(255,255,255,0.12)',
                        background: active ? '#10b981' : 'var(--mb-surface)',
                        color: active ? '#ffffff' : '#cbd5e1',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      {j}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 6. Moyen de transport */}
            <div className="mb-card" style={{ background: 'var(--mb-card)', padding: 18 }}>
              <label style={{ color: 'var(--mb-text-muted)', fontSize: '0.8rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
                <i className="bi bi-bicycle text-emerald-400" /> Moyen de transport
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
                {MOYENS_TRANSPORT.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setMoyenTransport(t)}
                    style={{
                      padding: '10px 14px',
                      borderRadius: 14,
                      border: moyenTransport === t ? 'none' : '1px solid rgba(255,255,255,0.08)',
                      background: moyenTransport === t ? '#10b981' : 'var(--mb-surface)',
                      color: moyenTransport === t ? '#ffffff' : '#cbd5e1',
                      fontSize: '0.85rem',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* 7. Adresse & Carte MapLibre */}
            <div className="mb-card" style={{ background: 'var(--mb-card)', padding: 18 }}>
              <label style={{ color: 'var(--mb-text-muted)', fontSize: '0.8rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <i className="bi bi-geo-alt-fill text-emerald-400" /> Adresse textuelle
              </label>
              <input
                type="text"
                value={adresseAtelier}
                onChange={(e) => setAdresseAtelier(e.target.value)}
                placeholder="Ex: Rue de l'Ocam, Lomé"
                style={{
                  width: '100%',
                  padding: '12px 14px',
                  background: 'var(--mb-surface)',
                  border: '1px solid var(--mb-border)',
                  borderRadius: 14,
                  color: 'var(--mb-text-main)',
                  fontSize: '0.92rem',
                  outline: 'none',
                  marginBottom: 12
                }}
              />

              {typeLieu !== 'Independant' && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <label style={{ color: 'var(--mb-text-muted)', fontSize: '0.8rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <i className="bi bi-map-fill text-emerald-400" /> Localisation GPS réelle
                    </label>
                    <button
                      type="button"
                      onClick={handleUseCurrentPosition}
                      style={{
                        background: 'rgba(16,185,129,0.15)',
                        border: '1px solid rgba(16,185,129,0.3)',
                        color: '#10b981',
                        padding: '4px 10px',
                        borderRadius: 10,
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4
                      }}
                    >
                      <i className="bi bi-geo-fill"></i> Centrer sur ma position
                    </button>
                  </div>

                  {mapErr && (
                    <div style={{ padding: '8px 12px', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 10, fontSize: '0.78rem', color: '#ef4444', marginBottom: 8 }}>
                      {mapErr}
                    </div>
                  )}

                  {/* Real Map Container */}
                  <div style={{ position: 'relative', height: 180, borderRadius: 16, overflow: 'hidden', border: '1px solid var(--mb-border)', marginBottom: 8 }}>
                    {!mapReady && (
                      <div style={{ position: 'absolute', inset: 0, background: 'var(--mb-surface)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <span style={{ fontSize: '0.8rem', color: 'var(--mb-text-sub)' }}>Chargement de la carte...</span>
                      </div>
                    )}
                    <div ref={mapContainerRef} style={{ width: '100%', height: '100%' }} />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: '0.7rem', color: 'var(--mb-text-sub)', marginBottom: 12 }}>
                    <div>Lat: {latitude}</div>
                    <div>Lng: {longitude}</div>
                  </div>
                </>
              )}

              <label style={{ color: 'var(--mb-text-muted)', fontSize: '0.8rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8, marginTop: 12 }}>
                <i className="bi bi-building text-emerald-400" /> Ville de résidence
              </label>
              <select
                value={ville}
                onChange={(e) => setVille(e.target.value)}
                style={{
                  width: '100%',
                  padding: '12px 14px',
                  background: 'var(--mb-surface)',
                  border: '1px solid var(--mb-border)',
                  borderRadius: 14,
                  color: 'var(--mb-text-main)',
                  fontSize: '0.92rem',
                  outline: 'none'
                }}
              >
                {VILLES_TOGO.map(v => (
                  <option key={v} value={v}>{v}</option>
                ))}
              </select>
            </div>

            {/* Enregistrer Button */}
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="mb-btn mb-btn-primary mb-btn-pill"
              style={{ marginTop: 8 }}
            >
              {saving ? 'Enregistrement...' : <><i className="bi bi-check-lg" /> Enregistrer</>}
            </button>

          </div>
        )}
      </main>

      <MobileBottomNav />
    </>
  );
}

