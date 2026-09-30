/* Fenêtre « J'ai besoin d'un artisan » : mode express (le plus proche est prévenu,
   30 s pour accepter) ou renvoi vers la recherche guidée. express = useExpressMatch. */
import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Animated, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Fenetre from '../../../components/Fenetre';
import { useTheme } from '../../../context/ThemeContext';
import { useLangue, tr } from '../../../i18n';
import { CategoryIcon } from '../../../utils/categories';
import { ESPACE, ETAT, RAYON, TEXTE } from '../../../theme/mesures';

function Onglets({ actif, onChoisir }) {
  const { theme } = useTheme();
  const { t } = useLangue();
  const modes = [
    { id: 'express', icone: 'flash', libelle: t('trouver.vite') },
    { id: 'guided', icone: 'options', libelle: t('trouver.guidee') },
  ];
  return (
    <View style={[s.onglets, { backgroundColor: theme.surface }]}>
      {modes.map((m) => {
        const choisi = actif === m.id;
        return (
          <TouchableOpacity key={m.id} style={[s.onglet, choisi && [s.ongletActif, { backgroundColor: theme.card }]]} onPress={() => onChoisir(m.id)}>
            <Ionicons name={m.icone} size={15} color={choisi ? theme.primary : theme.textSub} />
            <Text style={[s.ongletTexte, { color: choisi ? theme.textMain : theme.textSub }]}>{m.libelle}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function BoutonPlein({ texte, onPress }) {
  const { theme } = useTheme();
  return (
    <TouchableOpacity style={[s.bouton, { backgroundColor: theme.primary }]} onPress={onPress}>
      <Text style={s.boutonTexte}>{texte}</Text>
    </TouchableOpacity>
  );
}

function ChoixMetier({ categories, onChoisir }) {
  const { theme } = useTheme();
  return (
    <View>
      <Text style={[s.consigne, { color: theme.textMuted }]}>{tr('Quel métier ? L’artisan disponible le plus proche sera prévenu :')}</Text>
      <ScrollView style={s.metiers} contentContainerStyle={s.metiersContenu}>
        {categories.map((c) => (
          <TouchableOpacity key={c.id} style={[s.metier, { backgroundColor: theme.surface, borderColor: theme.border }]} onPress={() => onChoisir(c)}>
            <CategoryIcon nom={c.nom} size={20} color={theme.primary} />
            <Text style={[s.metierNom, { color: theme.textMain }]}>{tr(c.nom)}</Text>
            <Ionicons name="chevron-forward" size={16} color={theme.textSub} />
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

function Recherche({ express }) {
  const { theme } = useTheme();
  const [pulsation] = useState(() => new Animated.Value(1)); // valeur animée stable
  // Pulsation tant que le radar est affiché
  useEffect(() => {
    const boucle = Animated.loop(
      Animated.sequence([
        Animated.timing(pulsation, { toValue: 1.35, duration: 750, useNativeDriver: true }),
        Animated.timing(pulsation, { toValue: 1, duration: 750, useNativeDriver: true }),
      ])
    );
    boucle.start();
    return () => boucle.stop();
  }, [pulsation]);
  return (
    <View style={[s.centre, s.radar]}>
      <Animated.View style={[s.pulsation, { borderColor: theme.primary, transform: [{ scale: pulsation }] }]} />
      <View style={[s.point, { backgroundColor: theme.primary }]}>
        <Ionicons name="radio" size={28} color="#ffffff" />
      </View>
      <Text style={[s.etatTitre, { color: theme.textMain }]}>{express.loadingText || tr('Recherche en cours...')}</Text>
      <Text style={[s.etatTexte, { color: theme.textSub }]}>
        {tr('Catégorie :')} {express.category?.nom}
      </Text>
    </View>
  );
}

function Attente({ express }) {
  const { theme } = useTheme();
  const m = express.currentMatch;
  return (
    <View style={[s.centre, s.attente]}>
      <View style={[s.point, s.pointAttente]}>
        <Text style={s.decompte}>{express.countdown}</Text>
      </View>
      <Text style={[s.etatTitre, { color: theme.textMain }]}>{tr('En attente de confirmation…')}</Text>
      <Text style={[s.etatTexte, s.texteCentre, { color: theme.textMuted }]}>
        {m?.prestataire || tr('Artisan')} — {m?.nom}
        {m?.distance != null ? tr('({0} km)', [Number(m.distance).toFixed(1)]) : ''}
      </Text>
      <Text style={[s.rang, { color: theme.textSub }]}>
        {tr('Prestataire')} {express.currentIdx + 1} / {express.matches.length}
      </Text>
    </View>
  );
}

function Resultat({ icone, couleur, titre, texte, children }) {
  const { theme } = useTheme();
  return (
    <View style={[s.centre, s.resultat]}>
      <Ionicons name={icone} size={48} color={couleur} style={s.resultatIcone} />
      <Text style={[s.titre, s.espaceTitre, { color: theme.textMain }]}>{titre}</Text>
      <Text style={[s.etatTexte, s.texteCentre, s.marges, { color: theme.textMuted }]}>{texte}</Text>
      {children}
    </View>
  );
}

function Guidee({ onContinuer }) {
  const { theme } = useTheme();
  return (
    <View style={[s.centre, s.resultat]}>
      <View style={[s.guideeIcone, { backgroundColor: theme.surface }]}>
        <Ionicons name="sparkles" size={32} color={theme.primary} />
      </View>
      <Text style={[s.titre, s.espaceGuidee, { color: theme.textMain }]}>{tr('Décrire mon besoin en détail')}</Text>
      <Text style={[s.etatTexte, s.texteCentre, s.marges, s.guideeTexte, { color: theme.textMuted }]}>
        {tr('Indiquez votre budget, la date et la distance : on vous propose les artisans qui correspondent.')}
      </Text>
      <BoutonPlein texte={tr('Continuer')} onPress={onContinuer} />
    </View>
  );
}

/** onAller(route, params) ferme la fenêtre puis navigue. */
export default function FenetreTrouver({ visible, onFermer, express, categories, onChoisirMetier, onAller }) {
  const { theme } = useTheme();
  const { t } = useLangue();
  const [mode, setMode] = useState('express');
  const fermer = () => {
    setMode('express');
    onFermer();
  };
  const aller = (route, params) => {
    setMode('express');
    onAller(route, params);
  };

  return (
    <Fenetre visible={visible} titre={t('accueil.besoin')} sousTitre={tr('Choisissez le métier : on prévient l’artisan le plus proche')} onFermer={fermer}>
      <Onglets actif={mode} onChoisir={setMode} />
      {mode === 'express' ? (
        <View style={s.contenu}>
          {express.step === 'select' && <ChoixMetier categories={categories} onChoisir={onChoisirMetier} />}
          {express.step === 'radar' && <Recherche express={express} />}
          {express.step === 'waiting' && <Attente express={express} />}
          {express.step === 'failure' && (
            <Resultat icone="sad-outline" couleur={ETAT.danger} titre={tr('Aucun artisan disponible')} texte={tr(express.error)}>
              <BoutonPlein texte={tr('Réessayer')} onPress={() => express.reset()} />
            </Resultat>
          )}
          {express.step === 'success' && (
            <Resultat
              icone="checkmark-circle"
              couleur={ETAT.succes}
              titre={tr('Artisan confirmé !')}
              texte={`${express.currentMatch?.prestataire || tr('Un artisan')} ${tr('a accepté votre demande express et arrive à votre position. Vous pouvez discuter avec lui dès maintenant.')}`}
            >
              <BoutonPlein texte={tr('Contacter l\'artisan')} onPress={() => aller('Chat', { reservationId: express.bookingId })} />
              <TouchableOpacity style={s.lien} onPress={() => aller('Reservations')}>
                <Text style={[s.lienTexte, { color: theme.primary }]}>{tr('Voir mes réservations')}</Text>
              </TouchableOpacity>
            </Resultat>
          )}
        </View>
      ) : (
        <Guidee onContinuer={() => aller('SmartMatch')} />
      )}
    </Fenetre>
  );
}

const s = StyleSheet.create({
  centre: { alignItems: 'center' },
  texteCentre: { textAlign: 'center' },
  marges: { paddingHorizontal: ESPACE.l },
  onglets: { flexDirection: 'row', borderRadius: RAYON.champ, padding: ESPACE.xs, gap: ESPACE.xs },
  onglet: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 9, borderRadius: 9, gap: 6 },
  ongletActif: { shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 4, elevation: 2 },
  ongletTexte: { fontSize: TEXTE.secondaire, fontWeight: '800' },
  contenu: { marginTop: 14 },
  consigne: { fontSize: TEXTE.secondaire, lineHeight: 16 },
  metiers: { maxHeight: 260, marginTop: ESPACE.s + 2 },
  metiersContenu: { gap: ESPACE.s },
  metier: { flexDirection: 'row', alignItems: 'center', padding: ESPACE.m, borderRadius: RAYON.champ, borderWidth: 1, gap: ESPACE.s + 2 },
  metierNom: { fontSize: TEXTE.normal, fontWeight: '700', flex: 1 },
  radar: { paddingVertical: 28 },
  attente: { paddingVertical: 24 },
  pulsation: { width: 140, height: 140, borderRadius: 70, borderWidth: 2, position: 'absolute', top: 15 },
  point: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  pointAttente: { backgroundColor: ETAT.attention },
  decompte: { color: '#ffffff', fontSize: 22, fontWeight: '900' },
  etatTitre: { fontSize: TEXTE.corps, fontWeight: '800', marginTop: ESPACE.l },
  etatTexte: { fontSize: TEXTE.normal, marginTop: ESPACE.xs },
  rang: { fontSize: TEXTE.secondaire, marginTop: 6 },
  resultat: { paddingVertical: ESPACE.xl },
  resultatIcone: { marginBottom: ESPACE.xs },
  titre: { fontSize: TEXTE.titre, fontWeight: '800' },
  espaceTitre: { marginTop: ESPACE.s },
  espaceGuidee: { marginTop: ESPACE.m },
  guideeIcone: { width: 64, height: 64, borderRadius: ESPACE.xl, alignItems: 'center', justifyContent: 'center' },
  guideeTexte: { marginTop: 6, lineHeight: 18 },
  bouton: { alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 14, alignSelf: 'stretch', marginTop: ESPACE.xl },
  boutonTexte: { color: '#ffffff', fontWeight: '800', fontSize: TEXTE.corps },
  lien: { marginTop: ESPACE.m },
  lienTexte: { fontWeight: '700' },
});
