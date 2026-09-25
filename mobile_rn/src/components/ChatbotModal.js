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
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../context/ThemeContext';
import api from '../api/axios';

const QUICK_ACTIONS = [
  { icon: '🔧', label: 'Plombier', query: 'J’ai besoin d’un plombier pour une fuite' },
  { icon: '⚡', label: 'Électricien', query: 'Je cherche un électricien à Lomé' },
  { icon: '🔨', label: 'Menuisier', query: 'Tarif moyen pour un menuisier ?' },
  { icon: '🧹', label: 'Ménage', query: 'Service de nettoyage complet' },
  { icon: '📅', label: 'Réservation', query: 'Comment réserver un service ?' },
];

export default function ChatbotModal({ visible, onClose, navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();

  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        'Bonjour ! Je suis **l\'Assistant IA** de Service Market 🤖\n\nComment puis-je vous aider aujourd’hui ? Demandez-moi un tarif, un artisan ou comment réserver.',
      time: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [loading, setLoading] = useState(false);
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
      time: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
    };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const res = await api.post('/chat/ai/', { message: textToSend }).catch(() => null);
      let reply = res?.data?.reply || res?.data?.response;

      if (!reply) {
        // Local intelligent heuristic responses
        const q = textToSend.toLowerCase();
        if (q.includes('plombier') || q.includes('fuite') || q.includes('eau')) {
          reply =
            'Pour un dépannage en plomberie à Lomé, le tarif moyen se situe entre 5 000 et 15 000 FCFA selon la complexité. Vous pouvez consulter nos plombiers certifiés dans l’onglet **Services** !';
        } else if (q.includes('electricien') || q.includes('panne') || q.includes('courant')) {
          reply =
            'Nos électriciens interviennent rapidement à Tokoin, Agoè, Bè et partout à Lomé. Pour les urgences, activez le **Radar Express** sur l’accueil !';
        } else if (q.includes('reserver') || q.includes('comment')) {
          reply =
            'Pour réserver : choisissez un service, cliquez sur **Réserver**, indiquez l’adresse et le créneau souhaité, puis validez avec T-Money, Flooz ou espèces.';
        } else {
          reply =
            'Je peux vous aider à trouver un artisan qualifié au Togo. N’hésitez pas à lancer **SmartMatch IA** ou à parcourir notre catalogue de prestations !';
        }
      }

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: reply,
          time: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } catch (e) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: 'Désolé, je rencontre une petite difficulté réseau. Vous pouvez consulter nos services directement depuis l’accueil !',
          time: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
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
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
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
            <View style={styles.botBadge}>
              <Ionicons name="sparkles" size={16} color="#ffffff" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.headerTitle, { color: theme.textMain }]}>Assistant Service Market</Text>
              <Text style={{ color: '#10b981', fontSize: 11, fontWeight: '700' }}>IA Connectée</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={24} color={theme.textSub} />
            </TouchableOpacity>
          </View>

          {/* Quick suggestions */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.quickBar}
            contentContainerStyle={{ gap: 8 }}
          >
            {QUICK_ACTIONS.map((item, i) => (
              <TouchableOpacity
                key={i}
                style={[styles.quickChip, { backgroundColor: theme.surface, borderColor: theme.border }]}
                onPress={() => handleSend(item.query)}
              >
                <Text style={{ fontSize: 13 }}>{item.icon}</Text>
                <Text style={[styles.quickText, { color: theme.textMain }]}>{item.label}</Text>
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
                  <View
                    style={[
                      styles.bubble,
                      isUser
                        ? { backgroundColor: theme.primary, borderBottomRightRadius: 4 }
                        : { backgroundColor: theme.surface, borderColor: theme.border, borderWidth: 1, borderBottomLeftRadius: 4 },
                    ]}
                  >
                    <Text style={[styles.bubbleText, { color: isUser ? '#ffffff' : theme.textMain }]}>
                      {m.content}
                    </Text>
                    <Text style={[styles.bubbleTime, { color: isUser ? 'rgba(255,255,255,0.7)' : theme.textSub }]}>
                      {m.time}
                    </Text>
                  </View>
                </View>
              );
            })}

            {loading && (
              <View style={[styles.msgRow, styles.msgRowAssistant]}>
                <View style={[styles.bubble, { backgroundColor: theme.surface, borderColor: theme.border, borderWidth: 1 }]}>
                  <ActivityIndicator size="small" color={theme.primary} />
                </View>
              </View>
            )}
          </ScrollView>

          {/* Input Bar */}
          <View style={[styles.inputRow, { borderTopColor: theme.border }]}>
            <TextInput
              style={[
                styles.textInput,
                { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
              ]}
              placeholder="Posez votre question à l'IA..."
              placeholderTextColor={theme.textSub}
              value={message}
              onChangeText={setMessage}
              onSubmitEditing={() => handleSend()}
            />
            <TouchableOpacity
              style={[styles.sendButton, { backgroundColor: theme.primary }]}
              onPress={() => handleSend()}
              disabled={loading}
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
  botBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#0284c7',
    alignItems: 'center',
    justifyContent: 'center',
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
    maxWidth: '82%',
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
    marginTop: 4,
    alignSelf: 'flex-end',
  },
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
