import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Geolocation } from '@capacitor/geolocation';
import api from '../../api/axios';
import { ensureScript, ensureStyle } from '../../utils/domLoaders';
import '../../styles/ajouter-atelier.css';

export default function AjouterAtelier() {
  const [form, setForm] = useState({
    nom: '', adresse: '', latitude: '', longitude: '',
    telephone: '', description: '', est_actif: true,
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const mapRef = useRef(null);
  const markerRef = useRef(null);

  const set = f => e =>
    setForm(p => ({ ...p, [f]: e.type === 'checkbox' ? e.target.checked : e.target.value }));

  const handleUseCurrentPosition = async () => {
    let lat = null;
    let lng = null;
    try {
      const coordinates = await Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: 3500 });
      lat = coordinates.coords.latitude;
      lng = coordinates.coords.longitude;
    } catch {
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          pos => {
            const lat2 = pos.coords.latitude;
            const lng2 = pos.coords.longitude;
            setForm(p => ({ ...p, latitude: lat2.toFixed(6), longitude: lng2.toFixed(6) }));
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
          err => alert('Erreur de localisation : ' + err.message),
          { enableHighAccuracy: false, timeout: 3500 }
        );
        return;
      } else {
        alert("La géolocalisation n'est pas supportée par votre appareil.");
        return;
      }
    }
    if (lat && lng) {
      setForm(p => ({ ...p, latitude: lat.toFixed(6), longitude: lng.toFixed(6) }));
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
    let map;
    let marker;
    const initMap = async () => {
      try {
        await ensureStyle('https://unpkg.com/maplibre-gl@4.5.0/dist/maplibre-gl.css', 'maplibre-css');
        await ensureScript('https://unpkg.com/maplibre-gl@4.5.0/dist/maplibre-gl.js', 'maplibre-js');
        if (!window.maplibregl) return;
        const container = document.getElementById('map-ajouter');
        if (!container) return;

        const initialLat = parseFloat(form.latitude) || 6.125580;
        const initialLng = parseFloat(form.longitude) || 1.232456;

        map = new window.maplibregl.Map({
          container: 'map-ajouter',
          style: 'https://tiles.openfreemap.org/styles/liberty',
          center: [initialLng, initialLat],
          zoom: form.latitude && form.longitude ? 14 : 7
        });
        mapRef.current = map;

        map.addControl(new window.maplibregl.NavigationControl());

        marker = new window.maplibregl.Marker({ draggable: true })
          .setLngLat([initialLng, initialLat])
          .addTo(map);
        markerRef.current = marker;

        marker.on('dragend', () => {
          const lngLat = marker.getLngLat();
          setForm(p => ({ ...p, latitude: lngLat.lat.toFixed(6), longitude: lngLat.lng.toFixed(6) }));
        });

        map.on('click', e => {
          const { lng, lat } = e.lngLat;
          setForm(p => ({ ...p, latitude: lat.toFixed(6), longitude: lng.toFixed(6) }));
          marker.setLngLat([lng, lat]);
        });
      } catch (err) {
        console.error('Error loading MapLibre:', err);
      }
    };
    initMap();
    return () => {
      if (map) map.remove();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault(); setLoading(true); setErrors({});
    try { await api.post('/ateliers/', form); navigate('/mes-ateliers'); }
    catch (err) { setErrors(err.response?.data || {}); }
    finally { setLoading(false); }
  };

  const VILLES = [
    ['Lomé', '6.1256, 1.2325'],
    ['Kpalimé', '6.9000, 0.6333'],
    ['Sokodé', '8.5667, 0.9833'],
    ['Kara', '9.5500, 1.1667'],
    ['Dapaong', '10.7833, 0.0333'],
  ];

  return (
    <>
      <div className="atf-page">

        {/* HERO */}
        <div className="atf-hero" style={{ padding: '40px 0 56px' }}>
          <div className="container">
            <div className="atf-hero-inner">
              <div className="atf-hero-icon"><i className="bi bi-plus-circle-fill" /></div>
              <div>
                <h2 className="atf-hero-title">Ajouter un Atelier</h2>
                <p className="atf-hero-sub">Référencez votre atelier pour être visible des clients</p>
              </div>
            </div>
          </div>
        </div>

        <div className="container" style={{ position: 'relative', zIndex: 5 }}>
          <div className="atf-wrap" style={{ display: 'flex', gap: 24, alignItems: 'flex-start' }}>

            {/* FORM */}
            <div style={{ flex: 2 }}>
              <div className="atf-form-card">
                <form onSubmit={handleSubmit}>
                  {/* Nom */}
                  <div style={{ marginBottom: 18 }}>
                    <label className="atf-field-label">Nom de l'atelier *</label>
                    <input type="text" value={form.nom} onChange={set('nom')} required className="atf-input" placeholder="Ex: Atelier Mensah Électricité" />
                    {errors.nom && <div className="atf-error"><i className="bi bi-exclamation-circle" />{errors.nom}</div>}
                  </div>

                  {/* Adresse */}
                  <div style={{ marginBottom: 18 }}>
                    <label className="atf-field-label">Adresse *</label>
                    <textarea value={form.adresse} onChange={set('adresse')} required rows={2} className="atf-input" style={{ resize: 'vertical' }} placeholder="Ex: Quartier Bè, près du marché, Lomé" />
                  </div>

                  {/* Lat/Lng and Geoloc Button */}
                  <div style={{ marginBottom: 18 }}>
                    <button
                      type="button"
                      onClick={handleUseCurrentPosition}
                      style={{
                        width: '100%',
                        padding: '12px',
                        borderRadius: '12px',
                        border: '1.5px solid var(--border-color)',
                        background: '#f0f9ff',
                        color: 'var(--primary-color)',
                        fontWeight: '800',
                        fontSize: '0.88rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                        cursor: 'pointer',
                        transition: 'all 0.2s',
                        marginBottom: '14px',
                        fontFamily: 'inherit'
                      }}
                      onMouseOver={e => e.currentTarget.style.background = 'var(--primary-light)'}
                      onMouseOut={e => e.currentTarget.style.background = '#f0f9ff'}
                    >
                      <i className="bi bi-geo-alt-fill" /> Utiliser ma position actuelle
                    </button>
                    <div style={{ display: 'flex', gap: 14 }}>
                      <div style={{ flex: 1 }}>
                        <label className="atf-field-label">Latitude</label>
                        <input type="number" readOnly value={form.latitude} className="atf-input" style={{ background: 'var(--bg-primary)', cursor: 'not-allowed' }} placeholder="Auto-détectée" />
                      </div>
                      <div style={{ flex: 1 }}>
                        <label className="atf-field-label">Longitude</label>
                        <input type="number" readOnly value={form.longitude} className="atf-input" style={{ background: 'var(--bg-primary)', cursor: 'not-allowed' }} placeholder="Auto-détectée" />
                      </div>
                    </div>
                  </div>

                  {/* Map */}
                  <div style={{ marginBottom: 18 }}>
                    <label className="atf-field-label">
                      <i className="bi bi-map" style={{ color: 'var(--primary-color)' }} /> Cliquez sur la carte pour positionner l'atelier
                    </label>
                    <div id="map-ajouter" style={{ height: 280, borderRadius: 16, overflow: 'hidden', border: '1.5px solid var(--border-light)' }} />
                    {form.latitude && form.longitude && (
                      <div style={{ marginTop: 8, fontSize: '0.8rem', color: '#16a34a', display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                        <i className="bi bi-check-circle-fill" /> Position sélectionnée : {form.latitude}, {form.longitude}
                      </div>
                    )}
                  </div>

                  {/* Téléphone */}
                  <div style={{ marginBottom: 18 }}>
                    <label className="atf-field-label">Téléphone</label>
                    <input type="text" value={form.telephone} onChange={set('telephone')} className="atf-input" placeholder="Ex: 90 00 00 00" />
                  </div>

                  {/* Description */}
                  <div style={{ marginBottom: 20 }}>
                    <label className="atf-field-label">Services proposés</label>
                    <textarea value={form.description} onChange={set('description')} rows={3} className="atf-input" style={{ resize: 'vertical' }} placeholder="Ex: Plomberie, électricité, réparation générale…" />
                  </div>

                  {/* Toggle actif */}
                  <label style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer', marginBottom: 24, padding: '14px 16px', background: form.est_actif ? '#f0fdf4' : 'var(--bg-tertiary)', border: `1.5px solid ${form.est_actif ? '#bbf7d0' : 'var(--border-light)'}`, borderRadius: 14, transition: 'all 0.2s' }}>
                    <div
                      onClick={() => setForm(p => ({ ...p, est_actif: !p.est_actif }))}
                      style={{ width: 44, height: 24, borderRadius: 12, background: form.est_actif ? '#16a34a' : '#cbd5e1', position: 'relative', flexShrink: 0, cursor: 'pointer', transition: 'background 0.2s' }}
                    >
                      <div style={{ position: 'absolute', top: 3, left: form.est_actif ? 22 : 3, width: 18, height: 18, borderRadius: '50%', background: 'white', transition: 'left 0.2s', boxShadow: '0 1px 4px rgba(0,0,0,0.2)' }} />
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.88rem', color: form.est_actif ? '#15803d' : '#374151' }}>
                        {form.est_actif ? '✓ Atelier actif' : 'Atelier inactif'}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>
                        {form.est_actif ? 'Visible par les clients sur la carte' : 'Masqué de la carte clients'}
                      </div>
                    </div>
                  </label>

                  {/* Buttons */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                    <button type="button" onClick={() => navigate('/mes-ateliers')} className="atf-btn-back">
                      <i className="bi bi-arrow-left" /> Retour
                    </button>
                    <button type="submit" disabled={loading} className="atf-btn-submit">
                      {loading
                        ? <><i className="bi bi-hourglass-split" /> Enregistrement…</>
                        : <><i className="bi bi-check-circle-fill" /> Enregistrer l'atelier</>
                      }
                    </button>
                  </div>
                </form>
              </div>
            </div>

            {/* INFO CARD */}
            <div style={{ flex: 1, minWidth: 220 }}>
              <div className="atf-info-card">
                <div className="atf-info-title">
                  <i className="bi bi-info-circle-fill" style={{ color: 'var(--primary-color)' }} />
                  Trouver les coordonnées GPS
                </div>
                <ol style={{ paddingLeft: 18, lineHeight: 2.1, fontSize: '0.84rem', color: 'var(--text-muted, #475569)', marginBottom: 20 }}>
                  <li>Ouvrez <strong>Google Maps</strong></li>
                  <li>Naviguez vers l'emplacement</li>
                  <li>Appuyez longtemps sur le point</li>
                  <li>Copiez les coordonnées</li>
                </ol>
                <div style={{ fontWeight: 800, color: 'var(--text-dark)', marginBottom: 12, fontSize: '0.88rem' }}>Villes principales du Togo</div>
                {VILLES.map(([v, c]) => (
                  <div
                    key={v}
                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '7px 0', borderBottom: '1px solid var(--primary-light)' }}
                    onClick={() => {
                      const [lat, lng] = c.split(',').map(s => s.trim());
                      setForm(p => ({ ...p, latitude: lat, longitude: lng }));
                    }}
                  >
                    <span style={{ fontWeight: 700, color: 'var(--text-dark)', fontSize: '0.84rem', cursor: 'pointer' }}>{v}</span>
                    <span style={{ color: 'var(--text-muted)', fontFamily: 'monospace', fontSize: '0.75rem' }}>{c}</span>
                  </div>
                ))}
                <div style={{ marginTop: 12, fontSize: '0.75rem', color: '#94a3b8', fontStyle: 'italic' }}>
                  Cliquez sur une ville pour préremplir les coordonnées.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
