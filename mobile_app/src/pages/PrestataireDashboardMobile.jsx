import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import MobileHeader from '../components/MobileHeader';
import MobileBottomNav from '../components/MobileBottomNav';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import LeafletGPSInterne from '../components/LeafletGPSInterne';

/* ── Statuts de réservation ────────────────────────────────────────────── */
const STATUT_CFG = {
  en_attente:          { label: 'En attente',      color: '#f59e0b', bg: 'rgba(245,158,11,0.12)',  icon: 'bi-hourglass-split' },
  en_attente_paiement: { label: 'Paiement client', color: '#3b82f6', bg: 'rgba(59,130,246,0.12)',  icon: 'bi-credit-card-fill' },
  confirmee:           { label: 'Confirmée',        color: '#38bdf8', bg: 'rgba(56,189,248,0.12)',  icon: 'bi-check-circle-fill' },
  en_cours:            { label: 'En cours',         color: '#a855f7', bg: 'rgba(168,85,247,0.12)', icon: 'bi-tools' },
  terminee:            { label: 'Terminée',         color: '#10b981', bg: 'rgba(16,185,129,0.12)', icon: 'bi-patch-check-fill' },
  annulee:             { label: 'Annulée',          color: '#ef4444', bg: 'rgba(239,68,68,0.12)',  icon: 'bi-x-circle-fill' },
  refusee:             { label: 'Refusée',          color: '#ef4444', bg: 'rgba(239,68,68,0.12)',  icon: 'bi-slash-circle-fill' },
  en_litige:           { label: 'En litige',        color: '#f59e0b', bg: 'rgba(245,158,11,0.12)', icon: 'bi-exclamation-triangle-fill' },
};

/* ── Badges fidélité ────────────────────────────────────────────────────── */
const BADGES = [
  { level: 'Platine', min: 10, color: '#6366f1', bg: 'rgba(99,102,241,0.15)', icon: 'bi-gem' },
  { level: 'Or',      min: 5,  color: '#d97706', bg: 'rgba(217,119,6,0.15)',  icon: 'bi-trophy-fill' },
  { level: 'Bronze',  min: 0,  color: '#92400e', bg: 'rgba(146,64,14,0.15)', icon: 'bi-award-fill' },
];
const getBadge = (n) => BADGES.find(b => (n || 0) >= b.min) || BADGES[2];
const fmtDate = d => d ? new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';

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

