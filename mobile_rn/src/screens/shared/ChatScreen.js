import React, { useState, useEffect, useRef, useCallback } from 'react';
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
  Linking,
  AppState,
  Modal,
  Pressable,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import {
  useAudioRecorder,
  useAudioRecorderState,
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
} from 'expo-audio';
import Header from '../../components/Header';
import SkeletonList from '../../components/Skeleton';
import MediaLightbox, { AudioPlayerInline } from '../../components/MediaLightbox';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import api from '../../api/axios';
import { on } from '../../utils/events';
import { mettreEnAttente, erreurReseau } from '../../services/fileAttente';
import { getStatusCfg, getClientName, getPrestataireName, getMediaUrl, extractList, apiError } from '../../utils/reservation';

import { tr } from '../../i18n';
const CHAT_COLORS = ['#10b981', '#3b82f6', '#ec4899', '#f59e0b', '#a855f7', '#0284c7'];
const CHAT_OPEN_STATUTS = ['en_attente_paiement', 'confirmee', 'en_cours', 'terminee'];
const CHAT_CLOSED_STATUTS = ['terminee', 'annulee'];
// Appel interne possible une fois la réservation confirmée (mêmes règles que le backend)
const APPEL_STATUTS = ['en_attente_paiement', 'confirmee', 'en_cours', 'en_litige'];

const isChatAllowed = (r) => !!r && (r.confirmation || CHAT_OPEN_STATUTS.includes(r.statut));

const getInitials = (name) =>
  (name || '')
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'AB';

const formatTime = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const diff = Math.floor((Date.now() - d) / 1000);
  if (diff < 86400) return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  if (diff < 172800) return 'Hier';
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
};

// Séparateur de date entre les messages (Aujourd'hui, Hier, 12 septembre…)
const libelleJour = (dateStr) => {
  const d = new Date(dateStr);
  const auj = new Date();
  const hier = new Date();
  hier.setDate(auj.getDate() - 1);
  if (d.toDateString() === auj.toDateString()) return "Aujourd'hui";
  if (d.toDateString() === hier.toDateString()) return 'Hier';
  return d.toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(d.getFullYear() !== auj.getFullYear() ? { year: 'numeric' } : {}),
  });
};

const formatSeconds = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

const isVideoUrl = (url) => {
  if (!url) return false;
  const u = url.toLowerCase().split('?')[0];
  return /\.(mp4|webm|mov|m4v|3gp|ogg)$/.test(u) || u.includes('/video/');
};

// Rend les URLs cliquables dans le texte
function LinkedText({ text, style, linkColor }) {
  const parts = text.split(/(https?:\/\/[^\s]+)/g);
  return (
    <Text style={style}>
      {parts.map((part, i) =>
        /^https?:\/\//.test(part) ? (
          <Text key={i} style={{ color: linkColor, textDecorationLine: 'underline' }} onPress={() => Linking.openURL(part)}>
            {part}
          </Text>
        ) : (
          part
        )
      )}
    </Text>
  );
}

