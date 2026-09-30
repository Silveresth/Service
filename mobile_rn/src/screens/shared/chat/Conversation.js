/* Conversation ouverte. Montée à neuf pour chaque réservation (key = id) :
   son état repart de zéro sans remise à zéro manuelle. */
import React, { useRef, useState } from 'react';
import { View, Text, TouchableOpacity, KeyboardAvoidingView, Platform, FlatList, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Header from '../../../components/Header';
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
import { APPEL_STATUTS, CHAT_CLOSED_STATUTS, getInitials, isChatAllowed } from './outils';
import { tr } from '../../../i18n';

function BarreInfo({ reservation, nom, onFermer }) {
  const { theme } = useTheme();
  const cfg = getStatusCfg(reservation.statut);
  return (
    <View style={[s.info, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
      <View style={[s.avatar, { backgroundColor: `${cfg.color}18`, borderColor: `${cfg.color}40` }]}>
        <Text style={[s.initiales, { color: cfg.color }]}>{getInitials(nom)}</Text>
      </View>
      <View style={s.flex}>
        <Text style={[s.service, { color: theme.textMain }]} numberOfLines={1}>{reservation.service?.nom || tr('Service')}</Text>
        <View style={s.statut}>
          <Ionicons name={cfg.icon} size={12} color={cfg.color} />
          <Text style={[s.statutTexte, { color: cfg.color }]}>{tr(cfg.label)}</Text>
        </View>
      </View>
      <TouchableOpacity onPress={onFermer} style={s.fermer}>
        <Ionicons name="close" size={20} color={theme.textSub} />
      </TouchableOpacity>
    </View>
  );
}

function Erreur({ message, onFermer }) {
  return (
    <View style={s.erreur}>
      <Ionicons name="warning" size={16} color="#f87171" />
      <Text style={s.erreurTexte}>{tr(message)}</Text>
      <TouchableOpacity onPress={onFermer}>
        <Ionicons name="close" size={16} color="#f87171" />
      </TouchableOpacity>
    </View>
  );
}

function AucunMessage() {
  const { theme } = useTheme();
  return (
    <View style={s.vide}>
      <Ionicons name="mail-open-outline" size={40} color={theme.textSub} />
      <Text style={[s.videTexte, { color: theme.textMuted }]}>
        {tr('Aucun message pour le moment.')}{'\n'}{tr('Envoyez le premier !')}
      </Text>
    </View>
  );
}

export default function Conversation({ reservation, nom, moiId, navigation, onFermer }) {
  const { theme } = useTheme();
  const conv = useConversation(reservation);
  const vocal = useNoteVocale({ onErreur: conv.setErreur, onEnregistree: conv.envoyerMedia });
  const [menu, setMenu] = useState(null); // { message, supprimable }
  const [media, setMedia] = useState(null);
  const listeRef = useRef(null);

  const etat = !isChatAllowed(reservation) ? 'verrouille' : CHAT_CLOSED_STATUTS.includes(reservation.statut) ? 'ferme' : 'ouvert';

  const allerAuMessage = (id) => {
    const index = conv.messages.findIndex((m) => m.id === id);
    if (index >= 0) listeRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0.3 });
  };

  const boutonAppel = APPEL_STATUTS.includes(reservation.statut) ? (
    <TouchableOpacity
      style={s.appel}
      onPress={() => navigation.navigate('Call', { reservationId: reservation.id, correspondant: nom })}
      accessibilityLabel={tr('Appeler {0}', [nom])}
    >
      <Ionicons name="call" size={18} color={ETAT.succes} />
    </TouchableOpacity>
  ) : null;

  return (
    <KeyboardAvoidingView style={[s.flex, { backgroundColor: theme.bg }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title={nom} showBack onBack={onFermer} navigation={navigation} rightAction={boutonAppel} />
      <BarreInfo reservation={reservation} nom={nom} onFermer={onFermer} />
      {!!conv.erreur && <Erreur message={conv.erreur} onFermer={() => conv.setErreur('')} />}

      {conv.chargement ? (
        <View style={s.squelette}>
          <SkeletonList count={5} lines={1} />
        </View>
      ) : (
        <FlatList
          ref={listeRef}
          style={s.flex}
          data={conv.messages}
          keyExtractor={(item, idx) => String(item.id ?? idx)}
          contentContainerStyle={s.liste}
          onContentSizeChange={() => listeRef.current?.scrollToEnd({ animated: true })}
          ListEmptyComponent={AucunMessage}
          onScrollToIndexFailed={({ index }) => setTimeout(() => listeRef.current?.scrollToIndex({ index, animated: true }), 250)}
          renderItem={({ item, index }) => (
            <View>
              <SeparateurJour item={item} precedent={conv.messages[index - 1]} />
              <Bulle
                item={item}
                mine={conv.estAMoi(item)}
                moiId={moiId}
                nomCorrespondant={nom}
                onAppuiLong={(m) => setMenu({ message: m, supprimable: conv.peutSupprimer(m) })}
                onCitation={allerAuMessage}
                onMedia={setMedia}
              />
            </View>
          )}
        />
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
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  appel: { width: 38, height: 38, borderRadius: RAYON.champ, alignItems: 'center', justifyContent: 'center', backgroundColor: teinte(ETAT.succes, 0.15) },
  info: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.s + 2, paddingVertical: ESPACE.s + 2, paddingHorizontal: 14, borderBottomWidth: 1 },
  avatar: { width: 38, height: 38, borderRadius: RAYON.champ, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  initiales: { fontWeight: '800', fontSize: TEXTE.normal },
  service: { fontWeight: '700', fontSize: TEXTE.normal },
  statut: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.xs, marginTop: 2 },
  statutTexte: { fontSize: TEXTE.petit, fontWeight: '700' },
  fermer: { padding: ESPACE.xs },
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
  erreurTexte: { color: '#f87171', fontSize: TEXTE.normal, flex: 1 },
  squelette: { flex: 1, padding: ESPACE.l },
  liste: { padding: ESPACE.l, paddingBottom: ESPACE.xl, flexGrow: 1 },
  vide: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 40 },
  videTexte: { fontSize: TEXTE.normal, textAlign: 'center', marginTop: ESPACE.s },
});
