import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Capacitor } from '@capacitor/core';
import { useNavigate, useSearchParams } from 'react-router-dom';
import MobileHeader from '../components/MobileHeader';
import MobileBottomNav from '../components/MobileBottomNav';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';

const STATUS_CONFIG = {
  en_attente:          { label: 'En attente',    color: '#f59e0b', icon: 'bi-hourglass-split' },
  en_attente_paiement: { label: 'Paiement requis', color: '#3b82f6', icon: 'bi-credit-card-fill' },
  confirmee:           { label: 'Confirmée',     color: '#38bdf8', icon: 'bi-check-circle-fill' },
  en_cours:            { label: 'En cours',      color: '#a855f7', icon: 'bi-tools' },
  terminee:            { label: 'Terminée',      color: '#10b981', icon: 'bi-patch-check-fill' },
  annulee:             { label: 'Annulée',       color: '#ef4444', icon: 'bi-x-circle-fill' },
  refusee:             { label: 'Refusée',       color: '#ef4444', icon: 'bi-slash-circle-fill' },
};

const CHAT_COLORS = ['#10b981', '#3b82f6', '#ec4899', '#f59e0b', '#a855f7', '#0284c7'];

export default function ChatMobile() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, loading, authChecked } = useAuth();

  const [reservations, setReservations] = useState([]);
  const [activeRes, setActiveRes] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [loadingRes, setLoadingRes] = useState(true);
  const [lightboxMedia, setLightboxMedia] = useState(null); // { url, type: 'image' | 'video' }
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [chatError, setChatError] = useState('');
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef(null);
  const pollRef = useRef(null);
  const fileInputRef = useRef(null);
  const videoInputRef = useRef(null);
  const audioInputRef = useRef(null);
  const isNative = Capacitor.isNativePlatform();

  // ── Dictée vocale (transcription) ─────────────────────────────────────────
  const [isListening, setIsListening] = useState(false);
  const [recognition, setRecognition] = useState(null);

  useEffect(() => {
    // Sur Android/iOS natif, l'API Web Speech (webkitSpeechRecognition) n'existe
    // pas dans la WebView : on utilise le plugin Capacitor natif en priorité,
    // avec repli sur l'API Web uniquement quand elle est réellement disponible
    // (navigateur desktop/mobile classique).
    let cancelled = false;
    import('@capacitor-community/speech-recognition')
      .then(({ SpeechRecognition }) => {
        SpeechRecognition.available().then((avail) => {
          if (cancelled) return;
          if (avail.available) {
            setRecognition({
              isPlugin: true,
              start: async () => {
                const permStatus = await SpeechRecognition.checkPermissions();
                if (permStatus.speechRecognition !== 'granted') {
                  const requested = await SpeechRecognition.requestPermissions();
                  if (requested.speechRecognition !== 'granted') {
                    setIsListening(false);
                    return;
                  }
                }
                setIsListening(true);
                SpeechRecognition.start({ language: 'fr-FR', partialResults: false, popup: false })
                  .then((result) => {
                    if (result.matches && result.matches.length > 0) {
                      setInputText(result.matches[0]);
                    }
                    setIsListening(false);
                  })
                  .catch(() => setIsListening(false));
              },
              stop: async () => {
                await SpeechRecognition.stop();
                setIsListening(false);
              }
            });
          } else {
            initWebSpeech();
          }
        }).catch(() => initWebSpeech());
      })
      .catch(() => initWebSpeech());

    function initWebSpeech() {
      if (cancelled) return;
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SR) {
        const rec = new SR();
        rec.lang = 'fr-FR';
        rec.continuous = false;
        rec.interimResults = false;
        rec.onstart = () => setIsListening(true);
        rec.onresult = (e) => { setInputText(e.results[0][0].transcript); };
        rec.onerror = () => setIsListening(false);
        rec.onend = () => setIsListening(false);
        setRecognition({ isPlugin: false, start: () => rec.start(), stop: () => rec.stop() });
      }
    }

    return () => { cancelled = true; };
  }, []);

  const toggleVoice = async () => {
    if (!recognition) {
      setChatError('La reconnaissance vocale n\'est pas disponible sur cet appareil.');
      return;
    }
    if (isListening) { recognition.stop(); return; }
    try {
      if (!recognition.isPlugin) {
        await navigator.mediaDevices.getUserMedia({ audio: true });
      }
      recognition.start();
    } catch(e) {
      console.error('Micro refusé', e);
      setChatError('L\'accès au microphone est nécessaire pour la dictée vocale. Autorisez-le dans les réglages.');
    }
  };

  // ── Enregistrement note vocale ─────────────────────────────────────────────
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recordingTimerRef = useRef(null);

  // ── Handler pour le file input natif (mobile Capacitor) - fallback ─────────
  const handleNativeAudioInput = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    // Déterminer l'extension depuis le type MIME ou le nom
    const nameParts = file.name.split('.');
    const extFromName = nameParts.length > 1 ? nameParts.pop() : '';
    const extFromMime = file.type.includes('mp4') || file.type.includes('m4a') ? 'm4a'
      : file.type.includes('ogg') ? 'ogg'
      : file.type.includes('webm') ? 'webm'
      : file.type.includes('mpeg') || file.type.includes('mp3') ? 'mp3'
      : 'audio';
    const ext = extFromName || extFromMime;
    sendMedia(file, 'audio', `note_vocale.${ext}`);
    e.target.value = '';
  };

  // ── Déclencher l'enregistrement (natif ou web) ────────────────────────────
  const handleVocalClick = () => {
    if (isRecording) {
      stopRecording();
      return;
    }
    // Tenter MediaRecorder d'abord (fonctionne dans certaines WebViews Android modernes)
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      startRecording();
    } else if (isNative) {
      // Fallback sur le file picker natif si MediaRecorder indisponible
      audioInputRef.current?.click();
    } else {
      setChatError('Microphone non disponible sur cet appareil ou navigateur.');
    }
  };

  // Detect best supported MIME type for audio recording
  const getSupportedMimeType = () => {
    const types = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/ogg;codecs=opus',
      'audio/mp4',
      '',
    ];
    for (const t of types) {
      try {
        if (t === '' || MediaRecorder.isTypeSupported(t)) return t;
      } catch {}
    }
    return '';
  };

  const startRecording = async () => {
    // Check API availability
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      // Fallback au file picker natif sur Android
      if (isNative && audioInputRef.current) {
        audioInputRef.current.click();
      } else {
        setChatError('Microphone non disponible sur cet appareil ou navigateur.');
      }
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = getSupportedMimeType();
      let mr;
      try {
        mr = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      } catch (e) {
        mr = new MediaRecorder(stream);
      }

      audioChunksRef.current = [];
      mr.ondataavailable = (e) => { if (e.data && e.data.size > 0) audioChunksRef.current.push(e.data); };
      mr.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        if (audioChunksRef.current.length === 0) {
          setChatError('Aucune donnée audio enregistrée.');
          return;
        }
        const actualMime = mr.mimeType || mimeType || 'audio/webm';
        const ext = actualMime.includes('mp4') ? 'mp4' : actualMime.includes('ogg') ? 'ogg' : 'webm';
        const blob = new Blob(audioChunksRef.current, { type: actualMime });
        if (blob.size < 100) {
          setChatError('Enregistrement trop court ou vide.');
          return;
        }
        sendMedia(blob, 'audio', `note_vocale.${ext}`);
      };

      mr.start();
      mediaRecorderRef.current = mr;
      setIsRecording(true);
      setRecordingSeconds(0);
      setChatError('');
      recordingTimerRef.current = setInterval(() => setRecordingSeconds(s => s + 1), 1000);
    } catch(e) {
      if (e.name === 'NotAllowedError' || e.name === 'PermissionDeniedError') {
        setChatError('Permission microphone refusée. Autorisez l\'accès dans les paramètres.');
      } else if (e.name === 'NotFoundError') {
        // Pas de micro trouvé, essayer le file picker sur mobile natif
        if (isNative && audioInputRef.current) {
          audioInputRef.current.click();
        } else {
          setChatError('Aucun microphone trouvé sur cet appareil.');
        }
      } else if (isNative && audioInputRef.current) {
        // Sur Android certaines versions de WebView ne supportent pas MediaRecorder → fallback
        audioInputRef.current.click();
      } else {
        setChatError(`Erreur microphone : ${e.message || e.name}`);
      }
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      clearInterval(recordingTimerRef.current);
      setRecordingSeconds(0);
    }
  };

  const cancelRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.onstop = null;
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      clearInterval(recordingTimerRef.current);
      setRecordingSeconds(0);
      audioChunksRef.current = [];
    }
  };

  const formatSeconds = (s) => `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;

  // ── Envoi de média (image, vidéo, audio) ──────────────────────────────────
  const sendMedia = async (blob, field, filename) => {
    if (!activeRes || sending) return;
    setSending(true);
    const formData = new FormData();
    formData.append(field, blob, filename);
    formData.append('contenu', '');
    const tempId = `temp-${Date.now()}`;
    const localUrl = URL.createObjectURL(blob);
    const tempMsg = {
      id: tempId,
      contenu: '',
      sender: { id: user?.id, username: user?.username },
      date_envoi: new Date().toISOString(),
      _pending: true,
      ...(field === 'audio' ? { audio_url: localUrl } : { image_url: localUrl }),
    };
    setMessages(prev => [...prev, tempMsg]);
    try {
      const res = await api.post(`/reservations/${activeRes.id}/messages/`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setMessages(prev => prev.map(m => m.id === tempId ? res.data : m));
    } catch(err) {
      setMessages(prev => prev.filter(m => m.id !== tempId));
      setChatError(err.response?.data?.error || 'Erreur lors de l\'envoi du fichier.');
    } finally {
      setSending(false);
    }
  };

  const handleFileChange = (e, type) => {
    const file = e.target.files[0];
    if (!file) return;
    sendMedia(file, type === 'video' ? 'image' : 'image', file.name);
    e.target.value = '';
  };

  // ── Rendu des URLs cliquables ──────────────────────────────────────────────
  const renderMessageText = (text) => {
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const parts = text.split(urlRegex);
    return parts.map((part, i) =>
      urlRegex.test(part)
        ? <a key={i} href={part} target="_blank" rel="noopener noreferrer" style={{ color: '#38bdf8', textDecoration: 'underline' }}>{part}</a>
        : part
    );
  };

  // ── Chargement des réservations ────────────────────────────────────────────
  const fetchReservations = useCallback(() => {
    if (!user) return;
    api.get('/reservations/')
      .then(res => {
        const data = Array.isArray(res.data) ? res.data : (res.data?.results || []);
        setReservations(data.filter(r => !['refusee', 'annulee'].includes(r.statut) || r.statut === 'terminee'));
      })
      .catch(err => console.error('Erreur réservations:', err))
      .finally(() => setLoadingRes(false));
  }, [user]);

  useEffect(() => { fetchReservations(); }, [fetchReservations]);

  useEffect(() => {
    const resId = searchParams.get('reservation');
    if (resId && reservations.length > 0) {
      const found = reservations.find(r => String(r.id) === String(resId));
      if (found) openChat(found);
    }
  }, [searchParams, reservations]);

  // initialLoad = true → first load → show spinner and errors
  // initialLoad = false → background poll → silent, never destroy UI
  const fetchMessages = useCallback((resId, initialLoad = false) => {
    if (initialLoad) {
      setChatError('');
      setLoadingMsgs(true);
    }
    api.get(`/reservations/${resId}/messages/`)
      .then(res => {
        const data = Array.isArray(res.data) ? res.data : (res.data?.results || []);
        setMessages(data);
        if (initialLoad) setChatError('');
      })
      .catch(err => {
        // On background polls, silently ignore errors (network blip / reconnection)
        // so the UI stays intact. Only show errors on the first load.
        if (initialLoad) {
          const errMsg = err.response?.data?.error || 'Impossible de charger les messages.';
          setChatError(errMsg);
          setMessages([]);
        }
      })
      .finally(() => { if (initialLoad) setLoadingMsgs(false); });
  }, []);

  const openChat = (res) => {
    setActiveRes(res);
    setMessages([]);
    fetchMessages(res.id, true); // initial load
    if (pollRef.current) clearInterval(pollRef.current);
    // Background poll — never show spinners or errors
    pollRef.current = setInterval(() => fetchMessages(res.id, false), 5000);
  };

  const closeChat = () => {
    setActiveRes(null);
    setMessages([]);
    setChatError('');
    if (pollRef.current) clearInterval(pollRef.current);
  };

  useEffect(() => {
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, []);

  // ── Real-time chat messages refresh via WebSocket notifications ───────────
  useEffect(() => {
    const handleWsMessage = (e) => {
      const data = e.detail;
      // If we receive a message notification for the active chat, refresh messages immediately!
      if (data.type === 'notification' && data.notif_type === 'chat' && activeRes) {
        fetchMessages(activeRes.id, false);
      }
    };

    window.addEventListener('ws_message', handleWsMessage);
    return () => window.removeEventListener('ws_message', handleWsMessage);
  }, [activeRes, fetchMessages]);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!inputText.trim() || !activeRes || sending) return;
    const text = inputText.trim();
    setInputText('');
    setSending(true);

    const tempMsg = {
      id: `temp-${Date.now()}`,
      contenu: text,
      sender: { id: user?.id, username: user?.username },
      date_envoi: new Date().toISOString(),
      _pending: true
    };
    setMessages(prev => [...prev, tempMsg]);

    try {
      const res = await api.post(`/reservations/${activeRes.id}/messages/`, { contenu: text });
      setMessages(prev => prev.map(m => m.id === tempMsg.id ? res.data : m));
    } catch (err) {
      setMessages(prev => prev.filter(m => m.id !== tempMsg.id));
      setInputText(text);
      setChatError(err.response?.data?.error || 'Erreur lors de l\'envoi.');
    } finally {
      setSending(false);
    }
  };

  const isMyMessage = (msg) => {
    const senderId = msg.sender?.id || msg.sender_id || msg.utilisateur_id;
    return senderId === user?.id;
  };

  const formatTime = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    const diff = Math.floor((Date.now() - d) / 1000);
    if (diff < 86400) return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    if (diff < 172800) return 'Hier';
    return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  };

  const getPartnerName = (res) => {
    if (user?.type_compte === 'prestataire') {
      const c = res.client;
      if (!c) return 'Client';
      return `${c.user?.first_name || ''} ${c.user?.last_name || ''}`.trim() || c.user?.username || 'Client';
    }
    const p = res.service?.prestataire;
    if (!p) return 'Prestataire';
    return `${p.user?.first_name || ''} ${p.user?.last_name || ''}`.trim() || p.user?.username || 'Artisan';
  };

  const getInitials = (name) => {
    return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2) || 'AB';
  };

  if (loading || !authChecked) {
    return (
      <>
        <MobileHeader />
        <main className="mb-page" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', textAlign: 'center' }}>
          <div style={{ width: 36, height: 36, border: '3px solid var(--mb-card)', borderTopColor: '#10b981', borderRadius: '50%', animation: 'mbSpin 1s linear infinite' }} />
        </main>
        <MobileBottomNav />
        <style>{`
          @keyframes mbSpin { to { transform: rotate(360deg); } }
        `}</style>
      </>
    );
  }

  if (!user) {
    return (
      <>
        <MobileHeader />
        <main className="mb-page" style={{ textAlign: 'center', padding: '60px 20px' }}>
          <div style={{ fontSize: '3rem', marginBottom: 12 }}>💬</div>
          <h3 style={{ color: 'var(--mb-text-main)', fontFamily: 'Outfit, sans-serif', marginBottom: 8 }}>Connexion requise</h3>
          <p style={{ color: 'var(--mb-text-sub)', fontSize: '0.88rem', marginBottom: 20 }}>Connectez-vous pour accéder à vos messages.</p>
          <button onClick={() => navigate('/login')} className="mb-btn mb-btn-primary" style={{ display: 'block', maxWidth: 200, margin: '0 auto' }}>
            Se connecter
          </button>
        </main>
        <MobileBottomNav />
      </>
    );
  }

  // ─── Vue conversation active ───────────────────────────────────────────────
  if (activeRes) {
    const partnerName = getPartnerName(activeRes);
    const initials = getInitials(partnerName);
    const cfg = STATUS_CONFIG[activeRes.statut] || { label: activeRes.statut, color: 'var(--mb-text-sub)', icon: 'bi-circle' };
    const chatAllowed = activeRes.confirmation || ['en_attente_paiement', 'confirmee', 'en_cours', 'terminee'].includes(activeRes.statut);

    return (
      <>
        <MobileHeader
          title={partnerName}
          showBack={true}
          onBack={closeChat}
        />

        {/* Inputs fichiers cachés */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={(e) => handleFileChange(e, 'image')}
        />
        <input
          ref={videoInputRef}
          type="file"
          accept="video/*"
          style={{ display: 'none' }}
          onChange={(e) => handleFileChange(e, 'video')}
        />
        {/* Input audio natif pour mobile Capacitor */}
        <input
          ref={audioInputRef}
          type="file"
          accept="audio/*"
          capture="microphone"
          style={{ display: 'none' }}
          onChange={handleNativeAudioInput}
        />

        <main className="mb-page" style={{ paddingBottom: 200 }}>
          {/* Info bar réservation */}
          <div style={{
            background: 'var(--mb-card)', borderRadius: 14, padding: '10px 14px',
            marginBottom: 14, display: 'flex', alignItems: 'center', gap: 10
          }}>
            <div style={{
              width: 38, height: 38, borderRadius: 12,
              background: `${cfg.color}18`, border: `1px solid ${cfg.color}40`,
              color: cfg.color, fontWeight: 800, fontSize: '0.85rem',
              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
            }}>
              {initials}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, color: 'var(--mb-text-main)', fontSize: '0.88rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {activeRes.service?.nom || 'Service'}
              </div>
              <div style={{ color: cfg.color, fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: 5 }}>
                <i className={`bi ${cfg.icon}`} /> {cfg.label}
              </div>
            </div>
            <button
              onClick={closeChat}
              style={{ background: 'none', border: 'none', color: 'var(--mb-text-sub)', cursor: 'pointer', padding: 4, fontSize: '1.2rem' }}
            >
              <i className="bi bi-x-lg" />
            </button>
          </div>

          {/* Message d'erreur */}
          {chatError && (
            <div style={{
              background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)',
              borderRadius: 14, padding: '14px 16px', marginBottom: 14,
              color: '#f87171', fontSize: '0.85rem', lineHeight: 1.45, textAlign: 'center'
            }}>
              <i className="bi bi-exclamation-triangle" style={{ marginRight: 8 }} />
              {chatError}
              {!chatAllowed && (
                <div style={{ marginTop: 10 }}>
                  <button
                    onClick={() => navigate('/reservations')}
                    style={{ background: '#0284c7', border: 'none', color: '#fff', borderRadius: 10, padding: '8px 16px', fontWeight: 700, cursor: 'pointer', fontSize: '0.8rem' }}
                  >
                    Voir mes réservations
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Messages */}
          {loadingMsgs ? (
            <div style={{ textAlign: 'center', padding: 40, color: 'var(--mb-text-sub)' }}>
              <i className="bi bi-hourglass-split" style={{ fontSize: '1.5rem' }} />
            </div>
          ) : !chatError && messages.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 20px', color: '#475569' }}>
              <div style={{ fontSize: '2.5rem', marginBottom: 10 }}>✉️</div>
              <div style={{ fontSize: '0.85rem' }}>Aucun message pour le moment.<br />Envoyez le premier !</div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {messages.map((m) => {
                const mine = isMyMessage(m);
                const text = m.contenu || m.message || m.texte || m.text || '';
                const time = formatTime(m.date_envoi || m.created_at);
                const audioSrc = m.audio_url || (m.audio ? (typeof m.audio === 'string' ? m.audio : null) : null);
                const imageSrc = m.image_url || (m.image ? (typeof m.image === 'string' ? m.image : null) : null);
                return (
                  <div key={m.id} style={{
                    alignSelf: mine ? 'flex-end' : 'flex-start',
                    maxWidth: '82%',
                    background: mine ? 'linear-gradient(135deg, #10b981, #059669)' : 'var(--mb-card)',
                    color: mine ? '#fff' : 'var(--mb-text-main)',
                    border: mine ? 'none' : '1px solid var(--mb-border)',
                    borderRadius: mine ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
                    padding: '11px 15px',
                    opacity: m._pending ? 0.7 : 1,
                    boxShadow: mine ? '0 4px 14px rgba(16,185,129,0.25)' : 'none',
                    transition: 'opacity 0.2s'
                  }}>
                    {!mine && (
                      <div style={{ fontSize: '0.68rem', color: '#38bdf8', fontWeight: 700, marginBottom: 3 }}>
                        {m.sender?.first_name || m.sender?.username || partnerName}
                      </div>
                    )}
                    {text ? <div style={{ fontSize: '0.9rem', lineHeight: 1.45 }}>{renderMessageText(text)}</div> : null}
                    {audioSrc && (
                      <audio controls src={audioSrc} style={{ width: '100%', marginTop: text ? 8 : 0, height: 36 }} />
                    )}
                    {imageSrc && (
                      <img
                        src={imageSrc}
                        alt="media"
                        style={{ width: '100%', borderRadius: 10, marginTop: text ? 8 : 0, cursor: 'pointer' }}
                        onClick={() => setLightboxMedia({ url: imageSrc, type: 'image' })}
                      />
                    )}
                    <div style={{ fontSize: '0.68rem', color: mine ? 'rgba(255,255,255,0.65)' : '#475569', textAlign: 'right', marginTop: 4, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}>
                      {time}
                      {mine && <i className={`bi ${m._pending ? 'bi-clock' : 'bi-check2-all'}`} style={{ fontSize: '0.72rem' }} />}
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>
          )}
        </main>

        {/* Barre d'enregistrement vocal */}
        {isRecording && (
          <div style={{
            position: 'fixed',
            bottom: 'calc(var(--mb-nav-height) + var(--mb-safe-bottom) + 70px)',
            left: 16, right: 16,
            background: 'linear-gradient(135deg, #1e0a0a, #2d0a0a)',
            border: '1px solid rgba(239,68,68,0.4)',
            borderRadius: 20,
            padding: '12px 18px',
            display: 'flex', alignItems: 'center', gap: 12,
            zIndex: 901,
            boxShadow: '0 0 20px rgba(239,68,68,0.2)',
          }}>
            <div style={{
              width: 12, height: 12, borderRadius: '50%', background: '#ef4444',
              animation: 'pulse 1s infinite',
              flexShrink: 0
            }} />
            <div style={{ flex: 1, color: 'var(--mb-text-main)', fontSize: '0.9rem', fontWeight: 600 }}>
              Enregistrement... {formatSeconds(recordingSeconds)}
            </div>
            <button
              onClick={cancelRecording}
              style={{ background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444', borderRadius: 10, padding: '6px 12px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 700 }}
            >
              Annuler
            </button>
            <button
              onClick={stopRecording}
              style={{ background: '#ef4444', border: 'none', color: '#fff', borderRadius: 10, padding: '6px 14px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 700 }}
            >
              <i className="bi bi-stop-fill" /> Envoyer
            </button>
          </div>
        )}

        {/* Input */}
        {activeRes && chatAllowed && !chatError && (
          <div style={{
            position: 'fixed',
            bottom: 'calc(var(--mb-nav-height) + var(--mb-safe-bottom) + 8px)',
            left: 16, right: 16,
            zIndex: 900,
          }}>
            {/* Boutons média au-dessus */}
            <div style={{ display: 'flex', gap: 8, marginBottom: 8, justifyContent: 'flex-end' }}>
              <button
                onClick={() => fileInputRef.current?.click()}
                style={{
                  background: 'var(--mb-card)', border: '1px solid rgba(255,255,255,0.12)', color: 'var(--mb-text-muted)',
                  borderRadius: 12, padding: '7px 14px', fontSize: '0.8rem', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600,
                }}
              >
                <i className="bi bi-image" /> Photo
              </button>
              <button
                onClick={() => videoInputRef.current?.click()}
                style={{
                  background: 'var(--mb-card)', border: '1px solid rgba(255,255,255,0.12)', color: 'var(--mb-text-muted)',
                  borderRadius: 12, padding: '7px 14px', fontSize: '0.8rem', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600,
                }}
              >
                <i className="bi bi-camera-video" /> Vidéo
              </button>
              <button
                onClick={handleVocalClick}
                style={{
                  background: isRecording ? '#ef4444' : 'var(--mb-card)',
                  border: `1px solid ${isRecording ? 'rgba(239,68,68,0.4)' : 'rgba(255,255,255,0.12)'}`,
                  color: isRecording ? '#fff' : '#94a3b8',
                  borderRadius: 12, padding: '7px 14px', fontSize: '0.8rem', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600,
                }}
              >
                <i className={`bi ${isRecording ? 'bi-stop-fill' : 'bi-mic-fill'}`} />
                {isNative ? 'Vocal' : (isRecording ? `${formatSeconds(recordingSeconds)}` : 'Vocal')}
              </button>
            </div>

            {/* Barre de texte */}
            <div style={{
              background: 'var(--mb-card)',
              border: '1px solid rgba(255,255,255,0.12)',
              borderRadius: 28,
              padding: '8px 10px 8px 18px',
              display: 'flex', alignItems: 'center', gap: 10,
              boxShadow: '0 10px 25px rgba(0,0,0,0.3)',
            }}>
              <input
                type="text"
                placeholder="Écrivez un message..."
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSend(e)}
                style={{ flex: 1, background: 'transparent', border: 'none', color: 'var(--mb-text-main)', fontSize: '0.98rem', outline: 'none' }}
              />
              {recognition && (
                <button
                  type="button"
                  onClick={toggleVoice}
                  style={{
                    background: 'transparent', border: 'none', color: isListening ? '#ef4444' : '#64748b',
                    fontSize: '1.3rem', cursor: 'pointer', padding: '0 5px'
                  }}
                >
                  <i className={`bi ${isListening ? 'bi-mic-fill' : 'bi-mic'}`} />
                </button>
              )}
              <button
                type="button"
                onClick={handleSend}
                disabled={!inputText.trim() || sending}
                style={{
                  width: 44, height: 44, borderRadius: 16,
                  background: inputText.trim() && !sending ? '#10b981' : 'var(--mb-surface)',
                  border: 'none', color: '#fff',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '1.2rem', cursor: 'pointer',
                  transition: 'background 0.2s',
                  boxShadow: inputText.trim() ? '0 4px 12px rgba(16,185,129,0.35)' : 'none'
                }}
              >
                <i className={`bi ${sending ? 'bi-hourglass-split' : 'bi-send-fill'}`} />
              </button>
            </div>
          </div>
        )}

        {/* Message si chat non autorisé */}
        {activeRes && !chatAllowed && !chatError && (
          <div style={{
            position: 'fixed',
            bottom: 'calc(var(--mb-nav-height) + var(--mb-safe-bottom) + 8px)',
            left: 16, right: 16,
            background: 'rgba(245,158,11,0.1)',
            border: '1px solid rgba(245,158,11,0.25)',
            borderRadius: 16,
            padding: '12px 18px',
            textAlign: 'center',
            color: '#f59e0b',
            fontSize: '0.82rem',
            zIndex: 900,
          }}>
            <i className="bi bi-lock-fill" style={{ marginRight: 6 }} />
            Le chat sera disponible après confirmation de la réservation
          </div>
        )}

        <MobileBottomNav />
      </>
    );
  }

  // ─── Vue liste des réservations / conversations ────────────────────────────
  const chatableRes = reservations.filter(r => !['annulee', 'refusee'].includes(r.statut));

  return (
    <>
      <MobileHeader />

      <main className="mb-page" style={{ paddingBottom: 90 }}>
        <h1 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.4rem', fontWeight: 800, color: 'var(--mb-text-main)', marginBottom: 4 }}>
          Messages
        </h1>
        <p style={{ color: 'var(--mb-text-muted)', fontSize: '0.85rem', marginBottom: 20 }}>
          {chatableRes.length} réservation(s) active(s)
        </p>

        {loadingRes ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {[1, 2, 3].map(i => (
              <div key={i} style={{ background: 'var(--mb-card)', borderRadius: 14, height: 72, opacity: 0.5, marginBottom: 2 }} />
            ))}
          </div>
        ) : chatableRes.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px 20px' }}>
            <div style={{ fontSize: '3rem', marginBottom: 12 }}>💬</div>
            <div style={{ fontWeight: 700, color: 'var(--mb-text-main)', marginBottom: 8, fontFamily: 'Outfit, sans-serif' }}>Aucune conversation</div>
            <div style={{ color: 'var(--mb-text-sub)', fontSize: '0.85rem', marginBottom: 20 }}>
              Vos échanges avec les prestataires apparaîtront ici après réservation.
            </div>
            <button onClick={() => navigate('/services')} className="mb-btn mb-btn-primary" style={{ maxWidth: 200 }}>
              Trouver un artisan
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {chatableRes.map((res, idx) => {
              const partnerName = getPartnerName(res);
              const initials = getInitials(partnerName);
              const cfg = STATUS_CONFIG[res.statut] || { label: res.statut, color: 'var(--mb-text-sub)', icon: 'bi-circle' };
              const chatAllowed = res.confirmation || ['en_attente_paiement', 'confirmee', 'en_cours', 'terminee'].includes(res.statut);
              const lastMsg = res.dernier_message?.contenu || res.last_message || '';
              const lastTime = formatTime(res.dernier_message?.date_envoi || res.updated_at);
              const convColor = CHAT_COLORS[idx % CHAT_COLORS.length];

              return (
                <div
                  key={res.id}
                  onClick={() => openChat(res)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 14,
                    padding: '14px 4px',
                    borderBottom: '1px solid rgba(255,255,255,0.05)',
                    cursor: 'pointer',
                    opacity: chatAllowed ? 1 : 0.65
                  }}
                >
                  {/* Avatar */}
                  <div style={{ position: 'relative', flexShrink: 0 }}>
                    <div style={{
                      width: 52, height: 52, borderRadius: 16,
                      background: `${convColor}20`, border: `2px solid ${convColor}40`,
                      color: convColor, fontWeight: 800,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '1rem'
                    }}>
                      {initials}
                    </div>
                    {chatAllowed && (
                      <div style={{
                        position: 'absolute', bottom: 2, right: 2,
                        width: 10, height: 10, borderRadius: '50%',
                        background: '#10b981', border: '2px solid var(--mb-bg)'
                      }} />
                    )}
                  </div>

                  {/* Content */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                      <div style={{ fontWeight: 700, color: 'var(--mb-text-main)', fontSize: '0.92rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 170 }}>
                        {partnerName}
                      </div>
                      <div style={{ color: '#475569', fontSize: '0.72rem', fontWeight: 600, flexShrink: 0 }}>
                        {lastTime}
                      </div>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ color: 'var(--mb-text-sub)', fontSize: '0.78rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 200 }}>
                        {lastMsg ? lastMsg : <em style={{ color: '#334155' }}>{res.service?.nom || 'Réservation'}</em>}
                      </div>
                      <span style={{
                        background: `${cfg.color}18`, color: cfg.color,
                        padding: '2px 8px', borderRadius: 8, fontSize: '0.68rem', fontWeight: 700, flexShrink: 0
                      }}>
                        <i className={`bi ${cfg.icon}`} style={{ marginRight: 3 }} />{cfg.label}
                      </span>
                    </div>
                    {!chatAllowed && (
                      <div style={{ color: '#f59e0b', fontSize: '0.7rem', marginTop: 3 }}>
                        <i className="bi bi-lock-fill" style={{ marginRight: 4 }} />
                        Chat disponible après confirmation
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Lightbox intégrée */}
      {lightboxMedia && (
        <div 
          onClick={() => setLightboxMedia(null)}
          style={{
            position: 'fixed', inset: 0, zIndex: 100000,
            background: 'rgba(0,0,0,0.95)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: 16
          }}
        >
          <button 
            onClick={() => setLightboxMedia(null)}
            style={{
              position: 'absolute', top: 'calc(20px + env(safe-area-inset-top, 0px))', right: 20,
              background: 'rgba(255,255,255,0.1)', color: '#fff', border: 'none',
              width: 44, height: 44, borderRadius: '50%', fontSize: '1.5rem',
              display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer'
            }}
          >
            <i className="bi bi-x" />
          </button>
          {lightboxMedia.type === 'image' ? (
            <img src={lightboxMedia.url} alt="Aperçu" style={{ maxWidth: '100%', maxHeight: '85vh', objectFit: 'contain', borderRadius: 8 }} />
          ) : (
            <video src={lightboxMedia.url} controls autoPlay style={{ maxWidth: '100%', maxHeight: '80vh', borderRadius: 8 }} />
          )}
        </div>
      )}

      <MobileBottomNav />
    </>
  );
}