/* ── Composant principal ────────────────────────────────────────────────── */
export default function PrestataireDashboardMobile() {
  const navigate  = useNavigate();
  const { user, authChecked }  = useAuth();

  /* ── State ─────────────────────────────────────────────────────────── */
  const [activeTab,      setActiveTab]      = useState('demandes');
  const [reservations,   setReservations]   = useState([]);
  const [lightboxMedia,  setLightboxMedia]  = useState(null); // { url, type: 'image' | 'video' }
  const [stats,          setStats]          = useState(null);
  const [retraitHistory, setRetraitHistory] = useState([]);
  const [portfolioItems, setPortfolioItems] = useState([]);
  const [loading,        setLoading]        = useState(true);
  const [gpsReservation, setGpsReservation] = useState(null);
  const [statutActivite, setStatutActivite] = useState('disponible');
  const [kycVerif,       setKycVerif]       = useState('non_verifie');

  /* ── Modals ────────────────────────────────────────────────────────── */
  const [popup,           setPopup]           = useState({ show: false, type: 'info', title: '', message: '', callback: null });
  const [toast,           setToast]           = useState('');

  // Devis / Proposition
  const [showQuoteModal,   setShowQuoteModal]   = useState(false);
  const [selectedDemande,  setSelectedDemande]  = useState(null);
  const [quotePrice,       setQuotePrice]       = useState('');
  const [quoteDetails,     setQuoteDetails]     = useState('');

  // Retrait
  const [showRetrait,      setShowRetrait]      = useState(false);
  const [retraitAmount,    setRetraitAmount]    = useState('');
  const [retraitMethode,   setRetraitMethode]   = useState('flooz');
  const [retraitNumero,    setRetraitNumero]    = useState('');
  const [retraitLoading,   setRetraitLoading]   = useState(false);
  const [showRetraitHist,  setShowRetraitHist]  = useState(false);

  // KYC
  const [showKycModal,     setShowKycModal]     = useState(false);
  const [kycDocIdentite,   setKycDocIdentite]   = useState(null);
  const [kycDocCertif,     setKycDocCertif]     = useState(null);
  const [kycUploading,     setKycUploading]     = useState(false);

  // Portfolio
  const [showPortfolio,    setShowPortfolio]    = useState(false);
  const [portfolioFiles,   setPortfolioFiles]   = useState([]);
  const [portfolioDesc,    setPortfolioDesc]    = useState('');
  const [portfolioLoading, setPortfolioLoading] = useState(false);

  const portfolioInputRef = useRef(null);

  /* ── Helpers ───────────────────────────────────────────────────────── */
  const showPopup = (title, message, type = 'info', callback = null) => {
    setPopup({ show: true, title, message, type, callback });
    if (!callback) {
      setTimeout(() => setPopup(p => p.title === title ? { ...p, show: false } : p), 3000);
    }
  };

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  /* ── Chargement des données ────────────────────────────────────────── */
  const loadData = () => {
    if (!user) return;
    setLoading(true);
    Promise.all([
      api.get('/prestataires/stats/').catch(() => null),
      api.get('/reservations/').catch(() => ({ data: [] })),
      api.get('/retraits/').catch(() => ({ data: [] })),
      api.get('/auth/me/').catch(() => null),
    ]).then(([statsRes, resRes, retraitRes, meRes]) => {
      // Si les stats et les réservations échouent en même temps, il y a probablement un problème de session
      if (!statsRes && (!resRes || resRes.data?.length === 0)) {
        console.warn('[Dashboard] Data fetch failed, verifying auth...');
      }
      // Stats
      if (statsRes?.data) {
        setStats(statsRes.data);
        setPortfolioItems(statsRes.data.portfolio || []);
      }
      // Réservations
      const rawRes = resRes?.data || [];
      const list   = Array.isArray(rawRes) ? rawRes : (rawRes.results || []);
      setReservations(list);
      // Retraits
      setRetraitHistory(Array.isArray(retraitRes?.data) ? retraitRes.data : []);
      // Profil
      if (meRes?.data) {
        if (meRes.data.statut_activite) setStatutActivite(meRes.data.statut_activite);
        if (meRes.data.statut_verification) setKycVerif(meRes.data.statut_verification);
      }
      if (statsRes?.data?.statut_verification) setKycVerif(statsRes.data.statut_verification);
    }).catch(err => {
      console.error('[Dashboard] Global load error:', err);
      if (err.response?.status === 401 || err.response?.status === 403) {
        navigate('/login', { replace: true });
      }
    }).finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, [user]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('action') === 'portfolio') {
      setShowPortfolio(true);
    }
  }, []);

  // ── Reset data on role switch to avoid cross-role data leakage ──────────────
  useEffect(() => {
    const handleRoleSwitch = () => {
      setReservations([]);
      setStats({});
    };
    window.addEventListener('role_switched', handleRoleSwitch);
    return () => window.removeEventListener('role_switched', handleRoleSwitch);
  }, []);

  // ── Auto-polling (silent refresh every 20s) ──────────────────────────────
  useEffect(() => {
    const interval = setInterval(() => {
      // Silent poll: don't show loader, just refresh data in background
      Promise.allSettled([
        api.get('/reservations/?role=prestataire'),
        api.get('/prestataires/stats/')
      ]).then(([resRes, statsRes]) => {
        if (resRes.status === 'fulfilled') setReservations(resRes.value.data || []);
        if (statsRes.status === 'fulfilled' && statsRes.value.data) {
          const s = statsRes.value.data;
          if (s.total_missions !== undefined) setStats(prev => ({ ...prev, ...s }));
        }
      });
    }, 20000); // every 20 seconds
    return () => clearInterval(interval);
  }, []);

  // ── Real-time updates via WebSocket event listener ────────────────────────
  useEffect(() => {
    const handleWsMessage = (e) => {
      const data = e.detail;
      if (data.type === 'reservation_status_update' || data.type === 'notification') {
        Promise.allSettled([

          api.get('/reservations/?role=prestataire'),
          api.get('/prestataires/stats/')
        ]).then(([resRes, statsRes]) => {
          if (resRes.status === 'fulfilled') {
            const list = Array.isArray(resRes.value.data) ? resRes.value.data : (resRes.value.data?.results || []);
            setReservations(list);
          }
          if (statsRes.status === 'fulfilled' && statsRes.value.data) {
            setStats(statsRes.value.data);
            setPortfolioItems(statsRes.value.data.portfolio || []);
          }
        });
      }
    };

    window.addEventListener('ws_message', handleWsMessage);
    return () => window.removeEventListener('ws_message', handleWsMessage);
  }, []);

  /* ── Statut d'activité ─────────────────────────────────────────────── */
  const handleStatutActiviteChange = async (next) => {
    setStatutActivite(next);
    try {
      await api.post('/prestataires/modifier_statut/', { statut_activite: next });
      showToast('Statut mis à jour');
    } catch { /* silent */ }
  };

  /* ── Actions réservations ─────────────────────────────────────────── */

  // CONFIRMER (en_attente → en_attente_paiement ou confirmee)
  const handleConfirmer = async (id) => {
    try {
      const res = await api.post(`/reservations/${id}/confirmer/`);
      setReservations(prev => prev.map(r => r.id === id ? res.data : r));
      showToast('Réservation confirmée !');
    } catch (e) {
      showPopup('Erreur', e.response?.data?.error || 'Impossible de confirmer.', 'warning');
    }
  };

  // REFUSER (en_attente → refusee)
  const handleRefuser = async (id) => {
    try {
      await api.patch(`/reservations/${id}/`, { statut: 'refusee' });
      setReservations(prev => prev.map(r => r.id === id ? { ...r, statut: 'refusee' } : r));
      showToast('Demande refusée.');
    } catch {
      setReservations(prev => prev.filter(r => r.id !== id));
    }
  };

  // DÉMARRER (confirmee → en_cours)
  const handleDemarrer = async (id) => {
    try {
      await api.patch(`/reservations/${id}/`, { statut: 'en_cours' });
      setReservations(prev => prev.map(r => r.id === id ? { ...r, statut: 'en_cours' } : r));
      showToast('Mission démarrée !');
    } catch { showPopup('Erreur', 'Impossible de démarrer la mission.', 'warning'); }
  };

  // TERMINER (en_cours → terminee)
  const handleTerminer = async (id) => {
    try {
      await api.patch(`/reservations/${id}/`, { statut: 'terminee' });
      setReservations(prev => prev.map(r => r.id === id ? { ...r, statut: 'terminee' } : r));
      showToast('Mission terminée !');
    } catch { showPopup('Erreur', 'Impossible de valider la fin de mission.', 'warning'); }
  };

  // OUVRIR DEVIS (en_attente → propose un tarif → confirmee)
  const openQuoteModal = (r) => {
    setSelectedDemande(r);
    setQuotePrice(r.montant ? String(r.montant) : '');
    setQuoteDetails('');
    setShowQuoteModal(true);
  };

  const handleSendProposal = async () => {
    if (!quotePrice.trim()) { showPopup('Erreur', 'Saisissez un tarif.', 'warning'); return; }
    try {
      const res = await api.post(`/reservations/${selectedDemande.id}/fixer_prix/`, {
        montant: parseFloat(quotePrice),
      });
      setReservations(prev => prev.map(r => r.id === selectedDemande.id ? res.data : r));
      setShowQuoteModal(false);
      showToast('Devis envoyé ! En attente du paiement client.');
    } catch (e) {
      showPopup('Erreur', e.response?.data?.error || 'Impossible d\'envoyer le devis.', 'warning');
    }
  };

  // NAV CHAT avec reservation_id
  const handleChat = (reservation) => navigate(`/chat?reservation=${reservation.id}`);

  // GPS NAVIGATION
  const handleIntervenir = (r) => {
    if (r.latitude && r.longitude) {
      setGpsReservation({
        latitude: r.latitude,
        longitude: r.longitude,
        nom: `Client : ${r.client?.first_name || ''} ${r.client?.last_name || ''}`.trim() || r.client?.username || 'Client',
        adresse: r.lieu || "Lieu d'intervention",
        telephone: r.client?.user?.telephone || ''
      });
    } else {
      showToast("Cette réservation n'a pas de coordonnées GPS.");
    }
  };

  /* ── Retrait ──────────────────────────────────────────────────────── */
  const handleRetrait = async (e) => {
    e.preventDefault();
    if (!retraitAmount || Number(retraitAmount) <= 0) { showToast('Montant invalide.'); return; }
    if (Number(retraitAmount) > (stats?.solde || 0)) { showToast('Solde insuffisant.'); return; }
    setRetraitLoading(true);
    try {
      await api.post('/retraits/', {
        montant:         retraitAmount,
        methode:         retraitMethode,
        numero_paiement: retraitNumero,
      });
      showToast('Demande de retrait envoyée !');
      setShowRetrait(false);
      setRetraitAmount(''); setRetraitNumero('');
      const [s, rt] = await Promise.all([api.get('/prestataires/stats/'), api.get('/retraits/')]);
      setStats(s.data);
      setRetraitHistory(rt.data || []);
    } catch (err) {
      showToast(err.response?.data?.detail || 'Erreur lors du retrait.');
    } finally { setRetraitLoading(false); }
  };

  /* ── KYC ──────────────────────────────────────────────────────────── */
  const handleKycSubmit = async () => {
    if (!kycDocIdentite && !kycDocCertif) {
      showPopup('Documents manquants', 'Ajoutez au moins votre pièce d\'identité.', 'warning');
      return;
    }
    setKycUploading(true);
    const data = new FormData();
    if (kycDocIdentite) data.append('document_identite',      kycDocIdentite);
    if (kycDocCertif)   data.append('document_certification', kycDocCertif);
    try {
      const res = await api.post('/prestataires/soumettre_kyc/', data, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setKycVerif(res.data.statut_verification || 'en_cours');
      setShowKycModal(false);
      showToast('Dossier KYC soumis ! En attente de validation (24-48h).');
    } catch {
      showPopup('Erreur', 'Impossible de soumettre le dossier. Réessayez.', 'warning');
    } finally { setKycUploading(false); }
  };

  /* ── Portfolio ────────────────────────────────────────────────────── */
  const handlePortfolioAdd = async () => {
    if (portfolioFiles.length === 0) { showToast('Sélectionnez au moins une image.'); return; }
    setPortfolioLoading(true);
    const data = new FormData();
    portfolioFiles.forEach(f => data.append('uploaded_portfolio', f));
    data.append('description', portfolioDesc);
    try {
      const res = await api.post('/prestataires/ajouter_portfolio/', data, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setPortfolioItems(prev => [...prev, ...(res.data.portfolio || [])]);
      setPortfolioFiles([]);
      setPortfolioDesc('');
      if (portfolioInputRef.current) portfolioInputRef.current.value = '';
      showToast('Images ajoutées au portfolio !');
    } catch { showToast('Erreur lors de l\'ajout.'); }
    finally { setPortfolioLoading(false); }
  };

  const handlePortfolioDelete = async (id) => {
    try {
      await api.post('/prestataires/supprimer_portfolio/', { portfolio_id: id });
      setPortfolioItems(prev => prev.filter(i => i.id !== id));
      showToast('Image supprimée.');
    } catch { showToast('Erreur lors de la suppression.'); }
  };

  /* ── Filtres par onglet ───────────────────────────────────────────── */
  const pendingReq    = reservations.filter(r => r.statut === 'en_attente');
  const waitPayReq    = reservations.filter(r => r.statut === 'en_attente_paiement');
  const activeMiss    = reservations.filter(r => ['confirmee', 'en_cours'].includes(r.statut));
  const finishedMiss  = reservations.filter(r => ['terminee', 'annulee', 'refusee', 'en_litige'].includes(r.statut));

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
      <MobileHeader title="Espace Prestataire" />
      <main className="mb-page" style={{ textAlign: 'center', padding: '60px 20px' }}>
        <div style={{ fontSize: '3rem', marginBottom: 12 }}>🔒</div>
        <h3 style={{ color: 'var(--mb-text-main)', fontFamily: 'Outfit, sans-serif', marginBottom: 8 }}>Connexion requise</h3>
        <p style={{ color: 'var(--mb-text-sub)', fontSize: '0.88rem', marginBottom: 20 }}>Accédez à votre espace professionnel.</p>
        <button onClick={() => navigate('/login')} className="mb-btn mb-btn-primary" style={{ display: 'inline-flex', maxWidth: 200, alignSelf: 'center' }}>
          Se connecter
        </button>
      </main>
      <MobileBottomNav />
    </>
  );

  /* ── Données calculées ─────────────────────────────────────────────── */
  const solde         = stats?.solde || 0;
  const avgNote       = stats?.avg_note || stats?.note_moyenne || null;
  const nbNotes       = stats?.nb_notes || 0;
  const acceptRate    = stats?.acceptance_rate || 0;
  const servicesCount = stats?.services_count || 0;
  const totalRes      = stats?.total_reservations || reservations.length;
  const typeAbo       = stats?.type_abonnement || 'gratuit';
  const badge         = getBadge(servicesCount);
  const points        = (totalRes * 10) + (servicesCount * 5);

  /* ── Rendu ─────────────────────────────────────────────────────────── */
  return (
    <>
      <MobileHeader />

      <main className="mb-page">

        {/* ── Greeting ── */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
          <div>
            <h1 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.3rem', fontWeight: 800, color: 'var(--mb-text-main)', margin: '0 0 2px', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              Bonjour, {user?.first_name || user?.username} 👋
              {typeAbo === 'pro' && (
                <span style={{ fontSize: '0.65rem', background: '#22c55e', color: 'white', padding: '3px 8px', borderRadius: 20, fontWeight: 800 }}>PRO</span>
              )}
              {typeAbo === 'prestige' && (
                <span style={{ fontSize: '0.65rem', background: 'linear-gradient(135deg,#fbbf24,#d97706)', color: 'white', padding: '3px 8px', borderRadius: 20, fontWeight: 800 }}>✦ PRESTIGE</span>
              )}
            </h1>
            <p style={{ color: 'var(--mb-text-muted)', fontSize: '0.8rem', margin: 0 }}>Espace Prestataire Partner</p>
          </div>

          {/* Statut d'activité */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
            <span style={{ fontSize: '0.65rem', color: 'var(--mb-text-sub)', marginBottom: 4, fontWeight: 700 }}>STATUT</span>
            <select
              value={statutActivite}
              onChange={(e) => handleStatutActiviteChange(e.target.value)}
              style={{
                background: statutActivite === 'disponible' ? '#064e3b' : statutActivite === 'occupe' ? '#78350f' : '#1e293b',
                color:      statutActivite === 'disponible' ? '#34d399' : statutActivite === 'occupe' ? '#fbbf24' : '#94a3b8',
                border: 'none', padding: '6px 12px', borderRadius: 50,
                fontWeight: 800, fontSize: '0.72rem', outline: 'none', cursor: 'pointer',
              }}
            >
              <option value="disponible"  style={{ background: 'var(--mb-sheet-bg)', color: '#34d399' }}>● Disponible</option>
              <option value="occupe"      style={{ background: 'var(--mb-sheet-bg)', color: '#fbbf24' }}>● Occupé</option>
              <option value="hors_ligne"  style={{ background: 'var(--mb-sheet-bg)', color: 'var(--mb-text-muted)' }}>● Hors ligne</option>
            </select>
          </div>
        </div>

        {/* ── Portefeuille (Redesigned Premium Neo-bank Card) ── */}
        <div style={{
          background: 'linear-gradient(135deg, #090d16 0%, #1e1b4b 50%, #311042 100%)',
          border: '1.5px solid rgba(99, 102, 241, 0.25)',
          borderRadius: 24,
          padding: 20,
          marginBottom: 16,
          boxShadow: '0 12px 32px rgba(99, 102, 241, 0.15)',
          position: 'relative',
          overflow: 'hidden'
        }}>
          {/* Subtle design element: neon orb */}
          <div style={{ position: 'absolute', width: 140, height: 140, background: 'rgba(16, 185, 129, 0.12)', filter: 'blur(35px)', top: -40, right: -40, borderRadius: '50%', zIndex: 1 }} />
          <div style={{ position: 'absolute', width: 120, height: 120, background: 'rgba(59, 130, 246, 0.12)', filter: 'blur(30px)', bottom: -40, left: -20, borderRadius: '50%', zIndex: 1 }} />

          <div style={{ position: 'relative', zIndex: 2 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
              <div>
                <span style={{ fontSize: '0.62rem', color: '#a5b4fc', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                  <i className="bi bi-wallet2 me-1" /> Portefeuille Pro
                </span>
                <div style={{ display: 'flex', alignItems: 'baseline', marginTop: 4 }}>
                  <span style={{ fontFamily: 'Outfit, sans-serif', fontSize: '2.1rem', fontWeight: 900, color: '#ffffff', letterSpacing: '-0.02em' }}>
                    {solde.toLocaleString('fr-FR')}
                  </span>
                  <span style={{ fontSize: '0.92rem', color: '#818cf8', fontWeight: 800, marginLeft: 6 }}>FCFA</span>
                </div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', padding: '5px 10px', borderRadius: 10, fontSize: '0.65rem', color: '#cbd5e1', fontWeight: 700 }}>
                {typeAbo.toUpperCase()}
              </div>
            </div>

            {/* Quick Actions grid for tactile touch targets */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginTop: 18 }}>
              <button
                onClick={() => navigate('/prestataire/abonnement')}
                style={{
                  background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  border: 'none', color: '#fff', padding: '11px 8px', borderRadius: 12,
                  fontSize: '0.72rem', fontWeight: 800, cursor: 'pointer', display: 'flex',
                  alignItems: 'center', justifyContent: 'center', gap: 6, boxShadow: '0 4px 10px rgba(16,185,129,0.2)'
                }}
              >
                <i className="bi bi-plus-lg" style={{ fontSize: '0.8rem' }} /> Recharger
              </button>
              <button
                onClick={() => setShowRetrait(true)}
                style={{
                  background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
                  border: 'none', color: '#fff', padding: '11px 8px', borderRadius: 12,
                  fontSize: '0.72rem', fontWeight: 800, cursor: 'pointer', display: 'flex',
                  alignItems: 'center', justifyContent: 'center', gap: 6, boxShadow: '0 4px 10px rgba(59,130,246,0.2)'
                }}
              >
                <i className="bi bi-arrow-up-right" style={{ fontSize: '0.8rem' }} /> Retrait
              </button>
              <button
                onClick={() => setShowRetraitHist(true)}
                style={{
                  background: 'rgba(255, 255, 255, 0.08)',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  color: '#e2e8f0', padding: '11px 8px', borderRadius: 12,
                  fontSize: '0.72rem', fontWeight: 800, cursor: 'pointer', display: 'flex',
                  alignItems: 'center', justifyContent: 'center', gap: 6
                }}
              >
                <i className="bi bi-clock-history" style={{ fontSize: '0.8rem' }} /> Historique
              </button>
            </div>
          </div>
        </div>

        {/* ── KYC ── */}
        <div style={{
          background: kycVerif === 'verifie' ? 'rgba(16,185,129,0.05)' : kycVerif === 'en_cours' ? 'rgba(245,158,11,0.05)' : 'rgba(239,68,68,0.05)',
          border: `1px solid ${kycVerif === 'verifie' ? '#10b981' : kycVerif === 'en_cours' ? '#f59e0b' : '#ef4444'}`,
          borderRadius: 16, padding: '12px 14px', marginBottom: 14,
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <i className={`bi bi-${kycVerif === 'verifie' ? 'patch-check-fill' : kycVerif === 'en_cours' ? 'hourglass-split' : kycVerif === 'rejete' ? 'x-octagon-fill' : 'patch-exclamation-fill'}`}
              style={{ fontSize: '1.3rem', color: kycVerif === 'verifie' ? '#10b981' : kycVerif === 'en_cours' ? '#f59e0b' : '#ef4444' }} />
            <div>
              <div style={{ fontWeight: 800, fontSize: '0.82rem', color: 'var(--mb-text-main)' }}>
                {kycVerif === 'verifie'  ? 'Profil V\u00e9rifi\u00e9 \u2713' :
                 kycVerif === 'en_cours' ? 'Vérification en cours…' :
                 kycVerif === 'rejete'   ? 'Dossier rejeté' : 'Identité non vérifiée'}
              </div>
              <div style={{ color: 'var(--mb-text-sub)', fontSize: '0.7rem', marginTop: 1 }}>+80% de réservations avec un profil vérifié</div>
            </div>
          </div>
          {(kycVerif === 'non_verifie' || kycVerif === 'rejete' || !kycVerif) && (
            <button onClick={() => setShowKycModal(true)}
              style={{ background: kycVerif === 'rejete' ? '#dc2626' : '#10b981', color: '#fff', border: 'none', padding: '7px 12px', borderRadius: 10, fontSize: '0.72rem', fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap' }}>
              {kycVerif === 'rejete' ? 'Resoumettre' : 'Vérifier'}
            </button>
          )}
        </div>

        {/* ── Stats rapides ── */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, marginBottom: 16 }}>
          {[
            { val: avgNote ? `${parseFloat(avgNote).toFixed(1)} ★` : '—', label: `Avis clients (${nbNotes})`, color: '#f59e0b', icon: 'bi-star-fill' },
            { val: `${acceptRate.toFixed(0)}%`,                            label: 'Taux d\'acceptation',        color: '#3b82f6', icon: 'bi-graph-up-arrow' },
            { val: servicesCount,                                           label: 'Services actifs',            color: '#10b981', icon: 'bi-grid-fill' },
            { val: `${points} pts`,                                         label: `Niveau ${badge.level}`,      color: badge.color, icon: badge.icon },
          ].map((s, i) => (
            <div key={i} style={{ background: 'var(--mb-card)', border: '1px solid var(--mb-border)', borderRadius: 16, padding: '14px 12px', display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 36, height: 36, borderRadius: 10, background: `${s.color}18`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <i className={`bi ${s.icon}`} style={{ color: s.color, fontSize: '1rem' }} />
              </div>
              <div>
                <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--mb-text-main)', lineHeight: 1 }}>{s.val}</div>
                <div style={{ color: 'var(--mb-text-sub)', fontSize: '0.68rem', marginTop: 2 }}>{s.label}</div>
              </div>
            </div>
          ))}
        </div>

        {/* ── Actions rapides ── */}
        <div style={{ marginBottom: 20 }}>
          <div style={{ color: 'var(--mb-text-sub)', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>Actions rapides</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 8 }}>
            {[
              { to: '/prestataire/ajouter-service', icon: 'bi-plus-circle-fill', label: 'Ajouter service',    color: '#10b981', bg: 'rgba(16,185,129,0.12)' },
              { to: '/prestataire/mes-services',    icon: 'bi-grid-fill',        label: 'Mes services',   color: '#3b82f6', bg: 'rgba(59,130,246,0.12)' },
              { to: '/prestataire/atelier',         icon: 'bi-shop',             label: 'Atelier',    color: '#f59e0b', bg: 'rgba(245,158,11,0.12)' },
            ].map((a, i) => (
              <button key={i} onClick={() => navigate(a.to)} style={{
                background: a.bg, border: `1px solid ${a.color}33`, borderRadius: 16,
                padding: '12px 6px', cursor: 'pointer', display: 'flex', flexDirection: 'column',
                alignItems: 'center', gap: 6, transition: 'all 0.2s',
              }}>
                <i className={`bi ${a.icon}`} style={{ fontSize: '1.2rem', color: a.color }} />
                <span style={{ color: 'var(--mb-text-muted)', fontSize: '0.63rem', fontWeight: 700, textAlign: 'center', lineHeight: 1.2 }}>{a.label}</span>
              </button>
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button onClick={() => setShowPortfolio(true)} style={{
              background: 'rgba(168,85,247,0.12)', border: '1px solid rgba(168,85,247,0.33)', borderRadius: 16,
              padding: '12px 6px', cursor: 'pointer', display: 'flex', flexDirection: 'column',
              alignItems: 'center', gap: 6, transition: 'all 0.2s',
            }}>
              <i className="bi bi-images" style={{ fontSize: '1.2rem', color: '#a855f7' }} />
              <span style={{ color: 'var(--mb-text-muted)', fontSize: '0.63rem', fontWeight: 700, textAlign: 'center', lineHeight: 1.2 }}>Mon Portfolio</span>
            </button>
            <button onClick={() => navigate('/reservations')} style={{
              background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.33)', borderRadius: 16,
              padding: '12px 6px', cursor: 'pointer', display: 'flex', flexDirection: 'column',
              alignItems: 'center', gap: 6, transition: 'all 0.2s',
            }}>
              <i className="bi bi-calendar-check-fill" style={{ fontSize: '1.2rem', color: '#f59e0b' }} />
              <span style={{ color: 'var(--mb-text-muted)', fontSize: '0.63rem', fontWeight: 700, textAlign: 'center', lineHeight: 1.2 }}>Toutes mes réservations</span>
            </button>
          </div>
        </div>

        {/* ── Onglets ── */}
        <div style={{ display: 'flex', background: 'var(--mb-card)', borderRadius: 14, padding: 4, marginBottom: 18, gap: 4, border: '1px solid var(--mb-border)' }}>
          {[
            { id: 'demandes',  label: `Demandes (${pendingReq.length + waitPayReq.length})` },
            { id: 'active',    label: `En cours (${activeMiss.length})` },
            { id: 'archive',   label: `Historique (${finishedMiss.length})` },
          ].map(t => (
            <button key={t.id} onClick={() => setActiveTab(t.id)} style={{
              flex: 1, padding: '10px 4px', borderRadius: 10, border: 'none',
              background: activeTab === t.id ? '#10b981' : 'transparent',
              color: activeTab === t.id ? '#fff' : 'var(--mb-text-muted)',
              fontWeight: 800, fontSize: '0.72rem', cursor: 'pointer', transition: 'all 0.2s',
            }}>
              {t.label}
            </button>
          ))}
        </div>

        {/* ── Contenu onglets ── */}
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {[1, 2].map(i => <div key={i} style={{ background: 'var(--mb-card)', borderRadius: 20, height: 140, opacity: 0.4 }} />)}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

            {/* ── DEMANDES (en_attente) + EN ATTENTE PAIEMENT ── */}
            {activeTab === 'demandes' && (
              <>
                {pendingReq.length === 0 && waitPayReq.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '40px 20px', background: 'var(--mb-card)', borderRadius: 20, border: '1px solid var(--mb-border)' }}>
                    <i className="bi bi-mailbox" style={{ fontSize: '2.5rem', color: 'var(--mb-text-sub)' }} />
                    <p style={{ color: 'var(--mb-text-muted)', marginTop: 12, fontSize: '0.85rem' }}>Aucune demande en attente.</p>
                  </div>
                ) : (
                  <>
                    {/* Section : Nouvelles demandes */}
                    {pendingReq.length > 0 && (
                      <>
                        <div style={{ fontSize: '0.72rem', color: '#f59e0b', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                          <i className="bi bi-hourglass-split" /> Nouvelles demandes ({pendingReq.length})
                        </div>
                        {pendingReq.map(d => (
                          <DemandeCard key={d.id} r={d} onConfirmer={handleConfirmer} onRefuser={id => showPopup('Refuser', 'Refuser cette demande ?', 'warning', () => handleRefuser(id))} onDevis={openQuoteModal} onChat={handleChat} onViewMedia={setLightboxMedia} />
                        ))}
                      </>
                    )}

                    {/* Section : En attente de paiement client */}
                    {waitPayReq.length > 0 && (
                      <>
                        <div style={{ fontSize: '0.72rem', color: '#3b82f6', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', marginTop: 4 }}>
                          <i className="bi bi-credit-card-fill" /> En attente de paiement client ({waitPayReq.length})
                        </div>
                        {waitPayReq.map(d => (
                          <WaitPayCard key={d.id} r={d} onChat={handleChat} onDevis={openQuoteModal} onIntervenir={handleIntervenir} onTerminer={id => showPopup('Terminer', 'Marquer la mission comme terminée ?', 'info', () => handleTerminer(id))} />
                        ))}
                      </>
                    )}
                  </>
                )}
              </>
            )}

            {/* ── MISSIONS ACTIVES (confirmee + en_cours) ── */}
            {activeTab === 'active' && (
              activeMiss.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px 20px', background: 'var(--mb-card)', borderRadius: 20, border: '1px solid var(--mb-border)' }}>
                  <i className="bi bi-briefcase" style={{ fontSize: '2.5rem', color: 'var(--mb-text-sub)' }} />
                  <p style={{ color: 'var(--mb-text-muted)', marginTop: 12, fontSize: '0.85rem' }}>Aucune mission active en cours.</p>
                </div>
              ) : activeMiss.map(d => (
                <ActiveCard key={d.id} r={d} onDemarrer={handleDemarrer} onTerminer={id => showPopup('Terminer', 'Marquer la mission comme terminée ?', 'info', () => handleTerminer(id))} onChat={handleChat} onIntervenir={handleIntervenir} onDevis={openQuoteModal} onViewMedia={setLightboxMedia} />
              ))
            )}

            {/* ── HISTORIQUE ── */}
            {activeTab === 'archive' && (
              finishedMiss.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px 20px', background: 'var(--mb-card)', borderRadius: 20, border: '1px solid var(--mb-border)' }}>
                  <i className="bi bi-folder" style={{ fontSize: '2.5rem', color: 'var(--mb-text-sub)' }} />
                  <p style={{ color: 'var(--mb-text-muted)', marginTop: 12, fontSize: '0.85rem' }}>Aucune mission dans l'historique.</p>
                </div>
              ) : finishedMiss.map(d => (
                <ArchiveCard key={d.id} r={d} />
              ))
            )}
          </div>
        )}
      </main>

      {/* ════════════════════════════ MODALS ════════════════════════════ */}

      {/* ── Modal Proposer un devis ── */}
      {showQuoteModal && selectedDemande && (
        <>
          <div className="mb-sheet-overlay" onClick={() => setShowQuoteModal(false)} />
          <div className="mb-sheet-content">
            <div className="mb-sheet-handle" />
            <h3 style={{ fontFamily: 'Outfit', fontSize: '1.1rem', fontWeight: 800, color: 'var(--mb-text-main)', marginBottom: 4 }}>
              Proposer un devis
            </h3>
            <p style={{ color: 'var(--mb-text-muted)', fontSize: '0.8rem', marginBottom: 18 }}>
              Pour {selectedDemande.client?.first_name || selectedDemande.client?.username || 'le client'} — {selectedDemande.service?.nom || 'service'}
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 20 }}>
              <div>
                <label style={{ fontSize: '0.78rem', color: 'var(--mb-text-muted)', display: 'block', marginBottom: 6, fontWeight: 700 }}>Tarif estimé (FCFA) *</label>
                <input type="number" value={quotePrice} onChange={e => setQuotePrice(e.target.value)} placeholder="Ex: 15000"
                  style={{ width: '100%', padding: '12px 14px', background: 'var(--mb-bg)', border: '1.5px solid var(--mb-input-border)', borderRadius: 12, color: '#fff', fontSize: '0.92rem', boxSizing: 'border-box' }} />
              </div>
              <div>
                <label style={{ fontSize: '0.78rem', color: 'var(--mb-text-muted)', display: 'block', marginBottom: 6, fontWeight: 700 }}>Remarques (optionnel)</label>
                <textarea rows={3} value={quoteDetails} onChange={e => setQuoteDetails(e.target.value)}
                  placeholder="Main d'œuvre, matériaux inclus…"
                  style={{ width: '100%', padding: '12px', background: 'var(--mb-bg)', border: '1.5px solid var(--mb-input-border)', borderRadius: 12, color: '#fff', fontSize: '0.85rem', outline: 'none', resize: 'none', fontFamily: 'inherit', boxSizing: 'border-box' }} />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => setShowQuoteModal(false)} style={{ flex: 1, padding: 12, borderRadius: 12, border: '1px solid var(--mb-border)', background: 'transparent', color: 'var(--mb-text-muted)', fontWeight: 700, cursor: 'pointer' }}>
                Annuler
              </button>
              <button onClick={handleSendProposal} style={{ flex: 2, padding: 12, borderRadius: 12, border: 'none', background: '#10b981', color: '#fff', fontWeight: 800, fontSize: '0.9rem', cursor: 'pointer' }}>
                <i className="bi bi-send-fill" /> Envoyer le devis
              </button>
            </div>
          </div>
        </>
      )}

      {/* ── Modal Retrait ── */}
      {showRetrait && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div className="mb-sheet-overlay" onClick={() => setShowRetrait(false)} style={{ position: 'absolute', inset: 0 }} />
          <div style={{ position: 'relative', background: 'var(--mb-card)', width: '100%', maxWidth: 380, borderRadius: 24, padding: 24, zIndex: 10000, boxShadow: '0 20px 60px rgba(0,0,0,0.5)', border: '1.5px solid rgba(255,255,255,0.08)' }}>
            <h3 style={{ margin: '0 0 4px', fontFamily: 'Outfit', fontSize: '1.1rem', fontWeight: 800, color: 'var(--mb-text-main)' }}>
              <i className="bi bi-arrow-up-right-circle-fill" style={{ color: '#3b82f6', marginRight: 8 }} />Demander un retrait
            </h3>
            <p style={{ margin: '0 0 20px', color: 'var(--mb-text-sub)', fontSize: '0.82rem' }}>
              Solde actuel : <strong style={{ color: '#10b981' }}>{solde.toLocaleString()} FCFA</strong>
            </p>
            <form onSubmit={handleRetrait}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 20 }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--mb-text-muted)', fontWeight: 700, marginBottom: 6 }}>Montant (FCFA)</label>
                  <input type="number" required value={retraitAmount} onChange={e => setRetraitAmount(e.target.value)} placeholder="Ex: 5000"
                    style={{ width: '100%', padding: '12px 14px', background: 'var(--mb-bg)', border: '1.5px solid var(--mb-input-border)', borderRadius: 12, color: '#fff', fontSize: '0.92rem', boxSizing: 'border-box' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--mb-text-muted)', fontWeight: 700, marginBottom: 6 }}>Méthode</label>
                  <select value={retraitMethode} onChange={e => setRetraitMethode(e.target.value)}
                    style={{ width: '100%', padding: '12px 14px', background: 'var(--mb-bg)', border: '1.5px solid var(--mb-input-border)', borderRadius: 12, color: '#fff', fontSize: '0.88rem', boxSizing: 'border-box' }}>
                    <option value="flooz">Flooz</option>
                    <option value="tmoney">T-Money / Mix</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--mb-text-muted)', fontWeight: 700, marginBottom: 6 }}>Numéro de paiement</label>
                  <input type="text" required value={retraitNumero} onChange={e => setRetraitNumero(e.target.value)} placeholder="Ex: 97430290"
                    style={{ width: '100%', padding: '12px 14px', background: 'var(--mb-bg)', border: '1.5px solid var(--mb-input-border)', borderRadius: 12, color: '#fff', fontSize: '0.92rem', boxSizing: 'border-box' }} />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" onClick={() => setShowRetrait(false)}
                  style={{ flex: 1, padding: 12, borderRadius: 12, border: '1px solid var(--mb-border)', background: 'transparent', color: 'var(--mb-text-muted)', fontWeight: 700, cursor: 'pointer' }}>
                  Annuler
                </button>
                <button type="submit" disabled={retraitLoading}
                  style={{ flex: 2, padding: 12, borderRadius: 12, border: 'none', background: '#3b82f6', color: '#fff', fontWeight: 800, cursor: retraitLoading ? 'not-allowed' : 'pointer', opacity: retraitLoading ? 0.7 : 1 }}>
                  {retraitLoading ? 'Envoi…' : 'Confirmer le retrait'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal Historique des retraits ── */}
      {showRetraitHist && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'flex-end', padding: 0 }}>
          <div className="mb-sheet-overlay" onClick={() => setShowRetraitHist(false)} style={{ position: 'absolute', inset: 0 }} />
          <div style={{ position: 'relative', background: 'var(--mb-card)', width: '100%', borderRadius: '24px 24px 0 0', padding: 24, zIndex: 10000, maxHeight: '80vh', overflowY: 'auto', boxShadow: '0 -20px 60px rgba(0,0,0,0.5)' }}>
            <div className="mb-sheet-handle" />
            <h3 style={{ margin: '0 0 18px', fontFamily: 'Outfit', fontSize: '1.1rem', fontWeight: 800, color: 'var(--mb-text-main)' }}>
              <i className="bi bi-cash-stack" style={{ color: '#10b981', marginRight: 8 }} />Historique des retraits
            </h3>
            {retraitHistory.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '30px 0', color: 'var(--mb-text-sub)' }}>
                <i className="bi bi-wallet" style={{ fontSize: '2rem', display: 'block', marginBottom: 10 }} />
                Aucun retrait effectué.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {retraitHistory.map(r => {
                  const ok  = r.statut === 'validee';
                  const rej = r.statut === 'rejetee';
                  return (
                    <div key={r.id} style={{ background: 'var(--mb-bg)', borderRadius: 14, padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontWeight: 800, color: 'var(--mb-text-main)', fontSize: '0.9rem' }}>{Number(r.montant).toLocaleString()} FCFA</div>
                        <div style={{ color: 'var(--mb-text-sub)', fontSize: '0.73rem', marginTop: 2 }}>
                          {r.methode?.toUpperCase()} · {r.numero_paiement} · {fmtDate(r.date_demande)}
                        </div>
                        {r.notes_admin && <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.72rem', marginTop: 2, fontStyle: 'italic' }}>{r.notes_admin}</div>}
                      </div>
                      <span style={{
                        background: ok ? 'rgba(16,185,129,0.15)' : rej ? 'rgba(239,68,68,0.15)' : 'rgba(245,158,11,0.15)',
                        color: ok ? '#10b981' : rej ? '#ef4444' : '#f59e0b',
                        padding: '4px 10px', borderRadius: 10, fontSize: '0.7rem', fontWeight: 800, whiteSpace: 'nowrap',
                      }}>
                        <i className={`bi bi-${ok ? 'check-circle-fill' : rej ? 'x-circle-fill' : 'clock-fill'}`} />
                        {' '}{ok ? 'Validée' : rej ? 'Rejetée' : 'En attente'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Modal KYC ── */}
      {showKycModal && (
        <>
          <div className="mb-sheet-overlay" onClick={() => setShowKycModal(false)} />
          <div className="mb-sheet-content">
            <div className="mb-sheet-handle" />
            <h3 style={{ fontFamily: 'Outfit', fontSize: '1.1rem', fontWeight: 800, color: 'var(--mb-text-main)', marginBottom: 4 }}>
              <i className="bi bi-patch-check-fill" style={{ color: '#10b981', marginRight: 8 }} />Vérification d'identité (KYC)
            </h3>
            <p style={{ color: 'var(--mb-text-muted)', fontSize: '0.8rem', marginBottom: 18, lineHeight: 1.5 }}>
              Votre dossier sera examiné dans les 24-48h. Vous recevrez une notification dès la validation.
            </p>
            <div style={{ background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.2)', borderRadius: 12, padding: 12, marginBottom: 16, fontSize: '0.78rem', color: '#60a5fa' }}>
              <i className="bi bi-info-circle-fill" style={{ marginRight: 6 }} />
              Formats acceptés : JPG, PNG, PDF · Max 5 Mo par fichier
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 20 }}>
              {/* Pièce d'identité */}
              <div>
                <label style={{ fontSize: '0.78rem', color: 'var(--mb-text-muted)', display: 'block', marginBottom: 8, fontWeight: 700 }}>
                  <i className="bi bi-card-text" style={{ color: '#3b82f6', marginRight: 6 }} />Pièce d'identité (CNI, Passeport) *
                </label>
                {kycDocIdentite && (
                  <div style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 12, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                    <i className="bi bi-file-earmark-image-fill" style={{ color: '#10b981', fontSize: '1.2rem' }} />
                    <div style={{ flex: 1, overflow: 'hidden' }}>
                      <div style={{ color: 'var(--mb-text-main)', fontSize: '0.82rem', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{kycDocIdentite.name}</div>
                      <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.72rem' }}>{(kycDocIdentite.size / 1024).toFixed(0)} Ko</div>
                    </div>
                    <button onClick={() => setKycDocIdentite(null)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', fontSize: '1rem' }}>×</button>
                  </div>
                )}
                <input
                  id="kyc-identite-input"
                  type="file"
                  accept="image/*,application/pdf"
                  style={{ display: 'none' }}
                  onChange={e => setKycDocIdentite(e.target.files[0])}
                />
                <input
                  id="kyc-identite-camera"
                  type="file"
                  accept="image/*"
                  capture="environment"
                  style={{ display: 'none' }}
                  onChange={e => setKycDocIdentite(e.target.files[0])}
                />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <button type="button" onClick={() => document.getElementById('kyc-identite-input').click()}
                    style={{ background: 'var(--mb-bg)', border: '1.5px dashed rgba(59,130,246,0.4)', borderRadius: 14, padding: 14, color: 'var(--mb-text-muted)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                    <i className="bi bi-images" style={{ fontSize: '1.4rem', color: '#3b82f6' }} />
                    <span style={{ fontSize: '0.72rem', fontWeight: 700 }}>Galerie / Fichier</span>
                  </button>
                  <button type="button" onClick={() => document.getElementById('kyc-identite-camera').click()}
                    style={{ background: 'var(--mb-bg)', border: '1.5px dashed rgba(59,130,246,0.4)', borderRadius: 14, padding: 14, color: 'var(--mb-text-muted)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                    <i className="bi bi-camera-fill" style={{ fontSize: '1.4rem', color: '#3b82f6' }} />
                    <span style={{ fontSize: '0.72rem', fontWeight: 700 }}>Appareil photo</span>
                  </button>
                </div>
              </div>

              {/* Diplôme / Attestation */}
              <div>
                <label style={{ fontSize: '0.78rem', color: 'var(--mb-text-muted)', display: 'block', marginBottom: 8, fontWeight: 700 }}>
                  <i className="bi bi-award-fill" style={{ color: '#10b981', marginRight: 6 }} />Diplôme / Attestation (optionnel)
                </label>
                {kycDocCertif && (
                  <div style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 12, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                    <i className="bi bi-file-earmark-image-fill" style={{ color: '#10b981', fontSize: '1.2rem' }} />
                    <div style={{ flex: 1, overflow: 'hidden' }}>
                      <div style={{ color: 'var(--mb-text-main)', fontSize: '0.82rem', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{kycDocCertif.name}</div>
                      <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.72rem' }}>{(kycDocCertif.size / 1024).toFixed(0)} Ko</div>
                    </div>
                    <button onClick={() => setKycDocCertif(null)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', fontSize: '1rem' }}>×</button>
                  </div>
                )}
                <input
                  id="kyc-certif-input"
                  type="file"
                  accept="image/*,application/pdf"
                  style={{ display: 'none' }}
                  onChange={e => setKycDocCertif(e.target.files[0])}
                />
                <input
                  id="kyc-certif-camera"
                  type="file"
                  accept="image/*"
                  capture="environment"
                  style={{ display: 'none' }}
                  onChange={e => setKycDocCertif(e.target.files[0])}
                />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <button type="button" onClick={() => document.getElementById('kyc-certif-input').click()}
                    style={{ background: 'var(--mb-bg)', border: '1.5px dashed rgba(16,185,129,0.4)', borderRadius: 14, padding: 14, color: 'var(--mb-text-muted)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                    <i className="bi bi-images" style={{ fontSize: '1.4rem', color: '#10b981' }} />
                    <span style={{ fontSize: '0.72rem', fontWeight: 700 }}>Galerie / Fichier</span>
                  </button>
                  <button type="button" onClick={() => document.getElementById('kyc-certif-camera').click()}
                    style={{ background: 'var(--mb-bg)', border: '1.5px dashed rgba(16,185,129,0.4)', borderRadius: 14, padding: 14, color: 'var(--mb-text-muted)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                    <i className="bi bi-camera-fill" style={{ fontSize: '1.4rem', color: '#10b981' }} />
                    <span style={{ fontSize: '0.72rem', fontWeight: 700 }}>Appareil photo</span>
                  </button>
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => setShowKycModal(false)} style={{ flex: 1, padding: 12, borderRadius: 12, border: '1px solid var(--mb-border)', background: 'transparent', color: 'var(--mb-text-muted)', fontWeight: 700, cursor: 'pointer' }}>
                Annuler
              </button>
              <button onClick={handleKycSubmit} disabled={kycUploading} style={{ flex: 2, padding: 12, borderRadius: 12, border: 'none', background: '#10b981', color: '#fff', fontWeight: 800, cursor: kycUploading ? 'not-allowed' : 'pointer', opacity: kycUploading ? 0.7 : 1 }}>
                {kycUploading ? 'Envoi…' : <><i className="bi bi-cloud-upload-fill" /> Soumettre le dossier</>}
              </button>
            </div>
          </div>
        </>
      )}

      {/* ── Modal Portfolio ── */}
      {showPortfolio && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'flex-end' }}>
          <div className="mb-sheet-overlay" onClick={() => setShowPortfolio(false)} style={{ position: 'absolute', inset: 0 }} />
          <div style={{ position: 'relative', background: 'var(--mb-card)', width: '100%', borderRadius: '24px 24px 0 0', padding: 24, zIndex: 10000, maxHeight: '85vh', overflowY: 'auto' }}>
            <div className="mb-sheet-handle" />
            <h3 style={{ margin: '0 0 18px', fontFamily: 'Outfit', fontSize: '1.1rem', fontWeight: 800, color: 'var(--mb-text-main)' }}>
              <i className="bi bi-images" style={{ color: '#a855f7', marginRight: 8 }} />Mon Portfolio de Réalisations
            </h3>

            {/* Ajout portfolio - style identique à l'ajout de photos service */}
            <div style={{ background: 'var(--mb-bg)', borderRadius: 16, padding: 16, marginBottom: 18, border: '1px solid rgba(255,255,255,0.06)' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--mb-text-muted)', fontWeight: 700, marginBottom: 12 }}>Ajouter des réalisations</div>

              {/* Prévisualisation des fichiers sélectionnés */}
              {portfolioFiles.length > 0 && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
                  {portfolioFiles.map((f, idx) => (
                    <div key={idx} style={{ position: 'relative', width: 60, height: 60, borderRadius: 10, overflow: 'hidden', border: '2px solid #a855f7' }}>
                      <img src={URL.createObjectURL(f)} alt="preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      <button
                        onClick={() => setPortfolioFiles(prev => prev.filter((_, i) => i !== idx))}
                        style={{ position: 'absolute', top: 1, right: 1, background: 'rgba(0,0,0,0.6)', border: 'none', color: '#fff', width: 18, height: 18, borderRadius: '50%', fontSize: '0.65rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                      >✕</button>
                    </div>
                  ))}
                </div>
              )}

              {/* Inputs cachés */}
              <input
                ref={portfolioInputRef}
                type="file"
                multiple
                accept="image/*"
                style={{ display: 'none' }}
                onChange={e => setPortfolioFiles(Array.from(e.target.files))}
              />
              <input
                id="portfolio-camera-input"
                type="file"
                multiple
                accept="image/*"
                capture="environment"
                style={{ display: 'none' }}
                onChange={e => setPortfolioFiles(prev => [...prev, ...Array.from(e.target.files)])}
              />

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {/* Boutons galerie / caméra */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <button type="button" onClick={() => portfolioInputRef.current?.click()}
                    style={{ background: 'var(--mb-card)', border: '1.5px dashed rgba(168,85,247,0.4)', borderRadius: 14, padding: 16, color: 'var(--mb-text-muted)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                    <i className="bi bi-images" style={{ fontSize: '1.6rem', color: '#a855f7' }} />
                    <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>Galerie</span>
                  </button>
                  <button type="button" onClick={() => document.getElementById('portfolio-camera-input').click()}
                    style={{ background: 'var(--mb-card)', border: '1.5px dashed rgba(168,85,247,0.4)', borderRadius: 14, padding: 16, color: 'var(--mb-text-muted)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                    <i className="bi bi-camera-fill" style={{ fontSize: '1.6rem', color: '#a855f7' }} />
                    <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>Appareil</span>
                  </button>
                </div>
                <input type="text" placeholder="Description (ex: Pose de carrelage salon)" value={portfolioDesc} onChange={e => setPortfolioDesc(e.target.value)}
                  style={{ width: '100%', padding: '10px 14px', background: 'var(--mb-card)', border: '1px solid var(--mb-border)', borderRadius: 12, color: '#fff', fontSize: '0.85rem', outline: 'none', boxSizing: 'border-box' }} />
                <div style={{ color: portfolioFiles.length > 0 ? '#a855f7' : '#64748b', fontSize: '0.72rem', fontWeight: 700 }}>
                  {portfolioFiles.length} image(s) sélectionnée(s)
                </div>
                <button onClick={handlePortfolioAdd} disabled={portfolioLoading || portfolioFiles.length === 0}
                  style={{ padding: '10px', borderRadius: 12, border: 'none', background: portfolioFiles.length === 0 ? '#334155' : 'linear-gradient(135deg,#7c3aed,#0284c7)', color: '#fff', fontWeight: 800, fontSize: '0.85rem', cursor: portfolioLoading || portfolioFiles.length === 0 ? 'not-allowed' : 'pointer', opacity: portfolioFiles.length === 0 ? 0.6 : 1 }}>
                  {portfolioLoading ? 'Téléversement…' : <><i className="bi bi-cloud-arrow-up-fill" /> Ajouter au portfolio</>}
                </button>
              </div>
            </div>

            {/* Galerie */}
            {portfolioItems.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '30px', border: '2px dashed rgba(255,255,255,0.08)', borderRadius: 16 }}>
                <i className="bi bi-camera" style={{ fontSize: '2rem', color: '#334155', display: 'block', marginBottom: 8 }} />
                <span style={{ color: 'var(--mb-text-sub)', fontSize: '0.82rem' }}>Portfolio vide. Ajoutez vos premières réalisations !</span>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
                {portfolioItems.map(item => (
                  <div key={item.id} style={{ position: 'relative', borderRadius: 14, overflow: 'hidden', aspectRatio: '1' }}>
                    <img src={item.image_url} alt={item.description || ''} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    <button onClick={() => handlePortfolioDelete(item.id)} style={{ position: 'absolute', top: 4, right: 4, background: 'rgba(239,68,68,0.9)', border: 'none', color: 'white', width: 22, height: 22, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontSize: '0.65rem' }}>
                      <i className="bi bi-trash-fill" />
                    </button>
                    {item.description && (
                      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, background: 'rgba(0,0,0,0.65)', padding: '4px 6px', fontSize: '0.62rem', color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {item.description}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Popup générique ── */}
      {popup.show && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div className="mb-sheet-overlay" onClick={() => !popup.callback && setPopup(p => ({ ...p, show: false }))} style={{ position: 'absolute', inset: 0 }} />
          <div style={{ position: 'relative', background: 'var(--mb-card)', width: '100%', maxWidth: 340, borderRadius: 24, padding: 22, zIndex: 100000, boxShadow: '0 20px 50px rgba(0,0,0,0.5)', border: '1.5px solid rgba(255,255,255,0.08)', textAlign: 'center', animation: 'mbScaleUp 0.3s cubic-bezier(0.34,1.56,0.64,1)' }}>
            <div style={{ width: 50, height: 50, borderRadius: '50%', margin: '0 auto 14px', background: popup.type === 'success' ? 'rgba(16,185,129,0.12)' : popup.type === 'warning' ? 'rgba(239,68,68,0.12)' : 'rgba(59,130,246,0.12)', color: popup.type === 'success' ? '#10b981' : popup.type === 'warning' ? '#ef4444' : '#3b82f6', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.6rem' }}>
              <i className={`bi ${popup.type === 'success' ? 'bi-check-lg' : popup.type === 'warning' ? 'bi-exclamation-triangle-fill' : 'bi-info-circle-fill'}`} />
            </div>
            <h4 style={{ margin: '0 0 8px', fontSize: '1.05rem', fontWeight: 800, color: 'var(--mb-text-main)', fontFamily: 'Outfit' }}>{popup.title}</h4>
            <p style={{ margin: '0 0 20px', fontSize: '0.82rem', color: 'var(--mb-text-muted)', lineHeight: 1.5 }}>{popup.message}</p>
            <div style={{ display: 'flex', gap: 10 }}>
              {popup.callback && (
                <button onClick={() => setPopup({ show: false })} style={{ flex: 1, padding: 12, borderRadius: 12, border: '1px solid var(--mb-border)', background: 'transparent', color: 'var(--mb-text-muted)', fontWeight: 700, cursor: 'pointer' }}>
                  Annuler
                </button>
              )}
              <button onClick={() => { setPopup({ show: false }); if (popup.callback) popup.callback(); }}
                style={{ flex: 1, padding: 12, borderRadius: 12, border: 'none', background: popup.callback ? '#ef4444' : '#10b981', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
                {popup.callback ? 'Confirmer' : 'OK'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Toast ── */}
      {toast && (
        <div style={{ position: 'fixed', bottom: 90, left: '50%', transform: 'translateX(-50%)', background: 'var(--mb-card)', border: '1px solid rgba(16,185,129,0.3)', color: '#10b981', padding: '10px 20px', borderRadius: 14, fontWeight: 700, fontSize: '0.85rem', zIndex: 99998, boxShadow: '0 8px 24px rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap' }}>
          <i className="bi bi-check-circle-fill" /> {toast}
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
          ) : (
            <video src={lightboxMedia.url} controls autoPlay style={{ maxWidth: '100%', maxHeight: '80vh', borderRadius: 8 }} />
          )}
        </div>
      )}

      <MobileBottomNav />
    </>
  );
}

/* ============================================================================================================ 
   SOUS-COMPOSANTS CARTES
============================================================================================================ */

function DemandeCard({ r, onConfirmer, onRefuser, onDevis, onChat, onViewMedia }) {
  const [localLoading, setLocalLoading] = React.useState(null); // 'confirmer' | 'refuser'
  const clientName = `${r.client?.first_name || ''} ${r.client?.last_name || ''}`.trim() || r.client?.username || 'Client';
  const dateStr    = r.date_debut ? new Date(r.date_debut).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : null;

  const handleConfirmer = async () => {
    setLocalLoading('confirmer');
    try { await onConfirmer(r.id); } finally { setLocalLoading(null); }
  };
  const handleRefuser = async () => {
    setLocalLoading('refuser');
    try { await onRefuser(r.id); } finally { setLocalLoading(null); }
  };

  const photos = [r.photo_1_url, r.photo_2_url, r.photo_3_url, r.photo_4_url, r.photo_5_url].map(getMediaUrl).filter(Boolean);
  const video = getMediaUrl(r.video_url);
  const audio = getMediaUrl(r.audio_url);
  const hasMedia = photos.length > 0 || video || audio;

  return (
    <div style={{ background: 'var(--mb-card)', borderRadius: 18, padding: 16, boxShadow: '0 4px 12px var(--mb-shadow)', border: '1px solid var(--mb-border)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
        <div>
          <span style={{ background: 'rgba(245,158,11,0.12)', color: '#f59e0b', padding: '3px 8px', borderRadius: 8, fontSize: '0.68rem', fontWeight: 800 }}>
            {r.service?.nom || 'Prestation'}
          </span>
          <h3 style={{ fontFamily: 'Outfit', fontSize: '1rem', color: 'var(--mb-text-main)', margin: '6px 0 2px', fontWeight: 800 }}>{clientName}</h3>
        </div>
        {dateStr && <span style={{ color: 'var(--mb-text-sub)', fontSize: '0.72rem', whiteSpace: 'nowrap' }}>{dateStr}</span>}
      </div>
      <div style={{ fontSize: '0.78rem', color: 'var(--mb-text-muted)', marginBottom: 4, display: 'flex', flexDirection: 'column', gap: 3 }}>
        {r.lieu && <div><i className="bi bi-geo-alt-fill" style={{ color: '#10b981', marginRight: 4 }} />{r.lieu}</div>}
        {r.moyen_paiement && <div><i className="bi bi-credit-card" style={{ color: '#38bdf8', marginRight: 4 }} />{r.moyen_paiement}</div>}
        {r.notes && <div style={{ fontStyle: 'italic', color: 'var(--mb-text-sub)' }}>« {r.notes} »</div>}
        {r.montant > 0 && <div><i className="bi bi-cash-stack" style={{ color: '#10b981', marginRight: 4 }} />{Number(r.montant).toLocaleString()} FCFA</div>}
      </div>

      {/* Médias joints par le client */}
      {hasMedia && (
        <div style={{ marginTop: 12, background: 'var(--mb-input-bg)', borderRadius: 12, padding: 12, border: '1px solid var(--mb-border)' }}>
          <div style={{ color: 'var(--mb-text-sub)', fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 5 }}>
            <i className="bi bi-paperclip" style={{ color: '#38bdf8' }} /> Fichiers du client
          </div>
          {photos.length > 0 && (
            <div style={{ marginBottom: 10 }}>
              <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.68rem', fontWeight: 700, marginBottom: 6 }}>
                <i className="bi bi-images" style={{ marginRight: 4, color: '#a855f7' }} />Photos ({photos.length})
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 }}>
                {photos.map((url, idx) => (
                  <div key={idx} onClick={() => onViewMedia && onViewMedia({ url, type: 'image' })} style={{ display: 'block', aspectRatio: '1', borderRadius: 8, overflow: 'hidden', border: '1px solid var(--mb-border)', cursor: 'pointer' }}>
                    <img src={url} alt={`Photo ${idx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </div>
                ))}
              </div>
            </div>
          )}
           {video && (
            <div style={{ marginBottom: 10 }}>
              <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.68rem', fontWeight: 700, marginBottom: 6 }}>
                <i className="bi bi-camera-video-fill" style={{ marginRight: 4, color: '#f59e0b' }} />Vidéo
              </div>
              <video controls src={video} style={{ width: '100%', borderRadius: 10, maxHeight: 180, background: '#000', border: '1px solid var(--mb-border)' }} />
            </div>
          )}
          {audio && (
            <div>
              <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.68rem', fontWeight: 700, marginBottom: 6 }}>
                <i className="bi bi-mic-fill" style={{ marginRight: 4, color: '#10b981' }} />Note vocale
              </div>
              <audio controls src={audio} style={{ width: '100%', borderRadius: 10 }} />
            </div>
          )}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 12 }}>
        <button
          onClick={handleRefuser}
          disabled={!!localLoading}
          style={{ padding: '9px 4px', borderRadius: 10, border: '1px solid rgba(239,68,68,0.3)', background: 'rgba(239,68,68,0.08)', color: '#ef4444', fontSize: '0.78rem', fontWeight: 800, cursor: localLoading ? 'not-allowed' : 'pointer', opacity: localLoading === 'refuser' ? 0.7 : 1 }}>
          {localLoading === 'refuser'
            ? <span style={{ display: 'inline-block', width: 12, height: 12, border: '2px solid rgba(239,68,68,0.3)', borderTop: '2px solid #ef4444', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
            : <><i className="bi bi-x-lg" /> Refuser</>}
        </button>
        <button
          onClick={handleConfirmer}
          disabled={!!localLoading}
          style={{ padding: '9px 4px', borderRadius: 10, border: 'none', background: '#10b981', color: '#fff', fontSize: '0.78rem', fontWeight: 800, cursor: localLoading ? 'not-allowed' : 'pointer', opacity: localLoading === 'confirmer' ? 0.7 : 1 }}>
          {localLoading === 'confirmer'
            ? <span style={{ display: 'inline-block', width: 12, height: 12, border: '2px solid rgba(255,255,255,0.3)', borderTop: '2px solid #fff', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
            : <><i className="bi bi-check-circle-fill" /> Confirmer</>}
        </button>
      </div>
    </div>
  );
}

function WaitPayCard({ r, onChat, onDevis, onIntervenir, onTerminer }) {
  const clientName = `${r.client?.first_name || ''} ${r.client?.last_name || ''}`.trim() || r.client?.username || 'Client';
  const showFixPrice = !r.prix_fixe;
  // Intervenir disponible si prestataire se déplace chez le client et coordonnées GPS connues
  const prestataireSeDeplace = !r.client_se_deplace;
  const hasGps = r.latitude && r.longitude && prestataireSeDeplace;
  const isCashPayment = r.moyen_paiement === 'Cash' || r.moyen_paiement === 'Espèces' || String(r.moyen_paiement).toLowerCase().includes('espece') || String(r.moyen_paiement).toLowerCase().includes('espèces');

  return (
    <div style={{ background: 'var(--mb-card)', borderRadius: 18, padding: 16, border: '1px solid var(--mb-border)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
        <span style={{ background: 'rgba(59,130,246,0.12)', color: '#3b82f6', padding: '3px 8px', borderRadius: 8, fontSize: '0.68rem', fontWeight: 800 }}>
          {r.service?.nom || 'Prestation'}
        </span>
        <span style={{ color: '#3b82f6', fontWeight: 800, fontSize: '0.78rem' }}>
          {r.prix_fixe ? `${Number(r.montant || 0).toLocaleString()} FCFA` : 'Prix à fixer'}
        </span>
      </div>
      <h3 style={{ fontFamily: 'Outfit', fontSize: '0.95rem', color: 'var(--mb-text-main)', margin: '0 0 4px', fontWeight: 800 }}>{clientName}</h3>
      <p style={{ color: 'var(--mb-text-sub)', fontSize: '0.75rem', margin: '0 0 12px' }}>
        <i className="bi bi-clock-fill" style={{ marginRight: 4 }} />
        {showFixPrice ? 'Réservation confirmée. Fixez le prix final pour le client.' : 'En attente du paiement client…'}
      </p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <button onClick={() => onChat(r)} style={{ flex: '1 1 45%', padding: '9px', borderRadius: 10, border: '1px solid rgba(56,189,248,0.3)', background: 'rgba(56,189,248,0.08)', color: '#38bdf8', fontSize: '0.78rem', fontWeight: 800, cursor: 'pointer' }}>
          <i className="bi bi-chat-dots-fill" /> Contacter
        </button>
        {showFixPrice && (
          <button onClick={() => onDevis(r)} style={{ flex: '1 1 45%', padding: '9px', borderRadius: 10, border: 'none', background: '#10b981', color: '#fff', fontSize: '0.78rem', fontWeight: 800, cursor: 'pointer' }}>
            <i className="bi bi-tag-fill" /> Fixer le prix
          </button>
        )}
        {hasGps && onIntervenir && (
          <button onClick={() => onIntervenir(r)} style={{ flex: '1 1 90%', padding: '9px', borderRadius: 10, border: 'none', background: 'linear-gradient(135deg, #0284c7, #0369a1)', color: '#fff', fontSize: '0.78rem', fontWeight: 800, cursor: 'pointer' }}>
            <i className="bi bi-compass-fill" /> Intervenir (GPS)
          </button>
        )}
        {r.prix_fixe && isCashPayment && onTerminer && (
          <button onClick={() => onTerminer(r.id)} style={{ flex: '1 1 90%', padding: '9px', borderRadius: 10, border: 'none', background: 'linear-gradient(135deg, #10b981, #059669)', color: '#fff', fontSize: '0.78rem', fontWeight: 800, cursor: 'pointer' }}>
            <i className="bi bi-check-circle-fill" /> Terminer la mission
          </button>
        )}
      </div>
    </div>
  );
}


function ActiveCard({ r, onDemarrer, onTerminer, onChat, onIntervenir, onDevis, onViewMedia }) {
  const [localLoading, setLocalLoading] = React.useState(null); // 'demarrer' | 'terminer'
  const clientName = `${r.client?.first_name || ''} ${r.client?.last_name || ''}`.trim() || r.client?.username || 'Client';
  const isConfirmee = r.statut === 'confirmee';
  const isEnCours   = r.statut === 'en_cours';
  // Le prestataire intervient chez le client uniquement quand client_se_deplace === false
  const prestataireSeDeplace = !r.client_se_deplace;
  const hasGps = r.latitude && r.longitude && prestataireSeDeplace;

  const photos = [r.photo_1_url, r.photo_2_url, r.photo_3_url, r.photo_4_url, r.photo_5_url].map(getMediaUrl).filter(Boolean);
  const video = getMediaUrl(r.video_url);
  const audio = getMediaUrl(r.audio_url);
  const hasMedia = photos.length > 0 || video || audio;

  const handleDemarrer = async () => {
    setLocalLoading('demarrer');
    try { await onDemarrer(r.id); } finally { setLocalLoading(null); }
  };
  const handleTerminer = async () => {
    setLocalLoading('terminer');
    try { await onTerminer(r.id); } finally { setLocalLoading(null); }
  };

  return (
    <div style={{ background: 'var(--mb-card)', borderRadius: 18, padding: 16, border: '1px solid var(--mb-border)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
        <span style={{ background: isEnCours ? 'rgba(168,85,247,0.12)' : 'rgba(56,189,248,0.12)', color: isEnCours ? '#a855f7' : '#38bdf8', padding: '3px 8px', borderRadius: 8, fontSize: '0.68rem', fontWeight: 800 }}>
          {isEnCours ? '🛠 En cours' : '✅ Confirmée'}
        </span>
        <span style={{ color: '#10b981', fontWeight: 800, fontSize: '0.78rem' }}>
          {Number(r.montant || 0).toLocaleString()} FCFA
        </span>
      </div>
      <h3 style={{ fontFamily: 'Outfit', fontSize: '0.95rem', color: 'var(--mb-text-main)', margin: '0 0 4px', fontWeight: 800 }}>{clientName}</h3>
      <div style={{ fontSize: '0.78rem', color: 'var(--mb-text-muted)', marginBottom: 12, display: 'flex', flexDirection: 'column', gap: 2 }}>
        {r.service?.nom && <div>{r.service.nom}</div>}
        {r.lieu && <div><i className="bi bi-geo-alt" style={{ marginRight: 4 }} />{r.lieu}</div>}
        {/* Indication si client se déplace */}
        {r.client_se_deplace && (
          <div style={{ color: '#f59e0b', fontSize: '0.72rem', fontWeight: 700 }}>
            <i className="bi bi-person-walking" style={{ marginRight: 4 }} />Le client vient à l'atelier
          </div>
        )}
      </div>

      {/* Médias joints par le client */}
      {hasMedia && (
        <div style={{ marginBottom: 12, background: 'var(--mb-input-bg)', borderRadius: 12, padding: 12, border: '1px solid var(--mb-border)' }}>
          <div style={{ color: 'var(--mb-text-sub)', fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 5 }}>
            <i className="bi bi-paperclip" style={{ color: '#38bdf8' }} /> Fichiers du client
          </div>
          {photos.length > 0 && (
            <div style={{ marginBottom: 10 }}>
              <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.68rem', fontWeight: 700, marginBottom: 6 }}>
                <i className="bi bi-images" style={{ marginRight: 4, color: '#a855f7' }} />Photos ({photos.length})
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 }}>
                {photos.map((url, idx) => (
                  <div key={idx} onClick={() => onViewMedia && onViewMedia({ url, type: 'image' })} style={{ display: 'block', aspectRatio: '1', borderRadius: 8, overflow: 'hidden', border: '1px solid var(--mb-border)', cursor: 'pointer' }}>
                    <img src={url} alt={`Photo ${idx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </div>
                ))}
              </div>
            </div>
          )}
           {video && (
            <div style={{ marginBottom: 10 }}>
              <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.68rem', fontWeight: 700, marginBottom: 6 }}>
                <i className="bi bi-camera-video-fill" style={{ marginRight: 4, color: '#f59e0b' }} />Vidéo
              </div>
              <video controls src={video} style={{ width: '100%', borderRadius: 10, maxHeight: 180, background: '#000', border: '1px solid var(--mb-border)' }} />
            </div>
          )}
          {audio && (
            <div>
              <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.68rem', fontWeight: 700, marginBottom: 6 }}>
                <i className="bi bi-mic-fill" style={{ marginRight: 4, color: '#10b981' }} />Note vocale
              </div>
              <audio controls src={audio} style={{ width: '100%', borderRadius: 10 }} />
            </div>
          )}
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <button onClick={() => onChat(r)} style={{ flex: '1 1 45%', padding: '9px', borderRadius: 10, border: '1px solid rgba(56,189,248,0.3)', background: 'rgba(56,189,248,0.08)', color: '#38bdf8', fontSize: '0.75rem', fontWeight: 800, cursor: 'pointer' }}>
          <i className="bi bi-chat-dots-fill" /> Contacter
        </button>
        {!r.prix_fixe && (
          <button onClick={() => onDevis(r)} style={{ flex: '1 1 45%', padding: '9px', borderRadius: 10, border: '1px solid rgba(16,185,129,0.3)', background: 'rgba(16,185,129,0.08)', color: '#10b981', fontSize: '0.75rem', fontWeight: 800, cursor: 'pointer' }}>
            <i className="bi bi-tag-fill" /> Fixer Prix
          </button>
        )}
        {isConfirmee && (
          <button
            onClick={handleDemarrer}
            style={{ flex: '1 1 90%', padding: '9px', borderRadius: 10, border: 'none', background: '#a855f7', color: '#fff', fontSize: '0.75rem', fontWeight: 800, cursor: 'pointer' }}
          >
            <i className="bi bi-play-fill" /> Commencer la mission
          </button>
        )}
        {/* Intervenir (GPS) — uniquement si le prestataire se déplace chez le client et a la localisation */}
        {(isConfirmee || isEnCours) && hasGps && (
          <button onClick={() => onIntervenir(r)} style={{ flex: '1 1 45%', padding: '9px', borderRadius: 10, border: 'none', background: 'linear-gradient(135deg, #0284c7, #0369a1)', color: '#fff', fontSize: '0.75rem', fontWeight: 800, cursor: 'pointer' }}>
            <i className="bi bi-compass-fill" /> Intervenir
          </button>
        )}
        {/* Terminer la mission si paiement Espèces */}
        {(r.moyen_paiement === 'Cash' || r.moyen_paiement === 'Espèces' || String(r.moyen_paiement).toLowerCase().includes('espece') || String(r.moyen_paiement).toLowerCase().includes('espèces')) && (isConfirmee || isEnCours) && (
          <button
            onClick={() => onTerminer(r.id)}
            disabled={localLoading === 'terminer'}
            style={{ flex: '1 1 45%', padding: '9px', borderRadius: 10, border: 'none', background: 'linear-gradient(135deg, #10b981, #059669)', color: '#fff', fontSize: '0.75rem', fontWeight: 800, cursor: 'pointer', opacity: localLoading === 'terminer' ? 0.7 : 1 }}
          >
            <i className="bi bi-check-circle-fill" /> Terminer
          </button>
        )}
        {/* NOTE: Terminer, Litige et Évaluer sont réservés au client — pas au prestataire pour les autres moyens de paiement */}
      </div>
    </div>
  );
}

function ArchiveCard({ r }) {
  const clientName = `${r.client?.first_name || ''} ${r.client?.last_name || ''}`.trim() || r.client?.username || 'Client';
  const cfg = STATUT_CFG[r.statut] || { label: r.statut, color: 'var(--mb-text-muted)', icon: 'bi-circle' };
  return (
    <div style={{ background: 'var(--mb-card)', borderRadius: 18, padding: 14, opacity: 0.9, border: '1px solid var(--mb-border)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
        <span style={{ background: cfg.bg || 'rgba(148,163,184,0.1)', color: cfg.color, padding: '3px 8px', borderRadius: 8, fontSize: '0.68rem', fontWeight: 800 }}>
          <i className={`bi ${cfg.icon}`} /> {cfg.label}
        </span>
        <span style={{ color: 'var(--mb-text-sub)', fontWeight: 700, fontSize: '0.78rem' }}>
          {Number(r.montant || 0).toLocaleString()} FCFA
        </span>
      </div>
      <h3 style={{ fontFamily: 'Outfit', fontSize: '0.92rem', color: 'var(--mb-text-muted)', margin: '0 0 2px', fontWeight: 700 }}>{clientName}</h3>
      <div style={{ color: 'var(--mb-text-sub)', fontSize: '0.73rem' }}>{r.service?.nom || '—'}</div>
    </div>
  );
}