export default function ChatScreen({ navigation, route }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { showToast, showConfirm } = useNotification();

  const [reservations, setReservations] = useState([]);
  const [loadingRes, setLoadingRes] = useState(true);
  const [activeRes, setActiveRes] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [chatError, setChatError] = useState('');
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [lightboxMedia, setLightboxMedia] = useState(null);
  const [replyTo, setReplyTo] = useState(null); // message auquel on répond
  const [menuMessage, setMenuMessage] = useState(null); // message dont le menu (appui long) est ouvert

  const pollRef = useRef(null);
  const dernierIdRef = useRef(null);
  const flatListRef = useRef(null);
  const openedParamRef = useRef(null);

  // Note vocale (expo-audio)
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder);
  const [isRecording, setIsRecording] = useState(false);
  const recordingSeconds = Math.floor((recorderState.durationMillis || 0) / 1000);

  const isPrestataire = user?.type_compte === 'prestataire';
  const getPartnerName = (r) => (isPrestataire ? getClientName(r) : getPrestataireName(r));

  /* ── Réservations (= conversations) ─────────────────────────────────── */
  const fetchReservations = useCallback(async () => {
    if (!user) {
      setLoadingRes(false);
      return;
    }
    try {
      const res = await api.get('/reservations/');
      setReservations(extractList(res.data).filter((r) => !['refusee', 'annulee'].includes(r.statut)));
    } catch (err) {
      console.warn('[Chat] Erreur réservations:', err?.message);
    } finally {
      setLoadingRes(false);
    }
  }, [user]);

  useEffect(() => {
    fetchReservations();
  }, [fetchReservations]);

  /* ── Messages ───────────────────────────────────────────────────────── */
  // initialLoad = true → spinner + erreurs ; false → rafraîchissement silencieux
  // complet = true : resynchronisation totale (accusés de lecture, messages supprimés)
  const fetchMessages = useCallback(async (resId, initialLoad = false, complet = false) => {
    if (initialLoad) {
      setChatError('');
      setLoadingMsgs(true);
    }
    try {
      // Rafraîchissement : uniquement les messages plus récents que le dernier reçu
      const dernierId = initialLoad || complet ? null : dernierIdRef.current;
      const res = await api.get(`/reservations/${resId}/messages/`, { params: dernierId ? { apres: dernierId } : {} });
      const data = extractList(res.data);
      setMessages((prev) => {
        const confirmes = dernierId ? prev.filter((m) => !m._pending) : [];
        const connus = new Set(confirmes.map((m) => m.id));
        const fusion = [...confirmes, ...data.filter((m) => !connus.has(m.id))];
        dernierIdRef.current = fusion.reduce((max, m) => (typeof m.id === 'number' && m.id > max ? m.id : max), 0) || null;
        // Conserver les messages locaux encore en cours d'envoi
        return [...fusion, ...prev.filter((m) => m._pending)];
      });
    } catch (err) {
      if (initialLoad) {
        setChatError(apiError(err, tr('Impossible de charger les messages.')));
        setMessages([]);
      }
    } finally {
      if (initialLoad) setLoadingMsgs(false);
    }
  }, []);

  // Message parti depuis la file hors connexion : remplacer la bulle locale par le vrai message
  useEffect(
    () =>
      on('file_attente_envoye', ({ element, reponse }) => {
        if (element?.type !== 'message') return;
        setMessages((prev) => {
          const sans = prev.filter((m) => m.id !== element.cle && m.id !== reponse?.id);
          return reponse?.id && element.url === `/reservations/${activeRes?.id}/messages/` ? [...sans, reponse] : sans;
        });
      }),
    [activeRes?.id]
  );

  const openChat = useCallback(
    (res) => {
      setActiveRes(res);
      setMessages([]);
      setInputText('');
      fetchMessages(res.id, true);
      if (pollRef.current) clearInterval(pollRef.current);
      setReplyTo(null);
      // Pas de requête quand l'app est en arrière-plan (batterie, data mobile, charge serveur).
      // Toutes les 30 s : resynchronisation complète (lu / supprimé).
      let tour = 0;
      pollRef.current = setInterval(() => {
        if (AppState.currentState !== 'active') return;
        tour += 1;
        fetchMessages(res.id, false, tour % 6 === 0);
      }, 5000);
    },
    [fetchMessages]
  );

  const closeChat = () => {
    setActiveRes(null);
    setMessages([]);
    setChatError('');
    if (pollRef.current) clearInterval(pollRef.current);
    if (route.params?.reservationId) navigation.setParams({ reservationId: undefined });
  };

  useEffect(() => () => pollRef.current && clearInterval(pollRef.current), []);

  // Ouverture directe depuis une réservation / notification
  useEffect(() => {
    const target = route.params?.reservationId;
    if (!target || !reservations.length || openedParamRef.current === target) return;
    const found = reservations.find((r) => String(r.id) === String(target));
    if (found) {
      openedParamRef.current = target;
      openChat(found);
    }
  }, [route.params?.reservationId, reservations, openChat]);

  // Temps réel : notification de chat → rafraîchir la conversation ouverte
  useEffect(
    () =>
      on('ws_message', (data) => {
        if (data?.type === 'notification' && data.notif_type === 'chat' && activeRes) {
          fetchMessages(activeRes.id, false);
        }
      }),
    [activeRes, fetchMessages]
  );

  /* ── Envoi texte ────────────────────────────────────────────────────── */
  const apercuReponse = (m) =>
    m
      ? {
          id: m.id,
          sender_id: m.sender?.id,
          sender_nom: isMyMessage(m) ? 'Vous' : m.sender?.first_name || m.sender?.username || '',
          apercu: m.contenu || (m.audio_url ? 'Message vocal' : m.image_url ? 'Photo' : ''),
        }
      : null;

  const handleSend = async () => {
    const text = inputText.trim();
    if (!text || !activeRes || sending) return;
    const cible = replyTo;
    setInputText('');
    setReplyTo(null);
    setSending(true);
    const tempId = `temp-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      {
        id: tempId,
        contenu: text,
        sender: { id: user?.id, username: user?.username },
        date_envoi: new Date().toISOString(),
        reponse_a: apercuReponse(cible),
        _pending: true,
      },
    ]);
    try {
      const res = await api.post(`/reservations/${activeRes.id}/messages/`, {
        contenu: text,
        ...(cible ? { reply_to: cible.id } : {}),
      });
      setMessages((prev) => prev.filter((m) => m.id !== res.data?.id).map((m) => (m.id === tempId ? res.data : m)));
    } catch (err) {
      if (erreurReseau(err)) {
        // Hors connexion : le message partira tout seul au retour du réseau
        await mettreEnAttente({
          type: 'message',
          url: `/reservations/${activeRes.id}/messages/`,
          donnees: { contenu: text, ...(cible ? { reply_to: cible.id } : {}) },
          cle: tempId,
        });
        setMessages((prev) => prev.map((m) => (m.id === tempId ? { ...m, _enAttente: true } : m)));
        showToast(tr('Pas de réseau : le message sera envoyé dès le retour de la connexion.'), 'info');
        return;
      }
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setInputText(text);
      setReplyTo(cible);
      setChatError(apiError(err, tr('Erreur lors de l\'envoi.')));
    } finally {
      setSending(false);
    }
  };

  /* ── Actions sur un message (appui long) ────────────────────────────── */
  const peutSupprimer = (m) =>
    m && isMyMessage(m) && !m._pending && !m.supprime && Date.now() - new Date(m.date_envoi).getTime() < 3600 * 1000;

  const copierMessage = async (m) => {
    setMenuMessage(null);
    if (m?.contenu) {
      await Clipboard.setStringAsync(m.contenu);
      showToast(tr('Message copié.'), 'success');
    }
  };

  const supprimerMessage = async (m) => {
    setMenuMessage(null);
    const ok = await showConfirm(tr('Supprimer ce message pour tout le monde ?'), tr('Supprimer'));
    if (!ok) return;
    try {
      await api.post(`/reservations/${activeRes.id}/messages/supprimer/`, { message_id: m.id });
      setMessages((prev) =>
        prev.map((x) => (x.id === m.id ? { ...x, supprime: true, contenu: '', image_url: null, audio_url: null } : x))
      );
    } catch (err) {
      showToast(apiError(err, tr('Suppression impossible.')), 'error');
    }
  };

  const allerAuMessage = (id) => {
    const index = messages.findIndex((m) => m.id === id);
    if (index >= 0) flatListRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0.3 });
  };

  /* ── Envoi média (image, vidéo, audio) ──────────────────────────────── */
  const sendMedia = async ({ uri, field, name, type }) => {
    if (!activeRes || sending) return;
    const cible = replyTo;
    setReplyTo(null);
    setSending(true);
    const tempId = `temp-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      {
        id: tempId,
        contenu: '',
        sender: { id: user?.id, username: user?.username },
        date_envoi: new Date().toISOString(),
        reponse_a: apercuReponse(cible),
        _pending: true,
        ...(field === 'audio' ? { audio_url: uri } : { image_url: uri, _isVideo: type?.startsWith('video') }),
      },
    ]);
    try {
      const formData = new FormData();
      formData.append(field, { uri, name, type });
      formData.append('contenu', '');
      if (cible) formData.append('reply_to', String(cible.id));
      const res = await api.post(`/reservations/${activeRes.id}/messages/`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setMessages((prev) => prev.filter((m) => m.id !== res.data?.id).map((m) => (m.id === tempId ? res.data : m)));
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setChatError(apiError(err, tr('Erreur lors de l\'envoi du fichier.')));
    } finally {
      setSending(false);
    }
  };

  const sendPickedAsset = (asset) => {
    const isVideo = asset.type === 'video';
    const ext = (asset.fileName?.split('.').pop() || (isVideo ? 'mp4' : 'jpg')).toLowerCase();
    // Comme la version Capacitor : photo ET vidéo passent par le champ "image"
    sendMedia({
      uri: asset.uri,
      field: 'image',
      name: asset.fileName || `${isVideo ? 'video' : 'photo'}_${Date.now()}.${ext}`,
      type: asset.mimeType || (isVideo ? 'video/mp4' : 'image/jpeg'),
    });
  };

  const openCamera = async (mode) => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        setChatError(tr('Impossible d\'accéder à la caméra : permission refusée.'));
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: mode === 'video' ? ['videos'] : ['images'],
        quality: 0.85,
        videoMaxDuration: 60,
      });
      if (!result.canceled && result.assets?.[0]) sendPickedAsset(result.assets[0]);
    } catch (e) {
      setChatError(tr('Impossible d\'accéder à la caméra.'));
    }
  };

  const openGallery = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showToast(tr('Permission d\'accès aux photos requise.'), 'warning');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images', 'videos'], quality: 0.85 });
      if (!result.canceled && result.assets?.[0]) sendPickedAsset(result.assets[0]);
    } catch (e) {
      showToast(tr('Erreur lors de la sélection du média.'), 'error');
    }
  };

  /* ── Note vocale ────────────────────────────────────────────────────── */
  const startRecording = async () => {
    try {
      const status = await AudioModule.requestRecordingPermissionsAsync();
      if (!status.granted) {
        setChatError(tr('Permission microphone refusée. Autorisez l\'accès dans les paramètres.'));
        return;
      }
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setIsRecording(true);
      setChatError('');
    } catch (e) {
      setChatError(tr('Erreur microphone : {0}', [e?.message || e]));
    }
  };

  const stopRecording = async (send) => {
    try {
      await recorder.stop();
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
    } catch (e) {}
    setIsRecording(false);
    const uri = recorder.uri;
    if (!send) return;
    if (!uri || recordingSeconds < 1) {
      setChatError(tr('Enregistrement trop court ou vide.'));
      return;
    }
    sendMedia({ uri, field: 'audio', name: `note_vocale_${Date.now()}.m4a`, type: 'audio/m4a' });
  };

  const isMyMessage = (m) => (m.sender?.id ?? m.sender_id) === user?.id;

  /* ── Non connecté ───────────────────────────────────────────────────── */
  if (!user) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg }}>
        <Header title={tr('Messages')} showBack={false} navigation={navigation} />
        <View style={[styles.emptyCard, { backgroundColor: theme.card, borderColor: theme.border, margin: 16 }]}>
          <Ionicons name="chatbubbles-outline" size={44} color={theme.textSub} />
          <Text style={[styles.emptyTitle, { color: theme.textMain }]}>{tr('Connexion requise')}</Text>
          <Text style={{ color: theme.textMuted, fontSize: 13, textAlign: 'center', marginTop: 4 }}>
            {tr('Connectez-vous pour accéder à vos messages.')}
          </Text>
          <TouchableOpacity style={[styles.startBtn, { backgroundColor: theme.primary, marginTop: 16 }]} onPress={() => navigation.navigate('Login')}>
            <Text style={{ color: '#ffffff', fontWeight: '800' }}>{tr('Se connecter')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  /* ── Vue conversation ───────────────────────────────────────────────── */
  if (activeRes) {
    const partnerName = getPartnerName(activeRes);
    const cfg = getStatusCfg(activeRes.statut);
    const chatAllowed = isChatAllowed(activeRes);
    const chatClosed = CHAT_CLOSED_STATUTS.includes(activeRes.statut);

    return (
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: theme.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Header
          title={partnerName}
          showBack
          onBack={closeChat}
          navigation={navigation}
          rightAction={
            APPEL_STATUTS.includes(activeRes.statut) ? (
              <TouchableOpacity
                style={[styles.callHeaderBtn, { backgroundColor: 'rgba(16,185,129,0.15)' }]}
                onPress={() => navigation.navigate('Call', { reservationId: activeRes.id, correspondant: partnerName })}
                accessibilityLabel={tr('Appeler {0}', [partnerName])}
              >
                <Ionicons name="call" size={18} color="#10b981" />
              </TouchableOpacity>
            ) : null
          }
        />

        {/* Info réservation */}
        <View style={[styles.chatInfoBar, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
          <View style={[styles.infoAvatar, { backgroundColor: `${cfg.color}18`, borderColor: `${cfg.color}40` }]}>
            <Text style={{ color: cfg.color, fontWeight: '800', fontSize: 13 }}>{getInitials(partnerName)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: theme.textMain, fontWeight: '700', fontSize: 13 }} numberOfLines={1}>
              {activeRes.service?.nom || tr('Service')}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
              <Ionicons name={cfg.icon} size={12} color={cfg.color} />
              <Text style={{ color: cfg.color, fontSize: 11, fontWeight: '700' }}>{tr(cfg.label)}</Text>
            </View>
          </View>
          <TouchableOpacity onPress={closeChat} style={{ padding: 4 }}>
            <Ionicons name="close" size={20} color={theme.textSub} />
          </TouchableOpacity>
        </View>

        {!!chatError && (
          <View style={styles.errorBox}>
            <Ionicons name="warning" size={16} color="#f87171" />
            <Text style={{ color: '#f87171', fontSize: 13, flex: 1 }}>{tr(chatError)}</Text>
            <TouchableOpacity onPress={() => setChatError('')}>
              <Ionicons name="close" size={16} color="#f87171" />
            </TouchableOpacity>
          </View>
        )}

        {loadingMsgs ? (
          <View style={{ flex: 1, padding: 16 }}><SkeletonList count={5} lines={1} /></View>
        ) : (
          <FlatList
            ref={flatListRef}
            style={{ flex: 1 }}
            data={messages}
            keyExtractor={(item, idx) => String(item.id ?? idx)}
            contentContainerStyle={{ padding: 16, paddingBottom: 20, flexGrow: 1 }}
            onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
            ListEmptyComponent={
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 40 }}>
                <Ionicons name="mail-open-outline" size={40} color={theme.textSub} />
                <Text style={{ color: theme.textMuted, fontSize: 13, textAlign: 'center', marginTop: 8 }}>
                  {tr('Aucun message pour le moment.')}{'\n'}{tr('Envoyez le premier !')}
                </Text>
              </View>
            }
            onScrollToIndexFailed={({ index }) =>
              setTimeout(() => flatListRef.current?.scrollToIndex({ index, animated: true }), 250)
            }
            renderItem={({ item, index }) => {
              const mine = isMyMessage(item);
              const text = item.supprime ? '' : item.contenu || item.message || '';
              const audioSrc = item.supprime ? null : getMediaUrl(item.audio_url);
              const imageSrc = item.supprime ? null : getMediaUrl(item.image_url);
              const isVideo = !!imageSrc && (item._isVideo || isVideoUrl(imageSrc));
              const precedent = messages[index - 1];
              const nouveauJour =
                !!item.date_envoi &&
                (!precedent?.date_envoi || new Date(precedent.date_envoi).toDateString() !== new Date(item.date_envoi).toDateString());
              const cite = item.reponse_a;

              return (
                <View>
                  {nouveauJour && (
                    <View style={styles.dayRow}>
                      <Text style={[styles.dayLabel, { backgroundColor: theme.surface, color: theme.textSub }]}>
                        {libelleJour(item.date_envoi)}
                      </Text>
                    </View>
                  )}
                <View style={[styles.messageRow, mine ? styles.messageRowMe : styles.messageRowOther]}>
                  <Pressable
                    onLongPress={() => !item._pending && setMenuMessage(item)}
                    delayLongPress={300}
                    accessibilityHint={tr('Appui long pour répondre, copier ou supprimer')}
                    style={[
                      styles.bubble,
                      { opacity: item._pending ? 0.7 : 1 },
                      mine
                        ? { backgroundColor: theme.primary, borderBottomRightRadius: 4 }
                        : { backgroundColor: theme.card, borderColor: theme.border, borderWidth: 1, borderBottomLeftRadius: 4 },
                    ]}
                  >
                    {!mine && (
                      <Text style={{ fontSize: 11, color: '#38bdf8', fontWeight: '700', marginBottom: 3 }}>
                        {item.sender?.first_name || item.sender?.username || partnerName}
                      </Text>
                    )}
                    {!!cite && (
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() => allerAuMessage(cite.id)}
                        style={[
                          styles.citation,
                          { backgroundColor: mine ? 'rgba(0,0,0,0.15)' : theme.surface, borderLeftColor: mine ? '#ffffff' : theme.primary },
                        ]}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '800', color: mine ? '#ffffff' : theme.primary }} numberOfLines={1}>
                          {cite.sender_id === user?.id ? tr('Vous') : cite.sender_nom}
                        </Text>
                        <Text style={{ fontSize: 12, color: mine ? 'rgba(255,255,255,0.85)' : theme.textMuted }} numberOfLines={2}>
                          {cite.apercu}
                        </Text>
                      </TouchableOpacity>
                    )}
                    {item.supprime && (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                        <Ionicons name="ban-outline" size={14} color={mine ? 'rgba(255,255,255,0.8)' : theme.textSub} />
                        <Text style={{ fontStyle: 'italic', fontSize: 13, color: mine ? 'rgba(255,255,255,0.8)' : theme.textSub }}>
                          {tr('Ce message a été supprimé')}
                        </Text>
                      </View>
                    )}
                    {!!text && (
                      <LinkedText
                        text={tr(text)}
                        style={[styles.bubbleText, { color: mine ? '#ffffff' : theme.textMain }]}
                        linkColor={mine ? '#e0f2fe' : '#38bdf8'}
                      />
                    )}
                    {!!audioSrc && (
                      <View style={{ marginTop: text ? 8 : 0 }}>
                        <AudioPlayerInline
                          url={audioSrc}
                          color={mine ? 'rgba(255,255,255,0.35)' : '#10b981'}
                          textColor={mine ? '#ffffff' : theme.textMain}
                        />
                      </View>
                    )}
                    {!!imageSrc &&
                      (isVideo ? (
                        <TouchableOpacity
                          style={[styles.videoPlaceholder, { marginTop: text ? 8 : 0 }]}
                          onPress={() => setLightboxMedia({ url: imageSrc, type: 'video' })}
                        >
                          <Ionicons name="play-circle" size={44} color="rgba(255,255,255,0.9)" />
                          <Text style={{ color: '#ffffff', fontSize: 11, marginTop: 4, fontWeight: '700' }}>{tr('Vidéo')}</Text>
                        </TouchableOpacity>
                      ) : (
                        <TouchableOpacity activeOpacity={0.9} onPress={() => setLightboxMedia({ url: imageSrc, type: 'image' })}>
                          <Image source={{ uri: imageSrc }} style={[styles.bubbleImage, { marginTop: text ? 8 : 0 }]} contentFit="cover" />
                        </TouchableOpacity>
                      ))}
                    <View style={styles.bubbleFooter}>
                      <Text style={[styles.bubbleTime, { color: mine ? 'rgba(255,255,255,0.75)' : theme.textSub }]}>
                        {formatTime(item.date_envoi)}
                      </Text>
                      {mine && (
                        <Ionicons
                          name={item._enAttente ? 'cloud-offline-outline' : item._pending ? 'time-outline' : item.lu ? 'checkmark-done' : 'checkmark'}
                          size={13}
                          color={item.lu ? '#bae6fd' : 'rgba(255,255,255,0.75)'}
                          accessibilityLabel={item._enAttente ? tr('Sera envoyé au retour du réseau') : item._pending ? tr('Envoi en cours') : item.lu ? tr('Lu') : tr('Envoyé')}
                        />
                      )}
                    </View>
                  </Pressable>
                </View>
                </View>
              );
            }}
          />
        )}

        {/* Menu d'un message (appui long) */}
        <Modal visible={!!menuMessage} transparent animationType="fade" onRequestClose={() => setMenuMessage(null)}>
          <Pressable style={styles.menuOverlay} onPress={() => setMenuMessage(null)}>
            <View style={[styles.menuCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
              {!menuMessage?.supprime && (
                <TouchableOpacity
                  style={styles.menuItem}
                  onPress={() => {
                    setReplyTo(menuMessage);
                    setMenuMessage(null);
                  }}
                >
                  <Ionicons name="arrow-undo-outline" size={20} color={theme.textMain} />
                  <Text style={[styles.menuText, { color: theme.textMain }]}>{tr('Répondre')}</Text>
                </TouchableOpacity>
              )}
              {!!menuMessage?.contenu && !menuMessage?.supprime && (
                <TouchableOpacity style={styles.menuItem} onPress={() => copierMessage(menuMessage)}>
                  <Ionicons name="copy-outline" size={20} color={theme.textMain} />
                  <Text style={[styles.menuText, { color: theme.textMain }]}>{tr('Copier')}</Text>
                </TouchableOpacity>
              )}
              {peutSupprimer(menuMessage) && (
                <TouchableOpacity style={styles.menuItem} onPress={() => supprimerMessage(menuMessage)}>
                  <Ionicons name="trash-outline" size={20} color="#ef4444" />
                  <Text style={[styles.menuText, { color: '#ef4444' }]}>{tr('Supprimer pour tout le monde')}</Text>
                </TouchableOpacity>
              )}
            </View>
          </Pressable>
        </Modal>

        {/* Réponse en cours de rédaction */}
        {!!replyTo && (
          <View style={[styles.replyBar, { backgroundColor: theme.card, borderTopColor: theme.border }]}>
            <View style={[styles.replyBarQuote, { borderLeftColor: theme.primary }]}>
              <Text style={{ color: theme.primary, fontSize: 12, fontWeight: '800' }}>
                {tr('Réponse à')} {isMyMessage(replyTo) ? tr('vous-même') : replyTo.sender?.first_name || replyTo.sender?.username || partnerName}
              </Text>
              <Text style={{ color: theme.textMuted, fontSize: 12 }} numberOfLines={1}>
                {replyTo.contenu || (replyTo.audio_url ? tr('Message vocal') : replyTo.image_url ? tr('Photo') : '')}
              </Text>
            </View>
            <TouchableOpacity onPress={() => setReplyTo(null)} accessibilityLabel={tr('Annuler la réponse')} style={{ padding: 6 }}>
              <Ionicons name="close" size={20} color={theme.textSub} />
            </TouchableOpacity>
          </View>
        )}

        {/* Zone de saisie */}
        {!chatAllowed ? (
          <View style={[styles.lockBar, { marginBottom: insets.bottom + 8 }]}>
            <Ionicons name="lock-closed" size={14} color="#f59e0b" />
            <Text style={{ color: '#f59e0b', fontSize: 12, fontWeight: '600' }}>
              {tr('Le chat sera disponible après confirmation de la réservation')}
            </Text>
          </View>
        ) : chatClosed ? (
          <View style={[styles.lockBar, { marginBottom: insets.bottom + 8, borderColor: theme.border, backgroundColor: theme.surface }]}>
            <Ionicons name="lock-closed" size={14} color={theme.textSub} />
            <Text style={{ color: theme.textSub, fontSize: 12, fontWeight: '600' }}>
              {tr('Le chat est fermé pour les réservations terminées ou annulées')}
            </Text>
          </View>
        ) : (
          <View style={[styles.inputZone, { backgroundColor: theme.headerBg, borderTopColor: theme.border, paddingBottom: insets.bottom + 8 }]}>
            {!isRecording && (
              <View style={styles.mediaRow}>
                {[
                  { icon: 'camera-outline', label: tr('Caméra'), onPress: () => openCamera('photo') },
                  { icon: 'videocam-outline', label: tr('Vidéo'), onPress: () => openCamera('video') },
                  { icon: 'image-outline', label: tr('Galerie'), onPress: openGallery },
                ].map((b) => (
                  <TouchableOpacity
                    key={b.label}
                    style={[styles.mediaChip, { backgroundColor: theme.surface, borderColor: theme.border }]}
                    onPress={b.onPress}
                    disabled={sending}
                  >
                    <Ionicons name={b.icon} size={15} color={theme.textMuted} />
                    <Text style={{ color: theme.textMuted, fontSize: 12, fontWeight: '600' }}>{tr(b.label)}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {isRecording ? (
              <View style={[styles.recordingBar, { backgroundColor: theme.card, borderColor: 'rgba(239,68,68,0.4)' }]}>
                <TouchableOpacity onPress={() => stopRecording(false)} style={styles.recCancelBtn}>
                  <Ionicons name="trash" size={18} color="#ef4444" />
                </TouchableOpacity>
                <View style={styles.recRedDot} />
                <Text style={[styles.recTimeText, { color: theme.textMain }]}>
                  {tr('Enregistrement vocal...')} {formatSeconds(recordingSeconds)}
                </Text>
                <TouchableOpacity onPress={() => stopRecording(true)} style={[styles.recSendBtn, { backgroundColor: '#10b981' }]}>
                  <Ionicons name="send" size={16} color="#ffffff" />
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.inputBar}>
                <TextInput
                  style={[styles.chatInput, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
                  placeholder={tr('Écrivez un message...')}
                  placeholderTextColor={theme.textSub}
                  value={inputText}
                  onChangeText={setInputText}
                  onSubmitEditing={handleSend}
                  multiline
                />
                {inputText.trim() ? (
                  <TouchableOpacity style={[styles.sendBtn, { backgroundColor: '#10b981' }]} onPress={handleSend} disabled={sending}>
                    {sending ? <ActivityIndicator size="small" color="#ffffff" /> : <Ionicons name="send" size={16} color="#ffffff" />}
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity style={[styles.sendBtn, { backgroundColor: theme.surface }]} onPress={startRecording} disabled={sending}>
                    <Ionicons name="mic" size={18} color={theme.primary} />
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>
        )}

        <MediaLightbox media={lightboxMedia} onClose={() => setLightboxMedia(null)} />
      </KeyboardAvoidingView>
    );
  }

  /* ── Liste des conversations ────────────────────────────────────────── */
  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title={tr('Messages & Chat')} showBack={false} navigation={navigation} onRefresh={fetchReservations} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 90 }}>
        <View style={styles.inboxHeader}>
          <Text style={[styles.sectionTitle, { color: theme.textMain }]}>{tr('Messages')}</Text>
          <View style={[styles.inboxCountBadge, { backgroundColor: theme.surface }]}>
            <Text style={[styles.inboxCountText, { color: theme.primary }]}>
              {reservations.length} {tr('réservation(s) active(s)')}
            </Text>
          </View>
        </View>

        {loadingRes ? (
          <SkeletonList count={5} lines={1} avatar />
        ) : reservations.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Ionicons name="chatbubbles-outline" size={48} color={theme.textSub} />
            <Text style={[styles.emptyTitle, { color: theme.textMain }]}>{tr('Aucune conversation')}</Text>
            <Text style={{ color: theme.textMuted, fontSize: 13, textAlign: 'center', marginTop: 4 }}>
              {tr('Vos échanges avec les prestataires apparaîtront ici après réservation.')}
            </Text>
            {!isPrestataire && (
              <TouchableOpacity style={[styles.startBtn, { backgroundColor: theme.primary, marginTop: 16 }]} onPress={() => navigation.navigate('Services')}>
                <Text style={{ color: '#ffffff', fontWeight: '800' }}>{tr('Trouver un artisan')}</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {reservations.map((r, idx) => {
              const partnerName = getPartnerName(r);
              const cfg = getStatusCfg(r.statut);
              const allowed = isChatAllowed(r);
              const color = CHAT_COLORS[idx % CHAT_COLORS.length];
              return (
                <TouchableOpacity
                  key={r.id}
                  style={[styles.chatItem, { backgroundColor: theme.card, borderColor: theme.border, opacity: allowed ? 1 : 0.65 }]}
                  onPress={() => openChat(r)}
                  activeOpacity={0.8}
                >
                  <View style={[styles.chatAvatarBox, { backgroundColor: `${color}20`, borderColor: `${color}40` }]}>
                    <Text style={{ color, fontWeight: '800', fontSize: 15 }}>{getInitials(partnerName)}</Text>
                    {allowed && <View style={[styles.onlineBadge, { borderColor: theme.card }]} />}
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={[styles.chatName, { color: theme.textMain }]} numberOfLines={1}>
                        {partnerName}
                      </Text>
                      <Text style={{ fontSize: 11, color: theme.textSub }}>{formatTime(r.date_res)}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 3 }}>
                      <Text style={[styles.chatService, { color: theme.textMuted }]} numberOfLines={1}>
                        {r.service?.nom || tr('Réservation')}
                      </Text>
                      <View style={[styles.statusPill, { backgroundColor: `${cfg.color}18` }]}>
                        <Ionicons name={cfg.icon} size={11} color={cfg.color} />
                        <Text style={{ color: cfg.color, fontSize: 10, fontWeight: '700' }}>{tr(cfg.label)}</Text>
                      </View>
                    </View>
                    {!allowed && (
                      <Text style={{ color: '#f59e0b', fontSize: 11, marginTop: 3 }}>{tr('Chat disponible après confirmation')}</Text>
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  dayRow: { alignItems: 'center', marginVertical: 10 },
  dayLabel: { fontSize: 11, fontWeight: '700', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, overflow: 'hidden' },
  citation: { borderLeftWidth: 3, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5, marginBottom: 6 },
  menuOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 40 },
  menuCard: { borderRadius: 16, borderWidth: 1, paddingVertical: 6 },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingHorizontal: 18 },
  menuText: { fontSize: 15, fontWeight: '600' },
  replyBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderTopWidth: 1, gap: 8 },
  replyBarQuote: { flex: 1, borderLeftWidth: 3, paddingLeft: 8 },
  inboxHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  callHeaderBtn: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  sectionTitle: { fontSize: 17, fontWeight: '800' },
  inboxCountBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  inboxCountText: { fontSize: 11, fontWeight: '800' },
  emptyCard: { borderRadius: 20, borderWidth: 1, padding: 30, alignItems: 'center', marginTop: 20 },
  emptyTitle: { fontSize: 16, fontWeight: '800', marginTop: 10 },
  startBtn: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 12 },
  chatItem: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 16, borderWidth: 1, gap: 12 },
  chatAvatarBox: {
    width: 48,
    height: 48,
    borderRadius: 15,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  onlineBadge: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: '#10b981',
    position: 'absolute',
    bottom: -2,
    right: -2,
    borderWidth: 2,
  },
  chatName: { fontSize: 14, fontWeight: '800', flex: 1, marginRight: 8 },
  chatService: { fontSize: 12, flex: 1, marginRight: 8 },
  statusPill: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  chatInfoBar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 14, borderBottomWidth: 1 },
  infoAvatar: { width: 38, height: 38, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    margin: 12,
    marginBottom: 0,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.2)',
    backgroundColor: 'rgba(239,68,68,0.1)',
  },
  messageRow: { flexDirection: 'row', marginVertical: 4 },
  messageRowMe: { justifyContent: 'flex-end' },
  messageRowOther: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '82%', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 16 },
  bubbleText: { fontSize: 14, lineHeight: 20 },
  bubbleImage: { width: 200, height: 160, borderRadius: 10 },
  videoPlaceholder: {
    width: 200,
    height: 120,
    borderRadius: 10,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubbleFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4, marginTop: 4 },
  bubbleTime: { fontSize: 10 },
  lockBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginHorizontal: 16,
    marginTop: 8,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.25)',
    backgroundColor: 'rgba(245,158,11,0.1)',
  },
  inputZone: { paddingHorizontal: 12, paddingTop: 8, borderTopWidth: 1 },
  mediaRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginBottom: 8 },
  mediaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
  },
  inputBar: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  chatInput: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
    minHeight: 42,
    maxHeight: 110,
    fontSize: 14,
  },
  sendBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  recordingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 26,
    borderWidth: 1.5,
    gap: 10,
  },
  recRedDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#ef4444' },
  recTimeText: { flex: 1, fontSize: 13, fontWeight: '700' },
  recCancelBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(239,68,68,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recSendBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
