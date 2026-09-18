import React, { useState, useEffect, useRef, useCallback } from 'react';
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

  const handleSendMessage = useCallback(async (e, overrideText) => {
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

    // ── Diagnostic & Budget IA local simulation (ultra réactif et intelligent) ──
    const lowerText = text.toLowerCase();
    let reply = '';
    
    if (lowerText.includes('diagnostiquer') || lowerText.includes('panne') || lowerText.includes('problème')) {
      reply = `🤖 **Diagnostic de Panne Assistant IA**

D'après les symptômes décrits, voici les origines probables du problème :

1. **Plomberie (Fuite d'eau, pression faible, obstruction)** :
   * *Cause fréquente* : Joints toriques usés, calcaire accumulé, ou obstruction physique des conduits.
   * *Conseil* : Fermez le robinet d'arrêt principal avant toute intervention.

2. **Électricité (Court-circuit, prise inactive)** :
   * *Cause fréquente* : Surcharge d'un circuit, disjoncteur défectueux, ou appareil défaillant branché.
   * *Conseil* : Vérifiez votre tableau de répartition principal.

3. **Climatisation / Froid (Ne refroidit plus, bruit bizarre)** :
   * *Cause fréquente* : Encrassement des filtres à air, ou fuite de fluide frigorigène (fréon).
   * *Conseil* : Éteignez l'appareil pour éviter d'endommager le compresseur.

👉 **Que souhaitez-vous faire ?**
* Tapez **"Plombier"** ou **"Électricien"** pour voir nos experts.
* Allez dans **"Services"** pour réserver un artisan vérifié en 2 clics.`;
    } else if (lowerText.includes('estimer') || lowerText.includes('coût') || lowerText.includes('budget') || lowerText.includes('tarif')) {
      reply = `📊 **Estimateur de Budget IA (Grille des tarifs moyens à Lomé)**

Voici les estimations moyennes constatées sur le marché (hors pièces de rechange) :

* 🚰 **Plomberie** (Dépannage fuite, pose robinet) : **5 000 - 15 000 F CFA**
* ⚡ **Électricité** (Court-circuit, changement prise/interrupteur) : **8 000 - 20 000 F CFA**
* ❄️ **Climatisation** (Entretien, nettoyage split, recharge gaz) : **15 000 - 35 000 F CFA**
* 🔨 **Serrurerie / Menuiserie** (Déblocage serrure, réparation meuble) : **7 000 - 18 000 F CFA**
* 🧹 **Ménage / Nettoyage** (Entretien complet d'une maison) : **5 000 - 12 000 F CFA**

*Astuce : Comparez les devis de nos prestataires certifiés sur l'application pour obtenir le meilleur prix !*`;
    }

    if (reply) {
      setTimeout(() => {
        setMessages(prev => [
          ...prev,
          {
            role: 'assistant',
            content: reply,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          }
        ]);
        setLoading(false);
      }, 700);
      return;
    }

    try {
      const response = await api.post('chatbot/', { message: text });
      const backendReply = response.data?.reply || response.data?.message || 'Je n\'ai pas compris votre demande.';
      
      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          content: backendReply,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } catch (error) {
      console.error(error);
      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          content: 'Désolé, je rencontre une erreur de connexion au serveur. Je vous suggère de consulter notre section Services pour réserver un artisan directement.',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } finally {
      setLoading(false);
    }
  }, [message, loading]);

  useEffect(() => {
    const handleOpenWithQuery = (e) => {
      const { query } = e.detail || {};
      setIsOpen(true);
      if (query) {
        setTimeout(() => {
          handleSendMessage(null, query);
        }, 300);
      }
    };
    window.addEventListener('open_chatbot_query', handleOpenWithQuery);
    return () => window.removeEventListener('open_chatbot_query', handleOpenWithQuery);
  }, [handleSendMessage]);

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
            background: '#10b981', border: '2px solid var(--mb-bg)'
          }} />
        </button>
      )}

      {/* --- CHAT CONTAINER --- */}
      {isOpen && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'var(--mb-bg)',
          display: 'flex',
          flexDirection: 'column',
          zIndex: 1000,
          animation: 'cbFadeIn 0.3s cubic-bezier(0.22, 1, 0.36, 1)'
        }}>
          {/* Header Premium */}
          <div style={{
            padding: '14px 20px',
            background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
            borderBottom: '1px solid rgba(56,189,248,0.12)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            boxShadow: '0 4px 20px rgba(0,0,0,0.3)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ position: 'relative' }}>
                <div style={{
                  width: 44, height: 44, borderRadius: 14,
                  background: 'linear-gradient(135deg, #0284c7 0%, #4f46e5 100%)',
                  color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '1.3rem', boxShadow: '0 4px 14px rgba(2,132,199,0.4)'
                }}>
                  <i className="bi bi-robot" />
                </div>
                <span style={{
                  position: 'absolute', bottom: -2, right: -2,
                  width: 12, height: 12, borderRadius: '50%',
                  background: '#10b981', border: '2.5px solid var(--mb-bg)',
                  animation: 'cbPulse 2s infinite'
                }} />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: 'var(--mb-text-main)', fontFamily: 'Outfit, sans-serif' }}>Assistant IA</h3>
                <div style={{ fontSize: '0.68rem', color: '#10b981', display: 'flex', alignItems: 'center', gap: 4, fontWeight: 600 }}>
                  <span style={{ width: 5, height: 5, borderRadius: '50%', background: '#10b981', display: 'inline-block' }} />
                  En ligne — Disponible 24h/24
                </div>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              style={{
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.1)',
                color: '#94a3b8',
                width: 38, height: 38,
                borderRadius: 12,
                cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '1.1rem', transition: 'all 0.2s'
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
            gap: 14,
            background: 'transparent'
          }}>
            {messages.map((m, idx) => {
              const isMe = m.role === 'user';
              return (
                <div
                  key={idx}
                  style={{
                    alignSelf: isMe ? 'flex-end' : 'flex-start',
                    maxWidth: '82%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: isMe ? 'flex-end' : 'flex-start',
                    gap: 4
                  }}
                >
                  {!isMe && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                      <div style={{ width: 20, height: 20, borderRadius: 6, background: 'linear-gradient(135deg, #0284c7, #4f46e5)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.6rem', color: '#fff' }}>
                        <i className="bi bi-robot" />
                      </div>
                      <span style={{ fontSize: '0.62rem', color: '#64748b', fontWeight: 600 }}>Assistant IA</span>
                    </div>
                  )}
                  <div style={{
                    background: isMe
                      ? 'linear-gradient(135deg, #0284c7 0%, #4f46e5 100%)'
                      : 'rgba(23,33,51,0.95)',
                    color: '#ffffff',
                    border: isMe ? 'none' : '1px solid rgba(56,189,248,0.1)',
                    borderRadius: isMe ? '18px 18px 4px 18px' : '4px 18px 18px 18px',
                    padding: '12px 16px',
                    boxShadow: isMe
                      ? '0 4px 16px rgba(2,132,199,0.3)'
                      : '0 2px 8px rgba(0,0,0,0.2)'
                  }}>
                    <p style={{ margin: 0, fontSize: '0.88rem', lineHeight: 1.5, whiteSpace: 'pre-line' }}>
                      {renderFormatting(m.content)}
                    </p>
                  </div>
                  <div style={{
                    fontSize: '0.6rem',
                    color: '#475569',
                    textAlign: isMe ? 'right' : 'left',
                    padding: '0 4px'
                  }}>
                    {m.time}
                  </div>
                </div>
              );
            })}
            {loading && (
              <div style={{ alignSelf: 'flex-start', background: 'var(--mb-card)', padding: '12px 20px', borderRadius: 16, border: '1px solid rgba(255,255,255,0.06)' }}>
                <span className="cb-spinner" style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: '#38bdf8', animation: 'cbBounce 1.4s infinite ease-in-out both' }} />
                <span className="cb-spinner" style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: '#38bdf8', animation: 'cbBounce 1.4s infinite ease-in-out both', animationDelay: '0.2s', margin: '0 4px' }} />
                <span className="cb-spinner" style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: '#38bdf8', animation: 'cbBounce 1.4s infinite ease-in-out both', animationDelay: '0.4s' }} />
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Actions Bar */}
          <div style={{
            padding: '8px 16px',
            overflowX: 'auto',
            display: 'flex',
            gap: 8,
            borderTop: '1px solid rgba(255,255,255,0.04)',
            background: 'rgba(15,23,42,0.8)',
            whiteSpace: 'nowrap',
            scrollbarWidth: 'none'
          }}>
            {QUICK_ACTIONS.map(qa => (
              <button
                key={qa.label}
                onClick={(e) => handleSendMessage(e, qa.query)}
                style={{
                  background: 'rgba(2,132,199,0.08)',
                  border: '1px solid rgba(56,189,248,0.15)',
                  color: '#38bdf8',
                  padding: '7px 14px',
                  borderRadius: 50,
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: 6,
                  flexShrink: 0,
                  transition: 'all 0.15s'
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
              padding: '14px 16px calc(14px + env(safe-area-inset-bottom, 0px))',
              background: 'rgba(10,22,40,0.95)',
              borderTop: '1px solid rgba(56,189,248,0.1)',
              display: 'flex',
              gap: 10,
              alignItems: 'center',
              backdropFilter: 'blur(10px)'
            }}
          >
            {/* Bouton Note Vocale */}
            <button
              type="button"
              onClick={toggleListening}
              style={{
                width: 46, height: 46,
                borderRadius: 14,
                background: isListening
                  ? 'linear-gradient(135deg, #ef4444, #b91c1c)'
                  : 'rgba(30,43,64,0.9)',
                border: `1.5px solid ${isListening ? 'rgba(239,68,68,0.5)' : 'rgba(56,189,248,0.15)'}`,
                color: '#fff',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '1.2rem',
                cursor: 'pointer',
                boxShadow: isListening ? '0 0 14px rgba(239,68,68,0.4)' : 'none',
                transition: 'all 0.25s',
                flexShrink: 0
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
                padding: '13px 16px',
                background: 'rgba(23,33,51,0.9)',
                border: '1.5px solid rgba(56,189,248,0.12)',
                borderRadius: 16,
                color: 'var(--mb-text-main)',
                fontSize: '0.9rem',
                outline: 'none',
                transition: 'border-color 0.2s'
              }}
            />
            <button
              type="submit"
              disabled={loading || !message.trim()}
              style={{
                width: 46, height: 46,
                borderRadius: 14,
                background: message.trim()
                  ? 'linear-gradient(135deg, #0284c7, #4f46e5)'
                  : 'rgba(30,43,64,0.9)',
                border: 'none',
                color: '#fff',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '1.1rem',
                cursor: 'pointer',
                opacity: message.trim() ? 1 : 0.5,
                boxShadow: message.trim() ? '0 4px 14px rgba(2,132,199,0.35)' : 'none',
                transition: 'all 0.2s',
                flexShrink: 0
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
        @keyframes cbPulse { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.6; transform: scale(1.15); } }
      `}</style>
    </>
  );
}
