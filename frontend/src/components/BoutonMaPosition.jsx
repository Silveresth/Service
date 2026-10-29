import { useState } from 'react';

// « Utiliser ma position actuelle » : remplit une adresse à partir de la position réelle
// (géolocalisation du navigateur + adresse lisible OpenStreetMap). Même bouton que l'application mobile.
export default function BoutonMaPosition({ onPosition, style }) {
  const [recherche, setRecherche] = useState(false);
  const [erreur, setErreur] = useState('');

  const localiser = () => {
    if (!navigator.geolocation) {
      setErreur("La localisation n'est pas disponible sur ce navigateur.");
      return;
    }
    setRecherche(true);
    setErreur('');
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        let adresse = '';
        let ville = '';
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${coords.latitude}&lon=${coords.longitude}&zoom=18&addressdetails=1&accept-language=fr`
          );
          const data = await res.json();
          const a = data?.address || {};
          ville = a.city || a.town || a.village || a.county || '';
          adresse = [a.road, a.suburb || a.neighbourhood, ville].filter(Boolean).join(', ') || data?.display_name || '';
        } catch {
          // Adresse lisible indisponible : la position reste utilisable
        }
        setRecherche(false);
        onPosition({ lat: coords.latitude, lng: coords.longitude, adresse, ville, precision: coords.accuracy });
      },
      () => {
        setRecherche(false);
        setErreur('Localisation refusée ou indisponible. Autorisez-la dans le navigateur.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div style={{ marginTop: 8, ...style }}>
      <button
        type="button"
        onClick={localiser}
        disabled={recherche}
        className="btn-outline-primary-custom btn-sm-custom"
        style={{ display: 'flex', alignItems: 'center', gap: 6 }}
      >
        <i className="bi bi-crosshair2" /> {recherche ? 'Localisation…' : 'Utiliser ma position actuelle'}
      </button>
      {erreur && <div style={{ color: 'var(--danger)', fontSize: '0.78rem', marginTop: 4 }}>{erreur}</div>}
    </div>
  );
}
