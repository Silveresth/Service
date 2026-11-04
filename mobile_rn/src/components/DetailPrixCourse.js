/* Détail du prix d'une course / livraison, calculé par le serveur (commerce/tarifs.py) :
   le client voit comment le prix est formé avant de commander. */
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { Ligne, fcfa } from './ui';
import api from '../api/axios';
import { tr } from '../i18n';

/** Estimation serveur entre deux points ({lat, lng}) ; null tant qu'elle n'est pas connue. */
export function useEstimationCourse(depart, arrivee) {
  // L'estimation garde le trajet auquel elle correspond : un autre trajet la rend caduque
  const complet = depart?.lat != null && arrivee?.lat != null;
  const trajet = complet ? `${depart.lat},${depart.lng}>${arrivee.lat},${arrivee.lng}` : null;
  const [resultat, setResultat] = useState({ trajet: null, estimation: null });
  useEffect(() => {
    if (!trajet) return undefined;
    let actif = true;
    api
      .post('/commerce/courses/estimer/', {
        latitude_depart: Number(depart.lat).toFixed(6), longitude_depart: Number(depart.lng).toFixed(6),
        latitude_arrivee: Number(arrivee.lat).toFixed(6), longitude_arrivee: Number(arrivee.lng).toFixed(6),
      })
      .then((r) => actif && setResultat({ trajet, estimation: r.data }))
      .catch(() => actif && setResultat({ trajet, estimation: null }));
    return () => {
      actif = false;
    };
  }, [trajet]); // eslint-disable-line react-hooks/exhaustive-deps -- le trajet résume les quatre coordonnées
  return trajet && resultat.trajet === trajet ? resultat.estimation : null;
}

export default function DetailPrixCourse({ estimation }) {
  const { theme } = useTheme();
  if (!estimation?.detail) return null;
  const d = estimation.detail;
  const ligne = (libelle, valeur, fort) => (
    <View style={s.ligne}>
      <Text style={fort ? [s.libelleFort, { color: theme.textMain }] : { color: theme.textMuted }}>{tr(libelle)}</Text>
      <Text style={[fort ? s.valeurForte : s.valeur, { color: fort ? theme.primary : theme.textMain }]}>{valeur}</Text>
    </View>
  );
  return (
    <View style={s.pile}>
      {ligne(tr('Prise en charge'), fcfa(d.prise_en_charge))}
      {ligne(tr('{0} km × {1}', [d.distance_route_km, fcfa(d.prix_par_km)]), fcfa(d.prix_distance))}
      {ligne(tr('Prix de la course'), fcfa(d.total), true)}
      {d.total === d.minimum && d.prise_en_charge + d.prix_distance < d.minimum ? (
        <Text style={[s.mini, { color: theme.textSub }]}>{tr('Tarif minimum appliqué : {0}', [fcfa(d.minimum)])}</Text>
      ) : null}
      {!estimation.possible && <Ligne icone="alert-circle-outline">{tr('Trajet trop long pour une course en zémidjan (40 km maximum).')}</Ligne>}
      <Text style={[s.mini, { color: theme.textSub }]}>
        {tr('Distance par la route estimée. Arrondi aux 50 F supérieurs. Payé au livreur, rien de plus.')}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  ligne: { flexDirection: 'row', justifyContent: 'space-between' },
  libelleFort: { fontWeight: '800' },
  valeur: { fontWeight: '700' },
  valeurForte: { fontWeight: '900' },
  pile: { gap: 4 },
  mini: { fontSize: 14 },
});
