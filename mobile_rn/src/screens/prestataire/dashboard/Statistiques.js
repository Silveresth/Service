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
            <Ionicons name={c.icone} size={26} color={c.couleur} />
          </View>
          <View style={s.texte}>
            <Text style={[s.valeur, { color: theme.textMain }]}>{c.val}</Text>
            <Text style={[s.libelle, { color: theme.textMuted }]} numberOfLines={2}>{tr(c.label)}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

export function AccesRapides({ navigation, onPortfolio }) {
  const { theme } = useTheme();
  const acces = [
    // (Services et réservations sont dans la barre de navigation)
    { label: tr('Demandes de devis'), icone: 'pricetags', couleur: ETAT.bleu, onPress: () => navigation.navigate('DevisArtisan') },
    { label: tr('Boutique'), icone: 'storefront', couleur: '#d97706', onPress: () => navigation.navigate('Materiaux') },
    { label: tr('Mon atelier'), icone: 'business', couleur: '#8b5cf6', onPress: () => navigation.navigate('MonAtelier') },
    { label: tr('Mon portfolio'), icone: 'images', couleur: ETAT.violet, onPress: onPortfolio },
  ];
  return (
    <View style={s.acces}>
      {acces.map((a) => (
        <TouchableOpacity key={a.label} style={[s.tuile, { backgroundColor: theme.card, borderColor: theme.border }]} onPress={a.onPress} accessibilityRole="button">
          <View style={[s.tuileIcone, { backgroundColor: teinte(a.couleur, 0.14) }]}>
            <Ionicons name={a.icone} size={34} color={a.couleur} />
          </View>
          <Text style={[s.tuileTexte, { color: theme.textMain }]} numberOfLines={2}>{tr(a.label)}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  grille: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACE.s, marginBottom: ESPACE.m + 2 },
  carte: { width: '48.5%', flexDirection: 'row', alignItems: 'center', gap: ESPACE.s + 2, borderRadius: RAYON.carte, borderWidth: 1.5, padding: ESPACE.m },
  icone: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  texte: { flex: 1 },
  valeur: { fontSize: 20, fontWeight: '900' },
  libelle: { fontSize: TEXTE.petit, fontWeight: '600', marginTop: 2 },
  acces: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 18 },
  tuile: { width: '48%', flexGrow: 1, minHeight: 130, alignItems: 'center', justifyContent: 'center', padding: ESPACE.m, borderRadius: RAYON.grand, borderWidth: 1.5, gap: 8 },
  tuileIcone: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  tuileTexte: { fontSize: TEXTE.corps, fontWeight: '800', textAlign: 'center' },
});
