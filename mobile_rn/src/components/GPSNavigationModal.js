import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Modal, TouchableOpacity, StyleSheet, ActivityIndicator, Linking } from 'react-native';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { navigate } from '../navigation/navigationRef';

import { tr } from '../i18n';
const DEFAULT_CENTER = { lat: 6.12558, lng: 1.232456 };

const parseCoord = (v) => {
  const n = typeof v === 'string' ? parseFloat(v) : v;
  return Number.isFinite(n) ? n : null;
};

const escapeHtml = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const buildHtml = (dest, nom, adresse) => `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>html,body,#map{margin:0;padding:0;width:100%;height:100%;background:#0b1329;}</style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    var map = L.map('map', { zoomControl: false, attributionControl: false }).setView([${dest.lat}, ${dest.lng}], 14);
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);
    var destIcon = L.divIcon({
      className: 'dest-pin',
      html: '<div style="background:#0284c7;width:34px;height:34px;border-radius:50%;border:3px solid white;box-shadow:0 4px 12px rgba(2,132,199,0.45);display:flex;align-items:center;justify-content:center;color:white;font-size:15px;"></div>',
      iconSize: [34, 34], iconAnchor: [17, 34], popupAnchor: [0, -34]
    });
    var userIcon = L.divIcon({
      className: 'user-pin',
      html: '<div style="background:#ef4444;width:22px;height:22px;border-radius:50%;border:3px solid white;box-shadow:0 0 0 4px rgba(239,68,68,0.25)"></div>',
      iconSize: [22, 22], iconAnchor: [11, 11]
    });
    L.marker([${dest.lat}, ${dest.lng}], { icon: destIcon }).addTo(map)
      .bindPopup(${JSON.stringify(`<strong>${escapeHtml(nom)}</strong><br/><small>${escapeHtml(adresse)}</small>`).replace(/</g, '\\u003c')});
    var userMarker = null, routeLine = null;
    window.updateNav = function (lat, lng, coords) {
      if (userMarker) userMarker.setLatLng([lat, lng]);
      else userMarker = L.marker([lat, lng], { icon: userIcon }).addTo(map);
      if (coords && coords.length) {
        var latlngs = coords.map(function (c) { return [c[1], c[0]]; });
        if (routeLine) routeLine.setLatLngs(latlngs);
        else routeLine = L.polyline(latlngs, { color: '#0284c7', weight: 5, opacity: 0.8 }).addTo(map);
      }
      map.setView([lat, lng]);
    };
    window.resetNav = function () {
      if (userMarker) { map.removeLayer(userMarker); userMarker = null; }
      if (routeLine) { map.removeLayer(routeLine); routeLine = null; }
      map.setView([${dest.lat}, ${dest.lng}], 14);
    };
  </script>
</body>
</html>`;

/**
 * destination = { latitude, longitude, nom, adresse, telephone, reservationId?, correspondant? }
 * Avec reservationId, le bouton d'appel lance l'appel interne à l'application.
 */
export default function GPSNavigationModal({ destination, onClose }) {
  // Une nouvelle destination (ou la fermeture) repart d'un état neuf : suivi GPS arrêté, itinéraire effacé
  const cle = destination ? `${destination.latitude},${destination.longitude},${destination.nom || ''}` : 'fermee';
  return <NavigationGPS key={cle} destination={destination} onClose={onClose} />;
}

