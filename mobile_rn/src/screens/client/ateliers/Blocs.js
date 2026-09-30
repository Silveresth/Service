// Blocs de l'écran Ateliers : recherche et filtres, carte d'un atelier (liste), fiche flottante (carte).
import React from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';
import { formatDistance } from '../../../utils/geo';
import { nomPrestataire } from './useAteliers';
import { tr } from '../../../i18n';

/** a = useAteliers ; vueCarte / onBasculerVue : liste ou carte. */
export function Filtres({ a, vueCarte, onBasculerVue }) {
  const { theme } = useTheme();
  return (
    <View style={s.filtres}>
      <View style={s.rangee}>
        <View style={[s.recherche, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder }]}>
          <Ionicons name="search" size={18} color={theme.textSub} style={s.loupe} />
          <TextInput
            style={[s.champ, { color: theme.textMain }]}
            placeholder={tr('Rechercher un atelier, une ville, un artisan…')}
            placeholderTextColor={theme.textSub}
            value={a.recherche}
            onChangeText={a.setRecherche}
          />
          {!!a.recherche && (
            <TouchableOpacity onPress={() => a.setRecherche('')}>
              <Ionicons name="close-circle" size={18} color={theme.textSub} />
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity
          style={[s.bascule, { backgroundColor: vueCarte ? theme.primary : theme.card, borderColor: theme.border }]}
          onPress={onBasculerVue}
        >
          <Ionicons name={vueCarte ? 'list' : 'map'} size={20} color={vueCarte ? '#ffffff' : theme.textMain} />
        </TouchableOpacity>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.villes} contentContainerStyle={s.villesContenu}>
        {a.villes.map((v) => {
          const choisie = a.ville === v;
          return (
            <TouchableOpacity
              key={v}
              style={[s.ville, choisie ? { backgroundColor: theme.primary, borderColor: theme.primary } : { backgroundColor: theme.card, borderColor: theme.border }]}
              onPress={() => a.setVille(v)}
            >
              <Text style={[s.villeTexte, choisie ? s.villeTexteChoisie : { color: theme.textSub }]}>{tr(v)}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

function BoutonContour({ icone, texte, couleur, bordure, onPress }) {
  return (
    <TouchableOpacity style={[s.boutonContour, { borderColor: bordure }]} onPress={onPress}>
      <Ionicons name={icone} size={15} color={couleur} />
      <Text style={[s.boutonTexte, { color: couleur }]}>{texte}</Text>
    </TouchableOpacity>
  );
}

export function CarteAtelier({ atelier: at, onGps, onAppeler, onServices }) {
  const { theme } = useTheme();
  return (
    <View style={[s.carte, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={s.entete}>
        <View style={s.icone}>
          <Ionicons name="storefront" size={22} color={ETAT.succes} />
        </View>
        <View style={s.flex}>
          <Text style={[s.nom, { color: theme.textMain }]}>{tr(at.nom)}</Text>
          <Text style={[s.artisan, { color: theme.textMuted }]}>
            {nomPrestataire(at.prestataire)}
            {at.prestataire?.specialite ? ` · ${at.prestataire.specialite}` : ''}
          </Text>
        </View>
        {at.distance != null && (
          <View style={s.distance}>
            <Text style={s.distanceTexte}>{formatDistance(at.distance)}</Text>
          </View>
        )}
      </View>

      <View style={s.adresse}>
        <Ionicons name="location-outline" size={16} color={theme.textSub} />
        <Text style={[s.adresseTexte, { color: theme.textMuted }]}>
          {[at.adresse, at.ville].filter(Boolean).join(' · ') || tr('Adresse non renseignée')}
        </Text>
      </View>

      <View style={[s.actions, s.actionsBordure, { borderTopColor: theme.border }]}>
        {!!at.latitude && !!at.longitude && (
          <BoutonContour icone="navigate-outline" texte={tr('GPS')} couleur={ETAT.succes} bordure={ETAT.succes} onPress={onGps} />
        )}
        <BoutonContour icone="call-outline" texte={tr('Appel')} couleur={theme.textMain} bordure={theme.border} onPress={onAppeler} />
        {/* Le chat s'ouvre après une réservation : on propose donc ses services */}
        <TouchableOpacity style={[s.boutonPlein, { backgroundColor: theme.primary }]} onPress={onServices}>
          <Ionicons name="briefcase" size={15} color="#ffffff" />
          <Text style={[s.boutonTexte, s.blanc]}>{tr('Services')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

/** Fiche flottante de l'atelier touché sur la carte. */
export function FicheCarte({ atelier: at, bas, onFermer, onGps, onAppeler }) {
  const { theme } = useTheme();
  return (
    <View style={[s.fiche, { backgroundColor: theme.card, borderColor: theme.border, bottom: bas }]}>
      <View style={s.ficheEntete}>
        <Text style={[s.nom, s.flex, { color: theme.textMain }]} numberOfLines={1}>{tr(at.nom)}</Text>
        <TouchableOpacity onPress={onFermer}>
          <Ionicons name="close" size={20} color={theme.textSub} />
        </TouchableOpacity>
      </View>
      <Text style={[s.artisan, { color: theme.textMuted }]}>
        {[at.adresse, at.distance != null ? formatDistance(at.distance) : null].filter(Boolean).join(' • ')}
      </Text>
      <View style={s.actions}>
        <TouchableOpacity style={[s.bouton, { backgroundColor: ETAT.succes }]} onPress={onGps}>
          <Ionicons name="navigate" size={16} color="#ffffff" />
          <Text style={s.boutonBlanc}>{tr('Itinéraire')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[s.bouton, { backgroundColor: theme.primary }]} onPress={onAppeler}>
          <Ionicons name="call" size={16} color="#ffffff" />
          <Text style={s.boutonBlanc}>{tr('Appeler')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  blanc: { color: '#ffffff' },
  filtres: { paddingHorizontal: ESPACE.l, paddingTop: ESPACE.m },
  rangee: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.s + 2 },
  recherche: { flex: 1, flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: 14, paddingHorizontal: ESPACE.m, height: 46 },
  loupe: { marginRight: ESPACE.s },
  champ: { flex: 1, fontSize: 14 },
  bascule: { width: 46, height: 46, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  villes: { marginTop: ESPACE.s + 2 },
  villesContenu: { gap: ESPACE.s, paddingBottom: ESPACE.xs },
  ville: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 14, borderWidth: 1 },
  villeTexte: { fontSize: TEXTE.secondaire, fontWeight: '600' },
  villeTexteChoisie: { color: '#ffffff', fontWeight: '800' },
  carte: { borderRadius: ESPACE.xl, borderWidth: 1, padding: ESPACE.l },
  entete: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.m, marginBottom: ESPACE.s + 2 },
  icone: { width: 42, height: 42, borderRadius: 13, backgroundColor: teinte(ETAT.succes, 0.15), alignItems: 'center', justifyContent: 'center' },
  nom: { fontSize: TEXTE.corps, fontWeight: '800' },
  artisan: { fontSize: TEXTE.secondaire, marginTop: 2 },
  distance: { backgroundColor: teinte(ETAT.succes, 0.15), paddingHorizontal: ESPACE.s, paddingVertical: ESPACE.xs, borderRadius: RAYON.petit },
  distanceTexte: { color: ETAT.succes, fontSize: TEXTE.petit, fontWeight: '800' },
  adresse: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.s, marginTop: 6 },
  adresseTexte: { fontSize: TEXTE.normal, flex: 1 },
  actions: { flexDirection: 'row', gap: ESPACE.s, marginTop: ESPACE.m },
  actionsBordure: { borderTopWidth: 1, paddingTop: ESPACE.m },
  boutonContour: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 9, borderRadius: RAYON.champ, borderWidth: 1.5, gap: 6 },
  boutonPlein: { flex: 1.2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 9, borderRadius: RAYON.champ, gap: 6 },
  boutonTexte: { fontWeight: '700', fontSize: TEXTE.secondaire },
  fiche: {
    position: 'absolute',
    left: ESPACE.l,
    right: ESPACE.l,
    padding: ESPACE.l,
    borderRadius: 18,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
  },
  ficheEntete: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bouton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: ESPACE.s + 2, borderRadius: RAYON.champ, gap: 6 },
  boutonBlanc: { color: '#ffffff', fontSize: TEXTE.normal, fontWeight: '800' },
});
