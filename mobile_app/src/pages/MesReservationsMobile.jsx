import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import MobileHeader from '../components/MobileHeader';
import MobileBottomNav from '../components/MobileBottomNav';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import LeafletGPSInterne from '../components/LeafletGPSInterne';

/* ── Statuts de réservation ─────────────────────────────────────────── */
const STATUS_CONFIG = {
  en_attente:          { label: 'En attente',       color: '#f59e0b', bg: 'rgba(245,158,11,0.12)',  icon: 'bi-hourglass-split',    desc: 'En attente de confirmation du prestataire.' },
  en_attente_paiement: { label: 'Paiement requis',  color: '#3b82f6', bg: 'rgba(59,130,246,0.12)',  icon: 'bi-credit-card-fill',   desc: 'En attente de votre paiement Mobile Money.' },
  confirmee:           { label: 'Confirmée',         color: '#38bdf8', bg: 'rgba(56,189,248,0.12)',  icon: 'bi-check-circle-fill',  desc: 'Le prestataire a accepté votre demande.' },
  en_cours:            { label: 'En cours',          color: '#a855f7', bg: 'rgba(168,85,247,0.12)', icon: 'bi-tools',              desc: "L'intervention est en cours." },
  terminee:            { label: 'Terminée',          color: '#10b981', bg: 'rgba(16,185,129,0.12)', icon: 'bi-patch-check-fill',   desc: 'Intervention terminée avec succès.' },
  annulee:             { label: 'Annulée',           color: '#ef4444', bg: 'rgba(239,68,68,0.12)',  icon: 'bi-x-circle-fill',      desc: 'La réservation a été annulée.' },
  refusee:             { label: 'Refusée',           color: '#ef4444', bg: 'rgba(239,68,68,0.12)',  icon: 'bi-slash-circle-fill',  desc: 'Le prestataire n\'est pas disponible.' },
  en_litige:           { label: 'En litige',         color: '#b45309', bg: 'rgba(180,83,9,0.12)',   icon: 'bi-exclamation-triangle-fill', desc: 'Litige déclaré. En attente de l\'administrateur.' },
};

/* ── Ordre des étapes pour la barre de progression ──────────────────── */
const STEPS = ['en_attente', 'en_attente_paiement', 'confirmee', 'en_cours', 'terminee'];

/* ── Tabs ────────────────────────────────────────────────────────────── */
const TABS = [
  { id: 'TOUT',                label: 'Toutes' },
  { id: 'en_attente',          label: 'En attente' },
  { id: 'en_attente_paiement', label: 'À payer' },
  { id: 'confirmee',           label: 'Confirmées' },
  { id: 'terminee',            label: 'Terminées' },
  { id: 'annulee',             label: 'Annulées' },
  { id: 'en_litige',           label: 'Litiges' },
];

/* ── Helpers ─────────────────────────────────────────────────────────── */
const fmtDate = d => d ? new Date(d).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : null;
const isCash = mp => {
  if (!mp) return false;
  const s = String(mp).toLowerCase();
  return s === 'cash' || s.includes('espece') || s.includes('espèces') || s.includes('especes') || s.includes('espèce');
};

const getMediaUrl = (url) => {
  if (!url) return '';
  if (typeof url !== 'string') return '';
  if (url.startsWith('http')) {
    if (url.includes('/api/media/')) {
      return url.replace('/api/media/', '/media/');
    }
    return url;
  }
  let base = api.defaults.baseURL || 'https://apk-back.onrender.com/api/';
  let cleanBase = base.endsWith('/') ? base.slice(0, -1) : base;
  if (cleanBase.endsWith('/api')) {
    cleanBase = cleanBase.slice(0, -4);
  }
  const cleanUrl = url.startsWith('/') ? url : '/' + url;
  return cleanBase + cleanUrl;
};