function NavigationGPS({ destination, onClose }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const webRef = useRef(null);
  const watchRef = useRef(null);
  const [navStarted, setNavStarted] = useState(false);
  const [routeSummary, setRouteSummary] = useState(null);
  const [error, setError] = useState('');

  const lat = parseCoord(destination?.latitude);
  const lng = parseCoord(destination?.longitude);
  const dest = lat !== null && lng !== null ? { lat, lng } : DEFAULT_CENTER;

  const stopWatch = () => {
    if (watchRef.current) {
      watchRef.current.remove();
      watchRef.current = null;
    }
  };

  useEffect(() => stopWatch, []);

  const onPosition = async (pos) => {
    const user = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    let coords = null;
    try {
      const res = await fetch(
        `https://router.project-osrm.org/route/v1/driving/${user.lng},${user.lat};${dest.lng},${dest.lat}?overview=full&geometries=geojson`
      );
      if (res.ok) {
        const data = await res.json();
        const route = data.routes?.[0];
        if (route) {
          setRouteSummary({
            distanceKm: route.distance ? route.distance / 1000 : null,
            durationMin: route.duration ? route.duration / 60 : null,
          });
          coords = route.geometry?.coordinates || null;
        }
      } else {
        setError(tr('Erreur de calcul d\'itinéraire (OSRM).'));
      }
    } catch (e) {
      setError(tr('Impossible de joindre le serveur d\'itinéraire.'));
    }
    webRef.current?.injectJavaScript(
      `window.updateNav && window.updateNav(${user.lat}, ${user.lng}, ${JSON.stringify(coords)}); true;`
    );
  };

  const startNavigation = async () => {
    if (lat === null || lng === null) {
      setError(tr('Coordonnées de destination invalides.'));
      return;
    }
    setError('');
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setError(tr('Permission GPS refusée. Activez la géolocalisation.'));
        return;
      }
      setNavStarted(true);
      watchRef.current = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: 5000, distanceInterval: 10 },
        onPosition
      );
    } catch (e) {
      setNavStarted(false);
      setError(tr('Position indisponible. GPS activé ?'));
    }
  };

  const stopNavigation = () => {
    stopWatch();
    setNavStarted(false);
    setRouteSummary(null);
    setError('');
    webRef.current?.injectJavaScript('window.resetNav && window.resetNav(); true;');
  };

  const handleClose = () => {
    stopWatch();
    onClose?.();
  };

  return (
    <Modal visible={!!destination} animationType="slide" onRequestClose={handleClose}>
      <View style={[styles.flex, { backgroundColor: theme.bg, paddingTop: insets.top }]}>
        {/* Header */}
        <View style={[styles.header, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
          <View style={[styles.headerIcon, styles.headerIconFond]}>
            <Ionicons name="compass" size={22} color="#0284c7" />
          </View>
          <View style={styles.flex}>
            <Text style={[styles.headerTitle, { color: theme.textMain }]} numberOfLines={1}>
              {destination?.nom}
            </Text>
            <Text style={[styles.adresse, { color: theme.textMuted }]} numberOfLines={1}>
              {destination?.adresse}
            </Text>
          </View>
          <TouchableOpacity style={[styles.closeBtn, { backgroundColor: theme.surface }]} onPress={handleClose}>
            <Ionicons name="close" size={20} color={theme.textMain} />
          </TouchableOpacity>
        </View>

        {/* Stats de navigation */}
        {navStarted && (
          <View style={[styles.statsRow, { borderBottomColor: theme.border }]}>
            <View style={styles.statItem}>
              <Ionicons name="resize" size={18} color="#38bdf8" />
              <View>
                <Text style={[styles.statVal, { color: theme.textMain }]}>
                  {routeSummary?.distanceKm != null ? tr('{0} km', [routeSummary.distanceKm.toFixed(1)]) : '…'}
                </Text>
                <Text style={[styles.mini, { color: theme.textSub }]}>{tr('Distance')}</Text>
              </View>
            </View>
            <View style={styles.statItem}>
              <Ionicons name="time" size={18} color="#a855f7" />
              <View>
                <Text style={[styles.statVal, { color: theme.textMain }]}>
                  {routeSummary?.durationMin != null ? tr('{0} min', [Math.round(routeSummary.durationMin)]) : '…'}
                </Text>
                <Text style={[styles.mini, { color: theme.textSub }]}>{tr('Durée estimée')}</Text>
              </View>
            </View>
          </View>
        )}

        {/* Carte */}
        <View style={styles.flex}>
          {!!destination && (
            <WebView
              ref={webRef}
              originWhitelist={['*']}
              source={{ html: buildHtml(dest, destination?.nom, destination?.adresse) }}
              style={styles.carte}
              javaScriptEnabled
              domStorageEnabled
              startInLoadingState
              renderLoading={() => (
                <View style={[StyleSheet.absoluteFill, styles.loading]}>
                  <ActivityIndicator color="#38bdf8" />
                  <Text style={styles.chargementTexte}>{tr('Chargement de la carte…')}</Text>
                </View>
              )}
            />
          )}
        </View>

        {/* Bas : erreur + actions */}
        <View style={[styles.footer, { backgroundColor: theme.card, borderTopColor: theme.border, paddingBottom: insets.bottom + 14 }]}>
          {!!error && (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={16} color="#ef4444" />
              <Text style={styles.erreurTexte}>{tr(error)}</Text>
            </View>
          )}
          <View style={styles.boutons}>
            {!navStarted ? (
              <TouchableOpacity style={[styles.mainBtn, styles.bleu]} onPress={startNavigation}>
                <Ionicons name="navigate" size={18} color="#ffffff" />
                <Text style={styles.mainBtnText}>{tr('Démarrer la navigation')}</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[styles.mainBtn, styles.bordure, { backgroundColor: theme.surface, borderColor: theme.border }]}
                onPress={stopNavigation}
              >
                <Ionicons name="stop-circle" size={18} color="#ef4444" />
                <Text style={[styles.mainBtnText, { color: theme.textMain }]}>{tr('Arrêter le GPS')}</Text>
              </TouchableOpacity>
            )}
            {(!!destination?.reservationId || !!destination?.telephone) && (
              <TouchableOpacity
                style={[styles.callBtn, styles.appelBordure]}
                accessibilityLabel={tr('Appeler')}
                onPress={() => {
                  if (destination.reservationId) {
                    // Appel audio interne (WebRTC) lié à la réservation
                    const params = { reservationId: destination.reservationId, correspondant: destination.correspondant };
                    handleClose();
                    navigate('Call', params);
                  } else {
                    Linking.openURL(`tel:${String(destination.telephone).replace(/[^\d+]/g, '')}`);
                  }
                }}
              >
                <Ionicons name="call" size={18} color="#38bdf8" />
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  headerIconFond: { backgroundColor: 'rgba(2,132,199,0.15)' },
  adresse: { fontSize: 12, marginTop: 2 },
  mini: { fontSize: 11 },
  carte: { flex: 1, backgroundColor: '#0b1329' },
  chargementTexte: { color: '#64748b', marginTop: 8, fontSize: 13 },
  erreurTexte: { color: '#ef4444', fontSize: 12, flex: 1 },
  boutons: { flexDirection: 'row', gap: 8 },
  bleu: { backgroundColor: '#0284c7' },
  bordure: { borderWidth: 1 },
  appelBordure: { borderColor: 'rgba(2,132,199,0.3)' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderBottomWidth: 1,
  },
  headerIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  statItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
  },
  statVal: {
    fontSize: 15,
    fontWeight: '800',
  },
  loading: {
    backgroundColor: '#0b1329',
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    padding: 14,
    borderTopWidth: 1,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(239,68,68,0.1)',
    marginBottom: 10,
  },
  mainBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 12,
  },
  mainBtnText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 14,
  },
  callBtn: {
    width: 48,
    borderRadius: 12,
    borderWidth: 1.5,
    backgroundColor: 'rgba(2,132,199,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
