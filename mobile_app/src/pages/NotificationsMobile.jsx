import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import MobileHeader from '../components/MobileHeader';
import MobileBottomNav from '../components/MobileBottomNav';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';

export default function NotificationsMobile() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [notifs, setNotifs] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchNotifications = useCallback(() => {
    if (!user) { setLoading(false); return; }
    setLoading(true);
    api.get('/notifications/')
      .then(res => {
        const data = Array.isArray(res.data) ? res.data : (res.data?.results || []);
        setNotifs(data);
      })
      .catch(err => {
        console.error('Erreur notifications:', err);
        setNotifs([]);
      })
      .finally(() => setLoading(false));
  }, [user]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  // Real-time update via WebSocket
  useEffect(() => {
    const handleWsMessage = (e) => {
      const data = e.detail;
      if (data && (data.type === 'notification' || data.type_notif)) {
        fetchNotifications();
      }
    };
    window.addEventListener('ws_message', handleWsMessage);
    return () => window.removeEventListener('ws_message', handleWsMessage);
  }, [fetchNotifications]);


  // ── Auto-polling (silenceé, toutes les 30s) ───────────────────────────────
  const pollRef = useRef(null);
  useEffect(() => {
    if (!user) return;
    pollRef.current = setInterval(() => {
      api.get('/notifications/').then(res => {
        const data = Array.isArray(res.data) ? res.data : (res.data?.results || []);
        setNotifs(data);
      }).catch(() => {});
    }, 30000);
    return () => clearInterval(pollRef.current);
  }, [user]);

  const unreadCount = notifs.filter(n => !n.is_read && !n.lu && !n.lue).length;

  const markAllRead = async () => {
    try {
      await api.post('/notifications/lire_tout/');
      setNotifs(prev => prev.map(n => ({ ...n, is_read: true, lu: true, lue: true })));
    } catch (err) {
      console.error('Error marking all read:', err);
      // Fallback
      setNotifs(prev => prev.map(n => ({ ...n, is_read: true, lu: true, lue: true })));
    }
  };

  const handleNotifClick = async (notif) => {
    // Marquer comme lu
    try {
      await api.patch(`/notifications/${notif.id}/`, { lue: true });
    } catch { /* silent */ }
    setNotifs(prev => prev.map(n => n.id === notif.id ? { ...n, is_read: true, lu: true, lue: true } : n));

    // Redirection selon le type
    const type = notif.type || notif.type_notif || '';
    if (type.includes('devis') || type.includes('reservation') || type.includes('mission')) {
      navigate('/reservations');
    } else if (type.includes('message') || type.includes('chat')) {
      navigate('/chat');
    } else if (type.includes('avis') || type.includes('evaluation')) {
      navigate('/compte');
    } else if (type.includes('abonnement') || type.includes('paiement')) {
      navigate('/prestataire/abonnement');
    }
  };

  const deleteNotif = async (id, e) => {
    e.stopPropagation();
    try {
      await api.delete(`/notifications/${id}/`);
    } catch { /* silent */ }
    setNotifs(prev => prev.filter(n => n.id !== id));
  };

  // Helper: déduire la couleur et l'icône selon le type
  const getNotifStyle = (notif) => {
    const type = (notif.type || notif.type_notif || '').toLowerCase();
    if (type.includes('devis') || type.includes('reservation')) {
      return { icon: 'bi-file-earmark-check-fill', color: '#10b981', bg: 'rgba(16,185,129,0.12)', label: 'Réservation' };
    } else if (type.includes('mission') || type.includes('demande')) {
      return { icon: 'bi-briefcase-fill', color: '#3b82f6', bg: 'rgba(59,130,246,0.12)', label: 'Intervention' };
    } else if (type.includes('avis') || type.includes('evaluation')) {
      return { icon: 'bi-star-fill', color: '#f59e0b', bg: 'rgba(245,158,11,0.12)', label: 'Avis & Évaluation' };
    } else if (type.includes('paiement') || type.includes('abonnement')) {
      return { icon: 'bi-cash-coin', color: '#f59e0b', bg: 'rgba(245,158,11,0.12)', label: 'Facturation' };
    } else if (type.includes('alerte') || type.includes('securite')) {
      return { icon: 'bi-shield-exclamation', color: '#ef4444', bg: 'rgba(239,68,68,0.12)', label: 'Sécurité' };
    } else if (type.includes('promo') || type.includes('offre')) {
      return { icon: 'bi-gift-fill', color: '#a855f7', bg: 'rgba(168,85,247,0.12)', label: 'Offre Spéciale' };
    } else if (type.includes('message')) {
      return { icon: 'bi-chat-dots-fill', color: '#38bdf8', bg: 'rgba(56,189,248,0.12)', label: 'Message' };
    }
    return { icon: 'bi-bell-fill', color: 'var(--mb-text-sub)', bg: 'rgba(100,116,139,0.12)', label: 'Notification' };
  };


  const formatTime = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const now = new Date();
    const diff = Math.floor((now - date) / 1000);
    if (diff < 60) return 'À l\'instant';
    if (diff < 3600) return `Il y a ${Math.floor(diff / 60)} min`;
    if (diff < 86400) return `Il y a ${Math.floor(diff / 3600)}h`;
    if (diff < 172800) return 'Hier';
    return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  };

  return (
    <>
      <MobileHeader
        title="Notifications"
        showBack={true}
        rightAction={
          unreadCount > 0 ? (
            <button
              onClick={markAllRead}
              style={{
                background: 'none',
                border: 'none',
                color: '#10b981',
                fontWeight: 700,
                fontSize: '0.8rem',
                cursor: 'pointer'
              }}
            >
              Tout lire
            </button>
          ) : null
        }
      />

      <main className="mb-page" style={{ paddingBottom: 90 }}>
        {/* Summary badge */}
        {!loading && unreadCount > 0 && (
          <div style={{
            background: 'linear-gradient(135deg, #064e3b 0%, #042f2e 100%)',
            border: '1px solid rgba(16,185,129,0.3)',
            borderRadius: 16,
            padding: '12px 16px',
            marginBottom: 18,
            display: 'flex',
            alignItems: 'center',
            gap: 12
          }}>
            <div style={{
              width: 36,
              height: 36,
              borderRadius: 12,
              background: '#10b981',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff',
              fontWeight: 800,
              fontSize: '1rem'
            }}>
              {unreadCount}
            </div>
            <div>
              <div style={{ fontWeight: 700, color: 'var(--mb-text-main)', fontSize: '0.92rem' }}>
                {unreadCount} notification{unreadCount > 1 ? 's' : ''} non lue{unreadCount > 1 ? 's' : ''}
              </div>
              <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.77rem' }}>
                Appuyez pour marquer comme lu
              </div>
            </div>
          </div>
        )}

        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[1, 2, 3].map(i => (
              <div key={i} style={{ background: 'var(--mb-card)', borderRadius: 18, height: 80, opacity: 0.5 }} />
            ))}
          </div>
        ) : notifs.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px 20px' }}>
            <div style={{ fontSize: '3rem', marginBottom: 12 }}>🔔</div>
            <div style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.15rem', fontWeight: 700, color: 'var(--mb-text-main)', marginBottom: 8 }}>
              Aucune notification
            </div>
            <div style={{ color: 'var(--mb-text-sub)', fontSize: '0.85rem' }}>
              Vous êtes à jour ! Les nouvelles alertes apparaîtront ici.
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {notifs.map((n) => {
              const style = getNotifStyle(n);
              const isUnread = !n.is_read && !n.lu && !n.lue;
              const titre = n.titre || n.title || style.label || 'Notification';
              const description = n.description || n.message || n.contenu || '';
              const temps = formatTime(n.date_creation || n.created_at || n.date);

              return (
                <div
                  key={n.id}
                  onClick={() => handleNotifClick(n)}
                  style={{
                    background: isUnread ? 'rgba(16,185,129,0.06)' : 'var(--mb-card)',
                    border: `1px solid ${isUnread ? 'rgba(16,185,129,0.2)' : 'rgba(255,255,255,0.06)'}`,
                    borderRadius: 18,
                    padding: '14px 16px',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 14,
                    cursor: 'pointer',
                    position: 'relative',
                    transition: 'all 0.2s'
                  }}
                >
                  {/* Icon */}
                  <div style={{
                    width: 44,
                    height: 44,
                    borderRadius: 14,
                    background: style.bg,
                    color: style.color,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '1.2rem',
                    flexShrink: 0
                  }}>
                    <i className={`bi ${style.icon}`} />
                  </div>

                  {/* Content */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 }}>
                      <div style={{ fontWeight: isUnread ? 800 : 600, fontSize: '0.9rem', color: 'var(--mb-text-main)', flex: 1, marginRight: 8 }}>
                        {titre}
                      </div>
                      {isUnread && (
                        <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#10b981', flexShrink: 0, marginTop: 4 }} />
                      )}
                    </div>
                    {description && (
                      <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.8rem', lineHeight: 1.45, marginBottom: 6 }}>
                        {description.length > 120 ? description.slice(0, 120) + '...' : description}
                      </div>
                    )}
                    {temps && (
                      <div style={{ color: '#475569', fontSize: '0.72rem', fontWeight: 600 }}>{temps}</div>
                    )}
                  </div>

                  {/* Delete button */}
                  <button
                    onClick={(e) => deleteNotif(n.id, e)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#475569',
                      cursor: 'pointer',
                      fontSize: '1rem',
                      padding: 4,
                      flexShrink: 0
                    }}
                  >
                    <i className="bi bi-x" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </main>

      <MobileBottomNav />
    </>
  );
}

