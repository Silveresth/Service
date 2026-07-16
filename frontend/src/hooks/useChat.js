import { useEffect, useState, useRef, useCallback } from 'react';
import api from '../api/axios';
import { cacheItems, getCachedItems, queuePendingAction } from '../utils/offlineDb';
import { Capacitor } from '@capacitor/core';

/**
 * Custom hook to manage real-time chat via WebSockets with HTTP fallback polling,
 * optimistic UI updates, and media recording (voice notes).
 * Voice recording uses capacitor-voice-recorder on native APK, MediaRecorder on web.
 *
 * @param {string|number} id   - The reservation ID
 * @param {object|null}   user - The authenticated user object
 * @returns {object} States and handlers for the chat page
 */
export default function useChat(id, user) {
  const [reservation, setReservation] = useState(null);
  const [messages, setMessages]       = useState([]);
  const [loading, setLoading]         = useState(true);
  const [wsStatus, setWsStatus]       = useState('connecting');
  const [loadError, setLoadError]     = useState(false);
  const [chatUnavailable, setChatUnavailable] = useState(false);
  const [input, setInput]             = useState('');
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [isSending, setIsSending]     = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob]     = useState(null);
  // { [username]: true } — utilisateurs en train d'écrire
  const [typingUsers, setTypingUsers] = useState({});

  const mediaRecorderRef = useRef(null);
  const audioChunksRef   = useRef([]);
  const fileInputRef = useRef(null);
  const wsRef  = useRef(null);
  const reconnectTimerRef = useRef(null);
  const endRef = useRef(null);
  // Timer pour arrêter l'indicateur de frappe après 1,5 s d'inactivité
  const typingStopTimerRef = useRef(null);
  // Timer pour supprimer l'indicateur côté récepteur après 3 s
  const typingClearTimers  = useRef({});

  // ─── Voice Recording: Capacitor-aware (compatible capacitor-voice-recorder v7) ───

  const startRecording = async () => {
    try {
      if (Capacitor.isNativePlatform()) {
        // Use capacitor-voice-recorder on Android / iOS (v7 API)
        const { VoiceRecorder } = await import('capacitor-voice-recorder');

        // v7: check permission first, then request if not granted
        let hasPerm = false;
        try {
          const permCheck = await VoiceRecorder.hasAudioRecordingPermission();
          hasPerm = permCheck?.value === true;
        } catch (_) {
          hasPerm = false;
        }

        if (!hasPerm) {
          const permResult = await VoiceRecorder.requestAudioRecordingPermission();
          hasPerm = permResult?.value === true;
        }

        if (!hasPerm) {
          alert("Permission microphone refusée. Veuillez l'activer dans les paramètres de l'application.");
          return;
        }

        await VoiceRecorder.startRecording();
        setIsRecording(true);
      } else {
        // Web fallback: MediaRecorder with format negotiation
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        // Prefer opus/webm, fallback to default
        const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';
        const recorderOptions = mimeType ? { mimeType } : {};
        const recorder = new MediaRecorder(stream, recorderOptions);
        audioChunksRef.current = [];
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) audioChunksRef.current.push(e.data);
        };
        recorder.onstop = () => {
          const type = mimeType || recorder.mimeType || 'audio/webm';
          const blob = new Blob(audioChunksRef.current, { type });
          setAudioBlob(blob);
          stream.getTracks().forEach(t => t.stop());
        };
        recorder.start(250); // collect data every 250ms for reliability
        mediaRecorderRef.current = recorder;
        setIsRecording(true);
      }
    } catch (err) {
      console.error('Microphone access denied:', err);
      alert("Impossible d'accéder au microphone. Vérifiez les autorisations de votre application.");
    }
  };

  const stopRecording = async () => {
    try {
      if (Capacitor.isNativePlatform()) {
        const { VoiceRecorder } = await import('capacitor-voice-recorder');
        const result = await VoiceRecorder.stopRecording();
        setIsRecording(false);
        // v7 API: result.value.recordDataBase64 contains the audio
        const recordData = result?.value?.recordDataBase64 || result?.recordDataBase64;
        const mimeType = result?.value?.mimeType || result?.mimeType || 'audio/aac';
        if (recordData) {
          try {
            const byteChars = atob(recordData);
            const byteArray = new Uint8Array(byteChars.length);
            for (let i = 0; i < byteChars.length; i++) {
              byteArray[i] = byteChars.charCodeAt(i);
            }
            const blob = new Blob([byteArray], { type: mimeType });
            setAudioBlob(blob);
          } catch (decodeErr) {
            console.error('Audio decode error:', decodeErr);
          }
        }
      } else {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
          setIsRecording(false);
        }
      }
    } catch (err) {
      console.error('stopRecording error:', err);
      setIsRecording(false);
    }
  };

  const sendAudio = async (blob) => {
    if (!blob) return;
    setIsSending(true);
    const clientRef = (window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`);
    const audioUrl = URL.createObjectURL(blob);
    setMessages(prev => [...prev, {
      reservation: id,
      message: '🎙️ Note vocale',
      sender: user?.username,
      sender_id: user?.id,
      timestamp: new Date().toISOString(),
      is_me: true,
      client_ref: clientRef,
      audio_url: audioUrl,
      status: 'pending',
    }]);

    // Determine file extension based on mime type
    const ext = blob.type?.includes('aac') ? 'aac' : blob.type?.includes('mp4') ? 'm4a' : 'webm';
    const formData = new FormData();
    formData.append('contenu', '🎙️ Note vocale');
    formData.append('audio', blob, `voice_note.${ext}`);
    formData.append('client_ref', clientRef);

    try {
      await api.post(`/reservations/${id}/messages/`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setAudioBlob(null);
    } catch {
      setMessages(prev => prev.map(m => m.client_ref === clientRef ? { ...m, status: 'failed', error: 'Échec envoi note vocale' } : m));
    } finally {
      setIsSending(false);
    }
  };

  // ─── Message Sending Handlers ──────────────────────────────────────────────

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  // ─── Typing Indicator ──────────────────────────────────────────────────────

  const sendTyping = useCallback((isTyping) => {
    if (wsRef.current?.readyState === 1) {
      wsRef.current.send(JSON.stringify({ type: 'typing', typing: isTyping }));
    }
  }, []);

  const handleInputChange = useCallback((value) => {
    setInput(value);
    // Envoyer "typing: true" au serveur
    sendTyping(true);
    // Réinitialiser le timer de stop
    if (typingStopTimerRef.current) clearTimeout(typingStopTimerRef.current);
    typingStopTimerRef.current = setTimeout(() => sendTyping(false), 1500);
  }, [sendTyping]);

  // ─── Message Sending ───────────────────────────────────────────────────────

  const sendMessage = async () => {
    if (!input.trim() && !selectedImage) return;

    const content = input.trim();
    const imageToSend = selectedImage;

    setInput('');
    setSelectedImage(null);
    setImagePreview(null);

    const clientRef = (window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`);

    // Add local optimistic message
    setMessages(prev => [...prev, {
      reservation: id,
      message: content,
      sender: user?.username,
      sender_id: user?.id,
      contenu: content,
      timestamp: new Date().toISOString(),
      is_me: true,
      client_ref: clientRef,
      image_url: imageToSend ? URL.createObjectURL(imageToSend) : null,
      status: 'pending',
    }]);

    if (imageToSend) {
      setIsSending(true);
      const formData = new FormData();
      formData.append('contenu', content);
      formData.append('image', imageToSend);
      formData.append('client_ref', clientRef);

      try {
        await api.post(`/reservations/${id}/messages/`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
      } catch (err) {
        setMessages(prev => prev.map(m => m.client_ref === clientRef ? { ...m, status: 'failed', error: "Échec de l'envoi de l'image" } : m));
      } finally {
        setIsSending(false);
      }
    } else {
      if (wsRef.current?.readyState === 1) {
        // Stopper l'indicateur de frappe immédiatement avant d'envoyer
        if (typingStopTimerRef.current) clearTimeout(typingStopTimerRef.current);
        sendTyping(false);
        wsRef.current.send(JSON.stringify({ type: 'chat_message', message: content, client_ref: clientRef }));
      } else {
        try {
          await api.post(`/reservations/${id}/messages/`, { contenu: content, client_ref: clientRef });
        } catch (err) {
          if (!navigator.onLine || !err.response) {
            await queuePendingAction('send_message', `/reservations/${id}/messages/`, { contenu: content, client_ref: clientRef });
            setMessages(prev => prev.map(m => m.client_ref === clientRef ? { ...m, status: 'offline_queued' } : m));
          } else {
            setMessages(prev => prev.map(m => m.client_ref === clientRef ? { ...m, status: 'failed' } : m));
          }
        }
      }
    }
  };

  const handleKey = e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  // ─── Fetch / Sync Helpers ──────────────────────────────────────────────────

  const loadReservation = useCallback(() => {
    api.get(`/reservations/${id}/`)
      .then(r => {
        setReservation(r.data);
        if (r.data && (!r.data.confirmation || r.data.statut === 'annulee')) {
          setChatUnavailable(true);
        }
      })
      .catch(() => setReservation(null));
  }, [id]);

  const loadMessages = useCallback((isRetry = false) => {
    api.get(`/reservations/${id}/messages/`)
      .then(async r => {
        const normalized = (r.data || []).map(m => ({
          ...m,
          message: m.message || m.contenu || '',
          sender: m.sender?.username || m.sender || '',
          sender_id: m.sender?.id ?? m.sender_id,
          timestamp: m.timestamp || m.date_envoi || null,
          is_me: (m.sender?.username || m.sender) === user?.username,
          status: 'sent',
        }));
        setMessages(normalized);
        setLoadError(false);
        setLoading(false);
        
        // Cache messages in local DB
        const dbItems = normalized.map(item => ({ ...item, conversation_id: String(id) }));
        await cacheItems('messages', dbItems);
      })
      .catch(async err => {
        const status = err?.response?.status;
        if (status === 403) {
          setChatUnavailable(true);
          setLoading(false);
          return;
        }
        
        // Load cached messages if offline/failed
        const cached = await getCachedItems('messages', item => String(item.conversation_id) === String(id));
        if (cached && cached.length > 0) {
          setMessages(cached);
          setLoadError(false);
          setLoading(false);
        } else if (!isRetry) {
          setTimeout(() => loadMessages(true), 3000);
        } else {
          setLoadError(true);
          setLoading(false);
        }
      });
  }, [id, user?.username]);

  // ─── Effects ───────────────────────────────────────────────────────────────

  // Reset availability status when changing reservations
  useEffect(() => {
    setChatUnavailable(false);
  }, [id, user]);

  // Scroll to bottom on new messages
  useEffect(() => {
    if (endRef.current) {
      endRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [messages]);

  // Initial loading
  useEffect(() => {
    loadReservation();
    loadMessages();
  }, [id, loadReservation, loadMessages]);

  // Handle local app notification broadcast trigger
  useEffect(() => {
    if (!id || !user) return;

    const handleNotif = (e) => {
      const data = e.detail;
      if (data && (data.notif_type === 'reservation' || data.notif_type === 'chat' || data.notif_type === 'systeme')) {
        api.get(`/reservations/${id}/`).then(r => {
          setReservation(r.data);
          if (r.data) {
            if (!r.data.confirmation || r.data.statut === 'annulee') {
              setChatUnavailable(true);
            } else {
              setChatUnavailable(false);
              api.get(`/reservations/${id}/messages/`)
                .then(msgRes => {
                  const normalized = (msgRes.data || []).map(m => ({
                    ...m,
                    message: m.message || m.contenu || '',
                    sender: m.sender?.username || m.sender || '',
                    sender_id: m.sender?.id ?? m.sender_id,
                    timestamp: m.timestamp || m.date_envoi || null,
                    is_me: (m.sender?.username || m.sender) === user?.username,
                    status: 'sent',
                  }));
                  setMessages(normalized);
                })
                .catch(console.error);
            }
          }
        }).catch(console.error);
      }
    };

    window.addEventListener('app_notification', handleNotif);
    
    const handleSyncComplete = (e) => {
      if (e.detail?.type === 'chat') {
        loadMessages();
      }
    };
    window.addEventListener('offline_sync_completed', handleSyncComplete);

    return () => {
      window.removeEventListener('app_notification', handleNotif);
      window.removeEventListener('offline_sync_completed', handleSyncComplete);
    };
  }, [id, user, loadMessages]);

  // WebSocket Connection Management
  useEffect(() => {
    if (!id || !user) return;

    const token = localStorage.getItem('token');
    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
    let base = process.env.REACT_APP_BACKEND_WS;
    if (!base) {
      const apiUrl = process.env.REACT_APP_API_URL;
      if (apiUrl) {
        base = apiUrl.replace(/^http/, 'ws').replace(/\/$/, '');
      } else {
        base = window.location.host.includes('localhost:')
          ? `${proto}://localhost:8000`
          : `wss://apk-back.onrender.com`;
      }
    }

    const url = `${base}/ws/chat/${id}/?token=${token}`;

    let attempt = 0;
    let stopped = false;
    let pingInterval = null;

    const scheduleReconnect = () => {
      if (stopped) return;
      const delay = Math.min(2000 * Math.pow(1.6, attempt), 20000) + Math.random() * 500;
      attempt += 1;
      reconnectTimerRef.current = setTimeout(() => connect(), delay);
    };

    const connect = () => {
      if (stopped) return;
      const ws = new WebSocket(url);

      ws.onopen = () => {
        setWsStatus('connected');
        attempt = 0;
        if (reconnectTimerRef.current) {
          clearTimeout(reconnectTimerRef.current);
          reconnectTimerRef.current = null;
        }
        if (pingInterval) clearInterval(pingInterval);
        pingInterval = setInterval(() => {
          if (ws.readyState === 1) ws.send(JSON.stringify({ type: 'ping' }));
        }, 25000);
      };

      ws.onclose = () => {
        setWsStatus('disconnected');
        if (pingInterval) {
          clearInterval(pingInterval);
          pingInterval = null;
        }
        if (stopped) return;
        scheduleReconnect();
      };

      ws.onerror = () => setWsStatus('error');

      ws.onmessage = e => {
        try {
          const data = JSON.parse(e.data);

          // ── Message de chat ─────────────────────────────────────────────────
          if (data.type === 'chat_message') {
            setMessages(prev => {
              if (data.client_ref) {
                const idx = prev.findIndex(m => m.client_ref === data.client_ref);
                if (idx !== -1) {
                  const next = [...prev];
                  next[idx] = { ...data, is_me: data.sender === user?.username, status: 'sent' };
                  return next;
                }
              }
              const isDup = prev.some(m =>
                m.message === data.message &&
                m.sender === data.sender &&
                Math.abs(new Date(m.timestamp) - new Date(data.timestamp)) < 4000
              );
              return isDup ? prev : [...prev, { ...data, is_me: data.sender === user?.username, status: 'sent' }];
            });
            // Envoyer accusé de lecture si le message est d'un autre utilisateur
            if (data.sender !== user?.username && ws.readyState === 1) {
              ws.send(JSON.stringify({ type: 'read_receipt' }));
            }

          // ── Indicateur de frappe ─────────────────────────────────────────────
          } else if (data.type === 'typing') {
            if (data.sender !== user?.username) {
              setTypingUsers(prev => ({ ...prev, [data.sender]: data.typing }));
              // Auto-supprimer après 3 s (en cas de déconnexion sans stop)
              if (data.typing) {
                if (typingClearTimers.current[data.sender]) {
                  clearTimeout(typingClearTimers.current[data.sender]);
                }
                typingClearTimers.current[data.sender] = setTimeout(() => {
                  setTypingUsers(prev => { const n = { ...prev }; delete n[data.sender]; return n; });
                }, 3000);
              } else {
                if (typingClearTimers.current[data.sender]) {
                  clearTimeout(typingClearTimers.current[data.sender]);
                  delete typingClearTimers.current[data.sender];
                }
              }
            }

          // ── Accusé de lecture ────────────────────────────────────────────────
          } else if (data.type === 'read_receipt') {
            // Marquer tous les messages envoyés par moi comme lus
            setMessages(prev =>
              prev.map(m =>
                m.is_me ? { ...m, lu: true } : m
              )
            );

          // ── Mise à jour de statut de réservation ─────────────────────────────
          } else if (data.type === 'reservation_status_update') {
            setReservation(prev => prev ? { ...prev, statut: data.statut } : prev);
            // Si la réservation est terminée ou annulée, fermer le chat
            if (['terminee', 'annulee'].includes(data.statut)) {
              setChatUnavailable(true);
            }
            // Diffuser l'événement globalement (ex. tableaux de bord)
            window.dispatchEvent(new CustomEvent('reservation_status_update', {
              detail: { reservation_id: data.reservation_id, statut: data.statut }
            }));

          // ── Erreur d'envoi ───────────────────────────────────────────────────
          } else if (data.type === 'send_error') {
            setMessages(prev => {
              if (!data.client_ref) return prev;
              const idx = prev.findIndex(m => m.client_ref === data.client_ref);
              if (idx === -1) return prev;
              const next = [...prev];
              next[idx] = { ...next[idx], status: data.saved ? 'sent_no_broadcast' : 'failed', error: data.error };
              return next;
            });
          }
        } catch {}
      };

      wsRef.current = ws;
    };

    connect();

    return () => {
      stopped = true;
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (pingInterval) {
        clearInterval(pingInterval);
        pingInterval = null;
      }
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [id, user]);

  // Fallback Polling every 5 seconds if disconnected
  useEffect(() => {
    if (!id || !user || wsStatus === 'connected') return;

    const interval = setInterval(() => {
      api.get(`/reservations/${id}/messages/`)
        .then(r => {
          const normalized = (r.data || []).map(m => ({
            ...m,
            message: m.message || m.contenu || '',
            sender: m.sender?.username || m.sender || '',
            sender_id: m.sender?.id ?? m.sender_id,
            timestamp: m.timestamp || m.date_envoi || null,
            is_me: (m.sender?.username || m.sender) === user?.username,
            status: 'sent',
          }));

          setMessages(prev => {
            const next = [...prev];
            normalized.forEach(nm => {
              const alreadyExists = next.some(m =>
                (nm.id && m.id === nm.id) ||
                (nm.client_ref && m.client_ref === nm.client_ref) ||
                (m.message === nm.message && m.sender === nm.sender && Math.abs(new Date(m.timestamp) - new Date(nm.timestamp)) < 4000)
              );
              if (!alreadyExists) {
                next.push(nm);
              }
            });
            return next;
          });
        })
        .catch(console.error);
    }, 5000);

    return () => clearInterval(interval);
  }, [id, user, wsStatus]);

  const isConnected = wsStatus === 'connected';
  const isChatClosed = ['terminee', 'annulee'].includes(reservation?.statut);

  return {
    reservation,
    messages,
    loading,
    wsStatus,
    loadError,
    chatUnavailable,
    input,
    setInput,
    selectedImage,
    setSelectedImage,
    imagePreview,
    setImagePreview,
    isSending,
    isRecording,
    audioBlob,
    setAudioBlob,
    fileInputRef,
    endRef,
    startRecording,
    stopRecording,
    sendAudio,
    handleImageChange,
    sendMessage,
    handleKey,
    isConnected,
    isChatClosed,
    // Temps réel
    typingUsers,
    handleInputChange,
  };
}
