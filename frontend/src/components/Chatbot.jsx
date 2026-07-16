import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import './Chatbot.css';

const QUICK_ACTIONS = [
  { icon: '🔧', label: 'Plombier', query: '🔧 Plombier' },
  { icon: '⚡', label: 'Électricien', query: '⚡ Électricien' },
  { icon: '🔨', label: 'Menuisier', query: '🔨 Menuisier' },
  { icon: '🧹', label: 'Ménage', query: '🧹 Ménage' },
  { icon: '🖥️', label: 'Informatique', query: '🖥️ Informatique' },
  { icon: '🚗', label: 'Mécanicien', query: '🚗 Mécanicien' },
  { icon: '🏠', label: 'Réservation', query: 'Comment réserver un service ?' },
  { icon: '💰', label: 'Tarifs', query: 'Quels sont les tarifs ?' },
];

const WELCOME_MSG = {
  role: 'assistant',
  content: 'Bonjour ! Je suis **SM-Assistant** 🤖\n\nJe peux vous aider à trouver le bon prestataire, vous renseigner sur les services, ou vous guider dans votre réservation.\n\nQue puis-je faire pour vous ?',
  isWelcome: true,
};

const MOOD_LABELS = [
  { key: 'urgent', icon: '🚨', label: 'Urgent' },
  { key: 'casual', icon: '😊', label: 'Normal' },
  { key: 'professional', icon: '💼', label: 'Pro' },
];

const renderFormatting = (text, keyPrefix) => {
  const parts = text.split('**');
  return parts.map((part, index) => {
    const isBold = index % 2 === 1;
    const lines = part.split('\n');
    const content = lines.map((line, lineIdx) => (
      <React.Fragment key={`${keyPrefix}-${index}-line-${lineIdx}`}>
        {line}
        {lineIdx < lines.length - 1 && <br />}
      </React.Fragment>
    ));
    const finalKey = `${keyPrefix}-${index}`;
    return isBold ? <strong key={finalKey}>{content}</strong> : <span key={finalKey}>{content}</span>;
  });
};

const renderMessageContent = (content) => {
  if (!content) return null;
  const linkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
  const parts = [];
  let lastIndex = 0;
  let match;
  let sectionIndex = 0;

  while ((match = linkRegex.exec(content)) !== null) {
    const textBefore = content.substring(lastIndex, match.index);
    if (textBefore) {
      parts.push(...renderFormatting(textBefore, `before-${sectionIndex}`));
    }

    const label = match[1];
    const url = match[2];
    const linkKey = `link-${sectionIndex}-${match.index}`;

    if (url.startsWith('/')) {
      parts.push(<Link key={linkKey} to={url} className="cb-link">{label}</Link>);
    } else {
      parts.push(<a key={linkKey} href={url} target="_blank" rel="noopener noreferrer" className="cb-link">{label}</a>);
    }
    lastIndex = linkRegex.lastIndex;
    sectionIndex++;
  }

  const textAfter = content.substring(lastIndex);
  if (textAfter) {
    parts.push(...renderFormatting(textAfter, `after-${sectionIndex}`));
  }

  return parts;
};

