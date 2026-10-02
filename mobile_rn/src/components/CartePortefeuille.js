/* Portefeuille du compte (boutique, livreur, artisan) : solde, alerte si trop bas, accès à
   « Ma formule » pour recharger. Rechargé à chaque affichage de l'écran. */
import React, { useCallback, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import api from '../api/axios';
import { useTheme } from '../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../theme/mesures';
import { tr } from '../i18n';

/** texte : ce qui est prélevé pour cette activité (ex. « 15 % de chaque course »). */
export default function CartePortefeuille({ navigation, texte }) {
  const { theme } = useTheme();
  const [etat, setEtat] = useState(null);

  useFocusEffect(
    useCallback(() => {
      api.get('/formule/').then((r) => setEtat(r.data)).catch(() => {});
    }, [])
  );

  if (!etat) return null;
  const solde = Number(etat.solde || 0);
  const couleur = etat.portefeuille_bloque ? ETAT.danger : solde < 0 ? ETAT.attention : ETAT.succes;
  return (
    <TouchableOpacity
      style={[s.carte, { backgroundColor: theme.card, borderColor: etat.portefeuille_bloque ? ETAT.danger : theme.border }]}
      onPress={() => navigation.navigate('MonAbonnement')}
      activeOpacity={0.8}
    >
      <View style={[s.icone, { backgroundColor: teinte(couleur, 0.15) }]}>
        <Ionicons name={etat.portefeuille_bloque ? 'lock-closed' : 'wallet'} size={20} color={couleur} />
      </View>
      <View style={s.flex}>
        <Text style={[s.titre, { color: theme.textMain }]}>
          {tr('Portefeuille')} : <Text style={{ color: couleur }}>{solde.toLocaleString('fr-FR')} {tr('FCFA')}</Text>
        </Text>
        <Text style={[s.texte, { color: theme.textSub }]}>
          {etat.portefeuille_bloque ? tr('Rechargez-le pour accepter de nouveaux travaux.') : texte}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={theme.textSub} />
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  carte: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.m, padding: ESPACE.m, borderRadius: RAYON.carte, borderWidth: 1 },
  icone: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  titre: { fontWeight: '800', fontSize: TEXTE.normal },
  texte: { fontSize: TEXTE.secondaire, marginTop: 2 },
});
