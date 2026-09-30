/* Mode « Trouver vite » : choix du métier, radar pendant la recherche et l'attente de
   confirmation, puis résultat. express = useExpressMatch (même moteur que l'accueil). */
import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, Animated, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE } from '../../../theme/mesures';
import { formatDistance } from '../../../utils/geo';
import { CategoryIcon } from '../../../utils/categories';
import commun from './styles';
import { tr } from '../../../i18n';

function ChoixMetier({ categories, onChoisir }) {
  const { theme } = useTheme();
  return (
    <View>
      <View style={[s.hero, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <View style={[s.heroIcone, { backgroundColor: theme.surface }]}>
          <Ionicons name="locate" size={24} color={theme.primary} />
        </View>
        <View style={commun.flex}>
          <Text style={[s.heroTitre, { color: theme.textMain }]}>{tr('Affectation automatique ultra-rapide')}</Text>
          <Text style={[commun.sousTexte, s.heroTexte, { color: theme.textSub }]}>
            {tr('Choisissez la spécialité : une demande urgente est envoyée à l\'artisan le plus proche. Sans réponse sous 30 s, elle passe automatiquement au suivant.')}
          </Text>
        </View>
      </View>

      <Text style={[s.titreSection, { color: theme.textMain }]}>{tr('Choisissez le métier :')}</Text>
      <View style={s.metiers}>
        {categories.map((c) => (
          <TouchableOpacity
            key={c.id}
            style={[s.metier, { backgroundColor: theme.card, borderColor: theme.border }]}
            onPress={() => onChoisir(c)}
            activeOpacity={0.7}
          >
            <View style={[s.metierIcone, { backgroundColor: theme.surface }]}>
              <CategoryIcon nom={c.nom} size={20} color={theme.primary} />
            </View>
            <Text style={[s.metierNom, { color: theme.textMain }]}>{tr(c.nom)}</Text>
            <View style={[s.fleche, { backgroundColor: theme.surface }]}>
              <Ionicons name="arrow-forward" size={16} color={theme.primary} />
            </View>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

function Radar({ express }) {
  const { theme } = useTheme();
  const [pulsation] = useState(() => new Animated.Value(1)); // valeur animée stable
  const attente = express.step === 'waiting';
  const couleur = attente ? ETAT.attention : theme.primary;

  // Pulsation du radar tant que la recherche ou l'attente dure (le composant n'existe que pendant ce temps)
  useEffect(() => {
    const boucle = Animated.loop(
      Animated.sequence([
        Animated.timing(pulsation, { toValue: 1.4, duration: 800, useNativeDriver: true }),
        Animated.timing(pulsation, { toValue: 1, duration: 800, useNativeDriver: true }),
      ])
    );
    boucle.start();
    return () => boucle.stop();
  }, [pulsation]);

  const m = express.currentMatch;
  return (
    <View style={[s.radar, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <Animated.View style={[s.pulsation, { borderColor: couleur, transform: [{ scale: pulsation }] }]} />
      <View style={[s.centre, { backgroundColor: couleur }]}>
        {attente ? <Text style={s.decompte}>{express.countdown}</Text> : <Ionicons name="radio" size={36} color="#ffffff" />}
      </View>
      <Text style={[s.radarTitre, { color: theme.textMain }]}>{attente ? tr('En attente de confirmation…') : express.loadingText}</Text>
      <Text style={[commun.sousTexte, s.radarTexte, { color: theme.textSub }]}>
        {attente && m ? `${m.prestataire} · ${m.nom} · ${formatDistance(m.distance)}` : tr('Métier : {0}', [express.category?.nom || ''])}
      </Text>
      {attente && (
        <>
          <Text style={[commun.sousTexte, s.rang, { color: theme.textSub }]}>
            {tr('Artisan')} {express.currentIdx + 1} / {express.matches.length}
          </Text>
          <TouchableOpacity style={[commun.boutonContour, s.annuler, { borderColor: theme.border }]} onPress={express.reset}>
            <Text style={[commun.boutonContourTexte, { color: theme.textMuted }]}>{tr('Annuler la demande')}</Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}

function Succes({ express, navigation }) {
  const { theme } = useTheme();
  const m = express.currentMatch;
  return (
    <View style={[commun.resultat, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <Ionicons name="checkmark-circle" size={54} color={ETAT.succes} style={s.iconeSucces} />
      <Text style={[commun.resultatTitre, { color: theme.textMain }]}>{tr('Artisan confirmé !')}</Text>
      <View style={[s.artisan, { backgroundColor: theme.surface }]}>
        <Text style={[s.artisanNom, { color: theme.textMain }]}>{m?.prestataire}</Text>
        <Text style={[s.artisanDetail, { color: theme.textSub }]}>
          {m?.nom} • {formatDistance(m?.distance)}
        </Text>
      </View>
      <View style={s.boutons}>
        <TouchableOpacity
          style={[commun.boutonContour, commun.flex, { borderColor: theme.border }]}
          onPress={() => {
            express.reset();
            navigation.navigate('Reservations');
          }}
        >
          <Text style={[commun.boutonContourTexte, { color: theme.textMuted }]}>{tr('Mes réservations')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[commun.boutonPlein, s.contacter, { backgroundColor: theme.primary }]}
          onPress={() => {
            const id = express.bookingId;
            express.reset();
            navigation.navigate('Chat', { reservationId: id });
          }}
        >
          <Text style={commun.boutonPleinTexte}>{tr('Contacter l\'artisan')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function Echec({ express }) {
  const { theme } = useTheme();
  return (
    <View style={[commun.resultat, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <Ionicons name="sad-outline" size={50} color={ETAT.danger} />
      <Text style={[commun.resultatTitre, { color: theme.textMain }]}>{tr('Aucun artisan disponible')}</Text>
      <Text style={[s.echecTexte, { color: theme.textMuted }]}>{tr(express.error)}</Text>
      <TouchableOpacity style={[commun.boutonPlein, s.reessayer, { backgroundColor: theme.primary }]} onPress={express.reset}>
        <Text style={commun.boutonPleinTexte}>{tr('Réessayer')}</Text>
      </TouchableOpacity>
    </View>
  );
}

export default function RadarExpress({ express, categories, onChoisir, navigation }) {
  return (
    <View style={commun.espaceHaut}>
      {express.step === 'select' && <ChoixMetier categories={categories} onChoisir={onChoisir} />}
      {(express.step === 'radar' || express.step === 'waiting') && <Radar express={express} />}
      {express.step === 'success' && <Succes express={express} navigation={navigation} />}
      {express.step === 'failure' && <Echec express={express} />}
    </View>
  );
}

const s = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', padding: ESPACE.l, borderRadius: 18, borderWidth: 1, gap: ESPACE.m },
  heroIcone: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  heroTitre: { fontSize: 14, fontWeight: '800' },
  heroTexte: { lineHeight: 16 },
  titreSection: { fontSize: 14, fontWeight: '800', marginTop: 18 },
  metiers: { gap: ESPACE.s + 2, marginTop: ESPACE.s + 2 },
  metier: { flexDirection: 'row', alignItems: 'center', padding: ESPACE.m, borderRadius: 14, borderWidth: 1, gap: ESPACE.m },
  metierIcone: { width: 38, height: 38, borderRadius: RAYON.moyen, alignItems: 'center', justifyContent: 'center' },
  metierNom: { fontSize: 14, fontWeight: '700', flex: 1 },
  fleche: { width: 28, height: 28, borderRadius: RAYON.petit, alignItems: 'center', justifyContent: 'center' },
  radar: { alignItems: 'center', justifyContent: 'center', paddingVertical: 48, borderRadius: ESPACE.xl, borderWidth: 1 },
  pulsation: { position: 'absolute', width: 150, height: 150, borderRadius: 75, borderWidth: 2 },
  centre: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center' },
  decompte: { color: '#ffffff', fontSize: 26, fontWeight: '900' },
  radarTitre: { fontSize: TEXTE.corps, fontWeight: '800', marginTop: 24 },
  radarTexte: { marginTop: ESPACE.xs },
  rang: { marginTop: 6 },
  annuler: { marginTop: ESPACE.l, paddingHorizontal: ESPACE.xl },
  iconeSucces: { marginBottom: ESPACE.s },
  artisan: { width: '100%', padding: 14, borderRadius: RAYON.champ, marginTop: 14, alignItems: 'center' },
  artisanNom: { fontSize: 14, fontWeight: '800' },
  artisanDetail: { fontSize: TEXTE.normal, marginTop: 2 },
  boutons: { flexDirection: 'row', gap: ESPACE.s + 2, width: '100%', marginTop: ESPACE.xl },
  contacter: { flex: 1.5 },
  echecTexte: { fontSize: TEXTE.normal, textAlign: 'center', marginTop: 6 },
  reessayer: { marginTop: ESPACE.xl, alignSelf: 'stretch' },
});
