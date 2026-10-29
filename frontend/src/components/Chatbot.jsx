import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import api from '../api/axios';
import './Chatbot.css';

const QUICK_ACTIONS = [
  { icon: 'bi-wrench-adjustable', label: 'Plombier', query: 'Je cherche un plombier' },
  { icon: 'bi-lightning-charge', label: 'Électricien', query: 'Je cherche un électricien' },
  { icon: 'bi-hammer', label: 'Menuisier', query: 'Je cherche un menuisier' },
  { icon: 'bi-stars', label: 'Ménage', query: 'Je cherche un service de ménage' },
  { icon: 'bi-laptop', label: 'Informatique', query: 'Je cherche un technicien informatique' },
  { icon: 'bi-car-front', label: 'Mécanicien', query: 'Je cherche un mécanicien' },
  { icon: 'bi-calendar-check', label: 'Réservation', query: 'Comment réserver un service ?' },
  { icon: 'bi-cash-coin', label: 'Tarifs', query: 'Quels sont les tarifs ?' },
];

const WELCOME_MSG = {
  role: 'assistant',
  content: 'Je peux vous aider à trouver le bon artisan, estimer un tarif ou vous guider dans votre réservation.',
  isWelcome: true,
};

const MOOD_LABELS = [
  { key: 'urgent', icon: 'bi-exclamation-octagon', label: 'Urgent' },
  { key: 'casual', icon: 'bi-chat', label: 'Normal' },
  { key: 'professional', icon: 'bi-briefcase', label: 'Pro' },
];

