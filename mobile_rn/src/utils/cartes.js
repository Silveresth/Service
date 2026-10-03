/* Fond de carte des pages Leaflet affichées dans une WebView (ateliers, choix d'un lieu, GPS).

   Par défaut : OpenFreeMap (données OpenStreetMap), gratuit, sans clé et autorisé pour une
   application commerciale, rendu par MapLibre dans Leaflet ; le site web utilise le même style.
   Les serveurs tile.openstreetmap.org ne sont PAS utilisés : leur règlement interdit le trafic
   d'une application publiée sans accord.

   Autre fournisseur (tuiles PNG classiques) : variables d'environnement EAS
     EXPO_PUBLIC_CARTE_TUILES      ex. https://api.maptiler.com/maps/streets-v2/256/{z}/{x}/{y}.png?key=CLE
     EXPO_PUBLIC_CARTE_ATTRIBUTION ex. © MapTiler © OpenStreetMap contributors

   La mention des sources (licence ODbL d'OpenStreetMap) reste toujours visible sur la carte. */

const STYLE_OPENFREEMAP = 'https://tiles.openfreemap.org/styles/liberty';
const ATTRIBUTION_OPENFREEMAP =
  '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank">OpenMapTiles</a> ' +
  'Données © <a href="https://www.openstreetmap.org/copyright" target="_blank">contributeurs OpenStreetMap</a>';

const TUILES = process.env.EXPO_PUBLIC_CARTE_TUILES;
const ATTRIBUTION = process.env.EXPO_PUBLIC_CARTE_ATTRIBUTION || '© contributeurs OpenStreetMap';

/** Balises à placer dans <head> (Leaflet, et MapLibre pour le fond vectoriel). */
export const enteteCarte = () =>
  [
    '<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />',
    ...(TUILES
      ? []
      : ['<link rel="stylesheet" href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css" />']),
    '<style>.leaflet-control-attribution{font-size:9px;background:rgba(255,255,255,0.75)!important}</style>',
  ].join('\n');

/** Scripts à placer avant le code de la carte. */
export const scriptsCarte = () =>
  [
    '<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>',
    ...(TUILES
      ? []
      : [
          '<script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>',
          '<script src="https://unpkg.com/@maplibre/maplibre-gl-leaflet@0.0.22/leaflet-maplibre-gl.js"></script>',
        ]),
  ].join('\n');

/** Code JavaScript qui ajoute le fond de carte et la mention des sources à la carte Leaflet `nom`. */
export const fondCarte = (nom = 'map') =>
  TUILES
    ? `L.tileLayer(${JSON.stringify(TUILES)}, { maxZoom: 19, attribution: ${JSON.stringify(ATTRIBUTION)} }).addTo(${nom});`
    : `L.maplibreGL({ style: ${JSON.stringify(STYLE_OPENFREEMAP)}, attribution: ${JSON.stringify(ATTRIBUTION_OPENFREEMAP)} }).addTo(${nom});`;
