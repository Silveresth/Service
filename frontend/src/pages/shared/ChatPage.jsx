import { useEffect, useState, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../../api/axios';
import { useNotification } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';

const CHAT_STYLES = `

  @keyframes ch-fadeIn {
    from { opacity: 0; transform: translateY(8px); }
    to   { opacity: 1; transform: translateY(0); }
  }

  @keyframes ch-bubblePop {
    from { opacity: 0; transform: scale(0.95) translateY(4px); }
    to   { opacity: 1; transform: scale(1) translateY(0); }
  }

  @keyframes ch-pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.5; }
  }

  @keyframes ch-spin {
    to { transform: rotate(360deg); }
  }

  .ch-page-wrapper {
    font-family: var(--font-body);
    min-height: calc(100vh - 64px);
    background: linear-gradient(135deg, #f0f4f8 0%, var(--surface-3) 100%);
    display: flex; 
    align-items: center;
    justify-content: center;
    padding: 32px 16px;
  }

  :root[data-theme="dark"] .ch-page-wrapper {
    background: var(--inverse);
  }


  .ch-page {
    display: flex; 
    flex-direction: column;
    height: 680px; 
    max-height: 85vh;
    background: var(--surface);
    width: 100%;
    max-width: 520px;
    margin: 0 auto;
    border: 1px solid var(--line);
    border-radius: var(--r-xl);
    box-shadow: 0 25px 50px -12px rgba(var(--shade-rgb), 0.15);
    overflow: hidden;
    animation: ch-fadeIn 0.5s cubic-bezier(0.22, 1, 0.36, 1) both;
  }

  /* ── Header ── */
  .ch-header {
    background: var(--inverse);
    padding: 18px 20px;
    display: flex; 
    align-items: center; 
    gap: 14px;
    flex-shrink: 0;
    box-shadow: 0 4px 20px rgba(var(--shade-rgb), 0.15);
    position: relative; 
    z-index: 10;
  }

  .ch-back {
    color: var(--on-inverse); 
    text-decoration: none; 
    font-size: 1.1rem;
    width: 38px; 
    height: 38px; 
    border-radius: var(--r-md);
    background: rgba(255, 255, 255, 0.12); 
    border: 1px solid rgba(255, 255, 255, 0.15);
    display: flex; 
    align-items: center; 
    justify-content: center;
    transition: all 0.2s; 
    flex-shrink: 0;
  }

  .ch-back:hover { 
    background: rgba(255, 255, 255, 0.22); 
    color: var(--on-inverse); 
    transform: translateX(-1px);
  }

  .ch-avatar {
    width: 44px; 
    height: 44px; 
    border-radius: 50%;
    background: var(--accent); 
    border: 2px solid rgba(255, 255, 255, 0.25);
    display: flex; 
    align-items: center; 
    justify-content: center;
    font-weight: 800; 
    font-size: 1.1rem; 
    color: var(--on-inverse); 
    flex-shrink: 0;
    box-shadow: 0 4px 10px rgba(0,0,0,0.1);
  }

  .ch-header-info { 
    flex: 1; 
    min-width: 0; 
  }

  .ch-header-name { 
    font-family: var(--font-display);
    font-weight: 700; 
    color: var(--on-accent); 
    font-size: 1.05rem; 
    white-space: nowrap; 
    overflow: hidden; 
    text-overflow: ellipsis; 
  }

  .ch-header-sub  { 
    font-size: 0.75rem; 
    color: rgba(255, 255, 255, 0.8); 
    display: flex; 
    align-items: center; 
    gap: 8px; 
  }

  .ch-status-dot {
    width: 7px; 
    height: 7px; 
    border-radius: 50%;
    display: inline-block; 
    flex-shrink: 0;
  }

  .ch-status-dot.connected {
    background: var(--success);
    box-shadow: 0 0 8px var(--success);
  }
  
  .ch-status-dot.connecting {
    background: #fef08a;
    animation: ch-pulse 1.5s infinite;
  }

  .ch-status-dot.disconnected {
    background: var(--danger);
  }

  .ch-status-pill {
    display: flex; 
    align-items: center; 
    gap: 6px;
    font-weight: 600;
  }

  /* ── Service info bar ── */
  .ch-service-bar {
    background: var(--accent-soft); 
    border-bottom: 1px solid var(--accent-line);
    padding: 10px 20px;
    display: flex; 
    align-items: center; 
    gap: 10px;
    font-size: 0.82rem; 
    color: var(--accent-strong); 
    font-weight: 700;
    flex-shrink: 0;
  }

  .ch-service-bar i { font-size: 0.95rem; color: var(--accent); }

  .ch-service-price {
    margin-left: auto;
    font-family: var(--font-display);
    font-weight: 800;
    color: var(--accent);
    font-size: 0.9rem;
    background: var(--accent-soft);
    padding: 2px 10px;
    border-radius: var(--r-xl);
  }

  /* ── Messages area ── */
  .ch-messages {
    flex: 1; 
    overflow-y: auto; 
    padding: 24px 20px;
    display: flex; 
    flex-direction: column; 
    gap: 14px;
    background: var(--surface-2);
    scrollbar-width: thin; 
    scrollbar-color: var(--ink-4) transparent;
  }

  .ch-messages::-webkit-scrollbar { width: 4px; }
  .ch-messages::-webkit-scrollbar-thumb { background: var(--line-strong); border-radius: var(--r-xs); }

  /* Empty state */
  .ch-empty {
    flex: 1; 
    display: flex; 
    flex-direction: column; 
    align-items: center; 
    justify-content: center;
    color: var(--ink-3); 
    text-align: center; 
    padding: 40px 20px;
  }

  .ch-empty-icon {
    width: 68px;
    height: 68px;
    border-radius: var(--r-xl);
    background: var(--accent-soft);
    color: var(--accent);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 2.2rem;
    margin-bottom: 16px;
  }

  .ch-empty h4 { 
    font-family: var(--font-display);
    font-weight: 700; 
    color: var(--ink-2); 
    margin-bottom: 6px; 
    font-size: 1.1rem;
  }

  .ch-empty p { 
    font-size: 0.85rem; 
    margin: 0; 
    max-width: 240px;
    line-height: 1.5;
  }

  /* Date separator */
  .ch-date-sep {
    display: flex; 
    align-items: center; 
    gap: 12px;
    font-size: 0.72rem; 
    color: var(--ink-3); 
    font-weight: 700; 
    margin: 12px 0;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  .ch-date-sep::before, .ch-date-sep::after { 
    content: ''; 
    flex: 1; 
    height: 1px; 
    background: var(--surface-3); 
  }

  /* Message bubble */
  .ch-msg-row { 
    display: flex; 
    align-items: flex-end; 
    gap: 8px; 
  }

  .ch-msg-row.me { justify-content: flex-end; }
  .ch-msg-row.other { justify-content: flex-start; }

  .ch-msg-mini-avatar {
    width: 32px; 
    height: 32px; 
    border-radius: 50%; 
    flex-shrink: 0;
    background: var(--surface-3); 
    color: var(--ink-2);
    display: flex; 
    align-items: center; 
    justify-content: center;
    font-weight: 800; 
    font-size: 0.8rem; 
    margin-bottom: 2px;
    box-shadow: 0 2px 4px rgba(0,0,0,0.05);
  }

  .ch-bubble {
    max-width: 75%; 
    padding: 14px 18px; 
    border-radius: var(--r-xl);
    font-size: 0.95rem; 
    line-height: 1.6;
    word-break: break-word; 
    position: relative;
    box-shadow: 0 2px 8px rgba(var(--shade-rgb), 0.04);
    animation: ch-bubblePop 0.25s cubic-bezier(0.22, 1, 0.36, 1) both;
  }

  .ch-bubble { position: relative; }
  .ch-actions {
    position: absolute; top: -14px; display: none; gap: 2px; padding: 2px;
    background: var(--bg-secondary, var(--surface)); border: 1px solid var(--border-light, var(--line));
    border-radius: var(--r-md); box-shadow: 0 4px 12px rgba(0,0,0,.12); z-index: 2;
  }
  .ch-bubble.me .ch-actions { right: 8px; }
  .ch-bubble.other .ch-actions { left: 8px; }
  .ch-bubble:hover .ch-actions, .ch-bubble:focus-within .ch-actions { display: flex; }
  .ch-actions button {
    border: none; background: transparent; width: 28px; height: 26px; border-radius: var(--r-sm);
    color: var(--text-muted, var(--ink-3)); cursor: pointer; font-size: .85rem;
  }
  .ch-actions button:hover { background: rgba(var(--accent-rgb),.1); color: var(--accent); }
  .ch-quote {
    display: flex; flex-direction: column; align-items: flex-start; width: 100%; text-align: left;
    border: none; border-left: 3px solid currentColor; border-radius: var(--r-sm); padding: 5px 8px; margin-bottom: 6px;
    background: rgba(0,0,0,.08); color: inherit; cursor: pointer; font-size: .78rem;
  }
  .ch-quote strong { font-size: .75rem; }
  .ch-quote span { opacity: .85; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 100%; }
  .ch-deleted { font-style: italic; opacity: .75; display: inline-flex; gap: 6px; align-items: center; }
  .ch-lu { color: var(--accent); }
  .ch-flash { animation: ch-flash 1.2s ease; }
  @keyframes ch-flash { 0%, 100% { background: transparent; } 30% { background: rgba(var(--accent-rgb),.15); } }
  .ch-reply-bar {
    display: flex; align-items: center; gap: 10px; margin-bottom: 8px; padding: 8px 10px;
    border-left: 3px solid var(--accent); border-radius: var(--r-md); background: var(--bg-tertiary, var(--surface-2));
  }
  .ch-reply-bar div { flex: 1; display: flex; flex-direction: column; min-width: 0; font-size: .8rem; }
  .ch-reply-bar strong { color: var(--accent); font-size: .78rem; }
  .ch-reply-bar span { color: var(--text-muted, var(--ink-3)); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ch-reply-bar button { border: none; background: transparent; cursor: pointer; color: var(--text-muted, var(--ink-3)); }
  .ch-bubble.me {
    background: var(--accent);
    color: var(--on-inverse); 
    border-radius: var(--r-xl) var(--r-xl) var(--r-xs) var(--r-xl);
    box-shadow: var(--shadow-md);
  }

  .ch-bubble.other {
    background: var(--surface-2); 
    color: var(--ink);
    border: 1.5px solid var(--line); 
    border-radius: var(--r-xl) var(--r-xl) var(--r-xl) var(--r-xs);
  }

  .ch-bubble-time {
    font-size: 0.65rem; 
    margin-top: 6px; 
    display: block;
    opacity: 0.7; 
    text-align: right;
    font-weight: 500;
  }

  .ch-bubble.other .ch-bubble-time { 
    color: var(--ink-3);
    text-align: left; 
  }

  /* ── Input area ── */
  .ch-input-area {
    background: rgba(255, 255, 255, 0.85); 
    border-top: 1.5px solid var(--line);
    padding: 16px 20px; 
    flex-shrink: 0;
    backdrop-filter: blur(10px);
    border-radius: 0 0 var(--r-xl) var(--r-xl);
  }

  .ch-input-row { 
    display: flex; 
    gap: 12px; 
    align-items: flex-end; 
  }

  .ch-input-wrap {
    flex: 1; 
    display: flex; 
    align-items: center;
    background: var(--surface-2); 
    border: 1.5px solid var(--line);
    border-radius: var(--r-xl); 
    overflow: hidden; 
    padding: 6px 16px;
    transition: all 0.25s ease;
    max-width: 100%;
  }

  .ch-input-wrap:focus-within { 
    border-color: var(--success); 
    box-shadow: 0 0 0 4px rgba(var(--success-rgb), 0.12); 
    background: var(--surface); 
  }

  .ch-input {
    flex: 1; 
    border: none; 
    background: transparent;
    padding: 12px 0; 
    font-size: 0.95rem; 
    color: var(--ink);
    outline: none; 
    font-family: inherit; 
    resize: none;
    min-height: 48px;
    max-height: 120px; 
    overflow-y: auto;
    line-height: 1.5;
  }

  .ch-input::placeholder { color: var(--ink-3); }
  .ch-input:disabled { cursor: not-allowed; }

  .ch-send-btn {
    width: 48px; 
    height: 48px; 
    border-radius: var(--r-lg); 
    border: none;
    background: var(--success);
    color: var(--on-accent); 
    cursor: pointer; 
    flex-shrink: 0;
    display: flex; 
    align-items: center; 
    justify-content: center; 
    font-size: 1.2rem;
    box-shadow: var(--shadow-md);
    transition: all 0.25s;
  }

  .ch-send-btn:hover:not(:disabled) { 
    transform: translateY(-1.5px); 
    box-shadow: var(--shadow-md); 
  }

  .ch-send-btn:disabled { 
    opacity: 0.45; 
    cursor: not-allowed; 
    transform: none; 
    box-shadow: none; 
  }

  /* Offline banner */
  .ch-offline-banner {
    background: #fffbe5; 
    border-bottom: 1px solid rgba(var(--warning-rgb), .3);
    padding: 8px 16px; 
    text-align: center;
    font-size: 0.8rem; 
    color: var(--warning-ink); 
    font-weight: 600;
    display: flex; 
    align-items: center; 
    justify-content: center; 
    gap: 8px;
    flex-shrink: 0;
  }

  @media(max-width: 520px) {
    .ch-page-wrapper {
      padding: 0;
      background: var(--surface);
    }
    .ch-page {
      height: 100vh;
      max-height: 100vh;
      border-radius: 0;
      border: none;
    }
  }

  @media(max-width:480px) {
    .ch-bubble { max-width: 82%; }
    .ch-messages { padding: 16px 12px; }
  }

  @keyframes ch-rec-pulse {
    0%, 100% { box-shadow: 0 0 0 0 rgba(var(--danger-rgb),0.5); }
    50% { box-shadow: 0 0 0 8px rgba(var(--danger-rgb),0); }
  }
  .ch-mic-btn {
    background: var(--surface-2);
    border: 1.5px solid var(--line);
    border-radius: var(--r-lg);
    width: 44px; height: 44px;
    display: flex; align-items: center; justify-content: center;
    cursor: pointer; color: var(--ink-3); font-size: 1.2rem;
    transition: all 0.2s; flex-shrink: 0;
  }
  .ch-mic-btn:hover:not(:disabled) { background: var(--surface-3); }
  .ch-mic-btn.recording {
    background: var(--danger-soft); border-color: var(--danger); color: var(--danger);
    animation: ch-rec-pulse 1.2s infinite;
  }
  .ch-audio-preview {
    display: flex; align-items: center; gap: 10px;
    background: var(--success-soft); border: 1px solid rgba(var(--success-rgb), .3);
    border-radius: var(--r-lg); padding: 8px 14px; margin-bottom: 10px;
  }
`;
const fmtTime = d => d ? new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '';
const fmtDate = d => {
  if (!d) return '';
  const dt = new Date(d);
  const today = new Date();
  if (dt.toDateString() === today.toDateString()) return 'Aujourd\'hui';
  const yesterday = new Date(); yesterday.setDate(today.getDate() - 1);
  if (dt.toDateString() === yesterday.toDateString()) return 'Hier';
  return dt.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
};

// Anciennes notes vocales : leur texte était un libellé automatique
const texteVisible = (msg) => (!msg || msg === '\u{1F399}\uFE0F Note vocale' ? '' : msg);

const renderText = (text) => {
  if (!text) return null;
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const boldRegex = /\*\*(.*?)\*\*/g;
  
  return text.split(urlRegex).map((part, i) => {
    if (urlRegex.test(part)) {
      return <a key={i} href={part} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', textDecoration: 'underline', wordBreak: 'break-all' }}>{part}</a>;
    }
    const boldParts = part.split(boldRegex);
    if (boldParts.length === 1) return part;
    return boldParts.map((bp, j) => j % 2 === 1 ? <strong key={`${i}-${j}`}>{bp}</strong> : bp);
  });
};

export default function ChatPage() {
  const { showMessage, showConfirm } = useNotification();
  const { id }   = useParams();
  const { user, loading: authLoading } = useAuth();

  const [reservation, setReservation] = useState(null);
  const [messages, setMessages]       = useState([]);
  const [loading, setLoading]         = useState(true);
  const [wsStatus, setWsStatus]       = useState('connecting');
  const [loadError, setLoadError]     = useState(false);
  const [input, setInput]             = useState('');
  const [replyTo, setReplyTo]         = useState(null); // message auquel on répond
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [isSending, setIsSending]     = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob]     = useState(null);
  const [isListening, setIsListening] = useState(false);
  const [recognition, setRecognition] = useState(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef   = useRef([]);

  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SR) {
      const rec = new SR();
      rec.lang = 'fr-FR';
      rec.continuous = false;
      rec.interimResults = false;
      rec.onstart = () => setIsListening(true);
      rec.onresult = (e) => { 
        const transcript = e.results[0][0].transcript;
        setInput(prev => prev + (prev ? ' ' : '') + transcript);
      };
      rec.onerror = () => setIsListening(false);
      rec.onend = () => setIsListening(false);
      setRecognition(rec);
    }
  }, []);

  const toggleVoice = async () => {
    if (!recognition) return;
    if (isListening) { recognition.stop(); return; }
    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });
      recognition.start();
    } catch(e) { console.error('Micro refusé'); }
  };

  const fileInputRef = useRef(null);
  const wsRef  = useRef(null);
  const reconnectTimerRef = useRef(null);
  const endRef = useRef(null);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (e) => { if (e.data.size > 0) audioChunksRef.current.push(e.data); };
      recorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        setAudioBlob(blob);
        stream.getTracks().forEach(t => t.stop());
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
    } catch (err) {
      console.error('Microphone access denied:', err);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const sendAudio = async (blob) => {
    if (!blob) return;
    setIsSending(true);
    const clientRef = (window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`);
    const audioUrl = URL.createObjectURL(blob);
    setMessages(prev => [...prev, {
      reservation: id, message: '', sender: user?.username, sender_id: user?.id,
      timestamp: new Date().toISOString(), is_me: true, client_ref: clientRef,
      audio_url: audioUrl, status: 'pending',
    }]);
    const formData = new FormData();
    formData.append('contenu', '');
    formData.append('audio', blob, 'voice_note.webm');
    formData.append('client_ref', clientRef);
    try {
      await api.post(`/reservations/${id}/messages/`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      setAudioBlob(null);
    } catch {
      setMessages(prev => prev.map(m => m.client_ref === clientRef ? { ...m, status: 'failed', error: "Échec envoi note vocale" } : m));
    } finally {
      setIsSending(false);
    }
  };


  const normaliser = (m) => ({
    ...m,
    message: m.message || m.contenu || '',
    sender: m.sender?.username || m.sender || '',
    sender_id: m.sender?.id ?? m.sender_id,
    timestamp: m.timestamp || m.date_envoi || null,
    is_me: (m.sender?.username || m.sender) === user?.username,
    status: 'sent',
  });

  const apercu = (m) => m ? {
    id: m.id,
    sender_id: m.sender_id,
    sender_nom: m.is_me ? 'Vous' : m.sender,
    apercu: texteVisible(m.message) || (m.audio_url ? 'Message vocal' : m.image_url ? 'Photo' : ''),
  } : null;

  const copierMessage = async (m) => {
    try { await navigator.clipboard.writeText(texteVisible(m.message)); } catch { /* presse-papiers indisponible */ }
  };

  const supprimerMessage = async (m) => {
    if (!m.id || !(await showConfirm('Supprimer ce message pour tout le monde ?', 'Supprimer le message', { confirmLabel: 'Supprimer', danger: true }))) return;
    try {
      await api.post(`/reservations/${id}/messages/supprimer/`, { message_id: m.id });
      setMessages(prev => prev.map(x => x.id === m.id ? { ...x, supprime: true, message: '', contenu: '', image_url: null, audio_url: null } : x));
    } catch (err) {
      showMessage(err.response?.data?.error || 'Suppression impossible.', 'error');
    }
  };

  const peutSupprimer = (m) => m.is_me && m.id && !m.supprime && m.status === 'sent'
    && (Date.now() - new Date(m.timestamp).getTime()) < 3600 * 1000;

  const allerAuMessage = (messageId) => {
    const el = document.getElementById(`msg-${messageId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('ch-flash');
      setTimeout(() => el.classList.remove('ch-flash'), 1200);
    }
  };

  useEffect(() => {
    let cancelled = false;
    let retryTimer = null;

    const loadReservation = () => {
      api.get(`/reservations/${id}/`).then(r => {
        if (!cancelled) {
          setReservation(r.data);
        }
      }).catch(() => { if (!cancelled) setReservation(null); });
    };

    const loadMessages = (isRetry = false) => {
      api.get(`/reservations/${id}/messages/`)
        .then(r => {
          if (cancelled) return;
          const normalized = (r.data || []).map(normaliser);
          setMessages(normalized);
          setLoadError(false);
          setLoading(false);
        })
        .catch(err => {
          if (cancelled) return;
          const status = err?.response?.status;
          if (status === 403) {
            // 403 ignoré : le chat est toujours accessible
            setLoading(false);
            return;
          }
          // Erreur réseau / serveur (ex. serveur en cours de réveil) : une nouvelle
          // tentative automatique, puis un message d'erreur explicite.
          if (!isRetry) {
            retryTimer = setTimeout(() => loadMessages(true), 3000);
          } else {
            setLoadError(true);
            setLoading(false);
          }
        });
    };

    loadReservation();
    loadMessages();

    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [id, user?.username]);

  useEffect(() => {
    if (endRef.current) endRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages]);

  useEffect(() => {
    if (!id || !user) return;

    const handleNotif = (e) => {
      const data = e.detail;
      if (data && (data.notif_type === 'reservation' || data.notif_type === 'chat' || data.notif_type === 'systeme')) {
        api.get(`/reservations/${id}/`).then(r => {
          setReservation(r.data);
          if (r.data) {
            // Rafraîchir les messages à chaque notification
            api.get(`/reservations/${id}/messages/`)
              .then(msgRes => {
                const normalized = (msgRes.data || []).map(normaliser);
                setMessages(normalized);
              })
              .catch(console.error);
          }
        }).catch(console.error);
      }
    };

    window.addEventListener('app_notification', handleNotif);
    return () => {
      window.removeEventListener('app_notification', handleNotif);
    };
  }, [id, user]);

  useEffect(() => {
    if (!id || !user) return;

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

    // Un ticket neuf (60 s, usage unique) à chaque connexion ou reconnexion
    const urlAvecTicket = () => api.get('/comptes/ticket-ws/')
      .then(({ data: t }) => `${base}/ws/chat/${id}/?ticket=${encodeURIComponent(t.ticket)}`);

    let attempt = 0;
    let stopped = false;
    let pingInterval = null;

    const scheduleReconnect = () => {
      if (stopped) return;
      // Reconnexion avec délai croissant (plafonné à 20 s).
      const delay = Math.min(2000 * Math.pow(1.6, attempt), 20000) + Math.random() * 500;
      attempt += 1;
      reconnectTimerRef.current = setTimeout(() => connect(), delay);
    };

    const connect = async () => {
      if (stopped) return;
      let url;
      try {
        url = await urlAvecTicket();
      } catch {
        scheduleReconnect();
        return;
      }
      if (stopped) return;
      const ws = new WebSocket(url);

      ws.onopen = () => {
        setWsStatus('connected');
        attempt = 0; // succès -> on repart de zéro pour la prochaine coupure
        if (reconnectTimerRef.current) {
          clearTimeout(reconnectTimerRef.current);
          reconnectTimerRef.current = null;
        }
        // Ping applicatif léger pour garder la connexion "active" côté
        // proxy/infra et détecter plus vite une coupure silencieuse.
        if (pingInterval) clearInterval(pingInterval);
        pingInterval = setInterval(() => {
          if (ws.readyState === 1) ws.send(JSON.stringify({ type: 'ping' }));
        }, 25000);
      };

      ws.onclose = () => {
        setWsStatus('disconnected');
        if (pingInterval) { clearInterval(pingInterval); pingInterval = null; }
        if (stopped) return;
        scheduleReconnect();
      };

      ws.onerror = () => setWsStatus('error');

      ws.onmessage = e => {
        try {
          const data = JSON.parse(e.data);
          if (data.type === 'chat_message') {
            setMessages(prev => {
              // Priorité au rapprochement par client_ref (notre propre message qui revient confirmé)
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
          } else if (data.type === 'message_deleted') {
            setMessages(prev => prev.map(m => m.id === data.id ? { ...m, supprime: true, message: '', contenu: '', image_url: null, audio_url: null } : m));
          } else if (data.type === 'read_receipt') {
            if (data.reader_id !== user?.id) setMessages(prev => prev.map(m => m.is_me ? { ...m, lu: true } : m));
          } else if (data.type === 'send_error') {
            // Refus ou échec côté serveur : la bulle passe en erreur.
            setMessages(prev => {
              if (!data.client_ref) return prev;
              const idx = prev.findIndex(m => m.client_ref === data.client_ref);
              if (idx === -1) return prev;
              const next = [...prev];
              next[idx] = { ...next[idx], status: data.saved ? 'sent_no_broadcast' : 'failed', error: data.error };
              return next;
            });
          }
        } catch { }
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
      if (pingInterval) { clearInterval(pingInterval); pingInterval = null; }
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [id, user]);

  useEffect(() => {
    if (!id || !user || wsStatus === 'connected') return;

    // Fallback polling every 5 seconds if WebSocket is not connected
    const interval = setInterval(() => {
      api.get(`/reservations/${id}/messages/`)
        .then(r => {
          const normalized = (r.data || []).map(normaliser);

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

  const sendMessage = async () => {
    if (!input.trim() && !selectedImage) return;

    const content = input.trim();
    const imageToSend = selectedImage;

    const cible = replyTo;
    setInput('');
    setReplyTo(null);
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
      reponse_a: apercu(cible),
      status: 'pending',
    }]);

    if (imageToSend) {
      setIsSending(true);
      const formData = new FormData();
      formData.append('contenu', content);
      formData.append('image', imageToSend);
      formData.append('client_ref', clientRef);
      if (cible?.id) formData.append('reply_to', String(cible.id));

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
        wsRef.current.send(JSON.stringify({ type: 'chat_message', message: content, client_ref: clientRef, reply_to: cible?.id || null }));
      } else {
        try {
          await api.post(`/reservations/${id}/messages/`, { contenu: content, client_ref: clientRef, reply_to: cible?.id || null });
        } catch {
          setMessages(prev => prev.map(m => m.client_ref === clientRef ? { ...m, status: 'failed' } : m));
        }
      }
    }
  };

  const handleKey = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } };

  useEffect(() => {
    // Réinitialiser l'état de disponibilité quand on change de réservation
  }, [id, user]);

  const isConnected = wsStatus === 'connected';
  const isChatClosed = ['terminee', 'annulee'].includes(reservation?.statut);
  const otherUser = user?.type_compte === 'client'
    ? reservation?.service?.prestataire?.user
    : reservation?.client?.user;
  const otherInit = otherUser?.first_name?.[0] || otherUser?.username?.[0] || '?';

  const groupedMessages = [];
  let lastDate = '';
  messages.forEach((m, i) => {
    const d = fmtDate(m.timestamp);
    if (d !== lastDate) { groupedMessages.push({ type: 'date', label: d, key: `d-${i}` }); lastDate = d; }
    groupedMessages.push({ type: 'msg', data: m, key: `m-${i}` });
  });

  if (authLoading || loading) return (
    <>
      <style>{`@keyframes ch-spin{to{transform:rotate(360deg)}}`}</style>
      <div style={{ minHeight: '80vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, background: 'var(--bg-tertiary)' }}>
        <div style={{ width: 44, height: 44, border: '4px solid var(--line)', borderTopColor: 'var(--accent)', borderRadius: '50%', animation: 'ch-spin .8s linear infinite' }}></div>
        <p style={{ color: 'var(--text-muted)', fontWeight: 600, fontSize: '0.9rem' }}>Chargement de la messagerie…</p>
      </div>
    </>
  );

  return (
    <>
      <style>{CHAT_STYLES}</style>
      <div className="ch-page-wrapper">
        <div className="ch-page">

          {/* Header */}
          <div className="ch-header">
            <Link to="/mes-reservations" className="ch-back" title="Retour" aria-label="Retour à mes réservations">
              <i className="bi bi-chevron-left" aria-hidden="true"></i>
            </Link>

            <div className="ch-avatar" style={{ background: reservation?.bot_chat ? 'var(--success)' : undefined }}>
              {reservation?.bot_chat ? <i className="bi bi-robot"></i> : otherInit?.toUpperCase()}
            </div>

            <div className="ch-header-info">
              <div className="ch-header-name">
                {otherUser?.first_name ? `${otherUser.first_name} ${otherUser.last_name || ''}`.trim() : otherUser?.username || 'Utilisateur'}
              </div>
              <div className="ch-header-sub">
                <div className="ch-status-pill">
                  <span className={`ch-status-dot ${isConnected ? 'connected' : wsStatus === 'connecting' ? 'connecting' : 'disconnected'}`}></span>
                  {isConnected ? 'En ligne' : wsStatus === 'connecting' ? 'Connexion en cours...' : 'Hors ligne'}
                </div>
              </div>
            </div>
          </div>

          {/* Service bar */}
          {reservation?.service?.nom && (
            <div className="ch-service-bar">
              <i className="bi bi-briefcase"></i>
              <span>{reservation.service.nom}</span>
              <span className="ch-service-price">
                {Number(reservation.montant).toLocaleString()} FCFA
              </span>
            </div>
          )}

          {/* Offline warning */}
          {!isConnected && wsStatus !== 'connecting' && (
            <div className="ch-offline-banner">
              <i className="bi bi-wifi-off"></i>
              Connexion interrompue. Reconnexion en cours…
            </div>
          )}

          {/* Messages */}
          <div className="ch-messages">
            {loadError ? (
              <div className="ch-empty">
                <div className="ch-empty-icon">
                  <i className="bi bi-exclamation-triangle-fill"></i>
                </div>
                <h4>Erreur de chargement</h4>
                <p>Impossible de récupérer les messages. Vérifiez votre connexion et réessayez.</p>
                <button
                  onClick={() => window.location.reload()}
                  style={{ marginTop: 12, padding: '8px 18px', borderRadius: 'var(--r-xl)', border: 'none', background: 'var(--accent)', color: 'var(--on-accent)', fontWeight: 700, cursor: 'pointer' }}
                >
                  Réessayer
                </button>
              </div>
            ) : groupedMessages.length === 0 ? (
              <div className="ch-empty">
                <div className="ch-empty-icon">
                  <i className="bi bi-chat-square-dots-fill"></i>
                </div>
                <h4>Aucun message</h4>
                <p>N'hésitez pas à lancer la discussion avec {otherUser?.first_name || otherUser?.username || 'votre artisan'}.</p>
              </div>
            ) : groupedMessages.map(item => {
              if (item.type === 'date') return (
                <div key={item.key} className="ch-date-sep">{item.label}</div>
              );
              const m = item.data;
              return (
                <div key={item.key} id={m.id ? `msg-${m.id}` : undefined} className={`ch-msg-row ${m.is_me ? 'me' : 'other'}`}>
                  {!m.is_me && (
                    <div className="ch-msg-mini-avatar">{otherInit?.toUpperCase()}</div>
                  )}
                  <div className={`ch-bubble ${m.is_me ? 'me' : 'other'}`} style={m.status === 'failed' ? { opacity: 0.6, border: '1px solid var(--danger)' } : undefined}>
                    {!m.supprime && m.status === 'sent' && !isChatClosed && (
                      <div className="ch-actions" role="group" aria-label="Actions sur le message">
                        <button type="button" onClick={() => setReplyTo(m)} title="Répondre" aria-label="Répondre"><i className="bi bi-reply-fill" /></button>
                        {texteVisible(m.message) && <button type="button" onClick={() => copierMessage(m)} title="Copier" aria-label="Copier"><i className="bi bi-copy" /></button>}
                        {peutSupprimer(m) && <button type="button" onClick={() => supprimerMessage(m)} title="Supprimer pour tout le monde" aria-label="Supprimer"><i className="bi bi-trash3" /></button>}
                      </div>
                    )}
                    {m.reponse_a && (
                      <button type="button" className="ch-quote" onClick={() => allerAuMessage(m.reponse_a.id)}>
                        <strong>{m.reponse_a.sender_id === user?.id ? 'Vous' : m.reponse_a.sender_nom}</strong>
                        <span>{m.reponse_a.apercu}</span>
                      </button>
                    )}
                    {m.supprime && <span className="ch-deleted"><i className="bi bi-slash-circle" /> Ce message a été supprimé</span>}
                    {!m.supprime && m.image_url && (
                      <div style={{ marginBottom: m.message ? 8 : 0, borderRadius: 'var(--r-md)', overflow: 'hidden', maxWidth: '240px' }}>
                        <img src={m.image_url} alt="Attachment" style={{ width: '100%', maxHeight: '200px', objectFit: 'cover', cursor: 'pointer' }} 
                          onClick={() => window.open(m.image_url, '_blank')} />
                      </div>
                    )}
                    {!m.supprime && m.audio_url && (
                      <div style={{ marginBottom: texteVisible(m.message) ? 8 : 0, marginTop: 4 }}>
                        <audio controls src={m.audio_url} style={{ height: 34, outline: 'none', borderRadius: 'var(--r-sm)', maxWidth: '220px' }} />
                      </div>
                    )}
                    {!m.supprime && texteVisible(m.message) && <span>{renderText(m.message)}</span>}
                    <span className="ch-bubble-time">
                      {fmtTime(m.timestamp)}
                      {m.is_me && m.status === 'pending' && <i className="bi bi-clock" style={{ marginLeft: 6 }} title="Envoi en cours…"></i>}
                      {m.is_me && m.status === 'sent' && (
                        <i className={`bi ${m.lu ? 'bi-check2-all ch-lu' : 'bi-check2'}`} style={{ marginLeft: 6 }} title={m.lu ? 'Lu' : 'Envoyé'} aria-label={m.lu ? 'Lu' : 'Envoyé'}></i>
                      )}
                      {m.is_me && m.status === 'failed' && <i className="bi bi-exclamation-circle-fill" style={{ marginLeft: 6, color: 'var(--danger)' }} title={m.error || 'Échec de l\'envoi'}></i>}
                      {m.is_me && m.status === 'sent_no_broadcast' && <i className="bi bi-cloud-check" style={{ marginLeft: 6 }} title="Enregistré, diffusion en direct retardée"></i>}
                    </span>
                  </div>
                </div>
              );
            })}
            <div ref={endRef}></div>
          </div>

          {/* Input */}
          <div className="ch-input-area">
            {audioBlob && (
              <div className="ch-audio-preview">
                <i className="bi bi-soundwave" style={{ color: 'var(--success)', fontSize: '1.1rem' }}></i>
                <audio controls src={URL.createObjectURL(audioBlob)} style={{ height: 36, flex: 1, outline: 'none' }} />
                <button onClick={() => sendAudio(audioBlob)} disabled={isSending}
                  style={{ padding: '6px 14px', borderRadius: 'var(--r-md)', border: 'none', background: 'var(--success)', color: 'var(--on-accent)', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <i className="bi bi-send-fill"></i> Envoyer
                </button>
                <button onClick={() => setAudioBlob(null)}
                  style={{ padding: '6px 10px', borderRadius: 'var(--r-md)', border: '1.5px solid var(--border-light)', background: 'transparent', color: 'var(--text-muted)', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer' }}>✕</button>
              </div>
            )}
            {imagePreview && (
              <div style={{ position: 'relative', display: 'inline-block', marginBottom: 12, padding: 4, background: 'var(--bg-tertiary)', borderRadius: 'var(--r-md)' }}>
                <img src={imagePreview} alt="Preview" style={{ height: 80, borderRadius: 'var(--r-sm)', objectFit: 'cover' }} />
                <button onClick={() => { setSelectedImage(null); setImagePreview(null); }}
                  style={{ position: 'absolute', top: -6, right: -6, background: 'var(--danger)', color: 'var(--on-accent)', border: 'none', borderRadius: '50%', width: 22, height: 22, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: 'bold' }}>✕</button>
              </div>
            )}
            {replyTo && (
              <div className="ch-reply-bar">
                <div>
                  <strong>Réponse à {replyTo.is_me ? 'vous-même' : replyTo.sender}</strong>
                  <span>{apercu(replyTo)?.apercu}</span>
                </div>
                <button type="button" onClick={() => setReplyTo(null)} aria-label="Annuler la réponse"><i className="bi bi-x-lg" /></button>
              </div>
            )}
            <div className="ch-input-row">
              <button onClick={() => fileInputRef.current?.click()} disabled={isChatClosed}
                style={{ background: 'var(--bg-tertiary)', border: '1.5px solid var(--border-light)', borderRadius: 'var(--r-lg)', width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text-muted)', fontSize: '1.2rem', transition: 'all 0.2s', flexShrink: 0 }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--surface-3)'}
                onMouseLeave={e => e.currentTarget.style.background = 'var(--surface-2)'}
                title="Envoyer une image">
                <i className="bi bi-image"></i>
              </button>
              <input type="file" ref={fileInputRef} onChange={handleImageChange} accept="image/*" style={{ display: 'none' }} />

              {/* Mic button */}
              <button
                className={`ch-mic-btn${isRecording ? ' recording' : ''}`}
                disabled={isChatClosed || isSending}
                title={isRecording ? 'Arrêter l\'enregistrement' : 'Note vocale'}
                onClick={isRecording ? stopRecording : startRecording}
              >
                <i className={`bi bi-${isRecording ? 'stop-circle-fill' : 'mic-fill'}`}></i>
              </button>

              <div className="ch-input-wrap">
                <textarea
                  id="chat-message-input"
                  name="chatMessage"
                  className="ch-input"
                  placeholder={
                    isChatClosed
                      ? 'La discussion est fermée (réservation terminée/annulée)'
                      : 'Écrivez votre message…'
                  }
                  aria-label="Écrivez votre message"
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={handleKey}
                  disabled={isChatClosed}
                  rows={1}
                />
              </div>

              {recognition && (
                <button 
                  className={`ch-mic-btn${isListening ? ' recording' : ''}`}
                  onClick={toggleVoice}
                  disabled={isChatClosed || isSending}
                  title="Dictée vocale"
                  style={{ borderRadius: 'var(--r-lg)', width: 48, height: 48 }}
                >
                  <i className={`bi bi-${isListening ? 'mic-mute-fill' : 'mic-fill'}`}></i>
                </button>
              )}

              <button className="ch-send-btn" onClick={sendMessage} disabled={(!input.trim() && !selectedImage) || isChatClosed || isSending} title="Envoyer" aria-label="Envoyer le message">
                {isSending ? (
                  <span style={{ width: 18, height: 18, border: '2px solid rgba(255,255,255,.4)', borderTop: '2px solid var(--surface)', borderRadius: '50%', animation: 'ch-spin .7s linear infinite', display: 'inline-block' }} />
                ) : (
                  <i className="bi bi-send-fill" aria-hidden="true"></i>
                )}
              </button>
            </div>
          </div>

        </div>
      </div>
    </>
  );
}