export default function Chatbot() {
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

    const moodMeta =
      mood === 'urgent'
        ? { tag: '[URGENT] ', emoji: '🚨', prefix: 'Réponse rapide et actionnable : ' }
        : mood === 'professional'
        ? { tag: '[PRO] ', emoji: '💼', prefix: 'Réponse claire et structurée : ' }
        : { tag: '', emoji: '😊', prefix: 'Réponse simple et conviviale : ' };

    // Influencer légèrement la forme de la réponse côté backend (texte), tout en gardant
    // des messages courts pour éviter les overlaps UI.
    const finalText = `${moodMeta.tag}${moodMeta.emoji} ${moodMeta.prefix}${text}`;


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
      if (error.response?.status === 401) errorMsg = '🔒 Veuillez vous connecter pour utiliser le chatbot.';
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

  return (
    <div className="cb-wrapper">
      {/* ── TOGGLE BUTTON ── */}
      {!isOpen && (
        <button className="cb-toggle" onClick={() => setIsOpen(true)} aria-label="Ouvrir l'assistant">
          <div className="cb-toggle-icon-wrap">
            <i className="bi bi-chat-dots-fill" />
            <div className="cb-toggle-ping" />
          </div>
          <span className="cb-label">SM-Assistant</span>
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

            <div className="cb-header-avatar">
              <i className="bi bi-robot" />
              <span className="cb-avatar-ring" />
            </div>

            <div className="cb-header-info">
              <h3 className="cb-header-title">SM-Assistant</h3>
              <div className="cb-header-sub">
                <span className="cb-header-dot" />
                Disponible 24h/24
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
                  {MOOD_LABELS.find(m => m.key === mood)?.icon}
                </button>
                {showMoodPicker && (
                  <div className="cb-mood-picker">
                    {MOOD_LABELS.map(m => (
                      <button
                        key={m.key}
                        className={`cb-mood-option ${mood === m.key ? 'active' : ''}`}
                        onClick={() => { setMood(m.key); setShowMoodPicker(false); }}
                      >
                        <span>{m.icon}</span>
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
                  <div className="cb-welcome-icon">
                    <i className="bi bi-stars" />
                  </div>
                  <h4>Bienvenue 👋</h4>
                  <p>{renderMessageContent(msg.content)}</p>
                </div>
              ) : msg.isError ? (
                <div key={idx} className="cb-error">
                  <i className="bi bi-exclamation-triangle-fill" />
                  <span>{msg.content}</span>
                </div>
              ) : (
                <div key={idx} className={`cb-bubble-wrap ${msg.role}`}>
                  {msg.role === 'assistant' && (
                    <div className="cb-bot-avatar">
                      <i className="bi bi-robot" />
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
                      <span className="cb-quick-icon">{action.icon}</span>
                      <span>{action.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Typing indicator */}
            {loading && (
              <div className="cb-bubble-wrap assistant">
                <div className="cb-bot-avatar">
                  <i className="bi bi-robot" />
                </div>
                <div className="cb-typing">
                  <span className="cb-typing-dot" />
                  <span className="cb-typing-dot" />
                  <span className="cb-typing-dot" />
                  <span className="cb-typing-label">En train d'analyser…</span>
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
          <div className="cb-input-zone">
            {/* Mood indicator */}
            {mood !== 'casual' && (
              <div className="cb-mood-indicator">
                {MOOD_LABELS.find(m => m.key === mood)?.icon} Mode {MOOD_LABELS.find(m => m.key === mood)?.label}
              </div>
            )}

            <form className="cb-input-wrap" onSubmit={handleSendMessage}>
              {/* Voice button */}
              <button
                type="button"
                className={`cb-voice-btn ${isListening ? 'listening' : ''}`}
                onClick={recognition ? toggleListening : () => alert("La reconnaissance vocale n'est pas supportée par votre navigateur actuel ou l'application mobile.")}
                aria-label={isListening ? 'Arrêter la dictée' : 'Dicter un message'}
                title="Dicter"
                style={!recognition ? { opacity: 0.5 } : {}}
              >
                <i className={`bi ${isListening ? 'bi-stop-circle-fill' : 'bi-mic'}`} />
              </button>

              <div className="cb-input-inner">
                <textarea
                  ref={inputRef}
                  className="cb-input-field"
                  placeholder={isListening ? '🎤 Je vous écoute...' : 'Posez votre question...'}
                  value={message}
                  onChange={handleMessageChange}
                  onKeyDown={handleKeyDown}
                  disabled={loading}
                  rows={1}
                  maxLength={500}
                />
                {charCount > 0 && (
                  <span className={`cb-char-count ${charCount > 450 ? 'warn' : ''}`}>
                    {charCount}/500
                  </span>
                )}
              </div>

              <button
                type="submit"
                className="cb-send-btn"
                disabled={loading || !message.trim()}
                aria-label="Envoyer"
              >
                {loading ? (
                  <span className="cb-send-spinner" />
                ) : (
                  <i className="bi bi-send-fill" />
                )}
              </button>
            </form>

            <div className="cb-input-footer">
              <span>Propulsé par IA • Service Market</span>
              <span>Entrée pour envoyer</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
