import React, { useEffect, useRef } from 'react';
import { Geolocation } from '@capacitor/geolocation';
import { ensureScript, ensureStyle } from '../../../utils/domLoaders';

export default function ReserverMapPicker({
  lieu,
  setLieu,
  latitude,
  setLatitude,
  longitude,
  setLongitude
}) {
  const mapRef = useRef(null);
  const markerRef = useRef(null);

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
      const coordinates = await Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: 3500 });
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
    let map;
    let marker;
    const timer = setTimeout(async () => {
      try {
        await ensureStyle('https://unpkg.com/maplibre-gl@4.5.0/dist/maplibre-gl.css', 'maplibre-css');
        await ensureScript('https://unpkg.com/maplibre-gl@4.5.0/dist/maplibre-gl.js', 'maplibre-js');
        if (!window.maplibregl) return;
        const container = document.getElementById('map-reserver');
        if (!container) return;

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
  }, []);

  return (
    <div>
      {/* Bouton Localisation — uses rv-gps-btn from reserver.css */}
      <button
        type="button"
        onClick={handleUseCurrentPosition}
        className="rv-gps-btn"
      >
        <i className="bi bi-cursor-fill" /> Utiliser ma position actuelle
      </button>

      {/* Coordonnées détectées */}
      <div className="rv-coords-container">
        <div className="rv-coord-field">
          <label className="rv-coord-label">Latitude</label>
          <input
            type="text"
            readOnly
            value={latitude}
            placeholder="Non détectée"
            className="rv-coord-input"
          />
        </div>
        <div className="rv-coord-field">
          <label className="rv-coord-label">Longitude</label>
          <input
            type="text"
            readOnly
            value={longitude}
            placeholder="Non détectée"
            className="rv-coord-input"
          />
        </div>
      </div>

      {/* Carte MapLibre */}
      <div className="rv-map-wrap">
        <div id="map-reserver" className="rv-map-box"></div>
        <small className="rv-map-help">
          <i className="bi bi-info-circle me-1" /> Cliquez sur la carte pour choisir ou affiner précisément le lieu d'intervention.
        </small>
      </div>

      {/* Adresse textuelle */}
      <div className="rv-input-wrap rv-input-box-wrap">
        <input
          type="text"
          value={lieu}
          onChange={e => setLieu(e.target.value)}
          placeholder="Adresse détectée ou saisie (Ex : Quartier Tokoin, Lomé)"
          className="rv-address-input"
        />
      </div>
      <p className="rv-address-help">
        Précisez le quartier, le numéro de rue ou des indications complémentaires si nécessaire.
      </p>
    </div>
  );
}
