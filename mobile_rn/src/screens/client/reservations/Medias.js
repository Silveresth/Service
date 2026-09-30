/* Pièces jointes d'une réservation : bandeaux d'information, vignettes sur la carte
   et section complète dans les détails. */
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';
import { getReservationMedia, isCash } from '../../../utils/reservation';
import commun from './styles';
import { tr } from '../../../i18n';

function Bandeau({ couleur, texte }) {
  return (
    <View style={[s.bandeau, { backgroundColor: teinte(couleur, 0.08), borderColor: teinte(couleur, 0.2) }]}>
      <Text style={[s.bandeauTexte, { color: couleur }]}>{texte}</Text>
    </View>
  );
}

export function BandeauxInfo({ item }) {
  return (
    <>
      {isCash(item.moyen_paiement) && item.statut === 'confirmee' && (
        <Bandeau couleur={ETAT.succes} texte={tr('Paiement en espèces — à régler directement au prestataire')} />
      )}
      {item.statut === 'en_attente_paiement' && !isCash(item.moyen_paiement) && !item.prix_fixe && (
        <Bandeau
          couleur={ETAT.attention}
          texte={tr('En attente du prix final — le prestataire doit fixer le montant de la prestation avant que vous ne puissiez payer.')}
        />
      )}
    </>
  );
}

/** Vignettes de la carte : trois photos au plus, puis vidéo et vocal. */
export function VignettesMedias({ item, onOuvrir }) {
  const { theme } = useTheme();
  const { photos, video, audio } = getReservationMedia(item);
  if (!photos.length && !video && !audio) return null;
  return (
    <View style={s.vignettesBloc}>
      <Text style={[commun.libelle, s.vignettesTitre, { color: theme.textSub }]}>
        {tr('Pièces jointes')}
        {photos.length > 0 ? tr('·  {0} photo{1}', [photos.length, photos.length > 1 ? 's' : '']) : ''}
        {video ? tr('·  vidéo') : ''}
        {audio ? tr('·  vocal') : ''}
      </Text>
      <View style={s.vignettes}>
        {photos.slice(0, 3).map((url, pi) => (
          <TouchableOpacity key={pi} onPress={() => onOuvrir({ url, type: 'image' })}>
            <Image source={{ uri: url }} style={s.vignette} />
          </TouchableOpacity>
        ))}
        {photos.length > 3 && (
          <View style={[s.vignette, s.vignetteIcone, { backgroundColor: teinte(ETAT.violet, 0.15) }]}>
            <Text style={s.plus}>+{photos.length - 3}</Text>
          </View>
        )}
        {!!video && (
          <TouchableOpacity
            style={[s.vignette, s.vignetteIcone, { backgroundColor: teinte(ETAT.attention, 0.15) }]}
            onPress={() => onOuvrir({ url: video, type: 'video' })}
          >
            <Ionicons name="play" size={20} color={ETAT.attention} />
          </TouchableOpacity>
        )}
        {!!audio && (
          <TouchableOpacity
            style={[s.vignette, s.vignetteIcone, { backgroundColor: teinte(ETAT.succes, 0.15) }]}
            onPress={() => onOuvrir({ url: audio, type: 'audio' })}
          >
            <Ionicons name="mic" size={20} color={ETAT.succes} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

/** Section des détails : grille de photos, vidéo et message vocal. */
export function SectionMedias({ item, onOuvrir }) {
  const { theme } = useTheme();
  const { photos, video, audio } = getReservationMedia(item);
  if (!photos.length && !video && !audio) return null;
  return (
    <View style={[commun.boite, { backgroundColor: theme.surface }]}>
      <Text style={[commun.libelle, s.sectionTitre, { color: theme.textSub }]}>{tr('FICHIERS JOINTS À LA DEMANDE')}</Text>
      {photos.length > 0 && (
        <View style={s.grille}>
          {photos.map((url, idx) => (
            <TouchableOpacity key={idx} onPress={() => onOuvrir({ url, type: 'image' })} style={s.grilleCase}>
              <Image source={{ uri: url }} style={s.plein} />
            </TouchableOpacity>
          ))}
        </View>
      )}
      {!!video && (
        <TouchableOpacity style={s.ligneMedia} onPress={() => onOuvrir({ url: video, type: 'video' })}>
          <Ionicons name="play-circle" size={22} color={ETAT.attention} />
          <Text style={[s.ligneMediaTexte, { color: theme.textMain }]}>{tr('Ouvrir la vidéo')}</Text>
        </TouchableOpacity>
      )}
      {!!audio && (
        <TouchableOpacity style={s.ligneMedia} onPress={() => onOuvrir({ url: audio, type: 'audio' })}>
          <Ionicons name="mic" size={20} color={ETAT.succes} />
          <Text style={[s.ligneMediaTexte, { color: theme.textMain }]}>{tr('Écouter le message vocal')}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  bandeau: { borderWidth: 1, borderRadius: RAYON.moyen, padding: ESPACE.s + 2, marginTop: ESPACE.s + 2 },
  bandeauTexte: { fontSize: TEXTE.secondaire, fontWeight: '600' },
  vignettesBloc: { marginTop: ESPACE.s + 2 },
  vignettesTitre: { marginBottom: 6 },
  vignettes: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  vignette: { width: 48, height: 48, borderRadius: RAYON.petit },
  vignetteIcone: { alignItems: 'center', justifyContent: 'center' },
  plus: { color: ETAT.violet, fontWeight: '800', fontSize: TEXTE.secondaire },
  sectionTitre: { marginBottom: ESPACE.s },
  grille: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: ESPACE.s },
  grilleCase: { width: '31%', aspectRatio: 1, borderRadius: RAYON.moyen, overflow: 'hidden' },
  plein: { width: '100%', height: '100%' },
  ligneMedia: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.s + 2, paddingVertical: ESPACE.s + 2 },
  ligneMediaTexte: { fontSize: TEXTE.normal, fontWeight: '600' },
});
