import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import useChat from '../../hooks/useChat';
import '../../styles/chatpage.css';

const fmtTime = d => d ? new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '';

const fmtDate = d => {
  if (!d) return '';
  const dt = new Date(d);
  const today = new Date();
  if (dt.toDateString() === today.toDateString()) return "Aujourd'hui";
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (dt.toDateString() === yesterday.toDateString()) return 'Hier';
  return dt.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
};

export default function ChatPage() {
  const { id } = useParams();
  const { user } = useAuth();

  const {
    reservation,
    messages,
    loading,
    wsStatus,
    loadError,
    chatUnavailable,
    input,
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
    typingUsers,
    handleInputChange,
  } = useChat(id, user);

  const otherUser = user?.type_compte === 'client'
    ? reservation?.service?.prestataire?.user
    : reservation?.client?.user;
  const otherInit = otherUser?.first_name?.[0] || otherUser?.username?.[0] || '?';

  const groupedMessages = [];
  let lastDate = '';
  messages.forEach((m, i) => {
    const d = fmtDate(m.timestamp);
    if (d !== lastDate) {
      groupedMessages.push({ type: 'date', label: d, key: `d-${i}` });
      lastDate = d;
    }
    groupedMessages.push({ type: 'msg', data: m, key: `m-${i}` });
  });

  if (loading) {
    return (
      <div style={{ minHeight: '80vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, background: 'var(--bg-tertiary)' }}>
        <div style={{ width: 44, height: 44, border: '4px solid var(--border-light)', borderTopColor: 'var(--primary-color)', borderRadius: '50%', animation: 'ch-spin .8s linear infinite' }}></div>
        <p style={{ color: 'var(--text-muted)', fontWeight: 600, fontSize: '0.9rem' }}>Chargement de la messagerie…</p>
      </div>
    );
  }

  return (
    <div className="ch-page-wrapper">
      <div className="ch-page">

        {/* Header */}
        <div className="ch-header">
          <Link to="/mes-reservations" className="ch-back" title="Retour" aria-label="Retour à mes réservations">
            <i className="bi bi-chevron-left" aria-hidden="true"></i>
          </Link>

          <div className="ch-avatar">{otherInit?.toUpperCase()}</div>

          <div className="ch-header-info">
            <div className="ch-header-name">
              {otherUser?.first_name ? `${otherUser.first_name} ${otherUser.last_name || ''}`.trim() : otherUser?.username || 'Utilisateur'}
            </div>
            <div className="ch-header-sub">
              {(() => {
                const activeTypers = Object.entries(typingUsers).filter(([,v]) => v).map(([k]) => k);
                if (activeTypers.length > 0) {
                  return (
                    <span className="ch-typing-header">
                      <span className="ch-typing-dots"><span/><span/><span/></span>
                      {activeTypers[0]} est en train d’écrire…
                    </span>
                  );
                }
                return (
                  <div className="ch-status-pill">
                    <span className={`ch-status-dot ${isConnected ? 'connected' : wsStatus === 'connecting' ? 'connecting' : 'disconnected'}`}></span>
                    {isConnected ? 'En ligne' : wsStatus === 'connecting' ? 'Connexion en cours...' : 'Hors ligne'}
                  </div>
                );
              })()}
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
          {chatUnavailable ? (
            <div className="ch-empty">
              <div className="ch-empty-icon">
                <i className="bi bi-lock-fill" style={{ color: 'var(--text-muted)' }}></i>
              </div>
              <h4>Chat indisponible</h4>
              <p>La discussion est fermée ou en attente d'acceptation de la réservation par le prestataire.</p>
            </div>
          ) : loadError ? (
            <div className="ch-empty">
              <div className="ch-empty-icon">
                <i className="bi bi-exclamation-triangle-fill"></i>
              </div>
              <h4>Erreur de chargement</h4>
              <p>Impossible de récupérer les messages. Vérifiez votre connexion et réessayez.</p>
              <button
                onClick={() => window.location.reload()}
                style={{ marginTop: 12, padding: '8px 18px', borderRadius: 20, border: 'none', background: 'var(--primary-color)', color: 'white', fontWeight: 700, cursor: 'pointer' }}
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
            if (item.type === 'date') {
              return <div key={item.key} className="ch-date-sep">{item.label}</div>;
            }
            const m = item.data;
            return (
              <div key={item.key} className={`ch-msg-row ${m.is_me ? 'me' : 'other'}`}>
                {!m.is_me && (
                  <div className="ch-msg-mini-avatar">{otherInit?.toUpperCase()}</div>
                )}
                <div className={`ch-bubble ${m.is_me ? 'me' : 'other'}`} style={m.status === 'failed' ? { opacity: 0.6, border: '1px solid #f87171' } : undefined}>
                  {m.image_url && (
                    <div style={{ marginBottom: m.message ? 8 : 0, borderRadius: 12, overflow: 'hidden', maxWidth: '240px' }}>
                      <img
                        src={m.image_url}
                        alt="Attachment"
                        style={{ width: '100%', maxHeight: '200px', objectFit: 'cover', cursor: 'pointer' }}
                        onClick={() => window.open(m.image_url, '_blank')}
                      />
                    </div>
                  )}
                  {m.audio_url && (
                    <div style={{ marginBottom: m.message && m.message !== '🎙️ Note vocale' ? 8 : 0, marginTop: 4 }}>
                      <audio controls src={m.audio_url} style={{ height: 34, outline: 'none', borderRadius: 8, maxWidth: '220px' }} />
                    </div>
                  )}
                  {m.message && m.message !== '🎙️ Note vocale' && <span>{m.message}</span>}
                  {m.message === '🎙️ Note vocale' && !m.audio_url && <span style={{ opacity: 0.8, fontStyle: 'italic' }}>🎙️ Note vocale</span>}
                  <span className="ch-bubble-time">
                    {fmtTime(m.timestamp)}
                    {m.is_me && m.status === 'pending' && <i className="bi bi-clock" style={{ marginLeft: 6 }} title="Envoi en cours…"></i>}
                    {m.is_me && m.status === 'failed' && <i className="bi bi-exclamation-circle-fill" style={{ marginLeft: 6, color: '#f87171' }} title={m.error || "Échec de l'envoi"}></i>}
                    {m.is_me && m.status === 'sent_no_broadcast' && <i className="bi bi-cloud-check" style={{ marginLeft: 6 }} title="Enregistré, diffusion en direct retardée"></i>}
                    {m.is_me && m.status === 'offline_queued' && <i className="bi bi-cloud-arrow-up" style={{ marginLeft: 6, color: '#f59e0b' }} title="En attente de connexion…"></i>}
                    {/* Accusé de lecture : double coche */}
                    {m.is_me && (m.status === 'sent' || !m.status) && (
                      m.lu
                        ? <i className="bi bi-check2-all" style={{ marginLeft: 6, color: '#60a5fa' }} title="Lu"></i>
                        : <i className="bi bi-check2" style={{ marginLeft: 6, opacity: 0.6 }} title="Envoyé"></i>
                    )}
                  </span>
                </div>
              </div>
            );
          })}
          {/* Indicateur de frappe */}
          {Object.entries(typingUsers).some(([,v]) => v) && (
            <div className="ch-typing-row">
              <div className="ch-msg-mini-avatar">{otherInit?.toUpperCase()}</div>
              <div className="ch-bubble other ch-typing-bubble">
                <span className="ch-typing-dots"><span/><span/><span/></span>
              </div>
            </div>
          )}
          <div ref={endRef}></div>
        </div>

        {/* Input */}
        <div className="ch-input-area">
          {audioBlob && (
            <div className="ch-audio-preview">
              <i className="bi bi-soundwave" style={{ color: '#16a34a', fontSize: '1.1rem' }}></i>
              <audio controls src={URL.createObjectURL(audioBlob)} style={{ height: 36, flex: 1, outline: 'none' }} />
              <button
                onClick={() => sendAudio(audioBlob)}
                disabled={isSending}
                style={{ padding: '6px 14px', borderRadius: 10, border: 'none', background: '#16a34a', color: 'white', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5 }}
              >
                <i className="bi bi-send-fill"></i> Envoyer
              </button>
              <button
                onClick={() => setAudioBlob(null)}
                style={{ padding: '6px 10px', borderRadius: 10, border: '1.5px solid var(--border-light)', background: 'transparent', color: 'var(--text-muted)', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>
          )}
          {imagePreview && (
            <div style={{ position: 'relative', display: 'inline-block', marginBottom: 12, padding: 4, background: 'var(--bg-primary)', borderRadius: 12 }}>
              <img src={imagePreview} alt="Preview" style={{ height: 80, borderRadius: 8, objectFit: 'cover' }} />
              <button
                onClick={() => { setSelectedImage(null); setImagePreview(null); }}
                style={{ position: 'absolute', top: -6, right: -6, background: '#ef4444', color: 'white', border: 'none', borderRadius: '50%', width: 22, height: 22, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: 'bold' }}
              >
                ✕
              </button>
            </div>
          )}
          <div className="ch-input-row">
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={isChatClosed}
              style={{ background: 'var(--bg-primary)', border: '1.5px solid var(--border-light)', borderRadius: 16, width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text-muted)', fontSize: '1.2rem', transition: 'all 0.2s', flexShrink: 0 }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--border-light)'}
              onMouseLeave={e => e.currentTarget.style.background = 'var(--bg-primary)'}
              title="Envoyer une image"
            >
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
                    : isConnected
                    ? 'Écrivez votre message…'
                    : 'Connexion...'
                }
                aria-label="Écrivez votre message"
                value={input}
                onChange={e => handleInputChange(e.target.value)}
                onKeyDown={handleKey}
                disabled={!isConnected || isChatClosed}
                rows={1}
              />
            </div>
            <button
              className="ch-send-btn"
              onClick={sendMessage}
              disabled={(!input.trim() && !selectedImage) || !isConnected || isChatClosed || isSending}
              title="Envoyer"
              aria-label="Envoyer le message"
            >
              {isSending ? (
                <span style={{ width: 18, height: 18, border: '2px solid rgba(255,255,255,.4)', borderTop: '2px solid #fff', borderRadius: '50%', animation: 'ch-spin .7s linear infinite', display: 'inline-block' }} />
              ) : (
                <i className="bi bi-send-fill" aria-hidden="true"></i>
              )}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}