import * as Location from 'expo-location';

/** Distance à vol d'oiseau (formule de Haversine), en km. null si coordonnées invalides. */
export function distanceKm(lat1, lon1, lat2, lon2) {
  const a1 = Number(lat1);
  const o1 = Number(lon1);
  const a2 = Number(lat2);
  const o2 = Number(lon2);
  if (![a1, o1, a2, o2].every(Number.isFinite)) return null;
  const R = 6371;
  const dLat = ((a2 - a1) * Math.PI) / 180;
  const dLon = ((o2 - o1) * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a1 * Math.PI) / 180) * Math.cos((a2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export const formatDistance = (km) =>
  km == null ? '' : km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(km < 10 ? 1 : 0)} km`;

/**
 * Adresse lisible + ville réelles à partir de coordonnées (OpenStreetMap Nominatim).
 * Retourne { adresse, ville } ou null.
 */
export async function reverseGeocode(lat, lng) {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&accept-language=fr`,
      { headers: { 'User-Agent': 'ServiceMarketApp/1.0' } }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const a = data?.address || {};
    return {
      adresse: data?.display_name || null,
      ville: a.city || a.town || a.village || a.municipality || a.county || a.state || null,
    };
  } catch (e) {
    return null;
  }
}

/** Libellé court d'un résultat OpenStreetMap : « lieu, quartier, ville ». */
function libelleCourt(r) {
  const a = r.address || {};
  const morceaux = [
    r.name || a.amenity || a.shop || a.building || a.road,
    a.suburb || a.neighbourhood || a.quarter || a.village,
    a.city || a.town || a.county,
  ].filter(Boolean);
  return [...new Set(morceaux)].join(', ') || r.display_name;
}

/**
 * Recherche d'un lieu par son nom (quartier, rue, repère, commerce) au Togo.
 * `pres` ({lat, lng}) : les résultats proches sont privilégiés. Retourne [{ lat, lng, adresse }].
 */
export async function rechercherLieux(texte, pres) {
  const q = (texte || '').trim();
  if (q.length < 3) return [];
  let url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=6&countrycodes=tg&accept-language=fr&q=${encodeURIComponent(q)}`;
  if (pres?.lat) {
    const d = 0.25; // ≈ 25 km autour de la position
    url += `&viewbox=${pres.lng - d},${pres.lat + d},${pres.lng + d},${pres.lat - d}`;
  }
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'ServiceMarketApp/1.0' } });
    if (!res.ok) return [];
    const data = await res.json();
    return data.map((r) => ({ lat: Number(r.lat), lng: Number(r.lon), adresse: libelleCourt(r) }));
  } catch (e) {
    return [];
  }
}

/**
 * Position GPS réelle de l'appareil. Retourne { lat, lng, adresse?, ville? }
 * ou null si la permission est refusée / le GPS indisponible (aucune position inventée).
 */
export async function getCurrentPosition({ withAddress = false, precise = false } = {}) {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return null;
    const loc = await Location.getCurrentPositionAsync({ accuracy: precise ? Location.Accuracy.High : Location.Accuracy.Balanced });
    const pos = { lat: loc.coords.latitude, lng: loc.coords.longitude, precision: loc.coords.accuracy };
    if (withAddress) Object.assign(pos, (await reverseGeocode(pos.lat, pos.lng)) || {});
    return pos;
  } catch (e) {
    return null;
  }
}
