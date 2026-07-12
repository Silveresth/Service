import React, { useEffect, useMemo, useRef, useState } from 'react';

const DEFAULT_CENTER = { lat: 6.125580, lng: 1.232456 };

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

export default function GoogleMapAteliers({
  ateliers,
  selectedAtelier,
  onSelectAtelier,
  searchLatLng = DEFAULT_CENTER,
  style,
  zoom = 7,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const [err, setErr] = useState('');

  const center = useMemo(() => {
    if (searchLatLng && typeof searchLatLng.lat === 'number' && typeof searchLatLng.lng === 'number') {
      return [searchLatLng.lng, searchLatLng.lat];
    }
    return [DEFAULT_CENTER.lng, DEFAULT_CENTER.lat];
  }, [searchLatLng]);

  useEffect(() => {
    let cancelled = false;
    let map;

    const run = async () => {
      setErr('');
      try {
        await ensureStyle('https://unpkg.com/maplibre-gl@4.5.0/dist/maplibre-gl.css', 'maplibre-css');
        await ensureScript('https://unpkg.com/maplibre-gl@4.5.0/dist/maplibre-gl.js', 'maplibre-js');
        
        if (cancelled) return;
        if (!window.maplibregl) {
          setErr('MapLibre GL JS non disponible.');
          return;
        }

        if (!mapRef.current) {
          map = new window.maplibregl.Map({
            container: containerRef.current,
            style: 'https://tiles.openfreemap.org/styles/liberty',
            center: center,
            zoom: zoom,
          });
          map.addControl(new window.maplibregl.NavigationControl());
          mapRef.current = map;
        } else {
          map = mapRef.current;
        }

        // Clear existing markers
        markersRef.current.forEach(m => m.remove());
        markersRef.current = [];

        // Add new markers
        (ateliers || []).forEach(a => {
          const lat = parseFloat(a.latitude);
          const lng = parseFloat(a.longitude);
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

          const isSelected = selectedAtelier?.id === a.id;
          
          const markerEl = document.createElement('div');
          markerEl.style.cursor = 'pointer';
          markerEl.innerHTML = `<div style="background:${isSelected ? '#dc2626' : '#0284c7'};width:32px;height:32px;border-radius:50%;border:2.5px solid white;box-shadow:0 3px 8px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center">
            <svg width="14" height="14" fill="white" viewBox="0 0 16 16"><path d="M8 16s6-5.686 6-10A6 6 0 0 0 2 6c0 4.314 6 10 6 10zm0-7a3 3 0 1 1 0-6 3 3 0 0 1 0 6z"/></svg>
          </div>`;

          const popupContent = `
            <div style="font-family: sans-serif; max-width:240px; padding: 4px">
              <div style="font-weight:700; color: var(--text-dark); font-size:14px; margin-bottom:4px">${escapeHtml(a.nom || '')}</div>
              <div style="color: var(--text-muted); font-size:12px; margin-bottom:2px"><b>Adresse:</b> ${escapeHtml(a.adresse || '')}</div>
              <div style="color: var(--text-muted); font-size:12px; margin-bottom:4px"><b>Prestataire:</b> ${escapeHtml(a?.prestataire?.user?.username || '')}</div>
              ${a?.prestataire?.specialite ? `<span style="background:#dbeafe;color:#1e40af;padding:2px 8px;border-radius:20px;font-size:11px">${escapeHtml(a.prestataire.specialite)}</span>` : ''}
            </div>
          `;

          const popup = new window.maplibregl.Popup({ offset: 25 }).setHTML(popupContent);

          const marker = new window.maplibregl.Marker({ element: markerEl })
            .setLngLat([lng, lat])
            .setPopup(popup)
            .addTo(map);

          markerEl.addEventListener('click', () => {
            onSelectAtelier?.(a);
          });

          markersRef.current.push(marker);

          if (isSelected) {
            popup.addTo(map);
          }
        });

      } catch (e) {
        console.error(e);
        if (!cancelled) setErr('Erreur de chargement de la carte MapLibre');
      }
    };

    run();

    return () => {
      cancelled = true;
    };
  }, [ateliers, selectedAtelier, center, zoom, onSelectAtelier]);

  // Hook pour suivre et centrer sur l'atelier sélectionné
  useEffect(() => {
    if (mapRef.current && selectedAtelier?.latitude && selectedAtelier?.longitude) {
      const lat = parseFloat(selectedAtelier.latitude);
      const lng = parseFloat(selectedAtelier.longitude);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        mapRef.current.flyTo({
          center: [lng, lat],
          zoom: 15,
          essential: true
        });
      }
    }
  }, [selectedAtelier]);

  return (
    <>
      <div ref={containerRef} style={{ width: '100%', height: '100%', ...(style || {}) }} />
      {err && (
        <div style={{ padding: 10, color: '#dc2626', fontSize: 12, fontWeight: 600 }}>
          {err}
        </div>
      )}
    </>
  );
}

function escapeHtml(s) {
  return String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}
