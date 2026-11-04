/* Conversation ouverte, à la manière de WhatsApp. Montée à neuf pour chaque réservation
   (key = id) : son état repart de zéro sans remise à zéro manuelle. */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, FlatList, BackHandler, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import SkeletonList from '../../../components/Skeleton';
import MediaLightbox from '../../../components/MediaLightbox';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';
import { getStatusCfg } from '../../../utils/reservation';
import useConversation from './useConversation';
import useNoteVocale from './useNoteVocale';
import Bulle, { SeparateurJour } from './Bulle';
import MenuMessage from './MenuMessage';
import ZoneSaisie from './ZoneSaisie';
import { APPEL_STATUTS, CHAT_CLOSED_STATUTS, CHAT_COLORS, getInitials, isChatAllowed, memeGroupe, paletteChat } from './outils';
import { tr } from '../../../i18n';
import { emit } from '../../../utils/events';

/** En-tête : retour, avatar, nom, service et statut de la réservation, appel. */
function Entete({ reservation, nom, onFermer, onAppeler }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const p = paletteChat(theme);
  const cfg = getStatusCfg(reservation.statut);
  const couleur = CHAT_COLORS[(nom || '').length % CHAT_COLORS.length];
  return (
    <View style={[s.entete, { paddingTop: insets.top + ESPACE.xs, backgroundColor: p.barre, borderBottomColor: theme.border }]}>
      <TouchableOpacity onPress={onFermer} style={s.retour} accessibilityRole="button" accessibilityLabel={tr('Retour')}>
        <Ionicons name="arrow-back" size={30} color={p.texte} />
      </TouchableOpacity>
      <View style={[s.avatar, { backgroundColor: couleur }]}>
        <Text style={s.initiales}>{getInitials(nom)}</Text>
      </View>
      <View style={s.flex}>
        <Text style={[s.nom, { color: p.texte }]} numberOfLines={1}>{nom}</Text>
        <Text style={[s.sousTitre, { color: p.doux }]} numberOfLines={1}>
          {reservation.service?.nom || tr('Service')} · <Text style={{ color: cfg.color }}>{tr(cfg.label)}</Text>
        </Text>
      </View>
      {onAppeler && (
        <TouchableOpacity style={[s.action, { backgroundColor: p.vert }]} onPress={onAppeler} accessibilityRole="button" accessibilityLabel={tr('Appeler {0}', [nom])}>
          <Ionicons name="call" size={24} color="#ffffff" />
          <Text style={s.actionTexte}>{tr('Appeler')}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

function Erreur({ message, onFermer }) {
  return (
    <View style={s.erreur}>
      <Ionicons name="warning" size={24} color={ETAT.danger} />
      <Text style={s.erreurTexte}>{tr(message)}</Text>
      <TouchableOpacity onPress={onFermer} hitSlop={10} accessibilityLabel={tr('Fermer')}>
        <Ionicons name="close" size={26} color={ETAT.danger} />
      </TouchableOpacity>
    </View>
  );
}

function AucunMessage() {
  const { theme } = useTheme();
  const p = paletteChat(theme);
  return (
    <View style={s.vide}>
      <View style={[s.videCarte, { backgroundColor: p.jour }]}>
        <Ionicons name="chatbubble-ellipses" size={24} color={p.doux} />
        <Text style={[s.videTexte, { color: p.doux }]}>
          {tr('Aucun message pour le moment.')} {tr('Envoyez le premier !')}
        </Text>
      </View>
    </View>
  );
}

export default function Conversation({ reservation, nom, moiId, navigation, onFermer }) {
  const { theme } = useTheme();
  const p = paletteChat(theme);
  const conv = useConversation(reservation);
  const vocal = useNoteVocale({ onErreur: conv.setErreur, onEnregistree: conv.envoyerMedia });
  const [menu, setMenu] = useState(null); // { message, supprimable }
  const [media, setMedia] = useState(null);
  const [loinDuBas, setLoinDuBas] = useState(false);
  const listeRef = useRef(null);
  const enBas = useRef(true);

  const etat = !isChatAllowed(reservation) ? 'verrouille' : CHAT_CLOSED_STATUTS.includes(reservation.statut) ? 'ferme' : 'ouvert';

  const allerAuMessage = (id) => {
    const index = conv.messages.findIndex((m) => m.id === id);
    if (index >= 0) listeRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0.3 });
  };
  const allerEnBas = () => listeRef.current?.scrollToEnd({ animated: true });

  // Comme WhatsApp : on ne saute en bas à l'arrivée d'un message que si l'on y était déjà
  const surDefilement = ({ nativeEvent: e }) => {
    const distance = e.contentSize.height - e.layoutMeasurement.height - e.contentOffset.y;
    enBas.current = distance < 120;
    setLoinDuBas(distance > 400);
  };
  const { setReponseA } = conv;
  const repondre = useCallback((m) => setReponseA(m), [setReponseA]);

  // Conversation ouverte : la bulle de l'assistant se cache (elle couvrirait le micro)
  useEffect(() => {
    emit('conversation_ouverte', true);
    return () => emit('conversation_ouverte', false);
  }, []);

  // Bouton retour d'Android : revient à la liste des discussions
  useEffect(() => {
    const abonnement = BackHandler.addEventListener('hardwareBackPress', () => {
      onFermer();
      return true;
    });
    return () => abonnement.remove();
  }, [onFermer]);

  const appeler = APPEL_STATUTS.includes(reservation.statut)
    ? () => navigation.navigate('Call', { reservationId: reservation.id, correspondant: nom })
    : null;

  return (
    <View style={[s.flex, { backgroundColor: p.fond }]}>
      <Entete reservation={reservation} nom={nom} onFermer={onFermer} onAppeler={appeler} />
      {!!conv.erreur && <Erreur message={conv.erreur} onFermer={() => conv.setErreur('')} />}

      {conv.chargement ? (
        <View style={s.squelette}>
          <SkeletonList count={5} lines={1} />
        </View>
      ) : (
        <View style={s.flex}>
          <FlatList
            ref={listeRef}
            style={s.flex}
            data={conv.messages}
            keyExtractor={(item, idx) => String(item.id ?? idx)}
            contentContainerStyle={s.liste}
            onScroll={surDefilement}
            scrollEventThrottle={100}
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={() => enBas.current && listeRef.current?.scrollToEnd({ animated: true })}
            ListEmptyComponent={AucunMessage}
            initialNumToRender={20}
            windowSize={11}
            onScrollToIndexFailed={({ index }) => setTimeout(() => listeRef.current?.scrollToIndex({ index, animated: true }), 250)}
            renderItem={({ item, index }) => {
              const precedent = conv.messages[index - 1];
              return (
                <View>
                  <SeparateurJour item={item} precedent={precedent} />
                  <Bulle
                    item={item}
                    mine={conv.estAMoi(item)}
                    premier={!memeGroupe(item, precedent, conv.estAMoi)}
                    moiId={moiId}
                    nomCorrespondant={nom}
                    onAppuiLong={(m) => setMenu({ message: m, supprimable: conv.peutSupprimer(m) })}
                    onRepondre={repondre}
                    onCitation={allerAuMessage}
                    onMedia={setMedia}
                  />
                </View>
              );
            }}
          />
          {loinDuBas && (
            <TouchableOpacity style={[s.versLeBas, { backgroundColor: p.barre }]} onPress={allerEnBas} accessibilityLabel={tr('Derniers messages')}>
              <Ionicons name="chevron-down" size={30} color={p.doux} />
            </TouchableOpacity>
          )}
        </View>
      )}

      <MenuMessage
        menu={menu}
        onFermer={() => setMenu(null)}
        onRepondre={conv.setReponseA}
        onCopier={conv.copier}
        onSupprimer={conv.supprimer}
      />
      <ZoneSaisie conv={conv} vocal={vocal} etat={etat} nomCorrespondant={nom} />
      <MediaLightbox media={media} onClose={() => setMedia(null)} />
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  entete: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.s, paddingBottom: ESPACE.s, paddingRight: ESPACE.s, borderBottomWidth: StyleSheet.hairlineWidth },
  retour: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  initiales: { color: '#ffffff', fontWeight: '900', fontSize: TEXTE.corps },
  nom: { fontWeight: '900', fontSize: 19 },
  sousTitre: { fontSize: TEXTE.petit, marginTop: 1 },
  // Appeler : bouton vert avec le mot, bien visible (beaucoup préfèrent parler qu'écrire)
  action: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 48, paddingHorizontal: 14, borderRadius: 24 },
  actionTexte: { color: '#ffffff', fontWeight: '900', fontSize: TEXTE.normal },
  erreur: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ESPACE.s,
    margin: ESPACE.m,
    marginBottom: 0,
    padding: ESPACE.m,
    borderRadius: RAYON.champ,
    borderWidth: 1,
    borderColor: teinte(ETAT.danger, 0.2),
    backgroundColor: teinte(ETAT.danger, 0.1),
  },
  erreurTexte: { color: ETAT.danger, fontSize: TEXTE.normal, fontWeight: '700', flex: 1 },
  squelette: { flex: 1, padding: ESPACE.l },
  liste: { paddingHorizontal: ESPACE.xs, paddingTop: ESPACE.s, paddingBottom: ESPACE.m, flexGrow: 1 },
  vide: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 40, paddingHorizontal: ESPACE.xl },
  videCarte: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: ESPACE.l, borderRadius: RAYON.carte },
  videTexte: { fontSize: TEXTE.corps, lineHeight: 25, textAlign: 'center', flexShrink: 1 },
  versLeBas: {
    position: 'absolute',
    right: ESPACE.m,
    bottom: ESPACE.m,
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: '#000000',
    shadowOpacity: 0.2,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
});