const LOGO = '/assistant-logo.png';
const PICTOS = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2300}-\u{23FF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu;

const renderFormatting = (text) => {
  const parts = text.split('**');
  return parts.map((part, index) => {
    const isBold = index % 2 === 1;
    const lines = part.split('\n');
    const content = lines.map((line, lineIdx) => (
      <React.Fragment key={lineIdx}>
        {line}
        {lineIdx < lines.length - 1 && <br />}
      </React.Fragment>
    ));
    return isBold ? <strong key={index}>{content}</strong> : <span key={index}>{content}</span>;
  });
};

const renderInline = (content) => {
  if (!content) return null;
  const linkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
  const parts = [];
  let lastIndex = 0;
  let match;

  while ((match = linkRegex.exec(content)) !== null) {
    const textBefore = content.substring(lastIndex, match.index);
    if (textBefore) parts.push(...renderFormatting(textBefore));

    const label = match[1];
    const url = match[2];

    if (url.startsWith('/')) {
      parts.push(<Link key={match.index} to={url} className="cb-link">{label}</Link>);
    } else {
      parts.push(<a key={match.index} href={url} target="_blank" rel="noopener noreferrer" className="cb-link">{label}</a>);
    }
    lastIndex = linkRegex.lastIndex;
  }

  const textAfter = content.substring(lastIndex);
  if (textAfter) parts.push(...renderFormatting(textAfter));

  return parts.length > 0 ? parts : renderFormatting(content);
};

const renderMessageContent = (content) => {
  if (!content) return null;
  const lignes = String(content).replace(PICTOS, '').split('\n');
  const blocs = [];
  let liste = null;
  lignes.forEach((brute) => {
    const ligne = brute.trim();
    const puce = ligne.match(/^[-*•]\s+(.*)$/);
    const numero = ligne.match(/^\d+[.)]\s+(.*)$/);
    if (puce || numero) {
      const type = puce ? 'ul' : 'ol';
      if (!liste || liste.type !== type) { liste = { type, items: [] }; blocs.push(liste); }
      liste.items.push((puce || numero)[1]);
      return;
    }
    liste = null;
    if (ligne) blocs.push({ type: 'p', texte: ligne.replace(/^#{1,4}\s+/, '') });
  });
  return blocs.map((b, i) => {
    if (b.type === 'p') return <p key={i} className="cb-p">{renderInline(b.texte)}</p>;
    const Liste = b.type;
    return <Liste key={i} className="cb-list">{b.items.map((it, j) => <li key={j}>{renderInline(it)}</li>)}</Liste>;
  });
};

export default function Chatbot() {
  // Masquer le chatbot sur les pages /chat/*
  const location = useLocation();

  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState([WELCOME_MSG]);
  const [loading, setLoading] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [mood, setMood] = useState('casual');
  const [charCount, setCharCount] = useState(0);
  const [showMoodPicker, setShowMoodPicker] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [recognition, setRecognition] = useState(null);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const messagesContainerRef = useRef(null);

  // ── Drag state ────────────────────────────────────────────────────────────
  const wrapperRef = useRef(null);
  const dragState = useRef({ dragging: false, startX: 0, startY: 0, origRight: 0, origBottom: 0 });
  const [pos, setPos] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('cb-pos'));
      if (saved) return saved;
    } catch {}
    return { right: 28, bottom: 28 };
  });

  const onDragStart = useCallback((clientX, clientY) => {
    if (isOpen) return; // ne pas déplacer si le chat est ouvert
    const ds = dragState.current;
    ds.dragging = true;
    ds.startX = clientX;
    ds.startY = clientY;
    ds.origRight = pos.right;
    ds.origBottom = pos.bottom;
  }, [isOpen, pos]);

  const onDragMove = useCallback((clientX, clientY) => {
    const ds = dragState.current;
    if (!ds.dragging) return;
    const dx = clientX - ds.startX;
    const dy = clientY - ds.startY;
    const newRight = Math.max(8, Math.min(window.innerWidth - 80, ds.origRight - dx));
    const newBottom = Math.max(8, Math.min(window.innerHeight - 80, ds.origBottom - dy));
    const newPos = { right: newRight, bottom: newBottom };
    setPos(newPos);
    localStorage.setItem('cb-pos', JSON.stringify(newPos));
  }, []);

  const onDragEnd = useCallback(() => {
    dragState.current.dragging = false;
  }, []);

  useEffect(() => {
    const mm = (e) => onDragMove(e.clientX, e.clientY);
    const mu = () => onDragEnd();
    const tm = (e) => {
      if (dragState.current.dragging) e.preventDefault();
      onDragMove(e.touches[0].clientX, e.touches[0].clientY);
    };
    const tu = () => onDragEnd();
    window.addEventListener('mousemove', mm);
    window.addEventListener('mouseup', mu);
    window.addEventListener('touchmove', tm, { passive: false });
    window.addEventListener('touchend', tu);
    return () => {
      window.removeEventListener('mousemove', mm);
      window.removeEventListener('mouseup', mu);
      window.removeEventListener('touchmove', tm);
      window.removeEventListener('touchend', tu);
    };
  }, [onDragMove, onDragEnd]);

  // Detect mobile
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth <= 480);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  // Speech recognition setup
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const rec = new SpeechRecognition();
      rec.lang = 'fr-FR';
      rec.interimResults = true;
      rec.continuous = false;
      rec.onresult = (e) => {
        const transcript = Array.from(e.results).map(r => r[0].transcript).join('');
        setMessage(transcript);
        setCharCount(transcript.length);
      };
      rec.onend = () => setIsListening(false);
      rec.onerror = () => setIsListening(false);
      setRecognition(rec);
    }
  }, []);

  const toggleListening = () => {
    if (!recognition) return;
    if (isListening) {
      recognition.stop();
      setIsListening(false);
    } else {
      recognition.start();
      setIsListening(true);
    }
  };

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, []);

  useEffect(() => {
    if (isOpen) {
      setTimeout(scrollToBottom, 50);
      if (!isMobile) setTimeout(() => inputRef.current?.focus(), 300);
    }
  }, [messages, isOpen, scrollToBottom, isMobile]);

  // Scroll-to-bottom button logic
  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;
    const handler = () => {
      const { scrollTop, scrollHeight, clientHeight } = container;
      setShowScrollBtn(scrollHeight - scrollTop - clientHeight > 80);
    };
    container.addEventListener('scroll', handler);
    return () => container.removeEventListener('scroll', handler);
  }, [isOpen]);

  const getTime = () => {
    const now = new Date();
    return `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
  };

  const handleSendMessage = async (e, overrideText) => {
    e?.preventDefault?.();
    const text = ((overrideText ?? message) || '').trim();
    if (!text || loading) return;

    const moodPrefix = mood === 'urgent' ? '[URGENT] ' : mood === 'professional' ? '[PRO] ' : '';
    const finalText = moodPrefix + text;

    const userMsg = { role: 'user', content: text, time: getTime() };
    setMessages(prev => [...prev, userMsg]);
    setMessage('');
    setCharCount(0);
    setLoading(true);
    setHasInteracted(true);

    try {
      const response = await api.post('chatbot/', { message: finalText });
      const reply = response.data?.reply || response.data?.message || '';
      if (!reply.trim()) throw new Error('Réponse vide');
      setMessages(prev => [...prev, { role: 'assistant', content: reply, time: getTime() }]);
    } catch (error) {
      let errorMsg = 'Désolé, je rencontre une erreur technique. Veuillez réessayer.';
      if (error.response?.status === 401) errorMsg = "Connectez-vous pour utiliser l'assistant.";
      else if (error.response?.data?.error) errorMsg = error.response.data.error;
      setMessages(prev => [...prev, { role: 'assistant', content: errorMsg, isError: true, time: getTime() }]);
    } finally {
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  const handleQuickAction = (action) => {
    if (loading) return;
    setHasInteracted(true);
    handleSendMessage({ preventDefault: () => {} }, action.query);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !isMobile) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleMessageChange = (e) => {
    setMessage(e.target.value);
    setCharCount(e.target.value.length);
    // Auto-resize textarea
    e.target.style.height = 'auto';
    e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px';
  };

  const clearConversation = () => {
    setMessages([WELCOME_MSG]);
    setHasInteracted(false);
  };

  // Ne pas afficher le chatbot sur les pages /chat/* (masque le bouton d'envoi)
  if (location.pathname.startsWith('/chat')) return null;

  return (
    <div
      ref={wrapperRef}
      className="cb-wrapper"
      style={{ right: pos.right, bottom: pos.bottom }}
    >
      {/* ── TOGGLE BUTTON (draggable) ── */}
      {!isOpen && (
        <button
          className="cb-toggle"
          aria-label="Ouvrir l'assistant"
          onClick={(e) => {
            // Ne pas ouvrir si l'utilisateur venait de faire glisser
            if (Math.abs(dragState.current.startX - e.clientX) > 5 || Math.abs(dragState.current.startY - e.clientY) > 5) return;
            setIsOpen(true);
          }}
          onMouseDown={(e) => { e.preventDefault(); onDragStart(e.clientX, e.clientY); }}
          onTouchStart={(e) => { onDragStart(e.touches[0].clientX, e.touches[0].clientY); }}
          style={{ cursor: 'grab', userSelect: 'none' }}
        >
          <div className="cb-toggle-icon-wrap cb-logo">
            <img src={LOGO} alt="" />
            <div className="cb-toggle-ping" />
          </div>
          <span className="cb-label">Assistant</span>
        </button>
      )}

      {/* ── CHAT CONTAINER ── */}
      {isOpen && (
        <div className="cb-container">
          {/* Sheet handle (mobile) */}
          <div className="cb-sheet-handle" />

          {/* ── HEADER ── */}
          <div className="cb-header">
            <div className="cb-header-orb" />
            <div className="cb-header-orb cb-header-orb--2" />

            <div className="cb-header-avatar cb-logo">
              <img src={LOGO} alt="" />
              <span className="cb-avatar-ring" />
            </div>

            <div className="cb-header-info">
              <h3 className="cb-header-title">Assistant Service Market</h3>
              <div className="cb-header-sub">
                <span className="cb-header-dot" />
                En ligne
              </div>
            </div>

            <div className="cb-header-actions">
              {/* Mood selector */}
              <div className="cb-mood-wrap" style={{ position: 'relative' }}>
                <button
                  className="cb-icon-btn"
                  onClick={() => setShowMoodPicker(!showMoodPicker)}
                  title="Ton de la conversation"
                  aria-label="Changer le ton"
                >
                  <i className={`bi ${MOOD_LABELS.find(m => m.key === mood)?.icon}`} />
                </button>
                {showMoodPicker && (
                  <div className="cb-mood-picker">
                    {MOOD_LABELS.map(m => (
                      <button
                        key={m.key}
                        className={`cb-mood-option ${mood === m.key ? 'active' : ''}`}
                        onClick={() => { setMood(m.key); setShowMoodPicker(false); }}
                      >
                        <i className={`bi ${m.icon}`} />
                        <span>{m.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Clear chat */}
              <button
                className="cb-icon-btn"
                onClick={clearConversation}
                title="Effacer la conversation"
                aria-label="Effacer"
              >
                <i className="bi bi-arrow-counterclockwise" />
              </button>

              {/* Close */}
              <button className="cb-close" onClick={() => setIsOpen(false)} aria-label="Fermer">
                <i className="bi bi-x-lg" />
              </button>
            </div>
          </div>

          {/* ── MESSAGES ── */}
          <div className="cb-messages" ref={messagesContainerRef}>
            {messages.map((msg, idx) =>
              msg.isWelcome ? (
                <div key={idx} className="cb-welcome">
                  <div className="cb-welcome-icon cb-logo">
                    <img src={LOGO} alt="" />
                  </div>
                  <h4>Bonjour</h4>
                  <div>{renderMessageContent(msg.content)}</div>
                </div>
              ) : msg.isError ? (
                <div key={idx} className="cb-error">
                  <i className="bi bi-exclamation-triangle-fill" />
                  <span>{msg.content}</span>
                </div>
              ) : (
                <div key={idx} className={`cb-bubble-wrap ${msg.role}`}>
                  {msg.role === 'assistant' && (
                    <div className="cb-bot-avatar cb-logo">
                      <img src={LOGO} alt="" />
                    </div>
                  )}
                  <div className={`cb-bubble ${msg.role}`}>
                    {renderMessageContent(msg.content)}
                    {msg.time && <div className="cb-bubble-time">{msg.time}</div>}
                  </div>
                </div>
              )
            )}

            {/* Quick actions */}
            {!hasInteracted && (
              <div className="cb-quick-section">
                <p className="cb-quick-label">Suggestions rapides</p>
                <div className="cb-quick-actions">
                  {QUICK_ACTIONS.map((action, i) => (
                    <button
                      key={i}
                      className="cb-quick-btn"
                      onClick={() => handleQuickAction(action)}
                      style={{ animationDelay: `${i * 0.05}s` }}
                    >
                      <i className={`bi ${action.icon} cb-quick-icon`} />
                      <span>{action.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Typing indicator */}
            {loading && (
              <div className="cb-bubble-wrap assistant">
                <div className="cb-bot-avatar cb-logo">
                  <img src={LOGO} alt="" />
                </div>
                <div className="cb-typing">
                  <span className="cb-typing-dot" />
                  <span className="cb-typing-dot" />
                  <span className="cb-typing-dot" />
                  <span className="cb-typing-label">L’assistant écrit…</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Scroll to bottom button */}
          {showScrollBtn && (
            <button className="cb-scroll-btn" onClick={scrollToBottom} aria-label="Défiler vers le bas">
              <i className="bi bi-chevron-down" />
            </button>
          )}

          {/* ── INPUT ZONE ── */}
          <div className="cb-input-zone" style={{
            background: 'var(--bg-secondary)',
            borderTop: '1px solid var(--border-light)',
            padding: '12px 16px',
            borderBottomLeftRadius: 'var(--r-xl)',
            borderBottomRightRadius: 'var(--r-xl)',
            boxShadow: '0 -4px 20px rgba(0, 0, 0, 0.03)'
          }}>
            {/* Mood indicator */}
            {mood !== 'casual' && (
              <div className="cb-mood-indicator" style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '8px', fontWeight: 600 }}>
                <i className={`bi ${MOOD_LABELS.find(m => m.key === mood)?.icon}`} /> Mode {MOOD_LABELS.find(m => m.key === mood)?.label}
              </div>
            )}

            <form className="cb-input-wrap" onSubmit={handleSendMessage} style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              background: 'var(--bg-tertiary)',
              borderRadius: 'var(--r-xl)',
              padding: '6px 6px 6px 14px',
              border: '1px solid var(--border-light)',
              boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)',
              transition: 'all 0.3s ease'
            }}>
              {/* Voice button */}
              {recognition && (
                <button
                  type="button"
                  className={`cb-voice-btn ${isListening ? 'listening' : ''}`}
                  onClick={toggleListening}
                  aria-label={isListening ? 'Arrêter la dictée' : 'Dicter un message'}
                  title="Dicter"
                  style={{
                    background: isListening ? 'var(--danger-soft)' : 'transparent',
                    color: isListening ? 'var(--danger)' : 'var(--ink-3)',
                    border: 'none',
                    borderRadius: '50%',
                    width: '32px',
                    height: '32px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                    fontSize: '1.1rem'
                  }}
                >
                  <i className={`bi ${isListening ? 'bi-stop-circle-fill' : 'bi-mic-fill'}`} />
                </button>
              )}

              <div className="cb-input-inner" style={{ flex: 1, position: 'relative', display: 'flex', alignItems: 'center' }}>
                <textarea
                  ref={inputRef}
                  className="cb-input-field"
                  placeholder={isListening ? 'Je vous écoute…' : 'Posez votre question…'}
                  value={message}
                  onChange={handleMessageChange}
                  onKeyDown={handleKeyDown}
                  disabled={loading}
                  rows={1}
                  maxLength={500}
                  style={{
                    width: '100%',
                    background: 'transparent',
                    border: 'none',
                    outline: 'none',
                    resize: 'none',
                    color: 'var(--text-dark)',
                    fontSize: '0.95rem',
                    fontFamily: 'inherit',
                    padding: '8px 0',
                    maxHeight: '100px',
                    lineHeight: '1.4'
                  }}
                />
                {charCount > 0 && (
                  <span className={`cb-char-count ${charCount > 450 ? 'warn' : ''}`} style={{
                    position: 'absolute',
                    right: 0,
                    bottom: '-18px',
                    fontSize: '0.65rem',
                    color: charCount > 450 ? 'var(--danger)' : 'var(--ink-3)',
                    fontWeight: 600
                  }}>
                    {charCount}/500
                  </span>
                )}
              </div>

              <button
                type="submit"
                className="cb-send-btn"
                disabled={loading || !message.trim()}
                aria-label="Envoyer"
                style={{
                  background: message.trim() && !loading ? 'var(--accent)' : 'var(--surface-3)',
                  color: message.trim() && !loading ? 'white' : 'var(--ink-3)',
                  border: 'none',
                  borderRadius: 'var(--r-xl)',
                  width: '40px',
                  height: '40px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: message.trim() && !loading ? 'pointer' : 'not-allowed',
                  transition: 'all 0.3s ease',
                  boxShadow: message.trim() && !loading ? '0 4px 12px rgba(var(--accent-rgb), 0.3)' : 'none',
                  fontSize: '1.1rem'
                }}
              >
                {loading ? (
                  <span className="cb-send-spinner" style={{
                    width: '18px', height: '18px', border: '2px solid currentColor', borderRightColor: 'transparent', borderRadius: '50%', animation: 'spin 0.75s linear infinite'
                  }} />
                ) : (
                  <i className="bi bi-send-fill" style={{ marginLeft: '-2px' }} />
                )}
              </button>
            </form>

            <div className="cb-input-footer" style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '0.7rem',
              color: 'var(--ink-3)',
              marginTop: '10px',
              padding: '0 4px',
              fontWeight: 500
            }}>
              <span>Assistant Service Market</span>
              {!isMobile && <span>Entrée pour envoyer</span>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
