import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ScrollView,
  KeyboardAvoidingView,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import api from '../api/axios';
import { navigate } from '../navigation/navigationRef';
import ChatbotAvatar from './ChatbotAvatar';
import RichText from './RichText';
import FenetreSignaler from './FenetreSignaler';
import { CategoryIcon } from '../utils/categories';
import { tr, langueCourante } from '../i18n';

const QUICK_ACTIONS = [
  { metier: 'Plomberie', label: 'Plombier', query: 'J’ai besoin d’un plombier pour une fuite' },
  { metier: 'Électricité', label: 'Électricien', query: 'Je cherche un électricien à Lomé' },
  { metier: 'Menuiserie', label: 'Menuisier', query: 'Tarif moyen pour un menuisier ?' },
  { metier: 'Nettoyage', label: 'Ménage', query: 'Service de nettoyage complet' },
  { icone: 'storefront-outline', label: 'Boutique', query: 'Où acheter ce dont j’ai besoin près de chez moi ?' },
  { icone: 'bicycle-outline', label: 'Livraison', query: 'Comment faire livrer un colis ?' },
  { icone: 'calendar-outline', label: 'Réservation', query: 'Comment réserver un service ?' },
];

const heure = () => new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

// Liens internes proposés par l'assistant : /services/12, /prestataire/4, /ateliers
const ouvrirLien = (cible, fermer) => {
  const service = cible.match(/\/services?\/(\d+)/);
  const prestataire = cible.match(/\/prestataires?\/(\d+)/);
  fermer?.();
  if (service) navigate('ServiceDetail', { id: Number(service[1]) });
  else if (prestataire) navigate('Services', { prestataireId: Number(prestataire[1]) });
  else if (cible.includes('atelier')) navigate('Ateliers');
  else if (cible.includes('boutique')) navigate('Materiaux');
  else if (cible.includes('inscription')) navigate('Register');
  else navigate('Services');
};

