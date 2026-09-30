/* Messagerie : liste des conversations, ou la conversation dont l'identifiant est dans
   le paramètre de navigation reservationId (ouverture depuis la liste, une réservation
   ou une notification). Les blocs sont dans chat/. */
import React from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Header from '../../components/Header';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { ESPACE } from '../../theme/mesures';
import { getClientName, getPrestataireName } from '../../utils/reservation';
import { tr } from '../../i18n';
import useConversations from './chat/useConversations';
import Conversation from './chat/Conversation';
import ListeConversations, { Vide } from './chat/ListeConversations';

export default function ChatScreen({ navigation, route }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const conversations = useConversations();

  if (!user) {
    return (
      <View style={[s.ecran, { backgroundColor: theme.bg }]}>
        <Header title={tr('Messages')} showBack={false} navigation={navigation} />
        <Vide
          style={s.marge}
          icone="chatbubbles-outline"
          titre={tr('Connexion requise')}
          texte={tr('Connectez-vous pour accéder à vos messages.')}
          bouton={tr('Se connecter')}
          onBouton={() => navigation.navigate('Login')}
        />
      </View>
    );
  }

  const isPrestataire = user.type_compte === 'prestataire';
  const nomDe = (r) => (isPrestataire ? getClientName(r) : getPrestataireName(r));
  const cible = route.params?.reservationId;
  const ouverte = cible ? conversations.reservations.find((r) => String(r.id) === String(cible)) : null;

  if (ouverte) {
    return (
      <Conversation
        key={ouverte.id}
        reservation={ouverte}
        nom={nomDe(ouverte)}
        moiId={user.id}
        navigation={navigation}
        onFermer={() => navigation.setParams({ reservationId: undefined })}
      />
    );
  }

  return (
    <View style={[s.ecran, { backgroundColor: theme.bg }]}>
      <Header title={tr('Messages & Chat')} showBack={false} navigation={navigation} onRefresh={conversations.recharger} />
      <ScrollView contentContainerStyle={[s.contenu, { paddingBottom: insets.bottom + 90 }]}>
        <ListeConversations
          conversations={conversations}
          nomDe={nomDe}
          isPrestataire={isPrestataire}
          onOuvrir={(r) => navigation.setParams({ reservationId: r.id })}
          onChercher={() => navigation.navigate('Services')}
        />
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  ecran: { flex: 1 },
  contenu: { padding: ESPACE.l },
  marge: { margin: ESPACE.l },
});
