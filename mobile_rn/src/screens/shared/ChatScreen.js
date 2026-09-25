import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import Header from '../../components/Header';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import api from '../../api/axios';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function ChatScreen({ navigation, route }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { showToast } = useNotification();

  const [conversations, setConversations] = useState([]);
  const [activeChat, setActiveChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  // Audio Voice Recording Simulation State
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const recordTimerRef = useRef(null);

  // Media preview modal
  const [selectedMedia, setSelectedMedia] = useState(null);

  const flatListRef = useRef(null);

  // Load conversations list
  const loadConversations = async () => {
    setLoading(true);
    try {
      const endpoint = user?.type_compte === 'prestataire'
        ? '/reservations/?role=prestataire'
        : '/reservations/';

      const res = await api.get(endpoint).catch(() => api.get('/reservations/'));
      const list = Array.isArray(res.data) ? res.data : res.data?.results || [];
      setConversations(list);

      // Auto open if conversation/reservation param was passed
      const targetId = route.params?.reservationId || route.params?.prestataireId;
      if (targetId) {
        const found = list.find(
          (c) =>
            String(c.id) === String(targetId) ||
            String(c.service?.prestataire?.id) === String(targetId) ||
            String(c.prestataire?.id) === String(targetId)
        );
        if (found) {
          openConversation(found);
        } else if (list.length > 0) {
          openConversation(list[0]);
        }
      }
    } catch (err) {
      console.warn('[Chat] Fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConversations();
  }, [route.params?.reservationId, route.params?.prestataireId]);

  // Cleanup voice recording interval on unmount
  useEffect(() => {
    return () => {
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
    };
  }, []);

  const openConversation = async (item) => {
    setActiveChat(item);
    setLoading(true);
    try {
      const res = await api
        .get(`/reservations/${item.id}/messages/`)
        .catch(() => ({ data: [] }));
      const msgList = Array.isArray(res.data) ? res.data : res.data?.results || [];

      if (msgList.length === 0) {
        const otherName =
          user?.type_compte === 'prestataire'
            ? item.client?.nom_complet || item.client?.user?.username || 'Client'
            : item.service?.prestataire?.nom_complet || 'Artisan';

        setMessages([
          {
            id: 'init-1',
            expediteur: 'system',
            contenu: `Discussion ouverte pour la prestation « ${item.service?.nom || item.service?.titre || 'Service'} ». Échangez en direct en toute sécurité.`,
            type: 'system',
            date_envoi: new Date().toISOString(),
          },
          {
            id: 'init-2',
            expediteur: user?.type_compte === 'prestataire' ? 'client' : item.service?.prestataire?.user?.id,
            contenu: `Bonjour ! Merci pour votre confiance. Je reste à votre entière disposition pour tout détail ou ajustement.`,
            type: 'text',
            date_envoi: new Date().toISOString(),
          },
        ]);
      } else {
        setMessages(msgList);
      }
    } catch (e) {
      setMessages([]);
    } finally {
      setLoading(false);
    }
  };

  // Send Text Message
  const handleSendMessage = async () => {
    if (!inputText.trim() || !activeChat) return;
    const textToSend = inputText.trim();
    setInputText('');
    setSending(true);

    const tempMsg = {
      id: `temp-${Date.now()}`,
      expediteur: user?.id,
      contenu: textToSend,
      type: 'text',
      date_envoi: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempMsg]);

    try {
      await api.post(`/reservations/${activeChat.id}/messages/`, {
        contenu: textToSend,
      });
    } catch (err) {
      console.warn('[Chat] Send error:', err);
    } finally {
      setSending(false);
    }
  };

  // Attach Photo / Image
  const handlePickImage = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        showToast('Permission d’accès aux photos requise.', 'warning');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images', 'videos'],
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        const asset = result.assets[0];
        const isVideo = asset.type === 'video';

        const newMediaMsg = {
          id: `media-${Date.now()}`,
          expediteur: user?.id,
          contenu: isVideo ? 'Vidéo partagée' : 'Photo de la prestation',
          type: isVideo ? 'video' : 'image',
          media_url: asset.uri,
          date_envoi: new Date().toISOString(),
        };

        setMessages((prev) => [...prev, newMediaMsg]);
        showToast(isVideo ? 'Vidéo ajoutée à la conversation' : 'Photo ajoutée à la conversation', 'success');
      }
    } catch (e) {
      showToast('Erreur lors de la sélection du média.', 'error');
    }
  };

  // Voice Message Recording Simulation
  const handleStartRecord = () => {
    setIsRecording(true);
    setRecordSeconds(0);
    recordTimerRef.current = setInterval(() => {
      setRecordSeconds((prev) => prev + 1);
    }, 1000);
  };

  const handleStopRecord = (send = true) => {
    if (recordTimerRef.current) clearInterval(recordTimerRef.current);
    setIsRecording(false);

    if (send && recordSeconds > 0) {
      const voiceMsg = {
        id: `voice-${Date.now()}`,
        expediteur: user?.id,
        contenu: `Message vocal (${recordSeconds}s)`,
        type: 'voice',
        duration: recordSeconds,
        date_envoi: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, voiceMsg]);
      showToast('Message vocal envoyé', 'success');
    }
    setRecordSeconds(0);
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Header
        title={activeChat ? (activeChat.service?.nom || activeChat.service?.titre || 'Discussion') : 'Messages & Chat'}
        showBack={!!activeChat}
        onBack={() => setActiveChat(null)}
        navigation={navigation}
        onRefresh={loadConversations}
      />

      {!activeChat ? (
        // ============================================================
        // 1. INBOX LIST (Conversations complètes)
        // ============================================================
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 90 }}>
          <View style={styles.inboxHeader}>
            <Text style={[styles.sectionTitle, { color: theme.textMain }]}>Boîte de réception</Text>
            <View style={[styles.inboxCountBadge, { backgroundColor: theme.surface }]}>
              <Text style={[styles.inboxCountText, { color: theme.primary }]}>
                {conversations.length} conversation{conversations.length > 1 ? 's' : ''}
              </Text>
            </View>
          </View>

          {loading ? (
            <View style={{ paddingVertical: 40, alignItems: 'center' }}>
              <ActivityIndicator size="large" color={theme.primary} />
            </View>
          ) : conversations.length === 0 ? (
            <View style={[styles.emptyCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Ionicons name="chatbubbles-outline" size={48} color={theme.textSub} />
              <Text style={[styles.emptyTitle, { color: theme.textMain }]}>Aucune conversation</Text>
              <Text style={{ color: theme.textMuted, fontSize: 13, textAlign: 'center', marginTop: 4 }}>
                Vos échanges pour chaque réservation ou intervention apparaîtront ici.
              </Text>
              <TouchableOpacity
                style={[styles.startBtn, { backgroundColor: theme.primary, marginTop: 16 }]}
                onPress={() => navigation.navigate('Services')}
              >
                <Text style={{ color: '#ffffff', fontWeight: '800' }}>Parcourir les services</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              {conversations.map((c) => {
                const otherParty =
                  user?.type_compte === 'prestataire'
                    ? c.client?.nom_complet || c.client?.user?.username || 'Client'
                    : c.service?.prestataire?.nom_complet || 'Artisan Partenaire';

                const dateStr = c.date_debut
                  ? new Date(c.date_debut).toLocaleDateString('fr-FR', {
                      day: 'numeric',
                      month: 'short',
                    })
                  : '';

                return (
                  <TouchableOpacity
                    key={c.id}
                    style={[
                      styles.chatItem,
                      { backgroundColor: theme.card, borderColor: theme.border },
                    ]}
                    onPress={() => openConversation(c)}
                    activeOpacity={0.8}
                  >
                    <View style={[styles.chatAvatarBox, { backgroundColor: theme.surface }]}>
                      <Ionicons name="person" size={20} color={theme.primary} />
                      <View style={styles.onlineBadge} />
                    </View>

                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={[styles.chatName, { color: theme.textMain }]} numberOfLines={1}>
                          {otherParty}
                        </Text>
                        <Text style={{ fontSize: 11, color: theme.textSub }}>{dateStr}</Text>
                      </View>

                      <Text style={[styles.chatService, { color: theme.primary }]} numberOfLines={1}>
                        {c.service?.nom || c.service?.titre || 'Mission de dépannage'}
                      </Text>

                      <Text style={{ color: theme.textMuted, fontSize: 12, marginTop: 2 }} numberOfLines={1}>
                        Statut : {c.statut === 'terminee' ? 'Mission terminée' : c.statut === 'en_cours' ? 'En cours' : 'En attente'}
                      </Text>
                    </View>

                    <Ionicons name="chevron-forward" size={18} color={theme.textSub} />
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </ScrollView>
      ) : (
        // ============================================================
        // 2. CONVERSATION VIEW (Chat Room avec Audio, Photo, Vidéo)
        // ============================================================
        <View style={{ flex: 1 }}>
          {/* Sub-header info bar */}
          <View style={[styles.chatInfoBar, { backgroundColor: theme.surface, borderBottomColor: theme.border }]}>
            <Ionicons name="shield-checkmark" size={15} color="#10b981" />
            <Text style={[styles.chatInfoBarText, { color: theme.textMain }]} numberOfLines={1}>
              Réservation #{activeChat.id} • Paiement sécurisé par séquestre
            </Text>
          </View>

          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item, idx) => String(item.id || idx)}
            contentContainerStyle={{ padding: 16, paddingBottom: 20 }}
            onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
            renderItem={({ item }) => {
              if (item.type === 'system') {
                return (
                  <View style={styles.systemMsgWrap}>
                    <Text style={[styles.systemMsgText, { color: theme.textSub, backgroundColor: theme.surface }]}>
                      {item.contenu}
                    </Text>
                  </View>
                );
              }

              const isMe = item.expediteur === user?.id || item.expediteur === 'user';
              const timeStr = item.date_envoi
                ? new Date(item.date_envoi).toLocaleTimeString('fr-FR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : '';

              return (
                <View
                  style={[
                    styles.messageRow,
                    isMe ? styles.messageRowMe : styles.messageRowOther,
                  ]}
                >
                  <View
                    style={[
                      styles.bubble,
                      isMe
                        ? { backgroundColor: theme.primary, borderBottomRightRadius: 4 }
                        : {
                            backgroundColor: theme.card,
                            borderColor: theme.border,
                            borderWidth: 1,
                            borderBottomLeftRadius: 4,
                          },
                    ]}
                  >
                    {/* Media Image */}
                    {item.type === 'image' && item.media_url && (
                      <TouchableOpacity
                        onPress={() => setSelectedMedia(item.media_url)}
                        activeOpacity={0.9}
                      >
                        <Image
                          source={{ uri: item.media_url }}
                          style={styles.bubbleImage}
                          resizeMode="cover"
                        />
                      </TouchableOpacity>
                    )}

                    {/* Media Video */}
                    {item.type === 'video' && item.media_url && (
                      <View style={[styles.videoPlaceholder, { backgroundColor: theme.surface }]}>
                        <Ionicons name="play-circle" size={40} color={theme.primary} />
                        <Text style={{ color: theme.textMain, fontSize: 12, marginTop: 4, fontWeight: '700' }}>
                          Vidéo jointe
                        </Text>
                      </View>
                    )}

                    {/* Voice Message Player */}
                    {item.type === 'voice' ? (
                      <View style={styles.voicePlayerRow}>
                        <TouchableOpacity style={[styles.playVoiceBtn, { backgroundColor: isMe ? '#ffffff' : theme.primary }]}>
                          <Ionicons name="play" size={14} color={isMe ? theme.primary : '#ffffff'} />
                        </TouchableOpacity>
                        <View style={{ flex: 1 }}>
                          <View style={[styles.waveformBar, { backgroundColor: isMe ? 'rgba(255,255,255,0.4)' : theme.surface }]} />
                          <Text style={[styles.voiceDuration, { color: isMe ? '#ffffff' : theme.textMuted }]}>
                            0:0{item.duration || 4} • Message vocal
                          </Text>
                        </View>
                      </View>
                    ) : (
                      <Text
                        style={[
                          styles.bubbleText,
                          { color: isMe ? '#ffffff' : theme.textMain },
                        ]}
                      >
                        {item.contenu}
                      </Text>
                    )}

                    <View style={styles.bubbleFooter}>
                      <Text
                        style={[
                          styles.bubbleTime,
                          { color: isMe ? 'rgba(255,255,255,0.75)' : theme.textSub },
                        ]}
                      >
                        {timeStr}
                      </Text>
                      {isMe && (
                        <Ionicons name="checkmark-done" size={12} color="rgba(255,255,255,0.85)" />
                      )}
                    </View>
                  </View>
                </View>
              );
            }}
          />

          {/* Voice recording active indicator */}
          {isRecording && (
            <View style={[styles.recordingBar, { backgroundColor: theme.card, borderTopColor: theme.border }]}>
              <View style={styles.recRedDot} />
              <Text style={[styles.recTimeText, { color: '#ef4444' }]}>
                Enregistrement en cours... {recordSeconds}s
              </Text>
              <TouchableOpacity onPress={() => handleStopRecord(false)} style={styles.recCancelBtn}>
                <Ionicons name="trash-outline" size={18} color="#ef4444" />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleStopRecord(true)}
                style={[styles.recSendBtn, { backgroundColor: theme.primary }]}
              >
                <Ionicons name="send" size={16} color="#ffffff" />
              </TouchableOpacity>
            </View>
          )}

          {/* Bottom Action Input Bar */}
          {!isRecording && (
            <View
              style={[
                styles.inputBar,
                {
                  backgroundColor: theme.headerBg,
                  borderTopColor: theme.border,
                  paddingBottom: insets.bottom + 8,
                },
              ]}
            >
              {/* Camera & Gallery attach */}
              <TouchableOpacity
                style={[styles.attachBtn, { backgroundColor: theme.surface }]}
                onPress={handlePickImage}
                activeOpacity={0.7}
              >
                <Ionicons name="camera-outline" size={20} color={theme.textMain} />
              </TouchableOpacity>

              {/* Text Input */}
              <TextInput
                style={[
                  styles.chatInput,
                  {
                    backgroundColor: theme.inputBg,
                    borderColor: theme.inputBorder,
                    color: theme.textMain,
                  },
                ]}
                placeholder="Écrivez un message..."
                placeholderTextColor={theme.textSub}
                value={inputText}
                onChangeText={setInputText}
                onSubmitEditing={handleSendMessage}
              />

              {/* Audio Mic or Send */}
              {inputText.trim() ? (
                <TouchableOpacity
                  style={[styles.sendBtn, { backgroundColor: theme.primary }]}
                  onPress={handleSendMessage}
                  disabled={sending}
                >
                  <Ionicons name="send" size={16} color="#ffffff" />
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={[styles.sendBtn, { backgroundColor: theme.surface }]}
                  onPress={handleStartRecord}
                >
                  <Ionicons name="mic" size={18} color={theme.primary} />
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>
      )}

      {/* Media Fullscreen Preview Modal */}
      <Modal visible={!!selectedMedia} transparent animationType="fade">
        <View style={styles.mediaModalOverlay}>
          <TouchableOpacity
            style={styles.closeMediaBtn}
            onPress={() => setSelectedMedia(null)}
          >
            <Ionicons name="close" size={28} color="#ffffff" />
          </TouchableOpacity>
          {selectedMedia && (
            <Image
              source={{ uri: selectedMedia }}
              style={styles.fullMediaImg}
              resizeMode="contain"
            />
          )}
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  inboxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  inboxCountBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  inboxCountText: {
    fontSize: 11,
    fontWeight: '800',
  },
  emptyCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 30,
    alignItems: 'center',
    marginTop: 20,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 10,
  },
  startBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
  },
  chatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
  },
  chatAvatarBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  onlineBadge: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#10b981',
    position: 'absolute',
    bottom: -1,
    right: -1,
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  chatName: {
    fontSize: 14,
    fontWeight: '800',
  },
  chatService: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  chatInfoBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    gap: 6,
  },
  chatInfoBarText: {
    fontSize: 11,
    fontWeight: '700',
  },
  systemMsgWrap: {
    alignItems: 'center',
    marginVertical: 10,
  },
  systemMsgText: {
    fontSize: 11,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    textAlign: 'center',
  },
  messageRow: {
    flexDirection: 'row',
    marginVertical: 4,
  },
  messageRowMe: {
    justifyContent: 'flex-end',
  },
  messageRowOther: {
    justifyContent: 'flex-start',
  },
  bubble: {
    maxWidth: '80%',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 16,
  },
  bubbleText: {
    fontSize: 13,
    lineHeight: 18,
  },
  bubbleImage: {
    width: 180,
    height: 140,
    borderRadius: 10,
    marginBottom: 6,
  },
  videoPlaceholder: {
    width: 180,
    height: 100,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  voicePlayerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 150,
  },
  playVoiceBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  waveformBar: {
    height: 4,
    borderRadius: 2,
    width: '100%',
  },
  voiceDuration: {
    fontSize: 10,
    marginTop: 4,
  },
  bubbleFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    marginTop: 4,
  },
  bubbleTime: {
    fontSize: 9,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    gap: 8,
  },
  attachBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatInput: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: 20,
    paddingHorizontal: 14,
    height: 40,
    fontSize: 13,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    gap: 10,
  },
  recRedDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#ef4444',
  },
  recTimeText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
  },
  recCancelBtn: {
    padding: 6,
  },
  recSendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mediaModalOverlay: {
    flex: 1,
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeMediaBtn: {
    position: 'absolute',
    top: 50,
    right: 20,
    zIndex: 10,
  },
  fullMediaImg: {
    width: SCREEN_WIDTH,
    height: '80%',
  },
});
