/* Bas de la conversation, à la manière de WhatsApp : réponse en cours, champ arrondi
   (pièce jointe, appareil photo), bouton vert micro / envoyer ; ou bandeau expliquant
   pourquoi le chat est fermé. */
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';
import { apercuMessage, formatSeconds, paletteChat } from './outils';
import { tr } from '../../../i18n';

/** Message cité au-dessus du champ (dans le même cadre arrondi, comme WhatsApp). */
function BarreReponse({ conv, nomCorrespondant, p }) {
  const m = conv.reponseA;
  if (!m) return null;
  const couleur = conv.estAMoi(m) ? p.vert : p.correspondant;
  return (
    <View style={[s.reponse, { backgroundColor: p.citation, borderLeftColor: couleur }]}>
      <View style={s.flex}>
        <Text style={[s.reponseAuteur, { color: couleur }]} numberOfLines={1}>
          {conv.estAMoi(m) ? tr('Vous') : m.sender?.first_name || m.sender?.username || nomCorrespondant}
        </Text>
        <Text style={[s.petit, { color: p.doux }]} numberOfLines={1}>{apercuMessage(m)}</Text>
      </View>
      <TouchableOpacity onPress={() => conv.setReponseA(null)} accessibilityLabel={tr('Annuler la réponse')} style={s.fermer}>
        <Ionicons name="close" size={18} color={p.doux} />
      </TouchableOpacity>
    </View>
  );
}

