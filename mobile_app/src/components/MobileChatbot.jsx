import React, { useState, useEffect, useRef } from 'react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

const QUICK_ACTIONS = [
  { icon: '🔧', label: 'Plombier', query: 'Plombier' },
  { icon: '⚡', label: 'Électricien', query: 'Électricien' },
  { icon: '🔨', label: 'Menuisier', query: 'Menuisier' },
  { icon: '🧹', label: 'Ménage', query: 'Ménage' },
  { icon: '🚗', label: 'Mécanicien', query: 'Mécanicien' },
  { icon: '🏠', label: 'Réservation', query: 'Comment réserver un service ?' },
];

export default function MobileChatbot() {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: 'Bonjour ! Je suis **l\'Assistant IA** de Service Market 🤖\n\nComment puis-je vous aider aujourd’hui ? Demandez-moi un plombier, un devis, ou des informations sur les services.',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [recognition, setRecognition] = useState(null);
  const messagesEndRef = useRef(null);

  // Position du bouton flottant (géré par drag & drop sur écran mobile et desktop)
  const [position, setPosition] = useState(() => {
    const saved = localStorage.getItem('sm_chatbot_pos');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    // Position par défaut
    return { x: window.innerWidth - 72, y: window.innerHeight - 150 };
  });

  const isDragging = useRef(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const dragOffset = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  // Initialisation de la reconnaissance vocale : plugin Capacitor (mobile) ou Web Speech API (web)
  useEffect(() => {
    import('@capacitor-community/speech-recognition')
      .then(({ SpeechRecognition }) => {
        SpeechRecognition.available().then((avail) => {
          if (avail.available) {
            setRecognition({
              isPlugin: true,
              start: async () => {
                const permStatus = await SpeechRecognition.checkPermissions();
                if (permStatus.speechRecognition !== 'granted') {
                  const requested = await SpeechRecognition.requestPermissions();
                  if (requested.speechRecognition !== 'granted') {
                    setIsListening(false);
                    alert("L'accès au microphone est nécessaire pour la dictée vocale. Autorisez-le dans les réglages de l'application.");
                    return;
                  }
                }
                setIsListening(true);
                SpeechRecognition.start({ language: 'fr-FR', partialResults: false, popup: true })
                  .then((result) => {
                    if (result.matches && result.matches.length > 0) {
                      setMessage(result.matches[0]);
                    }
                    setIsListening(false);
                  })
                  .catch((err) => {
                    console.error('Erreur reconnaissance vocale:', err);
                    setIsListening(false);
                  });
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
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRecognition) {
        const rec = new SpeechRecognition();
        rec.continuous = false;
        rec.lang = 'fr-FR';
        rec.interimResults = false;
        rec.onstart = () => setIsListening(true);
        rec.onresult = (event) => {
          const transcript = event.results[0][0].transcript;
          if (transcript) setMessage(transcript);
        };
        rec.onerror = () => setIsListening(false);
        rec.onend = () => setIsListening(false);
        setRecognition({ isPlugin: false, start: () => rec.start(), stop: () => rec.stop() });
      }
    }
  }, []);

  // Recalculer la position si la fenêtre change de taille (pour pas que le bouton sorte de l'écran)
  useEffect(() => {
    const handleResize = () => {
      setPosition(prev => {
        const maxX = window.innerWidth - 64;
        const maxY = window.innerHeight - 80;
        return {
          x: Math.min(Math.max(16, prev.x), maxX),
          y: Math.min(Math.max(16, prev.y), maxY)
        };
      });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Si l'utilisateur n'est pas connecté, le chatbot est masqué
  if (!user) return null;

  const toggleListening = async () => {
    if (!recognition) {
      alert("La reconnaissance vocale n'est pas supportée sur ce navigateur ou appareil.");
      return;
    }
    if (isListening) {
      recognition.stop();
    } else {
      try {
        if (!recognition.isPlugin) {
          await navigator.mediaDevices.getUserMedia({ audio: true });
        }
        recognition.start();
      } catch (err) {
        console.error("Accès micro refusé:", err);
        alert("L'accès au microphone est nécessaire pour la dictée vocale. Veuillez l'autoriser.");
      }
    }
  };

  const handleSendMessage = async (e, overrideText) => {
    e?.preventDefault?.();
    const text = (overrideText || message).trim();
    if (!text || loading) return;

    const userMsg = {
      role: 'user',
      content: text,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setMessages(prev => [...prev, userMsg]);
    setMessage('');
    setLoading(true);

    try {
      const response = await api.post('chatbot/', { message: text });
      const reply = response.data?.reply || response.data?.message || 'Je n\'ai pas compris votre demande.';
      
      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          content: reply,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } catch (error) {
      console.error(error);
      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          content: 'Désolé, je rencontre une erreur de connexion au serveur.',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const renderFormatting = (text) => {
    const parts = text.split('**');
    return parts.map((part, index) => {
      const isBold = index % 2 === 1;
      return isBold ? <strong key={index}>{part}</strong> : <span key={index}>{part}</span>;
    });
  };

  // ── Drag & Drop Handlers ──────────────────────────────────────────────────
  const startDrag = (clientX, clientY) => {
    isDragging.current = true;
    dragStart.current = { x: clientX, y: clientY };
    dragOffset.current = { ...position };
  };

  const onDrag = (clientX, clientY) => {
    if (!isDragging.current) return;
    const deltaX = clientX - dragStart.current.x;
    const deltaY = clientY - dragStart.current.y;
    
    const maxX = window.innerWidth - 64;
    const maxY = window.innerHeight - 80;

    const newX = Math.min(Math.max(16, dragOffset.current.x + deltaX), maxX);
    const newY = Math.min(Math.max(16, dragOffset.current.y + deltaY), maxY);

    setPosition({ x: newX, y: newY });
  };

  const endDrag = () => {
    if (isDragging.current) {
      isDragging.current = false;
      localStorage.setItem('sm_chatbot_pos', JSON.stringify(position));
    }
  };

  return (
    <>
      {/* --- FLOATING TOGGLE BUTTON --- */}
      {!isOpen && (
        <button
          onMouseDown={(e) => startDrag(e.clientX, e.clientY)}
          onMouseMove={(e) => {
            if (isDragging.current) {
              onDrag(e.clientX, e.clientY);
            }
          }}
          onMouseUp={endDrag}
          onMouseLeave={endDrag}
          
          onTouchStart={(e) => {
            const touch = e.touches[0];
            startDrag(touch.clientX, touch.clientY);
          }}
          onTouchMove={(e) => {
            const touch = e.touches[0];
            onDrag(touch.clientX, touch.clientY);
          }}
          onTouchEnd={endDrag}

          onClick={() => {
            // Empêche le clic si on est en train de drag
            const dist = Math.hypot(position.x - dragOffset.current.x, position.y - dragOffset.current.y);
            if (dist < 5) {
              setIsOpen(true);
            }
          }}
          style={{
            position: 'fixed',
            left: position.x,
            top: position.y,
            width: 56,
            height: 56,
            borderRadius: '50%',
            background: 'linear-gradient(135deg, #0284c7 0%, #4f46e5 100%)',
            border: 'none',
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '1.5rem',
            boxShadow: '0 8px 24px rgba(2, 132, 199, 0.4)',
            zIndex: 998,
            cursor: 'grab',
            touchAction: 'none', // évite le scroll de page pendant le drag
            userSelect: 'none'
          }}
          aria-label="Assistant IA"
        >
          <i className="bi bi-chat-dots-fill" />
          <span style={{
            position: 'absolute', top: 0, right: 0,
            width: 12, height: 12, borderRadius: '50%',
            background: '#10b981', border: '2px solid #0d1527'
          }} />
        </button>
      )}

      {/* --- CHAT CONTAINER --- */}
      {isOpen && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(13, 21, 39, 0.98)',
          backdropFilter: 'blur(20px)',
          display: 'flex',
          flexDirection: 'column',
          zIndex: 1000,
          animation: 'cbFadeIn 0.3s cubic-bezier(0.22, 1, 0.36, 1)'
        }}>
          {/* Header */}
          <div style={{
            padding: '16px 20px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: '#172133'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{
                width: 40, height: 40, borderRadius: 12,
                background: 'linear-gradient(135deg, #0284c7, #4f46e5)',
                color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '1.2rem'
              }}>
                <i className="bi bi-robot" />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: '#f8fafc' }}>Assistant IA</h3>
                <div style={{ fontSize: '0.72rem', color: '#10b981', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#10b981' }} />
                  Disponible 24h/24
                </div>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              style={{
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                color: '#f8fafc',
                width: 36, height: 36,
                borderRadius: 10,
                cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '1rem'
              }}
            >
              ✕
            </button>
          </div>

          {/* Messages Area */}
          <div style={{
            flex: 1,
            overflowY: 'auto',
            padding: '20px 16px',
            display: 'flex',
            flexDirection: 'column',
            gap: 14
          }}>
            {messages.map((m, idx) => {
              const isMe = m.role === 'user';
              return (
                <div
                  key={idx}
                  style={{
                    alignSelf: isMe ? 'flex-end' : 'flex-start',
                    maxWidth: '82%',
                    background: isMe ? 'linear-gradient(135deg, #0284c7, #4f46e5)' : '#172133',
                    color: '#ffffff',
                    border: isMe ? 'none' : '1px solid rgba(255,255,255,0.06)',
                    borderRadius: isMe ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                    padding: '12px 16px',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                  }}
                >
                  <p style={{ margin: 0, fontSize: '0.88rem', lineHeight: 1.45, whiteSpace: 'pre-line' }}>
                    {renderFormatting(m.content)}
                  </p>
                  <div style={{
                    fontSize: '0.65rem',
                    color: isMe ? 'rgba(255,255,255,0.7)' : '#64748b',
                    textAlign: 'right',
                    marginTop: 6
                  }}>
                    {m.time}
                  </div>
                </div>
              );
            })}
            {loading && (
              <div style={{ alignSelf: 'flex-start', background: '#172133', padding: '12px 20px', borderRadius: 16, border: '1px solid rgba(255,255,255,0.06)' }}>
                <span className="cb-spinner" style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: '#38bdf8', animation: 'cbBounce 1.4s infinite ease-in-out both' }} />
                <span className="cb-spinner" style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: '#38bdf8', animation: 'cbBounce 1.4s infinite ease-in-out both', animationDelay: '0.2s', margin: '0 4px' }} />
                <span className="cb-spinner" style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: '#38bdf8', animation: 'cbBounce 1.4s infinite ease-in-out both', animationDelay: '0.4s' }} />
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Actions Bar */}
          <div style={{
            padding: '10px 16px',
            overflowX: 'auto',
            display: 'flex',
            gap: 8,
            borderTop: '1px solid rgba(255, 255, 255, 0.04)',
            whiteSpace: 'nowrap',
            scrollbarWidth: 'none'
          }}>
            {QUICK_ACTIONS.map(qa => (
              <button
                key={qa.label}
                onClick={(e) => handleSendMessage(e, qa.query)}
                style={{
                  background: '#172133',
                  border: '1px solid rgba(255,255,255,0.06)',
                  color: '#cbd5e1',
                  padding: '8px 14px',
                  borderRadius: 50,
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: 6
                }}
              >
                <span>{qa.icon}</span> {qa.label}
              </button>
            ))}
          </div>

          {/* Input Panel */}
          <form
            onSubmit={handleSendMessage}
            style={{
              padding: '12px 16px calc(12px + env(safe-area-inset-bottom, 0px))',
              background: '#172133',
              borderTop: '1px solid rgba(255, 255, 255, 0.06)',
              display: 'flex',
              gap: 10,
              alignItems: 'center'
            }}
          >
            {/* Bouton Note Vocale */}
            <button
              type="button"
              onClick={toggleListening}
              style={{
                width: 48, height: 48,
                borderRadius: 16,
                background: isListening ? '#ef4444' : '#1e2b40',
                border: '1.5px solid rgba(255, 255, 255, 0.08)',
                color: '#fff',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '1.25rem',
                cursor: 'pointer',
                boxShadow: isListening ? '0 0 12px rgba(239, 68, 68, 0.5)' : 'none',
                transition: 'all 0.25s'
              }}
              title="Dicter ma demande"
            >
              <i className={`bi ${isListening ? 'bi-mic-mute-fill' : 'bi-mic-fill'}`} />
            </button>

            <input
              type="text"
              placeholder={isListening ? "Écoute en cours..." : "Posez votre question..."}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              style={{
                flex: 1,
                padding: '14px 16px',
                background: '#0b1329',
                border: '1.5px solid #1e293b',
                borderRadius: 16,
                color: '#f8fafc',
                fontSize: '0.92rem',
                outline: 'none'
              }}
            />
            <button
              type="submit"
              disabled={loading || !message.trim()}
              style={{
                width: 48, height: 48,
                borderRadius: 16,
                background: 'linear-gradient(135deg, #0284c7, #4f46e5)',
                border: 'none',
                color: '#fff',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '1.2rem',
                cursor: 'pointer',
                opacity: message.trim() ? 1 : 0.6
              }}
            >
              <i className="bi bi-send-fill" />
            </button>
          </form>
        </div>
      )}

      {/* Embedded keyframe styles */}
      <style>{`
        @keyframes cbFadeIn { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes cbBounce { 0%, 80%, 100% { transform: scale(0); } 40% { transform: scale(1.0); } }
      `}</style>
    </>
  );
}