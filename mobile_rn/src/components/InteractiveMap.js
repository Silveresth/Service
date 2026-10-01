import React, { useRef } from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { WebView } from 'react-native-webview';

// Échappe le texte fourni par les utilisateurs avant insertion dans le HTML de la carte
const escapeHtml = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export default function InteractiveMap({
  center = { lat: 6.1256, lng: 1.2254 },
  zoom = 13,
  markers = [],
  userLocation = null,
  selectable = false,
  onLocationSelect = null,
  onMarkerSelect = null,
  height = 320,
  style,
}) {
  const safeMarkers = markers.map((m) => ({
    id: m.id,
    lat: Number(m.lat),
    lng: Number(m.lng),
    title: escapeHtml(m.title),
    snippet: escapeHtml(m.snippet),
    icone: ['depart', 'arrivee'].includes(m.icone) ? m.icone : 'atelier',
  }));
  const webViewRef = useRef(null);

  const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
        <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
        <style>
          html, body, #map {
            margin: 0; padding: 0; width: 100%; height: 100%;
            background-color: #0b1329;
          }
          .custom-popup .leaflet-popup-content-wrapper {
            background: #132040;
            color: #f8fafc;
            border-radius: 12px;
            border: 1px solid #23386b;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          }
          .custom-popup .leaflet-popup-tip {
            background: #132040;
          }
          .pin-atelier { background: none; border: none; }
          .pin-atelier .goutte {
            width: 36px; height: 36px; margin: 1px;
            background: linear-gradient(135deg, #10b981, #047857);
            border: 2.5px solid #ffffff; border-radius: 50% 50% 50% 4px;
            transform: rotate(-45deg); box-shadow: 0 4px 10px rgba(0,0,0,0.45);
            display: flex; align-items: center; justify-content: center;
          }
          .pin-atelier .goutte svg { transform: rotate(45deg); }
        </style>
      </head>
      <body>
        <div id="map"></div>
        <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
        <script>
          const map = L.map('map', {
            zoomControl: false,
            attributionControl: false
          }).setView([${Number(center.lat)}, ${Number(center.lng)}], ${Number(zoom)});

          L.control.zoom({ position: 'bottomright' }).addTo(map);

          L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19
          }).addTo(map);

          // Épingle d'atelier : goutte verte avec une icône de boutique / atelier (pointe sur le lieu exact)
          const defaultIcon = L.divIcon({
            className: 'pin-atelier',
            html: '<div class="goutte"><svg viewBox="0 0 24 24" width="20" height="20" fill="white">' +
              '<path d="M20 4H4v2h16V4zm1 10v-2l-1-5H4l-1 5v2h1v6h10v-6h4v6h2v-6h1zm-9 4H6v-4h6v4z"/></svg></div>',
            iconSize: [38, 46],
            iconAnchor: [19, 44],
            popupAnchor: [0, -42]
          });
          // Course : récupération (colis) et livraison (drapeau)
          const iconeCourse = (couleur, chemin) => L.divIcon({
            className: 'pin-atelier',
            html: '<div class="goutte" style="background:' + couleur + '"><svg viewBox="0 0 24 24" width="18" height="18" fill="white"><path d="' + chemin + '"/></svg></div>',
            iconSize: [38, 46], iconAnchor: [19, 44], popupAnchor: [0, -42]
          });
          const icones = {
            atelier: defaultIcon,
            depart: iconeCourse('#f59e0b', 'M20 6h-3V4l-2-2H9L7 4v2H4c-1.1 0-2 .9-2 2v11c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zM9 4h6v2H9V4z'),
            arrivee: iconeCourse('#2563eb', 'M14.4 6 14 4H5v17h2v-7h5.6l.4 2h7V6z')
          };

          const userIcon = L.divIcon({
            className: 'user-pin',
            html: '<div style="background:#38bdf8;width:24px;height:24px;border-radius:50%;border:3px solid white;box-shadow:0 0 12px #38bdf8;display:flex;align-items:center;justify-content:center;"></div>',
            iconSize: [24, 24],
            iconAnchor: [12, 12]
          });

          const activeIcon = L.divIcon({
            className: 'selected-pin',
            html: '<div style="background:#f59e0b;width:32px;height:32px;border-radius:50%;border:3px solid white;box-shadow:0 0 15px rgba(245,158,11,0.6);display:flex;align-items:center;justify-content:center;color:white;font-size:14px;font-weight:bold;"></div>',
            iconSize: [32, 32],
            iconAnchor: [16, 32],
            popupAnchor: [0, -32]
          });

          // Markers from props
          const markersData = ${JSON.stringify(safeMarkers).replace(/</g, '\\u003c')};
          markersData.forEach(m => {
            if (m.lat && m.lng) {
              const marker = L.marker([m.lat, m.lng], { icon: icones[m.icone] || defaultIcon }).addTo(map);
              if (m.title || m.snippet) {
                marker.bindPopup(
                  '<strong style="color:#10b981;font-size:13px;">' + (m.title || '') + '</strong>' +
                  (m.snippet ? '<br/><span style="font-size:11px;color:#94a3b8;">' + m.snippet + '</span>' : '')
                );
              }
              marker.on('click', () => {
                window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'marker_click', id: m.id }));
              });
            }
          });

          // User Location
          ${userLocation ? `
            L.marker([${userLocation.lat}, ${userLocation.lng}], { icon: userIcon })
              .addTo(map)
              .bindPopup('<strong style="color:#38bdf8;">Votre position</strong>');
          ` : ''}

          // Selectable point
          ${selectable ? `
            let selectedMarker = L.marker([${center.lat}, ${center.lng}], { icon: activeIcon, draggable: true }).addTo(map);
            
            selectedMarker.on('dragend', function (e) {
              const pos = selectedMarker.getLatLng();
              window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'location_selected', lat: pos.lat, lng: pos.lng }));
            });

            map.on('click', function(e) {
              selectedMarker.setLatLng(e.latlng);
              window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'location_selected', lat: e.latlng.lat, lng: e.latlng.lng }));
            });
          ` : ''}

          // Center map when bounds exist
          ${safeMarkers.length > 1 ? `
            const group = new L.featureGroup(markersData.filter(m => m.lat && m.lng).map(m => L.marker([m.lat, m.lng])));
            if (group.getLayers().length > 0) {
              map.fitBounds(group.getBounds().pad(0.15));
            }
          ` : ''}
        </script>
      </body>
    </html>
  `;

  const handleMessage = (event) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'location_selected' && onLocationSelect) {
        onLocationSelect({ lat: data.lat, lng: data.lng });
      } else if (data.type === 'marker_click' && onMarkerSelect) {
        onMarkerSelect({ id: data.id });
      }
    } catch {}
  };

  return (
    <View style={[s.cadre, { height }, style]}>
      <WebView
        ref={webViewRef}
        originWhitelist={['*']}
        source={{ html: htmlContent }}
        style={s.carte}
        onMessage={handleMessage}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        startInLoadingState={true}
        renderLoading={() => (
          <View style={[StyleSheet.absoluteFill, s.chargement]}>
            <ActivityIndicator size="small" color="#10b981" />
          </View>
        )}
      />
    </View>
  );
}

const s = StyleSheet.create({
  cadre: { width: '100%', borderRadius: 16, overflow: 'hidden' },
  carte: { flex: 1, backgroundColor: '#0b1329' },
  chargement: { backgroundColor: '#0b1329', alignItems: 'center', justifyContent: 'center' },
});
