import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Geolocation } from '@capacitor/geolocation';
import api from '../api/axios';
import { ensureScript, ensureStyle } from '../utils/domLoaders';
import { fmtDate } from '../utils/formatters';
import { getNetworkErrorMessage } from '../utils/errorHelper';
import { cacheItems, getCachedItems, queuePendingAction } from '../utils/offlineDb';

export default function useReserver() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [service, setService] = useState(null);
  const [existantes, setExistantes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [etape, setEtape] = useState('calendrier');

  const today = new Date();
  const [calYear, setCalYear] = useState(today.getFullYear());
  const [calMonth, setCalMonth] = useState(today.getMonth());
  const [selDate, setSelDate] = useState(null);
  const [selHeure, setSelHeure] = useState('');
  const [lieu, setLieu] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const mapRef = useRef(null);
  const markerRef = useRef(null);

  // Fetch service details and existing bookings on mount
  useEffect(() => {
    Promise.all([
      api.get(`/services/${id}/`),
      api.get(`/reservations/?service=${id}`).catch(() => ({ data: [] })),
    ]).then(async ([s, r]) => {
      setService(s.data);
      setExistantes(r.data || []);
      await cacheItems('services', s.data);
    })
      .catch(async (err) => {
        console.warn('[Offline] Failed to load service details, searching cache:', err);
        const cachedServices = await getCachedItems('services');
        const found = cachedServices.find(s => String(s.id) === String(id));
        if (found) {
          setService(found);
        }
      })
      .finally(() => setLoading(false));
  }, [id]);

  // Reverse geocoding coords to address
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

  // Localisation from GPS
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

  // MapLibre loader and map initialization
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

  // Submit reservation API request
  const envoyer = async () => {
    if (!lieu.trim()) {
      setErrorMsg('Veuillez préciser le lieu.');
      return;
    }
    setErrorMsg('');
    setSubmitting(true);
    try {
      await api.post('/reservations/reserver/', {
        service_id: service.id,
        date_debut: selDate && selHeure ? `${fmtDate(selDate)}T${selHeure}:00` : null,
        lieu: lieu.trim(),
        latitude: latitude ? parseFloat(latitude) : null,
        longitude: longitude ? parseFloat(longitude) : null,
        notes: notes.trim()
      });
      setEtape('succes');
    } catch (err) {
      if (!navigator.onLine || !err.response) {
        const payload = {
          service_id: service.id,
          date_debut: selDate && selHeure ? `${fmtDate(selDate)}T${selHeure}:00` : null,
          lieu: lieu.trim(),
          latitude: latitude ? parseFloat(latitude) : null,
          longitude: longitude ? parseFloat(longitude) : null,
          notes: notes.trim()
        };
        await queuePendingAction('create_reservation', '/reservations/reserver/', payload);
        setEtape('succes');
        alert("Mode hors-ligne : Votre demande de réservation a été enregistrée sur votre appareil. Elle sera transmise automatiquement dès le retour de votre connexion Internet.");
      } else {
        setErrorMsg(getNetworkErrorMessage(err, 'Une erreur est survenue lors de l\'envoi.'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return {
    service,
    existantes,
    loading,
    etape,
    setEtape,
    calYear,
    setCalYear,
    calMonth,
    setCalMonth,
    selDate,
    setSelDate,
    selHeure,
    setSelHeure,
    lieu,
    setLieu,
    latitude,
    setLatitude,
    longitude,
    setLongitude,
    notes,
    setNotes,
    submitting,
    errorMsg,
    setErrorMsg,
    handleUseCurrentPosition,
    envoyer,
    navigate,
    today
  };
}