export default function ChatbotModal({ visible, onClose, navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();

  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: tr(
        'Bonjour, je suis l’assistant de **Service Market**.\n\nJe peux vous aider à trouver un artisan ou un produit en boutique, estimer un tarif, diagnostiquer une panne ou vous expliquer comment réserver.'
      ),
      time: heure(),
    },
  ]);
  const [loading, setLoading] = useState(false);
  const [aSignaler, setASignaler] = useState(null); // { type, extrait }
  const scrollRef = useRef(null);

  useEffect(() => {
    scrollRef.current?.scrollToEnd({ animated: true });
  }, [messages]);

  const handleSend = async (customQuery = null) => {
    const textToSend = customQuery || message.trim();
    if (!textToSend) return;

    if (!customQuery) setMessage('');

    const userMsg = {
      role: 'user',
      content: textToSend,
      time: heure(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      // L'assistant reçoit le fil de la conversation (sans le message d'accueil) et la langue de l'application
      const historique = messages.slice(1).slice(-10).map(({ role, content }) => ({ role, content }));
      const res = await api.post('/chatbot/', { message: textToSend, historique, langue: langueCourante() }).catch(() => null);
      const recue = res?.data?.reply || res?.data?.message;
      const reply =
        recue ||
        tr('Je n’arrive pas à joindre le serveur pour le moment. Vérifiez votre connexion puis réessayez. En attendant, vous pouvez parcourir les **Services** ou utiliser la **recherche guidée**.');

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: reply,
          time: heure(),
          signalable: !!recue, // réponse produite par l'IA (pas un message de l'application)
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: tr('Désolé, je rencontre une petite difficulté réseau. Vous pouvez consulter nos services directement depuis l’accueil !'),
          time: heure(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior="padding"
      >
        <View
          style={[
            styles.container,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
              paddingTop: insets.top + 10,
              paddingBottom: insets.bottom + 10,
            },
          ]}
        >
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: theme.border }]}>
            <ChatbotAvatar size={42} enLigne />
            <View style={styles.flex}>
              <Text style={[styles.headerTitle, { color: theme.textMain }]}>{tr('Assistant Service Market')}</Text>
              <Text style={styles.enLigne}>{tr('En ligne · répond en quelques secondes')}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} accessibilityLabel={tr('Fermer l’assistant')}>
              <Ionicons name="close" size={24} color={theme.textSub} />
            </TouchableOpacity>
          </View>

          {/* Quick suggestions */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.quickBar}
            contentContainerStyle={styles.messages}
          >
            {QUICK_ACTIONS.map((item, i) => (
              <TouchableOpacity
                key={i}
                style={[styles.quickChip, { backgroundColor: theme.surface, borderColor: theme.border }]}
                onPress={() => handleSend(tr(item.query))}
              >
                {item.metier ? (
                  <CategoryIcon nom={item.metier} size={15} color={theme.primary} />
                ) : (
                  <Ionicons name={item.icone} size={15} color={theme.primary} />
                )}
                <Text style={[styles.quickText, { color: theme.textMain }]}>{tr(item.label)}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Chat Messages */}
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={styles.messagesContainer}
            keyboardShouldPersistTaps="handled"
          >
            {messages.map((m, idx) => {
              const isUser = m.role === 'user';
              return (
                <View
                  key={idx}
                  style={[
                    styles.msgRow,
                    isUser ? styles.msgRowUser : styles.msgRowAssistant,
                  ]}
                >
                  {!isUser && (
                    <View style={styles.avatar}>
                      <ChatbotAvatar size={28} />
                    </View>
                  )}
                  <View
                    style={[
                      styles.bubble,
                      isUser ? [styles.bulleMoi, { backgroundColor: theme.primary }] : [styles.bulleAssistant, { backgroundColor: theme.surface, borderColor: theme.border }],
                    ]}
                  >
                    {isUser ? (
                      <Text style={[styles.bubbleText, styles.blanc]}>{m.content}</Text>
                    ) : (
                      <RichText
                        texte={m.content}
                        style={[styles.bubbleText, { color: theme.textMain }]}
                        lienStyle={[styles.lien, { color: theme.primary }]}
                        couleurPuce={theme.primary}
                        onLien={(cible) => ouvrirLien(cible, onClose)}
                      />
                    )}
                    <View style={styles.piedBulle}>
                      {m.signalable && (
                        <TouchableOpacity
                          style={styles.signaler}
                          onPress={() => setASignaler({ type: 'assistant', extrait: m.content })}
                          hitSlop={10}
                          accessibilityRole="button"
                          accessibilityLabel={tr('Signaler cette réponse')}
                        >
                          <Ionicons name="flag-outline" size={13} color={theme.textSub} />
                          <Text style={[styles.signalerTexte, { color: theme.textSub }]}>{tr('Signaler')}</Text>
                        </TouchableOpacity>
                      )}
                      <Text style={[styles.bubbleTime, isUser ? styles.heureMoi : { color: theme.textSub }]}>{m.time}</Text>
                    </View>
                  </View>
                </View>
              );
            })}

            {loading && (
              <View style={[styles.msgRow, styles.msgRowAssistant]}>
                <View style={styles.avatar}>
                  <ChatbotAvatar size={28} />
                </View>
                <View style={[styles.bubble, styles.bulleAssistant, styles.ecrit, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                  <ActivityIndicator size="small" color={theme.primary} />
                  <Text style={[styles.petit, { color: theme.textSub }]}>{tr('L’assistant écrit…')}</Text>
                </View>
              </View>
            )}
          </ScrollView>

          {aSignaler && <FenetreSignaler cible={aSignaler} onFermer={() => setASignaler(null)} />}

          {/* Input Bar */}
          <View style={[styles.inputRow, { borderTopColor: theme.border }]}>
            <TextInput
              style={[
                styles.textInput,
                { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
              ]}
              placeholder={tr('Posez votre question…')}
              placeholderTextColor={theme.textSub}
              value={message}
              onChangeText={setMessage}
              onSubmitEditing={() => handleSend()}
              returnKeyType="send"
              maxLength={1000}
            />
            <TouchableOpacity
              style={[styles.sendButton, { backgroundColor: theme.primary }]}
              onPress={() => handleSend()}
              disabled={loading || !message.trim()}
              accessibilityLabel={tr('Envoyer')}
            >
              <Ionicons name="send" size={18} color="#ffffff" />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  enLigne: { color: '#16a34a', fontSize: 11, fontWeight: '700' },
  messages: { gap: 8 },
  avatar: { marginRight: 8, alignSelf: 'flex-end' },
  bulleMoi: { borderBottomRightRadius: 4 },
  bulleAssistant: { borderWidth: 1, borderBottomLeftRadius: 4 },
  ecrit: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  blanc: { color: '#ffffff' },
  lien: { fontWeight: '700', textDecorationLine: 'underline' },
  heureMoi: { color: 'rgba(255,255,255,0.7)' },
  petit: { fontSize: 12 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  container: {
    height: '85%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 12,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  closeBtn: {
    padding: 6,
  },
  quickBar: {
    maxHeight: 46,
    paddingHorizontal: 14,
    marginVertical: 10,
  },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
    borderWidth: 1,
    gap: 6,
  },
  quickText: {
    fontSize: 12,
    fontWeight: '700',
  },
  messagesContainer: {
    padding: 16,
    gap: 10,
  },
  msgRow: {
    flexDirection: 'row',
  },
  msgRowUser: {
    justifyContent: 'flex-end',
  },
  msgRowAssistant: {
    justifyContent: 'flex-start',
  },
  bubble: {
    maxWidth: '80%',
    flexShrink: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
  },
  bubbleText: {
    fontSize: 14,
    lineHeight: 20,
  },
  bubbleTime: {
    fontSize: 10,
    marginLeft: 'auto',
  },
  piedBulle: { flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 12 },
  signaler: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  signalerTexte: { fontSize: 11 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    gap: 10,
  },
  textInput: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: 20,
    paddingHorizontal: 16,
    height: 44,
    fontSize: 14,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
