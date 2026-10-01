import React, { useRef, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Dimensions } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useLangue, LANGUES, tr } from '../i18n';
import CREDITS from '../../assets/onboarding/credits.json';
import BoutonEcouter from './BoutonEcouter';

const { width: LARGEUR } = Dimensions.get('window');

// Photos réelles (Wikimedia Commons, licences libres : auteur crédité sur chaque écran)
const ECRANS = [
  { cle: 1, image: require('../../assets/onboarding/artisans.jpg'), fichier: 'artisans.jpg', icone: 'construct' },
  { cle: 2, image: require('../../assets/onboarding/proximite.jpg'), fichier: 'proximite.jpg', icone: 'navigate' },
  { cle: 3, image: require('../../assets/onboarding/discussion.jpg'), fichier: 'discussion.jpg', icone: 'chatbubbles' },
  { cle: 4, image: require('../../assets/onboarding/paiement.jpg'), fichier: 'paiement.jpg', icone: 'shield-checkmark' },
];

export default function Onboarding({ onFinish }) {
  const { theme } = useTheme();
  const { t, langue, setLangue } = useLangue();
  const insets = useSafeAreaInsets();
  const [courant, setCourant] = useState(0);
  const defilement = useRef(null);
  const dernier = courant === ECRANS.length - 1;

  const aller = (i) => {
    setCourant(i);
    defilement.current?.scrollTo({ x: i * LARGEUR, animated: true });
  };

  return (
    <View style={[styles.conteneur, { backgroundColor: theme.bg }]}>
      <ScrollView
        ref={defilement}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setCourant(Math.round(e.nativeEvent.contentOffset.x / LARGEUR))}
      >
        {ECRANS.map((e) => {
          const credit = CREDITS.find((c) => c.fichier === e.fichier);
          return (
            <View key={e.cle} style={{ width: LARGEUR }}>
              <View style={styles.photoBloc}>
                <Image source={e.image} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
                <LinearGradient
                  colors={['rgba(0,0,0,0.35)', 'transparent', theme.bg]}
                  locations={[0, 0.45, 1]}
                  style={StyleSheet.absoluteFill}
                />
                {!!credit && (
                  <Text style={[styles.credit, { top: insets.top + 56 }]} numberOfLines={1}>
                    {t('onboarding.photo')} : {credit.auteur} · {credit.licence} {tr('· Wikimedia Commons')}
                  </Text>
                )}
              </View>
              <View style={styles.texteBloc}>
                <View style={styles.ligneEntre}>
                  <View style={[styles.pastille, { backgroundColor: theme.surface }]}>
                    <Ionicons name={e.icone} size={22} color={theme.primary} />
                  </View>
                  <BoutonEcouter cles={[`onboarding.${e.cle}.titre`, `onboarding.${e.cle}.texte`]} couleur={theme.primary} fond={theme.surface} />
                </View>
                <Text style={[styles.titre, { color: theme.textMain }]}>{t(`onboarding.${e.cle}.titre`)}</Text>
                <Text style={[styles.texte, { color: theme.textMuted }]}>{t(`onboarding.${e.cle}.texte`)}</Text>
              </View>
            </View>
          );
        })}
      </ScrollView>

      {/* En-tête : langue + passer */}
      <View style={[styles.entete, { top: insets.top + 10 }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.langues}>
          {LANGUES.map((l) => (
            <TouchableOpacity
              key={l.code}
              onPress={() => setLangue(l.code)}
              style={[styles.langue, langue === l.code && styles.langueChoisie]}
              accessibilityRole="button"
              accessibilityState={{ selected: langue === l.code }}
            >
              <Text style={[styles.langueTexte, langue === l.code && styles.langueTexteChoisie]}>{l.nom.split(' ')[0]}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <TouchableOpacity onPress={onFinish} style={styles.passer} accessibilityRole="button">
          <Text style={styles.passerTexte}>{t('commun.passer')}</Text>
        </TouchableOpacity>
      </View>

      {/* Pied : points + bouton */}
      <View style={[styles.pied, { paddingBottom: insets.bottom + 20 }]}>
        <View style={styles.points}>
          {ECRANS.map((_, i) => (
            <TouchableOpacity key={i} onPress={() => aller(i)} hitSlop={8} accessibilityLabel={`${i + 1}/${ECRANS.length}`}>
              <View
                style={[styles.point, i === courant ? [styles.pointCourant, { backgroundColor: theme.primary }] : { backgroundColor: theme.border }]}
              />
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity
          onPress={() => (dernier ? onFinish() : aller(courant + 1))}
          style={[styles.bouton, { backgroundColor: theme.primary }]}
          activeOpacity={0.85}
          accessibilityRole="button"
        >
          <Text style={styles.boutonTexte}>{dernier ? t('commun.commencer') : t('commun.suivant')}</Text>
          <Ionicons name={dernier ? 'checkmark' : 'arrow-forward'} size={18} color="#ffffff" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ligneEntre: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  langues: { gap: 6 },
  langueChoisie: { backgroundColor: '#ffffff' },
  langueTexteChoisie: { color: '#0c2340' },
  pointCourant: { width: 22 },
  conteneur: { flex: 1 },
  photoBloc: { height: '58%', overflow: 'hidden' },
  credit: {
    position: 'absolute',
    right: 12,
    left: 12,
    textAlign: 'right',
    color: 'rgba(255,255,255,0.8)',
    fontSize: 9,
  },
  texteBloc: { paddingHorizontal: 24, marginTop: -28 },
  pastille: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  titre: { fontSize: 24, fontWeight: '800', lineHeight: 30, marginBottom: 10 },
  texte: { fontSize: 15, lineHeight: 23 },
  entete: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center', gap: 10 },
  langue: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, backgroundColor: 'rgba(0,0,0,0.35)' },
  langueTexte: { color: '#ffffff', fontSize: 12, fontWeight: '700' },
  passer: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.35)' },
  passerTexte: { color: '#ffffff', fontSize: 13, fontWeight: '700' },
  pied: {
    position: 'absolute',
    left: 24,
    right: 24,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  points: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  point: { height: 8, borderRadius: 4 },
  bouton: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 15, paddingHorizontal: 26, borderRadius: 16 },
  boutonTexte: { color: '#ffffff', fontSize: 15, fontWeight: '800' },
});