/** Pièces jointes : pastilles rondes colorées au-dessus du champ. */
function PiecesJointes({ conv, p, onChoisi }) {
  const choix = [
    { icone: 'image', label: tr('Galerie'), couleur: '#bf59cf', onPress: conv.ouvrirGalerie },
    { icone: 'camera', label: tr('Caméra'), couleur: '#ff2e74', onPress: () => conv.ouvrirCamera('photo') },
    { icone: 'videocam', label: tr('Vidéo'), couleur: '#0795dc', onPress: () => conv.ouvrirCamera('video') },
  ];
  return (
    <View style={[s.pieces, { backgroundColor: p.champ }]}>
      {choix.map((c) => (
        <TouchableOpacity
          key={c.icone}
          style={s.piece}
          onPress={() => {
            onChoisi();
            c.onPress();
          }}
          disabled={conv.envoi}
        >
          <View style={[s.pieceRond, { backgroundColor: c.couleur }]}>
            <Ionicons name={c.icone} size={22} color="#ffffff" />
          </View>
          <Text style={[s.petit, { color: p.doux }]}>{c.label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

function Verrou({ texte, couleur, fond, bordure }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.verrou, { marginBottom: insets.bottom + ESPACE.s, backgroundColor: fond, borderColor: bordure }]}>
      <Ionicons name="lock-closed" size={14} color={couleur} />
      <Text style={[s.verrouTexte, { color: couleur }]}>{texte}</Text>
    </View>
  );
}

function BarreEnregistrement({ vocal, p }) {
  return (
    <View style={[s.enregistrement, { backgroundColor: p.champ }]}>
      <TouchableOpacity onPress={() => vocal.arreter(false)} style={s.jeter}>
        <Ionicons name="trash" size={18} color={ETAT.danger} />
      </TouchableOpacity>
      <View style={s.pointRouge} />
      <Text style={[s.duree, { color: p.texte }]}>
        {tr('Enregistrement vocal...')} {formatSeconds(vocal.secondes)}
      </Text>
      <TouchableOpacity onPress={() => vocal.arreter(true)} style={[s.rond40, { backgroundColor: p.vert }]}>
        <Ionicons name="send" size={16} color="#ffffff" />
      </TouchableOpacity>
    </View>
  );
}

/** etat : 'bloque' (correspondant bloqué), 'verrouille' (pas encore confirmé), 'ferme' (terminé / annulé) ou 'ouvert'. */
export default function ZoneSaisie({ conv, vocal, etat, nomCorrespondant, onDebloquer }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const p = paletteChat(theme);
  const [pieces, setPieces] = useState(false);

  if (etat === 'bloque') {
    return (
      <TouchableOpacity onPress={onDebloquer} accessibilityRole="button">
        <Verrou texte={tr('Vous avez bloqué cette personne. Touchez pour la débloquer.')} couleur={ETAT.danger} fond={teinte(ETAT.danger, 0.1)} bordure={teinte(ETAT.danger, 0.25)} />
      </TouchableOpacity>
    );
  }
  if (etat === 'verrouille') {
    return (
      <>
        <Verrou
          texte={tr('Le chat sera disponible après confirmation de la réservation')}
          couleur={ETAT.attention}
          fond={teinte(ETAT.attention, 0.1)}
          bordure={teinte(ETAT.attention, 0.25)}
        />
      </>
    );
  }
  if (etat === 'ferme') {
    return (
      <>
        <Verrou texte={tr('Le chat est fermé pour les réservations terminées ou annulées')} couleur={theme.textSub} fond={theme.surface} bordure={theme.border} />
      </>
    );
  }

  const aTexte = !!conv.texte.trim();

  return (
    <View style={[s.zone, { paddingBottom: insets.bottom + ESPACE.s }]}>
      {pieces && !vocal.enregistre && <PiecesJointes conv={conv} p={p} onChoisi={() => setPieces(false)} />}
      {vocal.enregistre ? (
        <BarreEnregistrement vocal={vocal} p={p} />
      ) : (
        <View style={s.saisie}>
          <View style={[s.cadre, { backgroundColor: p.champ }]}>
            <BarreReponse conv={conv} nomCorrespondant={nomCorrespondant} p={p} />
            <View style={s.ligneChamp}>
              <TextInput
                style={[s.champ, { color: p.texte }]}
                placeholder={tr('Message')}
                placeholderTextColor={p.doux}
                value={conv.texte}
                onChangeText={conv.setTexte}
                onFocus={() => setPieces(false)}
                multiline
              />
              <TouchableOpacity style={s.icone} onPress={() => setPieces((x) => !x)} accessibilityLabel={tr('Joindre un fichier')}>
                <Ionicons name="attach" size={24} color={p.doux} style={s.trombone} />
              </TouchableOpacity>
              {!aTexte && (
                <TouchableOpacity style={s.icone} onPress={() => conv.ouvrirCamera('photo')} disabled={conv.envoi} accessibilityLabel={tr('Caméra')}>
                  <Ionicons name="camera" size={22} color={p.doux} />
                </TouchableOpacity>
              )}
            </View>
          </View>
          <TouchableOpacity
            style={[s.rond48, { backgroundColor: p.vert }]}
            onPress={aTexte ? conv.envoyerTexte : vocal.demarrer}
            disabled={conv.envoi && !aTexte}
            accessibilityLabel={aTexte ? tr('Envoyer') : tr('Note vocale')}
          >
            {conv.envoi && !aTexte ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Ionicons name={aTexte ? 'send' : 'mic'} size={aTexte ? 19 : 22} color="#ffffff" style={aTexte ? s.decaleEnvoi : null} />
            )}
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  petit: { fontSize: TEXTE.secondaire },
  reponse: { flexDirection: 'row', alignItems: 'center', margin: 5, marginBottom: 0, paddingLeft: ESPACE.s, paddingVertical: 6, borderLeftWidth: 4, borderRadius: RAYON.petit, gap: ESPACE.s },
  reponseAuteur: { fontSize: TEXTE.secondaire, fontWeight: '800' },
  fermer: { padding: 6 },
  pieces: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: ESPACE.m, marginBottom: ESPACE.s, borderRadius: RAYON.carte },
  piece: { alignItems: 'center', gap: 6 },
  pieceRond: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  verrou: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginHorizontal: ESPACE.l,
    marginTop: ESPACE.s,
    padding: ESPACE.m,
    borderRadius: 14,
    borderWidth: 1,
  },
  verrouTexte: { fontSize: TEXTE.secondaire, fontWeight: '600' },
  zone: { paddingHorizontal: 6, paddingTop: 6 },
  saisie: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  cadre: { flex: 1, borderRadius: 24, overflow: 'hidden' },
  ligneChamp: { flexDirection: 'row', alignItems: 'flex-end', paddingLeft: ESPACE.l, paddingRight: ESPACE.xs },
  champ: { flex: 1, paddingTop: 11, paddingBottom: 11, minHeight: 48, maxHeight: 120, fontSize: 16 },
  icone: { width: 40, height: 48, alignItems: 'center', justifyContent: 'center' },
  trombone: { transform: [{ rotate: '-45deg' }] },
  rond48: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  decaleEnvoi: { marginLeft: 3 },
  rond40: { width: 40, height: 40, borderRadius: ESPACE.xl, alignItems: 'center', justifyContent: 'center' },
  enregistrement: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: ESPACE.s,
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: teinte(ETAT.danger, 0.4),
    gap: ESPACE.s + 2,
  },
  pointRouge: { width: 10, height: 10, borderRadius: 5, backgroundColor: ETAT.danger },
  duree: { flex: 1, fontSize: TEXTE.normal, fontWeight: '700' },
  jeter: { width: 40, height: 40, borderRadius: ESPACE.xl, backgroundColor: teinte(ETAT.danger, 0.12), alignItems: 'center', justifyContent: 'center' },
});