/* ── Barre de progression ────────────────────────────────────────────── */
function ProgressBar({ statut }) {
  const isNeg = ['annulee', 'refusee'].includes(statut);
  const cur   = STEPS.indexOf(statut);
  return (
    <div style={{ marginTop: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        {STEPS.map((s, i) => {
          const done   = !isNeg && (i <= cur);
          const active = !isNeg && i === cur;
          return (
            <React.Fragment key={s}>
              <div style={{
                width: active ? 18 : 12, height: 12, borderRadius: 6,
                background: done ? (active ? '#10b981' : '#38bdf8') : 'rgba(255,255,255,0.08)',
                transition: 'all 0.3s',
                flexShrink: 0,
              }} />
              {i < STEPS.length - 1 && (
                <div style={{ flex: 1, height: 2, background: done && i < cur ? '#38bdf8' : 'rgba(255,255,255,0.08)', borderRadius: 1, transition: 'all 0.3s' }} />
              )}
            </React.Fragment>
          );
        })}
      </div>
      {isNeg && (
        <div style={{ color: '#ef4444', fontSize: '0.7rem', marginTop: 4, fontWeight: 700 }}>
          <i className={`bi ${STATUS_CONFIG[statut]?.icon}`} style={{ marginRight: 4 }} />
          {STATUS_CONFIG[statut]?.label}
        </div>
      )}
    </div>
  );
}

/* ── Composant Principal ─────────────────────────────────────────────── */
export default function MesReservationsMobile() {
  const navigate       = useNavigate();
  const { user, authChecked } = useAuth();
  const [activeTab,    setActiveTab]    = useState('TOUT');
  const [reservations, setReservations] = useState(() => {
    const cached = localStorage.getItem('sm_cached_reservations');
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch (e) {}
    }
    return [];
  });
  const [loading,      setLoading]      = useState(() => !localStorage.getItem('sm_cached_reservations'));
  const [selected,     setSelected]     = useState(null);
  const [actionLoading, setActionLoading] = useState(null); // id de l'action en cours ex: 'cancel-5', 'complete-5'
  const [popup, setPopup]               = useState({ show: false, type: 'info', title: '', message: '', callback: null });
  const [gpsReservation, setGpsReservation] = useState(null);
  const [lightboxMedia, setLightboxMedia] = useState(null); // { url, type: 'image' | 'video' }
  const [error, setError] = useState(null);

  /* Payment modal */
  const [payModal,      setPayModal]      = useState(null);
  const [payPhone,      setPayPhone]      = useState('');
  const [payMethode,    setPayMethode]    = useState('tmoney');
  const [paySubmitting, setPaySubmitting] = useState(false);
  const [payError,      setPayError]      = useState('');

  /* Litige modal */
  const [litigeModal, setLitigeModal] = useState(null);
  const [litigeMotif, setLitigeMotif] = useState('');
  const [litigeDesc, setLitigeDesc] = useState('');
  const [litigeSubmitting, setLitigeSubmitting] = useState(false);
  const [litigeError, setLitigeError] = useState('');

  const handleDeclarerLitige = async () => {
    if (!litigeMotif) { setLitigeError('Le motif est obligatoire.'); return; }
    setLitigeSubmitting(true); setLitigeError('');
    try {
      await api.post(`/reservations/${litigeModal.id}/declarer-litige/`, {
        motif: litigeMotif,
        description: litigeDesc
      });
      const updatedList = reservations.map(r => r.id === litigeModal.id ? { ...r, statut: 'en_litige' } : r);
      setReservations(updatedList);
      localStorage.setItem('sm_cached_reservations', JSON.stringify(updatedList));
      setLitigeModal(null);
      setLitigeMotif('');
      setLitigeDesc('');
      showPopup('Litige déclaré', 'Le litige a bien été enregistré. Les fonds sont bloqués en séquestre.', 'success');
      setSelected(null);
    } catch (e) {
      setLitigeError(e.response?.data?.error || 'Erreur lors de la déclaration du litige.');
    } finally {
      setLitigeSubmitting(false);
    }
  };

  /* ── Fetch ──────────────────────────────────────────────────────────── */
  const fetchReservations = useCallback(() => {
    if (!user) return;
    if (reservations.length === 0) {
      setLoading(true);
    }
    setError(null);
    const url = user.type_compte === 'prestataire' ? '/reservations/?role=prestataire' : '/reservations/';
    api.get(url)
      .then(res => {
        const data = Array.isArray(res.data) ? res.data : (res.data?.results || []);
        setReservations(data);
        localStorage.setItem('sm_cached_reservations', JSON.stringify(data));
      })
      .catch(err => {
        console.error(err);
        setError("Erreur de connexion. Impossible de charger vos données.");
      })
      .finally(() => setLoading(false));
  }, [user, reservations.length]);

  useEffect(() => { fetchReservations(); }, [fetchReservations]);

  // ── Reset data when role changes to avoid cross-role data leakage ───────────
  useEffect(() => {
    const handleRoleSwitch = () => {
      setReservations([]);
      setSelected(null);
    };
    window.addEventListener('role_switched', handleRoleSwitch);
    return () => window.removeEventListener('role_switched', handleRoleSwitch);
  }, []);

  // ── Auto-polling (silent refresh every 30s) ──────────────────────────────
  useEffect(() => {
    if (!user) return;
    const interval = setInterval(() => {
      const url = user.type_compte === 'prestataire' ? '/reservations/?role=prestataire' : '/reservations/';
      api.get(url).then(res => {
        const data = Array.isArray(res.data) ? res.data : (res.data?.results || []);
        setReservations(data);
        localStorage.setItem('sm_cached_reservations', JSON.stringify(data));
      }).catch(() => {});
    }, 30000);
    return () => clearInterval(interval);
  }, [user]);

  // ── Real-time updates via WebSocket event listener ────────────────────────
  useEffect(() => {
    const handleWsMessage = (e) => {
      const data = e.detail;
      if (data.type === 'reservation_status_update' && data.reservation_id) {
        // Fetch only the updated reservation instead of the full list
        api.get(`/reservations/${data.reservation_id}/`).then(updated => {
          setReservations(prev => prev.map(r =>
            String(r.id) === String(data.reservation_id) ? updated.data : r
          ));
          if (selected && String(selected.id) === String(data.reservation_id)) {
            setSelected(updated.data);
          }
        }).catch(() => {
          // Fallback: refetch all if single fetch fails
          const url = user?.type_compte === 'prestataire' ? '/reservations/?role=prestataire' : '/reservations/';
          api.get(url).then(res => {
            const list = Array.isArray(res.data) ? res.data : (res.data?.results || []);
            setReservations(list);
            localStorage.setItem('sm_cached_reservations', JSON.stringify(list));
          }).catch(() => {});
        });
      } else if (data.type === 'notification' || data.notif_type?.includes('reservation')) {
        // Refetch full list immediately for new bookings
        const url = user?.type_compte === 'prestataire' ? '/reservations/?role=prestataire' : '/reservations/';
        api.get(url).then(res => {
          const list = Array.isArray(res.data) ? res.data : (res.data?.results || []);
          setReservations(list);
          localStorage.setItem('sm_cached_reservations', JSON.stringify(list));
        }).catch(() => {});
      }
    };

    window.addEventListener('ws_message', handleWsMessage);
    return () => window.removeEventListener('ws_message', handleWsMessage);
  }, [selected, user]);


  /* ── Popup helper (auto-dismiss après 3s si pas de callback) ───────── */
  const showPopup = useCallback((title, message, type = 'info', callback = null) => {
    setPopup({ show: true, title, message, type, callback });
    if (!callback) {
      setTimeout(() => setPopup(p => p.title === title ? { ...p, show: false } : p), 3000);
    }
  }, []);

  /* ── Filter ─────────────────────────────────────────────────────────── */
  const filtered = reservations.filter(r =>
    activeTab === 'TOUT' ? true : r.statut === activeTab
  );

  /* ── Actions ────────────────────────────────────────────────────────── */
  const handleCancel = async (id) => {
    setActionLoading('cancel-' + id);
    try {
      await api.patch(`/reservations/${id}/`, { statut: 'annulee' });
      setReservations(prev => prev.map(r => r.id === id ? { ...r, statut: 'annulee' } : r));
      if (selected?.id === id) setSelected(prev => prev ? { ...prev, statut: 'annulee' } : null);
      showPopup('Annulation', 'La réservation a été annulée.', 'info');
    } catch {
      showPopup('Erreur', 'Impossible d\'annuler cette réservation.', 'warning');
    } finally { setActionLoading(null); }
  };

  const handleConfirmer = async (id) => {
    setActionLoading('confirm-' + id);
    try {
      await api.patch(`/reservations/${id}/`, { statut: 'en_attente_paiement' });
      setReservations(prev => prev.map(r => r.id === id ? { ...r, statut: 'en_attente_paiement' } : r));
      if (selected?.id === id) setSelected(prev => prev ? { ...prev, statut: 'en_attente_paiement' } : null);
      showPopup('Confirmation', 'Demande de réservation confirmée. En attente du paiement.', 'success');
    } catch {
      showPopup('Erreur', 'Impossible de confirmer cette réservation.', 'warning');
    } finally { setActionLoading(null); }
  };

  const handleRefuser = async (id) => {
    setActionLoading('refuse-' + id);
    try {
      await api.patch(`/reservations/${id}/`, { statut: 'refusee' });
      setReservations(prev => prev.map(r => r.id === id ? { ...r, statut: 'refusee' } : r));
      if (selected?.id === id) setSelected(prev => prev ? { ...prev, statut: 'refusee' } : null);
      showPopup('Refus', 'La réservation a été refusée.', 'info');
    } catch {
      showPopup('Erreur', 'Impossible de refuser cette réservation.', 'warning');
    } finally { setActionLoading(null); }
  };

  const handleComplete = async (id) => {
    setActionLoading('complete-' + id);
    try {
      await api.patch(`/reservations/${id}/`, { statut: 'terminee' });
      setReservations(prev => prev.map(r => r.id === id ? { ...r, statut: 'terminee' } : r));
      if (selected?.id === id) setSelected(prev => prev ? { ...prev, statut: 'terminee' } : null);
      showPopup('Succès', 'Prestation marquée comme terminée. Merci pour votre confiance !', 'success');
    } catch (e) {
      showPopup('Erreur', e.response?.data?.error || 'Impossible de marquer comme terminée.', 'warning');
    } finally { setActionLoading(null); }
  };

  const handleRate = (id) => navigate(`/evaluer?reservation=${id}`);

  const handleStartMission = async (id) => {
    setActionLoading('start-' + id);
    try {
      await api.patch(`/reservations/${id}/`, { statut: 'en_cours' });
      setReservations(prev => prev.map(r => r.id === id ? { ...r, statut: 'en_cours' } : r));
      if (selected?.id === id) setSelected(prev => prev ? { ...prev, statut: 'en_cours' } : null);
      showPopup('Succès', 'Mission démarrée avec succès !', 'success');
    } catch {
      showPopup('Erreur', 'Impossible de démarrer la mission.', 'warning');
    } finally { setActionLoading(null); }
  };

  const handleFixPricePrompt = (item) => {
    const priceStr = prompt("Entrez le montant final de la prestation (FCFA) :");
    if (priceStr === null) return;
    const price = parseFloat(priceStr);
    if (isNaN(price) || price <= 0) {
      alert("Montant invalide.");
      return;
    }
    submitProposal(item.id, price);
  };

  const submitProposal = async (id, price) => {
    setActionLoading('fix-' + id);
    try {
      await api.post(`/reservations/${id}/fixer-prix/`, { montant: price });
      setReservations(prev => prev.map(r => r.id === id ? { ...r, montant: price, prix_fixe: true, statut: 'en_attente_paiement' } : r));
      if (selected?.id === id) setSelected(prev => prev ? { ...prev, montant: price, prix_fixe: true, statut: 'en_attente_paiement' } : null);
      showPopup('Succès', 'Le prix a été fixé avec succès !', 'success');
    } catch {
      showPopup('Erreur', 'Impossible de fixer le prix.', 'warning');
    } finally { setActionLoading(null); }
  };

  const handlePay = async () => {
    if (!payPhone) { setPayError('Entrez votre numéro.'); return; }
    setPaySubmitting(true); setPayError('');
    try {
      await api.post('/paiement/initier/', {
        reservation_id: payModal.id,
        phone_number: payPhone,
        network: payMethode,
        montant: payModal.montant
      });
      setReservations(prev => prev.map(r => r.id === payModal.id ? { ...r, statut: 'confirmee' } : r));
      setPayModal(null);
      showPopup('Paiement confirmé', 'Votre paiement a été confirmé.', 'success');
      setSelected(null);
    } catch(e) { setPayError(e.response?.data?.error || 'Erreur de paiement.'); }
    finally { setPaySubmitting(false); }
  };

  /* ── État non connecté ──────────────────────────────────────────────── */
  if (!authChecked) {
    return (
      <div style={{
        minHeight: '100vh',
        background: 'var(--mb-bg, #0b1329)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 16
      }}>
        <div style={{
          width: 44,
          height: 44,
          borderRadius: '50%',
          border: '3.5px solid rgba(16, 185, 129, 0.1)',
          borderTopColor: '#10b981',
          animation: 'spin 1s linear infinite'
        }} />
        <span style={{ color: '#64748b', fontSize: '0.9rem', fontWeight: 600, fontFamily: 'Outfit, sans-serif' }}>
          Vérification de la session...
        </span>
        <style>{`
          @keyframes spin { to { transform: rotate(360deg); } }
        `}</style>
      </div>
    );
  }
  if (!user) return (
    <>
      <MobileHeader title="Mes Réservations" />
      <main className="mb-page animate-fadeIn" style={{ justifyContent: 'center', alignItems: 'center', textAlign: 'center', padding: '60px 20px' }}>
        <div style={{ fontSize: '3.5rem', marginBottom: 16 }}>🔒</div>
        <h3 style={{ fontFamily: 'Outfit', color: 'var(--mb-text-main)', marginBottom: 8 }}>Connexion requise</h3>
        <p style={{ color: 'var(--mb-text-sub)', fontSize: '0.88rem', marginBottom: 20 }}>Vous devez être connecté pour accéder à vos réservations.</p>
        <button onClick={() => navigate('/login')} className="mb-btn mb-btn-primary" style={{ display: 'inline-flex', maxWidth: 200, alignSelf: 'center' }}>Se connecter</button>
      </main>
      <MobileBottomNav />
    </>
  );

  const ActionButtons = ({ item, compact = false }) => {
    const isClient = user?.type_compte === 'client';
    const btnStyle = compact
      ? { padding: '8px 12px', fontSize: '0.75rem', borderRadius: 10, flex: '1 0 auto' }
      : { flex: '1 1 calc(50% - 5px)', borderRadius: 14 };

    const canCancel = isClient 
      ? ['en_attente', 'en_attente_paiement', 'confirmee'].includes(item.statut)
      : ['en_attente_paiement', 'confirmee', 'en_cours'].includes(item.statut);

    return (
      <>
        {/* Message — visible dès confirmation, caché si terminé */}
        {(item.confirmation || ['en_attente_paiement','confirmee','en_cours'].includes(item.statut)) && item.statut !== 'terminee' && (
          <button onClick={(e) => { e?.stopPropagation(); navigate(`/chat?reservation=${item.id}`); }}
            className="mb-btn mb-btn-secondary" style={btnStyle}>
            <i className="bi bi-chat-dots-fill" style={{ color: '#38bdf8' }} /> Message
          </button>
        )}

        {/* S'y rendre — si le client se déplace chez le prestataire */}
        {isClient && item.client_se_deplace && !['terminee', 'annulee', 'refusee'].includes(item.statut) && (
          <button
            onClick={(e) => {
              e?.stopPropagation();
              const lat = item.prestataire_latitude || 6.125580;
              const lon = item.prestataire_longitude || 1.232456;
              const tel = item.prestataire?.user?.telephone || item.service?.prestataire?.user?.telephone || '';
              setGpsReservation({
                latitude: lat,
                longitude: lon,
                nom: `Atelier : ${item.nom_atelier || item.prestataire?.nom_atelier || 'Prestataire'}`,
                adresse: item.prestataire_adresse || 'Adresse de l\'atelier',
                telephone: tel
              });
            }}
            className="mb-btn"
            style={{ ...btnStyle, background: 'linear-gradient(135deg,#0284c7,#0369a1)', color: '#fff', border: 'none' }}
          >
            <i className="bi bi-compass-fill" /> S'y rendre
          </button>
        )}

        {/* S'y rendre — si le prestataire se déplace chez le client qui a partagé sa position */}
        {!isClient && !item.client_se_deplace && item.latitude && item.longitude && !['terminee', 'annulee', 'refusee'].includes(item.statut) && (
          <button
            onClick={(e) => {
              e?.stopPropagation();
              const lat = item.latitude;
              const lon = item.longitude;
              const tel = item.client?.user?.telephone || item.client?.telephone || '';
              setGpsReservation({
                latitude: lat,
                longitude: lon,
                nom: `Client : ${item.client?.first_name || ''} ${item.client?.last_name || ''}`.trim() || 'Client',
                adresse: item.lieu || 'Adresse du client',
                telephone: tel
              });
            }}
            className="mb-btn"
            style={{ ...btnStyle, background: 'linear-gradient(135deg,#0284c7,#0369a1)', color: '#fff', border: 'none' }}
          >
            <i className="bi bi-compass-fill" /> S'y rendre (GPS)
          </button>
        )}

        {/* Payer — seulement Mobile Money & prix_fixe === true (côté client) */}
        {isClient && item.statut === 'en_attente_paiement' && !isCash(item.moyen_paiement) && item.prix_fixe && (
          <button onClick={(e) => { e?.stopPropagation(); setPayModal(item); setPayPhone(''); setPayError(''); }}
            className="mb-btn" style={{ ...btnStyle, background: 'linear-gradient(135deg,#0c2340,#0284c7)', color: '#fff', border: 'none' }}>
            <i className="bi bi-credit-card-fill" /> Payer
          </button>
        )}

        {/* Pour le prestataire : Confirmer / Refuser si en_attente */}
        {!isClient && item.statut === 'en_attente' && (
          <>
            <button
              onClick={(e) => { e?.stopPropagation(); handleConfirmer(item.id); }}
              disabled={actionLoading === `confirm-${item.id}`}
              className="mb-btn mb-btn-primary"
              style={{ ...btnStyle, background: 'linear-gradient(135deg, #10b981, #059669)', opacity: actionLoading === `confirm-${item.id}` ? 0.7 : 1 }}
            >
              {actionLoading === `confirm-${item.id}` ? 'Confirmation...' : 'Confirmer'}
            </button>
            <button
              onClick={(e) => { e?.stopPropagation(); handleRefuser(item.id); }}
              disabled={actionLoading === `refuse-${item.id}`}
              className="mb-btn"
              style={{ ...btnStyle, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)', color: '#ef4444', opacity: actionLoading === `refuse-${item.id}` ? 0.7 : 1 }}
            >
              {actionLoading === `refuse-${item.id}` ? 'Refus...' : 'Refuser'}
            </button>
          </>
        )}

        {/* Annuler — seulement selon canCancel */}
        {canCancel && (
          <button
            onClick={(e) => { e?.stopPropagation(); showPopup('Annuler', 'Confirmer l\'annulation ?', 'warning', () => handleCancel(item.id)); }}
            disabled={actionLoading === `cancel-${item.id}`}
            style={{ ...btnStyle, padding: compact ? '8px 12px' : 14, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)', color: '#ef4444', fontWeight: 700, cursor: actionLoading === `cancel-${item.id}` ? 'not-allowed' : 'pointer', opacity: actionLoading === `cancel-${item.id}` ? 0.7 : 1 }}>
            {actionLoading === `cancel-${item.id}`
              ? <><span style={{ display: 'inline-block', width: 14, height: 14, border: '2px solid rgba(239,68,68,0.3)', borderTop: '2px solid #ef4444', borderRadius: '50%', animation: 'spin 0.8s linear infinite', marginRight: 6 }} />Annulation...</>
              : <><i className="bi bi-x-circle" /> Annuler</>}
          </button>
        )}

        {/* Démarrer la mission — pour le prestataire si confirmée */}
        {!isClient && item.statut === 'confirmee' && (
          <button
            onClick={(e) => { e?.stopPropagation(); handleStartMission(item.id); }}
            disabled={actionLoading === `start-${item.id}`}
            className="mb-btn"
            style={{ ...btnStyle, background: '#a855f7', color: '#fff', border: 'none' }}
          >
            {actionLoading === `start-${item.id}` ? 'Démarrage...' : 'Commencer la mission'}
          </button>
        )}

        {/* Fixer le prix — pour le prestataire si prix non fixé */}
        {!isClient && item.statut === 'en_attente_paiement' && !item.prix_fixe && (
          <button
            onClick={(e) => { e?.stopPropagation(); handleFixPricePrompt(item); }}
            disabled={actionLoading === `fix-${item.id}`}
            className="mb-btn mb-btn-primary"
            style={{ ...btnStyle, background: '#10b981', border: 'none' }}
          >
            {actionLoading === `fix-${item.id}` ? 'Envoi...' : 'Fixer le prix'}
          </button>
        )}

        {/* Terminer / Intervenu — pour le client, ou pour le prestataire si paiement en espèces et prix fixé */}
        {(isClient ? ['confirmee', 'en_cours'].includes(item.statut) : (isCash(item.moyen_paiement) && (item.prix_fixe || item.montant > 0) && ['en_attente_paiement', 'confirmee', 'en_cours'].includes(item.statut))) && (
          <button
            onClick={(e) => {
              e?.stopPropagation();
              const term = item.client_se_deplace ? 'Intervenu' : 'Terminé';
              const msg = isClient 
                ? `Confirmer que l'intervention est ${term.toLowerCase()} ? Les fonds seront libérés au prestataire.`
                : "Confirmer que l'intervention est terminée ? La commission de la plateforme sera déduite de votre solde.";
              showPopup(term, msg, 'info', () => handleComplete(item.id));
            }}
            disabled={actionLoading === `complete-${item.id}`}
            className="mb-btn mb-btn-primary"
            style={{ ...btnStyle, background: 'linear-gradient(135deg, #10b981, #059669)', opacity: actionLoading === `complete-${item.id}` ? 0.7 : 1 }}>
            {actionLoading === `complete-${item.id}`
              ? <><span style={{ display: 'inline-block', width: 14, height: 14, border: '2px solid rgba(255,255,255,0.3)', borderTop: '2px solid #fff', borderRadius: '50%', animation: 'spin 0.8s linear infinite', marginRight: 6 }} />Traitement...</>
              : <><i className="bi bi-flag-fill" /> {item.client_se_deplace ? 'Intervenu' : 'Terminer'}</>}
          </button>
        )}

        {/* Déclarer Litige — UNIQUEMENT pour le client */}
        {isClient && ['confirmee', 'en_cours'].includes(item.statut) && (
          <button onClick={(e) => { e?.stopPropagation(); setLitigeModal(item); setLitigeMotif(''); setLitigeDesc(''); setLitigeError(''); }}
            style={{ ...btnStyle, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', color: '#fca5a5', fontWeight: 700, cursor: 'pointer' }}>
            <i className="bi bi-exclamation-triangle-fill" /> Litige
          </button>
        )}

        {/* Évaluer — après la fin du service (côté client) */}
        {isClient && item.statut === 'terminee' && !item.evaluation && (
          <button onClick={(e) => { e?.stopPropagation(); handleRate(item.id); }}
            className="mb-btn mb-btn-primary" style={{ ...btnStyle, background: 'linear-gradient(135deg,#0284c7,#4f46e5)' }}>
            <i className="bi bi-star-fill" /> Évaluer
          </button>
        )}
      </>
    );
  };

  /* ── Rendu principal ────────────────────────────────────────────────── */
  return (
    <>
      <MobileHeader title="Mes Réservations" />
      <main className="mb-page animate-fadeIn" style={{ paddingBottom: 90 }}>

        {/* Header */}
        <div style={{ marginBottom: 16 }}>
          <h1 style={{ fontFamily: 'Outfit', fontSize: '1.4rem', fontWeight: 800, color: 'var(--mb-text-main)', margin: '0 0 4px' }}>
            Suivi des demandes
          </h1>
          <p style={{ color: 'var(--mb-text-muted)', fontSize: '0.85rem', margin: 0 }}>
            {reservations.length > 0
              ? `${reservations.length} réservation${reservations.length > 1 ? 's' : ''} au total`
              : 'Aucune réservation pour l\'instant'}
          </p>
        </div>

        {error && (
          <div style={{
            background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)',
            borderRadius: 16, padding: '14px 18px', color: '#fca5a5', fontSize: '0.88rem',
            marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <i className="bi bi-wifi-off" style={{ color: '#ef4444', fontSize: '1.2rem' }} />
              <span>{error}</span>
            </div>
            <button onClick={fetchReservations} style={{
              background: '#ef4444', color: '#fff', border: 'none', borderRadius: 8,
              padding: '6px 12px', fontSize: '0.78rem', fontWeight: 800, cursor: 'pointer'
            }}>
              Réessayer
            </button>
          </div>
        )}

        {/* Tabs */}
        <div className="mb-chips-row" style={{ marginBottom: 18 }}>
          {TABS.map(t => (
            <div key={t.id} onClick={() => setActiveTab(t.id)} className={`mb-chip ${activeTab === t.id ? 'active' : ''}`}>
              {t.label}
              {t.id !== 'TOUT' && reservations.filter(r => r.statut === t.id).length > 0 && (
                <span style={{
                  background: activeTab === t.id ? 'rgba(255,255,255,0.25)' : 'rgba(16,185,129,0.2)',
                  color: activeTab === t.id ? '#fff' : '#10b981',
                  borderRadius: 50, padding: '0px 6px', fontSize: '0.65rem', fontWeight: 800, marginLeft: 2
                }}>
                  {reservations.filter(r => r.statut === t.id).length}
                </span>
              )}
            </div>
          ))}
        </div>

        {/* Skeleton */}
        {loading && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[1, 2, 3].map(i => <div key={i} style={{ background: 'var(--mb-card)', borderRadius: 18, height: 150, opacity: 0.5 }} />)}
          </div>
        )}

        {/* Empty state */}
        {!loading && filtered.length === 0 && (
          <div style={{ textAlign: 'center', padding: '50px 20px', background: 'var(--mb-card)', borderRadius: 20, border: '1px solid var(--mb-border)' }}>
            <i className="bi bi-inbox" style={{ fontSize: '3rem', color: '#334155' }} />
            <p style={{ color: 'var(--mb-text-muted)', marginTop: 12, fontWeight: 600, margin: '12px 0 4px' }}>
              Aucune réservation {activeTab !== 'TOUT' ? `"${TABS.find(t => t.id === activeTab)?.label}"` : ''}
            </p>
            <p style={{ color: 'var(--mb-text-sub)', fontSize: '0.82rem' }}>
              {activeTab === 'TOUT' ? 'Commencez par trouver un prestataire !' : 'Modifiez le filtre pour voir d\'autres demandes.'}
            </p>
            {activeTab === 'TOUT' && (
              <button onClick={() => navigate('/services')} className="mb-btn mb-btn-primary" style={{ maxWidth: 200, margin: '16px auto 0' }}>
                <i className="bi bi-search" /> Trouver un artisan
              </button>
            )}
          </div>
        )}

        {/* Cartes */}
        {!loading && filtered.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {filtered.map((item, idx) => {
              const svcName = item.service?.nom || item.service_nom || 'Service général';
              const pName   = item.prestataire?.user?.first_name
                ? `${item.prestataire.user.first_name} ${item.prestataire.user.last_name || ''}`.trim()
                : (item.prestataire_nom || item.service?.prestataire?.user?.first_name || 'Artisan certifié');
              const cfg     = STATUS_CONFIG[item.statut] || { label: item.statut, color: 'var(--mb-text-muted)', bg: 'rgba(148,163,184,0.1)', icon: 'bi-circle' };
              const dateStr = fmtDate(item.date_rendezvous || item.date_debut);
              const mp      = item.moyen_paiement;
              const cardPhotos = [item.photo_1_url, item.photo_2_url, item.photo_3_url, item.photo_4_url, item.photo_5_url].map(getMediaUrl).filter(Boolean);
              const cardVideo = getMediaUrl(item.video_url);
              const cardAudio = getMediaUrl(item.audio_url);
              const cardHasMedia = cardPhotos.length > 0 || cardVideo || cardAudio;

              return (
                <div key={item.id} className="mb-card animate-fadeIn" onClick={() => setSelected(item)}
                  style={{ background: 'var(--mb-card)', padding: 18, cursor: 'pointer', animationDelay: `${idx * 0.05}s` }}>

                  {/* Header */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <h3 style={{ fontFamily: 'Outfit', fontSize: '1rem', fontWeight: 800, color: 'var(--mb-text-main)', margin: '0 0 3px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {svcName}
                      </h3>
                      <div style={{ color: '#38bdf8', fontWeight: 700, fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: 5 }}>
                        <i className="bi bi-person-badge" /> {pName}
                      </div>
                    </div>
                    <span style={{ background: cfg.bg, color: cfg.color, padding: '4px 10px', borderRadius: 10, fontSize: '0.72rem', fontWeight: 800, flexShrink: 0, marginLeft: 8, display: 'flex', alignItems: 'center', gap: 5 }}>
                      <i className={`bi ${cfg.icon}`} style={{ fontSize: '0.7rem' }} /> {cfg.label}
                    </span>
                  </div>

                  {/* Détails */}
                  <div style={{ background: 'var(--mb-input-bg)', borderRadius: 12, padding: '10px 14px', marginBottom: 10, fontSize: '0.8rem', color: 'var(--mb-text-main)', display: 'flex', flexDirection: 'column', gap: 5, border: '1px solid var(--mb-border)' }}>
                    {dateStr && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <i className="bi bi-calendar-event" style={{ color: '#38bdf8' }} /> {dateStr}
                      </div>
                    )}
                    {(item.lieu || item.adresse) && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <i className="bi bi-geo-alt" style={{ color: '#38bdf8' }} /> {item.lieu || item.adresse}
                      </div>
                    )}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'space-between' }}>
                      {item.montant > 0 && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#10b981', fontWeight: 800 }}>
                          <i className="bi bi-cash-stack" />
                          {Number(item.montant).toLocaleString('fr-FR')} FCFA
                        </div>
                      )}
                      {mp && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--mb-text-muted)', fontSize: '0.75rem' }}>
                          <i className={`bi ${isCash(mp) ? 'bi-cash' : 'bi-phone'}`} />
                          {isCash(mp) ? 'Espèces' : mp}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Médias attachés — aperçu dans la carte */}
                  {cardHasMedia && (
                    <div style={{ marginTop: 10 }}>
                      <div style={{ color: 'var(--mb-text-sub)', fontSize: '0.68rem', fontWeight: 700, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 5 }}>
                        <i className="bi bi-paperclip" style={{ color: '#38bdf8' }} /> Pièces jointes
                        {cardPhotos.length > 0 && <span style={{ color: '#a855f7', fontSize: '0.65rem' }}>{cardPhotos.length} photo{cardPhotos.length > 1 ? 's' : ''}</span>}
                        {cardVideo && <span style={{ color: '#f59e0b', fontSize: '0.65rem' }}><i className="bi bi-camera-video-fill" /> vidéo</span>}
                        {cardAudio && <span style={{ color: '#10b981', fontSize: '0.65rem' }}><i className="bi bi-mic-fill" /> vocal</span>}
                      </div>
                      {(cardPhotos.length > 0 || cardVideo || cardAudio) && (
                        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                          {cardPhotos.slice(0, 3).map((url, pi) => (
                            <div key={pi}
                              onClick={e => { e.stopPropagation(); setLightboxMedia({ url, type: 'image' }); }}
                              style={{ display: 'block', width: 48, height: 48, borderRadius: 8, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.1)', flexShrink: 0, cursor: 'pointer' }}>
                              <img src={url} alt={`photo ${pi+1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            </div>
                          ))}
                          {cardPhotos.length > 3 && (
                            <div style={{ width: 48, height: 48, borderRadius: 8, background: 'rgba(168,85,247,0.15)', border: '1px solid rgba(168,85,247,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#a855f7', fontSize: '0.72rem', fontWeight: 800, flexShrink: 0 }}>
                              +{cardPhotos.length - 3}
                            </div>
                          )}
                          {cardVideo && (
                            <div onClick={e => { e.stopPropagation(); setLightboxMedia({ url: cardVideo, type: 'video' }); }}
                              style={{ display: 'flex', width: 48, height: 48, borderRadius: 8, background: 'rgba(245,158,11,0.15)', border: '1px solid rgba(245,158,11,0.3)', alignItems: 'center', justifyContent: 'center', color: '#f59e0b', fontSize: '1.2rem', cursor: 'pointer', flexShrink: 0 }}>
                              <i className="bi bi-play-btn-fill" />
                            </div>
                          )}
                          {cardAudio && (
                            <div onClick={e => { e.stopPropagation(); setLightboxMedia({ url: cardAudio, type: 'audio' }); }}
                              style={{ display: 'flex', width: 48, height: 48, borderRadius: 8, background: 'rgba(16,185,129,0.15)', border: '1px solid rgba(16,185,129,0.3)', alignItems: 'center', justifyContent: 'center', color: '#10b981', fontSize: '1.2rem', cursor: 'pointer', flexShrink: 0 }}>
                              <i className="bi bi-mic-fill" />
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Barre de progression */}
                  <ProgressBar statut={item.statut} />

                  {/* Info espèces si confirmée */}
                  {isCash(mp) && item.statut === 'confirmee' && (
                    <div style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 10, padding: '8px 12px', marginTop: 10, fontSize: '0.75rem', color: '#10b981', fontWeight: 600 }}>
                      💵 Paiement en espèces — à régler directement au prestataire
                    </div>
                  )}

                  {/* Info prix à fixer si en_attente_paiement et non prix_fixe */}
                  {item.statut === 'en_attente_paiement' && !isCash(mp) && !item.prix_fixe && (
                    <div style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)', borderRadius: 10, padding: '8px 12px', marginTop: 10, fontSize: '0.75rem', color: '#f59e0b', fontWeight: 600 }}>
                      ⏳ En attente du prix final — le prestataire doit fixer le montant de la prestation avant que vous ne puissiez payer.
                    </div>
                  )}

                  {/* Boutons */}
                  <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                    <ActionButtons item={item} compact />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* ── DETAIL BOTTOM SHEET ── */}
      {selected && (() => {
        const cfg = STATUS_CONFIG[selected.statut] || { label: selected.statut, color: 'var(--mb-text-muted)', bg: 'rgba(148,163,184,0.1)', icon: 'bi-circle', desc: '' };
        const mp  = selected.moyen_paiement;
        return (
          <>
            <div className="mb-sheet-overlay" onClick={() => setSelected(null)} />
            <div className="mb-sheet-content" style={{ maxHeight: '90vh', overflowY: 'auto', background: 'var(--mb-sheet-bg)', color: 'var(--mb-text-main)', borderTop: '1px solid var(--mb-border)' }}>
              <div className="mb-sheet-handle" />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
                <h3 style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '1.1rem', color: 'var(--mb-text-main)', margin: 0 }}>
                  Détails de la réservation
                </h3>
                <button onClick={() => setSelected(null)} style={{ background: 'var(--mb-input-bg)', border: '1px solid var(--mb-border)', color: 'var(--mb-text-muted)', width: 32, height: 32, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                  <i className="bi bi-x-lg" />
                </button>
              </div>

              {/* Status banner */}
              <div style={{ background: cfg.bg, border: `1px solid ${cfg.color}30`, borderRadius: 14, padding: 14, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 12 }}>
                <i className={`bi ${cfg.icon}`} style={{ color: cfg.color, fontSize: '1.6rem' }} />
                <div>
                  <div style={{ fontWeight: 800, fontSize: '0.95rem', color: cfg.color }}>{cfg.label}</div>
                  <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.78rem', marginTop: 2 }}>{cfg.desc}</div>
                </div>
              </div>

              {/* Progression */}
              <div style={{ marginBottom: 16 }}>
                <ProgressBar statut={selected.statut} />
              </div>

              {/* Infos */}
              {[
                { icon: 'bi-briefcase',       label: 'Service',      value: selected.service?.nom || selected.service_nom || 'Général' },
                { icon: 'bi-person-badge',    label: 'Prestataire',  value: selected.prestataire?.user?.first_name ? `${selected.prestataire.user.first_name} ${selected.prestataire.user.last_name || ''}`.trim() : (selected.prestataire_nom || selected.service?.prestataire?.user?.first_name || '—') },
                { icon: 'bi-calendar-event',  label: 'Date',         value: fmtDate(selected.date_rendezvous || selected.date_debut) || '—' },
                { icon: 'bi-geo-alt',         label: 'Lieu',         value: selected.lieu || selected.adresse || '—' },
                { icon: 'bi-cash-stack',      label: 'Montant',      value: selected.montant > 0 ? `${Number(selected.montant).toLocaleString('fr-FR')} FCFA` : (selected.prix_fixe ? `${Number(selected.prix_fixe).toLocaleString('fr-FR')} FCFA` : 'Sur devis — à confirmer') },
                { icon: 'bi-credit-card',     label: 'Paiement',     value: isCash(mp) ? 'Espèces (en main propre)' : (mp ? mp : 'Non spécifié') },
                { icon: 'bi-hash',             label: 'Référence',    value: selected.id ? `RES-${String(selected.id).padStart(5,'0')}` : '—' },
              ].map((row, idx) => (
                <div key={idx} style={{ display: 'flex', gap: 12, padding: '10px 0', borderBottom: '1px solid var(--mb-border)' }}>
                  <i className={`bi ${row.icon}`} style={{ color: '#10b981', marginTop: 2 }} />
                  <div>
                    <div style={{ color: 'var(--mb-text-sub)', fontSize: '0.72rem', fontWeight: 700 }}>{row.label}</div>
                    <div style={{ color: 'var(--mb-text-main)', fontSize: '0.85rem', fontWeight: 600, marginTop: 1 }}>{row.value}</div>
                  </div>
                </div>
              ))}

              {selected.paiement_details && (
                <div style={{ marginTop: 12, background: 'var(--mb-input-bg)', borderRadius: 12, padding: 12, border: '1px solid var(--mb-border)' }}>
                  <div style={{ color: 'var(--mb-text-sub)', fontSize: '0.72rem', fontWeight: 700, marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    💳 Détails de la transaction
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                      <span style={{ color: 'var(--mb-text-muted)' }}>Statut :</span>
                      <span style={{ color: selected.paiement_details.statut === 'succes' || selected.paiement_details.statut === 'completed' || selected.paiement_details.statut === 'valide' ? '#10b981' : '#f59e0b', fontWeight: 700 }}>
                        {selected.paiement_details.statut?.toUpperCase() || 'CONFIRMÉ'}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                      <span style={{ color: 'var(--mb-text-muted)' }}>Méthode :</span>
                      <span style={{ color: 'var(--mb-text-main)', fontWeight: 600 }}>{selected.paiement_details.methode || 'Mobile Money'}</span>
                    </div>
                    {selected.paiement_details.transaction_ref && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                        <span style={{ color: 'var(--mb-text-muted)' }}>Référence :</span>
                        <span style={{ color: 'var(--mb-text-main)', fontFamily: 'monospace', fontWeight: 600 }}>{selected.paiement_details.transaction_ref}</span>
                      </div>
                    )}
                    {selected.paiement_details.numero_client && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                        <span style={{ color: 'var(--mb-text-muted)' }}>Numéro Payeur :</span>
                        <span style={{ color: 'var(--mb-text-main)', fontWeight: 600 }}>{selected.paiement_details.numero_client}</span>
                      </div>
                    )}
                    {selected.paiement_details.date_paiement && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                        <span style={{ color: 'var(--mb-text-muted)' }}>Date :</span>
                        <span style={{ color: 'var(--mb-text-main)', fontWeight: 600 }}>{new Date(selected.paiement_details.date_paiement).toLocaleString('fr-FR')}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {selected.notes && (
                <div style={{ marginTop: 12, background: 'var(--mb-input-bg)', borderRadius: 12, padding: 12, border: '1px solid var(--mb-border)' }}>
                  <div style={{ color: 'var(--mb-text-sub)', fontSize: '0.72rem', fontWeight: 700, marginBottom: 4 }}>Description</div>
                  <div style={{ color: 'var(--mb-text-main)', fontSize: '0.82rem', lineHeight: 1.5 }}>{selected.notes}</div>
                </div>
              )}

              {/* ── Médias joints par le client ── */}
              {(() => {


                const rawPhotos = [
                  selected.photo_1_url || selected.photo_1,
                  selected.photo_2_url || selected.photo_2,
                  selected.photo_3_url || selected.photo_3,
                  selected.photo_4_url || selected.photo_4,
                  selected.photo_5_url || selected.photo_5
                ].filter(Boolean);

                const photos = rawPhotos.map(getMediaUrl).filter(Boolean);
                const video = getMediaUrl(selected.video_url || selected.video);
                const audio = getMediaUrl(selected.audio_url || selected.audio);
                const hasMedia = photos.length > 0 || video || audio;

                if (!hasMedia) return null;
                return (
                  <div style={{ marginTop: 16, background: 'var(--mb-input-bg)', borderRadius: 14, padding: 14, border: '1px solid var(--mb-border)' }}>
                    <div style={{ color: 'var(--mb-text-sub)', fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <i className="bi bi-paperclip" style={{ color: '#38bdf8' }} /> Fichiers joints à la demande
                    </div>
                    {photos.length > 0 && (
                      <div style={{ marginBottom: 12 }}>
                        <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.72rem', fontWeight: 700, marginBottom: 8 }}>
                          <i className="bi bi-images" style={{ marginRight: 5, color: '#a855f7' }} />Photos ({photos.length})
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                          {photos.map((url, idx) => (
                            <div key={idx} onClick={() => setLightboxMedia({ url, type: 'image' })} style={{ display: 'block', aspectRatio: '1', borderRadius: 10, overflow: 'hidden', border: '1px solid var(--mb-border)', cursor: 'pointer' }}>
                              <img src={url} alt={`Photo ${idx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                     {video && (
                       <div style={{ marginBottom: 12 }}>
                         <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.72rem', fontWeight: 700, marginBottom: 8 }}>
                           <i className="bi bi-camera-video-fill" style={{ marginRight: 5, color: '#f59e0b' }} />Vidéo
                         </div>
                         <div 
                           onClick={() => setLightboxMedia({ url: video, type: 'video' })}
                           style={{ width: '100%', height: 140, borderRadius: 12, background: '#000', border: '1px solid var(--mb-border)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', gap: 6 }}
                         >
                           <i className="bi bi-play-circle-fill" style={{ fontSize: '2.5rem', color: '#f59e0b' }} />
                           <span style={{ fontSize: '0.75rem', color: 'var(--mb-text-muted)' }}>Ouvrir la vidéo</span>
                         </div>
                       </div>
                     )}
                     {audio && (
                       <div>
                         <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.72rem', fontWeight: 700, marginBottom: 8 }}>
                           <i className="bi bi-mic-fill" style={{ marginRight: 5, color: '#10b981' }} />Note vocale
                         </div>
                         <div
                           onClick={() => setLightboxMedia({ url: audio, type: 'audio' })}
                           style={{ width: '100%', borderRadius: 12, background: 'var(--mb-input-bg)', border: '1px solid var(--mb-border)', padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
                         >
                           <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                             <i className="bi bi-play-fill" style={{ fontSize: '1.2rem', color: '#10b981' }} />
                             <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>Écouter le message vocal</span>
                           </div>
                           <i className="bi bi-mic-fill" style={{ color: 'var(--mb-text-muted)' }} />
                         </div>
                       </div>
                     )}
                  </div>
                );
              })()}

              {/* Info espèces */}
              {isCash(mp) && selected.statut === 'confirmee' && (
                <div style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 12, padding: '12px 14px', marginTop: 14, fontSize: '0.8rem', color: '#10b981', fontWeight: 600 }}>
                  💵 Paiement en espèces — à régler directement au prestataire lors de l'intervention
                </div>
              )}

              {/* Info prix à fixer si en_attente_paiement et non prix_fixe */}
              {selected.statut === 'en_attente_paiement' && !isCash(mp) && !selected.prix_fixe && (
                <div style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)', borderRadius: 12, padding: '12px 14px', marginTop: 14, fontSize: '0.8rem', color: '#f59e0b', fontWeight: 600 }}>
                  ⏳ En attente du prix final — le prestataire doit fixer le montant de la prestation avant que vous ne puissiez effectuer le paiement.
                </div>
              )}

              {/* Actions */}
              <div style={{ display: 'flex', gap: 10, marginTop: 18, flexWrap: 'wrap' }}>
                <ActionButtons item={selected} />
              </div>
            </div>
          </>
        );
      })()}

      {/* ── POPUP ── */}
      {popup.show && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div className="mb-sheet-overlay" onClick={() => !popup.callback && setPopup(p => ({ ...p, show: false }))} style={{ position: 'absolute', inset: 0 }} />
          <div style={{
            position: 'relative', background: 'var(--mb-card)', width: '100%', maxWidth: 340, borderRadius: 24, padding: 22, zIndex: 10000,
            boxShadow: '0 20px 50px var(--mb-shadow)', border: '1.5px solid var(--mb-border)', textAlign: 'center',
            animation: 'mbScaleUp 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)'
          }}>
            <div style={{
              width: 52, height: 52, borderRadius: '50%', margin: '0 auto 14px',
              background: popup.type === 'success' ? 'rgba(16,185,129,0.12)' : popup.type === 'warning' ? 'rgba(239,68,68,0.12)' : 'rgba(59,130,246,0.12)',
              color: popup.type === 'success' ? '#10b981' : popup.type === 'warning' ? '#ef4444' : '#3b82f6',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.6rem'
            }}>
              <i className={`bi ${popup.type === 'success' ? 'bi-check-lg' : popup.type === 'warning' ? 'bi-exclamation-triangle-fill' : 'bi-info-circle-fill'}`} />
            </div>
            <h4 style={{ margin: '0 0 8px', fontSize: '1.05rem', fontWeight: 800, color: 'var(--mb-text-main)', fontFamily: 'Outfit' }}>{popup.title}</h4>
            <p style={{ margin: '0 0 20px', fontSize: '0.82rem', color: 'var(--mb-text-muted)', lineHeight: 1.5 }}>{popup.message}</p>
            <div style={{ display: 'flex', gap: 10 }}>
              {popup.callback && (
                <button
                  onClick={() => setPopup({ show: false })}
                  disabled={!!actionLoading}
                  style={{ flex: 1, padding: 11, borderRadius: 12, border: '1px solid var(--mb-border)', background: 'transparent', color: 'var(--mb-text-muted)', fontWeight: 700, cursor: actionLoading ? 'not-allowed' : 'pointer', opacity: actionLoading ? 0.5 : 1 }}>
                  Annuler
                </button>
              )}
              <button
                onClick={() => { setPopup({ show: false }); if (popup.callback) popup.callback(); }}
                disabled={!!actionLoading}
                style={{ flex: 1, padding: 11, borderRadius: 12, border: 'none', background: popup.callback ? '#ef4444' : '#10b981', color: '#fff', fontWeight: 700, fontSize: '0.88rem', cursor: actionLoading ? 'not-allowed' : 'pointer', opacity: actionLoading ? 0.7 : 1 }}>
                {actionLoading
                  ? <span style={{ display: 'inline-block', width: 14, height: 14, border: '2px solid rgba(255,255,255,0.3)', borderTop: '2px solid #fff', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
                  : (popup.callback ? 'Confirmer' : 'OK')
                }
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── PAYMENT MODAL ── */}
      {payModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 10001, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div className="mb-sheet-overlay" onClick={() => setPayModal(null)} style={{ position: 'absolute', inset: 0 }} />
          <div style={{
            position: 'relative', background: 'var(--mb-card)', width: '100%', maxWidth: 360, borderRadius: 24, padding: 24, zIndex: 10002,
            boxShadow: '0 20px 60px rgba(0,0,0,0.5)', border: '1.5px solid var(--mb-border)',
            animation: 'mbScaleUp 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)'
          }}>
            <h3 style={{ margin: '0 0 16px', fontSize: '1.15rem', fontFamily: 'Outfit', color: '#fff', display: 'flex', alignItems: 'center', gap: 10 }}>
              <i className="bi bi-credit-card-fill" style={{ color: '#38bdf8' }} /> Paiement du service
            </h3>

            <div style={{ background: 'var(--mb-bg)', padding: '12px 16px', borderRadius: 12, marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ color: 'var(--mb-text-muted)', fontSize: '0.8rem' }}>{payModal.service?.nom || 'Service'}</span>
                <span style={{ color: '#38bdf8', fontWeight: 800, fontSize: '0.95rem' }}>
                  {Number(payModal.montant).toLocaleString('fr-FR')} FCFA
                </span>
              </div>
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--mb-text-muted)', marginBottom: 8, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Méthode :</label>
              <div style={{ display: 'flex', gap: 10 }}>
                {[{ val: 'tmoney', label: '📱 TMoney' }, { val: 'flooz', label: '📲 Flooz' }].map(m => (
                  <button key={m.val} onClick={() => setPayMethode(m.val)}
                    style={{ flex: 1, padding: 10, borderRadius: 10, border: `1.5px solid ${payMethode === m.val ? '#38bdf8' : 'rgba(255,255,255,0.1)'}`, background: payMethode === m.val ? 'rgba(56,189,248,0.1)' : 'var(--mb-bg)', color: payMethode === m.val ? '#38bdf8' : '#94a3b8', fontSize: '0.82rem', fontWeight: 700, cursor: 'pointer', transition: 'all 0.2s' }}>
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ marginBottom: 20 }}>
              <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--mb-text-muted)', marginBottom: 6, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Numéro de téléphone :</label>
              <div style={{ display: 'flex', alignItems: 'center', background: 'var(--mb-bg)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, overflow: 'hidden' }}>
                <span style={{ padding: '0 12px', color: 'var(--mb-text-sub)', fontSize: '0.88rem', borderRight: '1px solid rgba(255,255,255,0.08)', lineHeight: '46px' }}>+228</span>
                <input type="tel" value={payPhone} onChange={e => setPayPhone(e.target.value)} placeholder="90 00 00 00"
                  style={{ flex: 1, padding: '12px', background: 'transparent', border: 'none', color: '#fff', fontSize: '0.9rem', outline: 'none' }} />
              </div>
              {payError && <div style={{ color: '#ef4444', fontSize: '0.75rem', marginTop: 6 }}>{payError}</div>}
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => setPayModal(null)}
                style={{ flex: 1, padding: 12, borderRadius: 12, border: '1px solid var(--mb-border)', background: 'transparent', color: 'var(--mb-text-muted)', fontWeight: 700, cursor: 'pointer' }}>
                Annuler
              </button>
              <button onClick={handlePay} disabled={paySubmitting}
                style={{ flex: 1, padding: 12, borderRadius: 12, border: 'none', background: 'linear-gradient(135deg,#10b981,#059669)', color: '#fff', fontWeight: 700, cursor: paySubmitting ? 'not-allowed' : 'pointer', opacity: paySubmitting ? 0.7 : 1 }}>
                {paySubmitting ? 'Paiement…' : 'Payer maintenant'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── LITIGE MODAL ── */}
      {litigeModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 10001, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div className="mb-sheet-overlay" onClick={() => setLitigeModal(null)} style={{ position: 'absolute', inset: 0 }} />
          <div style={{
            position: 'relative', background: 'var(--mb-card)', width: '100%', maxWidth: 360, borderRadius: 24, padding: 24, zIndex: 10002,
            boxShadow: '0 20px 60px rgba(0,0,0,0.5)', border: '1.5px solid rgba(239,68,68,0.2)',
            animation: 'mbScaleUp 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)'
          }}>
            <h3 style={{ margin: '0 0 16px', fontSize: '1.15rem', fontFamily: 'Outfit', color: '#f87171', display: 'flex', alignItems: 'center', gap: 10 }}>
              <i className="bi bi-exclamation-triangle-fill" /> Déclarer un litige
            </h3>

            <p style={{ color: 'var(--mb-text-muted)', fontSize: '0.82rem', lineHeight: 1.4, marginBottom: 16 }}>
              Les fonds de cette réservation seront bloqués en séquestre. L'administration interviendra pour résoudre le conflit.
            </p>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--mb-text-muted)', marginBottom: 8, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Motif du litige :</label>
              <select value={litigeMotif} onChange={e => setLitigeMotif(e.target.value)}
                style={{
                  width: '100%', padding: '12px 14px', background: 'var(--mb-bg)', border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: 10, color: '#fff', fontSize: '0.9rem', outline: 'none'
                }}>
                <option value="">-- Choisir un motif --</option>
                <option value="Travail non conforme">Travail non conforme</option>
                <option value="Retard important">Retard important</option>
                <option value="Prestation non effectuée">Prestation non effectuée</option>
                <option value="Comportement inapproprié">Comportement inapproprié</option>
                <option value="Autre">Autre</option>
              </select>
            </div>

            <div style={{ marginBottom: 20 }}>
              <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--mb-text-muted)', marginBottom: 6, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Description du problème :</label>
              <textarea value={litigeDesc} onChange={e => setLitigeDesc(e.target.value)} placeholder="Détaillez le problème rencontré avec le prestataire..."
                style={{
                  width: '100%', height: 100, padding: '12px', background: 'var(--mb-bg)', border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: 10, color: '#fff', fontSize: '0.88rem', outline: 'none', resize: 'none', fontFamily: 'inherit', lineHeight: 1.4
                }} />
              {litigeError && <div style={{ color: '#ef4444', fontSize: '0.75rem', marginTop: 6 }}>{litigeError}</div>}
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => setLitigeModal(null)}
                style={{ flex: 1, padding: 12, borderRadius: 12, border: '1px solid var(--mb-border)', background: 'transparent', color: 'var(--mb-text-muted)', fontWeight: 700, cursor: 'pointer' }}>
                Annuler
              </button>
              <button onClick={handleDeclarerLitige} disabled={litigeSubmitting}
                style={{ flex: 1, padding: 12, borderRadius: 12, border: 'none', background: 'linear-gradient(135deg,#ef4444,#dc2626)', color: '#fff', fontWeight: 700, cursor: litigeSubmitting ? 'not-allowed' : 'pointer', opacity: litigeSubmitting ? 0.7 : 1 }}>
                {litigeSubmitting ? 'Envoi…' : 'Déclarer le litige'}
              </button>
            </div>
          </div>
        </div>
      )}

      {gpsReservation && (
        <LeafletGPSInterne 
          atelier={gpsReservation} 
          onClose={() => setGpsReservation(null)} 
        />
      )}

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
          ) : lightboxMedia.type === 'audio' ? (
            <div onClick={e => e.stopPropagation()} style={{ background: 'var(--mb-card)', padding: 24, borderRadius: 16, border: '1px solid var(--mb-border)', textAlign: 'center', width: '100%', maxWidth: 320 }}>
              <div style={{ fontSize: '3rem', color: '#10b981', marginBottom: 12 }}><i className="bi bi-mic" /></div>
              <audio src={lightboxMedia.url} controls autoPlay style={{ width: '100%' }} />
            </div>
          ) : (
            <video src={lightboxMedia.url} controls autoPlay style={{ maxWidth: '100%', maxHeight: '80vh', borderRadius: 8 }} />
          )}
        </div>
      )}

      <MobileBottomNav />
    </>
  );
}

