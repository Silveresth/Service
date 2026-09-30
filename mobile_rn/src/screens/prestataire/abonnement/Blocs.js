// Blocs de l'écran d'abonnement : plan actuel et solde, bannière, carte d'une formule.
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE } from '../../../theme/mesures';
import { NOM_PLAN } from './constantes';
import { tr } from '../../../i18n';

export function PlanActuel({ profil, actuel, solde, onRecharger }) {
  const { theme } = useTheme();
  return (
    <View style={[s.carte, s.planActuel, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={s.entete}>
        <View>
          <Text style={[s.etiquette, { color: theme.textMuted }]}>{tr('PLAN ACTUEL')}</Text>
          <Text style={[s.titre, { color: theme.textMain }]}>{tr(NOM_PLAN[actuel] || 'Standard')}</Text>
          {!!profil?.date_expiration_abonnement && (
            <Text style={[s.expiration, { color: theme.textMuted }]}>
              {tr('Expire le')} {new Date(profil.date_expiration_abonnement).toLocaleDateString('fr-FR')}
            </Text>
          )}
        </View>
        <View style={s.droite}>
          <Text style={[s.etiquette, { color: theme.textMuted }]}>{tr('SOLDE')}</Text>
          <Text style={[s.prix, s.vert]}>
            {solde.toLocaleString('fr-FR')} {tr('FCFA')}
          </Text>
        </View>
      </View>
      <TouchableOpacity style={s.recharger} onPress={onRecharger}>
        <Text style={s.rechargerTexte}>{tr('Recharger mon solde')}</Text>
      </TouchableOpacity>
    </View>
  );
}

export function Banniere() {
  return (
    <LinearGradient colors={['#059669', '#047857']} style={s.banniere} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
      <View style={s.banniereIcone}>
        <Ionicons name="sparkles" size={24} color="#ffffff" />
      </View>
      <Text style={s.banniereTitre}>{tr('Boostez vos clients & chantiers')}</Text>
      <Text style={s.banniereTexte}>
        {tr('Apparaissez en priorité lors des recherches de services et devis à Lomé et dans tout le Togo.')}
      </Text>
    </LinearGradient>
  );
}

const libelleBadge = (badge) => (badge === 'elite' ? tr('ÉLITE') : tr('POPULAIRE'));

/** formule : voir FORMULES (constantes.js). */
export function CarteFormule({ formule: f, choisie, active, dejaPayee, onChoisir }) {
  const { theme } = useTheme();
  const couleur = f.couleur || theme.primary;
  const couleurAvantage = f.couleur || ETAT.succes;
  return (
    <TouchableOpacity
      style={[s.carte, s.formule, { backgroundColor: theme.card, borderColor: choisie ? couleur : theme.border }, choisie && s.choisie]}
      onPress={onChoisir}
      activeOpacity={0.8}
    >
      {!!f.badge && (
        <View style={[s.badge, { backgroundColor: f.couleur }]}>
          <Text style={s.badgeTexte}>{libelleBadge(f.badge)}</Text>
        </View>
      )}
      <View style={s.entete}>
        <View style={s.flex}>
          <Text style={[s.titre, { color: theme.textMain }]}>
            {tr(f.titre)} {active ? tr('(actif)') : ''}
          </Text>
          <Text style={[s.sous, { color: theme.textMuted }]}>
            {dejaPayee && !active ? tr('Déjà payé — réactivation gratuite') : tr(f.sous)}
          </Text>
        </View>
        <Text style={[s.prix, { color: f.couleur || theme.textMain }]}>{tr(f.prix)}</Text>
      </View>
      <View style={s.avantages}>
        {f.avantages.map((a) => (
          <View key={a} style={s.avantage}>
            <Ionicons name="checkmark-circle" size={16} color={couleurAvantage} />
            <Text style={[s.sous, { color: f.avantagesDiscrets ? theme.textMuted : theme.textMain }]}>{tr(a)}</Text>
          </View>
        ))}
      </View>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  carte: { borderRadius: ESPACE.xl, borderWidth: 1, padding: 18 },
  planActuel: { marginBottom: ESPACE.l },
  formule: { marginBottom: 14 },
  choisie: { borderWidth: 2 },
  entete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, gap: ESPACE.s },
  droite: { alignItems: 'flex-end' },
  etiquette: { fontSize: TEXTE.petit, fontWeight: '700' },
  titre: { fontSize: 16, fontWeight: '800' },
  expiration: { fontSize: TEXTE.secondaire, marginTop: 2 },
  sous: { fontSize: TEXTE.normal },
  prix: { fontSize: TEXTE.corps, fontWeight: '800' },
  vert: { color: ETAT.succes },
  recharger: { paddingVertical: 14, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: ETAT.succes },
  rechargerTexte: { color: '#ffffff', fontWeight: '800', fontSize: 14 },
  banniere: { borderRadius: 22, padding: 18, marginBottom: ESPACE.l },
  banniereIcone: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: ESPACE.s + 2,
  },
  banniereTitre: { color: '#ffffff', fontSize: 18, fontWeight: '800' },
  banniereTexte: { color: 'rgba(255,255,255,0.85)', fontSize: TEXTE.normal, marginTop: ESPACE.xs, lineHeight: 18 },
  badge: { position: 'absolute', top: -10, right: 18, paddingHorizontal: ESPACE.s, paddingVertical: 3, borderRadius: RAYON.petit },
  badgeTexte: { color: '#ffffff', fontSize: TEXTE.mini, fontWeight: '800' },
  avantages: { gap: ESPACE.s },
  avantage: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.s },
});
