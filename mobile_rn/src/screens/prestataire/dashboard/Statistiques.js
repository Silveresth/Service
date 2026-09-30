/* Chiffres clés et accès rapides du tableau de bord. */
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';
import { badgeNiveau } from './constantes';
import { tr } from '../../../i18n';

export function Statistiques({ stats, nbReservations }) {
  const { theme } = useTheme();
  const nbServices = stats?.services_count || 0;
  const total = stats?.total_reservations || nbReservations;
  const badge = badgeNiveau(nbServices);
  const chiffres = [
    { val: stats?.avg_note ? `${Number(stats.avg_note).toFixed(1)} ★` : '—', label: tr('Avis clients ({0})', [stats?.nb_notes || 0]), couleur: ETAT.attention, icone: 'star' },
    { val: `${Number(stats?.acceptance_rate || 0).toFixed(0)}%`, label: tr('Taux d\'acceptation'), couleur: ETAT.info, icone: 'trending-up' },
    { val: String(nbServices), label: tr('Services actifs'), couleur: ETAT.succes, icone: 'grid' },
    { val: `${total * 10 + nbServices * 5} pts`, label: tr('Niveau {0}', [tr(badge.level)]), couleur: badge.color, icone: badge.icon },
  ];
  return (
    <View style={s.grille}>
      {chiffres.map((c) => (
        <View key={c.icone} style={[s.carte, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={[s.icone, { backgroundColor: teinte(c.couleur, 0.12) }]}>
            <Ionicons name={c.icone} size={18} color={c.couleur} />
          </View>
          <View style={s.texte}>
            <Text style={[s.valeur, { color: theme.textMain }]}>{c.val}</Text>
            <Text style={[s.libelle, { color: theme.textMuted }]} numberOfLines={1}>{tr(c.label)}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

export function AccesRapides({ navigation, onPortfolio }) {
  const { theme } = useTheme();
  const acces = [
    { label: tr('Demandes de devis'), icone: 'pricetags', couleur: ETAT.bleu, onPress: () => navigation.navigate('DevisArtisan') },
    { label: tr('Ajouter service'), icone: 'add-circle', couleur: theme.primary, onPress: () => navigation.navigate('AjouterService') },
    { label: tr('Matériaux'), icone: 'hammer', couleur: '#d97706', onPress: () => navigation.navigate('Materiaux') },
    { label: tr('Mes services'), icone: 'list', couleur: ETAT.succes, onPress: () => navigation.navigate('MesServices') },
    { label: tr('Mon atelier'), icone: 'storefront', couleur: '#8b5cf6', onPress: () => navigation.navigate('MonAtelier') },
    { label: tr('Mon portfolio'), icone: 'images', couleur: ETAT.violet, onPress: onPortfolio },
    { label: tr('Toutes mes réservations'), icone: 'calendar', couleur: ETAT.attention, onPress: () => navigation.navigate('Reservations') },
  ];
  return (
    <View style={s.acces}>
      {acces.map((a) => (
        <TouchableOpacity key={a.label} style={[s.tuile, { backgroundColor: theme.card, borderColor: theme.border }]} onPress={a.onPress} accessibilityRole="button">
          <Ionicons name={a.icone} size={18} color={a.couleur} />
          <Text style={[s.tuileTexte, { color: theme.textMain }]} numberOfLines={1}>{tr(a.label)}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  grille: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACE.s, marginBottom: ESPACE.m + 2 },
  carte: { width: '48.8%', flexDirection: 'row', alignItems: 'center', gap: ESPACE.s + 2, borderRadius: RAYON.carte, borderWidth: 1, padding: ESPACE.m },
  icone: { width: 36, height: 36, borderRadius: RAYON.moyen, alignItems: 'center', justifyContent: 'center' },
  texte: { flex: 1 },
  valeur: { fontSize: 16, fontWeight: '900' },
  libelle: { fontSize: TEXTE.mini, fontWeight: '600', marginTop: 2 },
  acces: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACE.s, marginBottom: 18 },
  tuile: { flexGrow: 1, minWidth: '30%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: ESPACE.s + 2, paddingHorizontal: ESPACE.s, borderRadius: RAYON.champ, borderWidth: 1, gap: 6 },
  tuileTexte: { fontSize: TEXTE.petit, fontWeight: '700' },
});
