/* Carte d'une formule d'abonnement (prestataire ou client) : titre, prix, badge,
   avantages. formule = { titre, sous, prix, couleur (null = couleur du thème),
   badge ('populaire' | 'elite' | 'recommande'), avantages, avantagesDiscrets }. */
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE } from '../theme/mesures';
import { tr } from '../i18n';

const libelleBadge = (badge) => {
  if (badge === 'elite') return tr('ÉLITE');
  if (badge === 'recommande') return tr('RECOMMANDÉ');
  if (badge === 'entreprise') return tr('ENTREPRISES');
  return tr('POPULAIRE');
};

/** sousTitre : remplace le sous-titre de la formule (ex. « déjà payé ») ; style : marges éventuelles. */
export default function CarteFormule({ formule: f, choisie, active, sousTitre, onChoisir, style }) {
  const { theme } = useTheme();
  const couleur = f.couleur || theme.primary;
  return (
    <TouchableOpacity
      style={[s.carte, style, { backgroundColor: theme.card, borderColor: choisie ? couleur : theme.border }, choisie && s.choisie]}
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
          <Text style={[s.texte, { color: theme.textMuted }]}>{sousTitre || tr(f.sous)}</Text>
        </View>
        <Text style={[s.prix, { color: f.couleur || theme.textMain }]}>{tr(f.prix)}</Text>
      </View>
      <View style={s.avantages}>
        {f.avantages.map((a) => (
          <View key={a} style={s.avantage}>
            <Ionicons name="checkmark-circle" size={16} color={f.couleur || ETAT.succes} />
            <Text style={[s.texte, { color: f.avantagesDiscrets ? theme.textMuted : theme.textMain }]}>{tr(a)}</Text>
          </View>
        ))}
      </View>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  carte: { borderRadius: ESPACE.xl, borderWidth: 1, padding: 18 },
  choisie: { borderWidth: 2 },
  entete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, gap: ESPACE.s },
  titre: { fontSize: 16, fontWeight: '800' },
  texte: { fontSize: TEXTE.normal },
  prix: { fontSize: TEXTE.corps, fontWeight: '800' },
  badge: { position: 'absolute', top: -10, right: 18, paddingHorizontal: ESPACE.s, paddingVertical: 3, borderRadius: RAYON.petit },
  badgeTexte: { color: '#ffffff', fontSize: TEXTE.mini, fontWeight: '800' },
  avantages: { gap: ESPACE.s },
  avantage: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.s },
});
