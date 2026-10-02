import '../../styles/prestatairedashboard.css';
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, AreaChart, Area
} from 'recharts';
import api from '../../api/axios';
import { telechargerReleve } from '../../utils/releve';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';

const COLORS = ['#0284c7','#10b981','#f59e0b','#ef4444','#8b5cf6'];

const BADGES = [
  { level: 'Platine', min: 10, color: '#6366f1', bg: '#ede9fe', icon: 'bi-gem',         ring: 'rgba(99,102,241,0.3)' },
  { level: 'Or',      min: 5,  color: '#d97706', bg: '#fef3c7', icon: 'bi-trophy-fill', ring: 'rgba(217,119,6,0.3)' },
  { level: 'Bronze',  min: 0,  color: '#92400e', bg: '#fde8d8', icon: 'bi-award-fill',  ring: 'rgba(146,64,14,0.25)' },
];

function getBadge(n) { return BADGES.find(b => (n || 0) >= b.min) || BADGES[2]; }
function getPoints(stats) { return ((stats?.total_reservations || 0) * 10) + ((stats?.services_count || 0) * 5); }

const STATUT_LABEL = {
  en_attente:          { label: 'En attente',       color: '#d97706', bg: '#fef3c7', icon: 'clock-fill' },
  en_attente_paiement: { label: 'À payer',          color: '#2563eb', bg: '#dbeafe', icon: 'credit-card-fill' },
  confirmee:           { label: 'Confirmée',        color: '#059669', bg: '#d1fae5', icon: 'check-circle-fill' },
  en_cours:            { label: 'En cours',         color: '#7c3aed', bg: '#f3e8ff', icon: 'tools' },
  terminee:            { label: 'Terminée',         color: '#059669', bg: '#d1fae5', icon: 'flag-fill' },
  annulee:             { label: 'Annulée',          color: '#dc2626', bg: '#fee2e2', icon: 'x-circle-fill' },
  refusee:             { label: 'Refusée',          color: '#dc2626', bg: '#fee2e2', icon: 'slash-circle-fill' },
  en_litige:           { label: 'En litige',        color: '#b45309', bg: '#fef3c7', icon: 'exclamation-triangle-fill' },
};

const fmt = d => d ? new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';



const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="pd-tt">
      <div className="pd-tt-label">{label}</div>
      <div className="pd-tt-val">{Number(payload[0]?.value || 0).toLocaleString()} FCFA</div>
    </div>
  );
};

export default function PrestataireDashboard() {
  const { user } = useAuth();
  const [stats, setStats]           = useState(null);
  const [reservations, setRes]      = useState([]);
  const [retraitHistory, setRetraitHistory] = useState([]);
  const [portfolioItems, setPortfolioItems] = useState([]);
  const [portfolioFiles, setPortfolioFiles] = useState([]);
  const [portfolioDesc, setPortfolioDesc]   = useState('');
  const [portfolioUploading, setPortfolioUploading] = useState(false);
  const [kycVerif, setKycVerif] = useState(null); // null | 'non_verifie' | 'en_cours' | 'verifie' | 'rejete'
  const [kycDocIdentite, setKycDocIdentite] = useState(null);
  const [kycDocVerso, setKycDocVerso] = useState(null);
  const [kycSelfie, setKycSelfie] = useState(null);
  const [kycDefi, setKycDefi] = useState('');
  const [kycDocCertif, setKycDocCertif] = useState(null);
  const [kycUploading, setKycUploading] = useState(false);
  const [showKycModal, setShowKycModal] = useState(false);
  const [showPortfolioModal, setShowPortfolioModal] = useState(false);
  const [loading, setLoading]       = useState(true);
  const [now, setNow]               = useState(new Date());

  // Modale de confirmation avec prix
  const [confirmModal, setConfirmModal] = useState(null); // { id, clientNom, serviceNom }
  const [confirmMontant, setConfirmMontant] = useState('');
  const [confirmMessage, setConfirmMessage] = useState('');
  const [confirmLoading, setConfirmLoading] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let mounted = true;

    const fetchDashboardData = (isInitialLoad = false) => {
      if (isInitialLoad) setLoading(true);
      Promise.all([
        api.get('/prestataires/stats/'),
        api.get('/reservations/').catch(() => ({ data: [] })),
        api.get('/retraits/').catch(() => ({ data: [] })),
      ]).then(([s, r, rt]) => {
        if (!mounted) return;
        setStats(s.data);
        setRes((r.data || []).slice(0, 6));
        setRetraitHistory(rt.data || []);
        setPortfolioItems(s.data.portfolio || []);
        setKycVerif(s.data.statut_verification || 'non_verifie');
      }).catch(console.error).finally(() => {
        if (mounted && isInitialLoad) setLoading(false);
      });
    };

    // Chargement initial — affiche le spinner
    fetchDashboardData(true);

    const handleNotif = (e) => {
      const data = e.detail;
      // Refresh silencieux lors des notifications (pas de spinner, pas de re-mount)
      if (data && (data.notif_type === 'reservation' || data.notif_type === 'retrait' || data.notif_type === 'chat' || data.notif_type === 'systeme')) {
        fetchDashboardData(false);
      }
    };

    window.addEventListener('app_notification', handleNotif);
    return () => {
      mounted = false;
      window.removeEventListener('app_notification', handleNotif);
    };
  }, []);

  // ── Reset data on role switch ──────────────────────────────────────────────
  useEffect(() => {
    const handleRoleSwitch = () => {
      setRes([]);
      setStats({});
    };
    window.addEventListener('role_switched', handleRoleSwitch);
    return () => window.removeEventListener('role_switched', handleRoleSwitch);
  }, []);

  const { showConfirm, showToast } = useNotification();

  // Ouvre la modale pour fixer le prix avant de confirmer
  const confirmerRes = (res) => {
    const clientNom = `${res.client?.first_name || ''} ${res.client?.last_name || ''}`.trim() || res.client?.username || 'Client';
    setConfirmMontant(res.montant ? String(res.montant) : '');
    setConfirmMessage('');
    setConfirmModal({ id: res.id, clientNom, serviceNom: res.service?.nom || '' });
  };

  // Envoie la confirmation avec le prix fixé
  const confirmerAvecPrix = async () => {
    const montant = Number(confirmMontant);
    if (!Number.isInteger(montant) || montant < 100 || montant > 2000000) {
      showToast('Montant invalide : nombre entier entre 100 et 2 000 000 FCFA.');
      return;
    }
    setConfirmLoading(true);
    try {
      // 1. Confirmation (ouvre le chat)  2. Prix final (le client peut payer)
      await api.post(`/reservations/${confirmModal.id}/confirmer/`);
      const res = await api.post(`/reservations/${confirmModal.id}/fixer_prix/`, { montant });
      if (confirmMessage.trim()) {
        await api.post(`/reservations/${confirmModal.id}/messages/`, { contenu: confirmMessage.trim() }).catch(() => {});
      }
      setRes(prev => prev.map(r => (r.id === confirmModal.id ? res.data : r)));
      showToast('Réservation confirmée et prix envoyé au client.');
      setConfirmModal(null);
    } catch (err) {
      showToast(err.response?.data?.error || err.response?.data?.detail || 'Erreur de confirmation.');
    } finally {
      setConfirmLoading(false);
    }
  };

  const refuserRes = async (id) => {
    const confirmed = await showConfirm('Voulez-vous vraiment refuser cette demande ?');
    if (!confirmed) return;
    try {
      await api.patch(`/reservations/${id}/`, { statut: 'refusee' });
      setRes(prev => prev.map(r => r.id === id ? { ...r, statut: 'refusee' } : r));
      showToast('Demande refusée.');
    } catch (err) {
      showToast(err.response?.data?.detail || 'Erreur lors du refus de la demande.', 'error');
    }
  };

  const getGreeting = () => {
    const h = now.getHours();
    if (h < 12) return 'Bonjour';
    if (h < 18) return 'Bon après-midi';
    return 'Bonsoir';
  };

  const [showRetrait, setShowRetrait] = useState(false);
  const [retraitAmount, setRetraitAmount] = useState('');
  const [retraitMethode, setRetraitMethode] = useState('flooz');
  const [retraitNumero, setRetraitNumero] = useState('');
  const [retraitLoading, setRetraitLoading] = useState(false);
  const [showRetraitHistory, setShowRetraitHistory] = useState(false);
  const [retraitCodeInfo, setRetraitCodeInfo] = useState(null); // { canal, destination }
  const [retraitCode, setRetraitCode] = useState('');

  const handleRetrait = async (e) => {
    e.preventDefault();
    if (!retraitAmount || Number(retraitAmount) <= 0) return showToast('Montant invalide.');
    if (Number(retraitAmount) > (stats?.solde || 0)) return showToast('Solde insuffisant.');
    
    setRetraitLoading(true);
    try {
      // Double authentification : un code à usage unique est envoyé par WhatsApp / SMS / email
      if (!retraitCodeInfo) {
        const res = await api.post('/comptes/envoyer-code/', { objet: 'retrait' });
        setRetraitCodeInfo(res.data);
        setRetraitCode('');
        return;
      }
      if (!/^\d{6}$/.test(retraitCode.trim())) return showToast('Saisissez le code à 6 chiffres reçu.');
      await api.post('/retraits/', {
        montant: retraitAmount,
        methode: retraitMethode,
        numero_paiement: retraitNumero,
        code: retraitCode.trim(),
      });
      showToast('Demande de retrait envoyée !');
      fermerRetrait();
      // Rafraîchir les stats pour voir le nouveau solde
      const s = await api.get('/prestataires/stats/');
      setStats(s.data);
      const rt = await api.get('/retraits/');
      setRetraitHistory(rt.data || []);
    } catch (err) {
      showToast(err.response?.data?.error || err.response?.data?.detail || 'Erreur lors du retrait.');
    } finally {
      setRetraitLoading(false);
    }
  };

  const [releveLoading, setReleveLoading] = useState(false);
  const handleReleve = async () => {
    setReleveLoading(true);
    try {
      await telechargerReleve();
    } catch {
      showToast('Impossible de télécharger le relevé.');
    } finally {
      setReleveLoading(false);
    }
  };

  const fermerRetrait = () => {
    setShowRetrait(false);
    setRetraitCodeInfo(null);
    setRetraitCode('');
  };

  const handlePortfolioAdd = async (e) => {
    e.preventDefault();
    if (portfolioFiles.length === 0) return showToast('Veuillez sélectionner au moins une image.');
    setPortfolioUploading(true);
    const data = new FormData();
    portfolioFiles.forEach(file => {
      data.append('uploaded_portfolio', file);
    });
    data.append('description', portfolioDesc);

    try {
      const res = await api.post('/prestataires/ajouter_portfolio/', data, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      showToast('Images ajoutées avec succès au portfolio !');
      setPortfolioItems(prev => [...prev, ...(res.data.portfolio || [])]);
      setPortfolioFiles([]);
      setPortfolioDesc('');
      // Reset input element
      const fileInput = document.getElementById('portfolio-file-input');
      if (fileInput) fileInput.value = '';
    } catch {
      showToast("Erreur lors de l'ajout au portfolio.");
    } finally {
      setPortfolioUploading(false);
    }
  };

  const handlePortfolioDelete = async (id) => {
    try {
      await api.post('/prestataires/supprimer_portfolio/', { portfolio_id: id });
      setPortfolioItems(prev => prev.filter(item => item.id !== id));
      showToast('Réalisation supprimée du portfolio.');
    } catch {
      showToast('Erreur lors de la suppression.');
    }
  };

  // Geste imposé par le serveur pour le selfie (preuve que la photo est prise en direct)
  const obtenirDefiKyc = async () => {
    try {
      const res = await api.get('/comptes/kyc-defi/');
      setKycDefi(res.data.defi);
    } catch {
      showToast('Impossible de récupérer le geste à faire. Réessayez.');
    }
  };

  const handleKycSubmit = async (e) => {
    e.preventDefault();
    if (!kycDocIdentite || !kycDocVerso) return showToast("Ajoutez le recto ET le verso de votre pièce d'identité.");
    if (!kycSelfie) return showToast('Prenez le selfie avec le geste demandé.');
    setKycUploading(true);
    const data = new FormData();
    data.append('document_identite', kycDocIdentite);
    data.append('document_identite_verso', kycDocVerso);
    data.append('selfie', kycSelfie);
    if (kycDocCertif) data.append('document_certification', kycDocCertif);
    try {
      const res = await api.post('/prestataires/soumettre_kyc/', data, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setKycVerif(res.data.statut_verification);
      setShowKycModal(false);
      showToast('Dossier KYC soumis avec succès ! En attente de validation.');
    } catch (err) {
      showToast(err.response?.data?.error || 'Erreur lors de la soumission du dossier.');
    } finally {
      setKycUploading(false);
    }
  };

  if (loading) return (
    <div style={{ minHeight: '80vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
      <style>{`.pd-spinner{width:44px;height:44px;border-radius:50%;border:4px solid #e0f2fe;border-top-color:#0284c7;animation:pd-spin .8s linear infinite}@keyframes pd-spin{to{transform:rotate(360deg)}}`}</style>
      <div className="pd-spinner"></div>
      <p style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Chargement du tableau de bord…</p>
    </div>
  );

  if (!stats) return (
    <div style={{ padding: 60, textAlign: 'center' }}>
      <i className="bi bi-exclamation-triangle-fill" style={{ fontSize: '2.5rem', color: '#f59e0b', display: 'block', marginBottom: 12 }}></i>
      <p style={{ color: 'var(--text-muted)' }}>Impossible de charger les statistiques.</p>
    </div>
  );

  const badge      = getBadge(stats.services_count);
  const points     = getPoints(stats);
  const nextBadge  = BADGES.find(b => b.min > (stats.services_count || 0));
  const progPct    = nextBadge ? Math.min(100, Math.round(((stats.services_count || 0) / nextBadge.min) * 100)) : 100;

  const labels      = stats.monthly_labels || ['Jan','Fév','Mar','Avr','Mai','Juin'];
  const monthlyData = (stats.revenue_monthly || []).map((rev, i) => ({
    month: labels[i] || `M${i + 1}`,
    revenue: Number(rev) || 0,
  }));

  const pieData = (stats.top_services || []).slice(0, 5).map((s, i) => ({
    name: (s.nom || `Service ${i + 1}`).substring(0, 20),
    value: Number(s.revenue) || 0,
    fill: COLORS[i % COLORS.length],
  }));

  const pendingCount = (stats.reservations_en_attente || 0);

  const QUICK = [
    { to: '/prestataire-mes-services',      icon: 'list-check',       title: 'Mes Services',    color: '#e0f2fe', ic: '#0284c7', count: stats.services_count || 0 },
    { to: '/prestataire-ajouter-service',   icon: 'plus-circle-fill', title: 'Ajouter Service', color: '#f0fdf4', ic: '#22c55e', count: '+' },
    { to: '/prestataire-reservations',      icon: 'calendar-check-fill', title: 'Demandes',     color: '#fef3c7', ic: '#d97706', count: stats.total_reservations || 0, badge: pendingCount > 0 ? pendingCount : null },
    { to: '/mes-ateliers',                  icon: 'geo-alt-fill',     title: 'Ateliers',         color: '#fce7f3', ic: '#ec4899', count: stats.ateliers_count || 0 },
    { action: () => setShowPortfolioModal(true), icon: 'images',       title: 'Réalisations',     color: '#ede9fe', ic: '#6366f1', count: portfolioItems.length },
  ];

  const METRICS = [
    { lbl: 'Taux acceptation',  val: `${(stats.acceptance_rate || 0).toFixed(1)}%`,       icon: 'graph-up-arrow',    bg: '#e0f2fe', ic: '#0284c7', trend: '+4.2%',            trendClass: 'up' },
    { lbl: 'Note moyenne',      val: stats.avg_note ? `${stats.avg_note.toFixed(1)} ★` : '—', icon: 'star-fill', bg: '#fef3c7', ic: '#d97706', trend: `(${stats.nb_notes || 0} avis)`, trendClass: 'neutral' },
    { lbl: 'Points fidélité',   val: `${points} pts`,                                    icon: 'gem',               bg: '#ede9fe', ic: '#6366f1', trend: `Niveau ${badge.level}`, trendClass: 'neutral' },
  ];

  return (
    <>
      

      <div className="pd-page">

        {/* ── Hero ── */}
        <div className="pd-hero">
          <div className="pd-hero-blob1"></div>
          <div className="pd-hero-blob2"></div>
          <div className="pd-hero-inner">

            <div className="pd-greeting">
              <div className="pd-greeting-text">
                <h1 style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', margin: 0 }}>
                  {getGreeting()}, {user?.first_name || user?.username} 
                  {stats.type_abonnement === 'pro' && (
                    <span style={{ fontSize: '0.72rem', background: '#22c55e', color: 'white', padding: '4px 10px', borderRadius: 20, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.03em', border: '1px solid rgba(255,255,255,0.2)', display: 'inline-flex', alignItems: 'center' }}>
                      <i className="bi bi-patch-check-fill" style={{ marginRight: 4 }} /> PRO
                    </span>
                  )}
                  {stats.type_abonnement === 'entreprise' && (
                    <span style={{ fontSize: '0.72rem', background: 'linear-gradient(135deg, #fbbf24, #d97706)', color: 'white', padding: '4px 10px', borderRadius: 20, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.03em', border: '1px solid rgba(255,255,255,0.2)', display: 'inline-flex', alignItems: 'center', boxShadow: '0 4px 10px rgba(217,119,6,0.2)' }}>
                      <i className="bi bi-building-check" style={{ marginRight: 4 }} /> ENTREPRISE
                    </span>
                  )}
                </h1>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 8, flexWrap: 'wrap' }}>
                  <p style={{ margin: 0 }}>Voici votre tableau de bord prestataire — {now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
                  
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(255, 255, 255, 0.1)', padding: '4px 10px', borderRadius: 20, border: '1px solid rgba(255,255,255,0.15)' }}>
                    <span style={{
                      width: 8, height: 8, borderRadius: '50%',
                      background: stats.statut_activite === 'disponible' ? '#22c55e' : stats.statut_activite === 'occupe' ? '#f59e0b' : '#94a3b8',
                      boxShadow: stats.statut_activite === 'disponible' ? '0 0 8px #22c55e' : stats.statut_activite === 'occupe' ? '0 0 8px #f59e0b' : 'none'
                    }} />
                    <select
                      value={stats.statut_activite || 'disponible'}
                      onChange={async (e) => {
                        const nextStatut = e.target.value;
                        try {
                          await api.post('/prestataires/modifier_statut/', { statut_activite: nextStatut });
                          setStats(p => ({ ...p, statut_activite: nextStatut }));
                          showToast('Statut de disponibilité mis à jour !');
                        } catch {
                          showToast('Erreur lors de la mise à jour du statut.');
                        }
                      }}
                      style={{
                        background: 'none', border: 'none', color: 'white',
                        fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer',
                        outline: 'none', paddingRight: 4
                      }}
                    >
                      <option value="disponible" style={{ color: 'var(--text-dark)' }}>Disponible immédiatement</option>
                      <option value="occupe" style={{ color: 'var(--text-dark)' }}>Occupé / En chantier</option>
                      <option value="hors_ligne" style={{ color: 'var(--text-dark)' }}>Hors ligne</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="pd-greeting-time">
                <i className="bi bi-clock-fill" style={{ color: '#38bdf8' }}></i>
                {now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>

            {/* Badge fidélité */}
            <div className="pd-badge-card">
              <div className="pd-badge-ring" style={{ background: badge.bg, boxShadow: `0 0 0 6px ${badge.ring}` }}>
                <i className={`bi ${badge.icon}`} style={{ color: badge.color }}></i>
              </div>
              <div className="pd-badge-info">
                <div className="pd-badge-level">
                  Niveau {badge.level}{badge.level === 'Platine' && ' '}
                </div>
                <div className="pd-badge-pts">
                  <strong>{points} pts</strong> accumulés
                </div>
                <div className="pd-prog-track">
                  <div className="pd-prog-fill" style={{ width: `${progPct}%` }}></div>
                </div>
                <div className="pd-badge-next">
                  {nextBadge
                    ? `${nextBadge.min - (stats.services_count || 0)} service(s) pour atteindre le niveau ${nextBadge.level}`
                    : 'Niveau maximum atteint !'}
                </div>
              </div>
              <div className="pd-badge-pts-pill">
                <i className="bi bi-lightning-fill" style={{ color: '#fde68a' }}></i>
                10 pts / réservation
              </div>
            </div>
          </div>
        </div>



        {/* ── Quick Actions ── */}
        <div className="pd-actions">
          {QUICK.map(a => {
            if (a.action) {
              return (
                <button
                  key={a.title}
                  onClick={a.action}
                  className="pd-action"
                  style={{ cursor: 'pointer', outline: 'none', fontFamily: 'inherit', width: '100%', border: '1.5px solid #e0f2fe', position: 'relative' }}
                >
                  <div className="pd-action-icon" style={{ background: a.color }}>
                    <i className={`bi bi-${a.icon}`} style={{ color: a.ic }}></i>
                  </div>
                  <span className="pd-action-title">{a.title}</span>
                  <span className="pd-action-badge">{a.count}</span>
                </button>
              );
            }
            return (
              <Link 
                key={a.to} 
                to={a.to} 
                className="pd-action"
                style={{ position: 'relative' }}
              >
                <div className="pd-action-icon" style={{ background: a.color }}>
                  <i className={`bi bi-${a.icon}`} style={{ color: a.ic }}></i>
                </div>
                <span className="pd-action-title">{a.title}</span>
                <span className="pd-action-badge">{a.count}</span>
                {a.badge && (
                  <span style={{
                    position: 'absolute', top: 6, right: 6,
                    background: '#ef4444', color: 'white',
                    borderRadius: '50%', width: 20, height: 20,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: '0.68rem', fontWeight: 800,
                    boxShadow: '0 2px 6px rgba(239,68,68,0.4)'
                  }}>{a.badge}</span>
                )}
              </Link>
            );
          })}
        </div>

        {/* ── Portefeuille & Metrics Layout ── */}
        <div className="pd-financials-layout" style={{
          maxWidth: 1200, margin: '24px auto 0', padding: '0 24px',
          display: 'grid', gridTemplateColumns: '1.2fr 2fr', gap: 20
        }}>
          {/* Portefeuille Card (Neo-bank style) */}
          <div style={{
            background: 'linear-gradient(135deg, #090d16 0%, #1e1b4b 60%, #311042 100%)',
            border: '1.5px solid rgba(99, 102, 241, 0.25)',
            borderRadius: 22,
            padding: 24,
            boxShadow: '0 12px 30px rgba(99, 102, 241, 0.15)',
            position: 'relative',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            minHeight: 180
          }}>
            <div style={{ position: 'absolute', width: 140, height: 140, background: 'rgba(16, 185, 129, 0.1)', filter: 'blur(35px)', top: -50, right: -50, borderRadius: '50%' }} />
            <div style={{ position: 'relative', zIndex: 2 }}>
              <span style={{ fontSize: '0.7rem', color: '#a5b4fc', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                <i className="bi bi-wallet2 me-1" /> Portefeuille Professionnel
              </span>
              <div style={{ display: 'flex', alignItems: 'baseline', marginTop: 12 }}>
                <span style={{ fontFamily: 'Outfit, sans-serif', fontSize: '2.3rem', fontWeight: 900, color: '#ffffff', letterSpacing: '-0.02em' }}>
                  {(stats.solde || 0).toLocaleString()}
                </span>
                <span style={{ fontSize: '1rem', color: '#818cf8', fontWeight: 800, marginLeft: 8 }}>FCFA</span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, marginTop: 24, position: 'relative', zIndex: 2 }}>
              <Link
                to="/prestataire-mes-services"
                onClick={() => {
                  // If they want to recharge, we can redirect or trigger the subscription view
                }}
                style={{
                  flex: 1.2, background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  border: 'none', color: '#fff', padding: '11px 10px', borderRadius: 12,
                  fontSize: '0.76rem', fontWeight: 800, cursor: 'pointer', display: 'flex',
                  alignItems: 'center', justifyContent: 'center', gap: 6, textDecoration: 'none',
                  boxShadow: '0 4px 12px rgba(16,185,129,0.2)'
                }}
              >
                <i className="bi bi-plus-lg" /> Recharger
              </Link>
              <button
                onClick={() => setShowRetrait(true)}
                style={{
                  flex: 1, background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
                  border: 'none', color: '#fff', padding: '11px 10px', borderRadius: 12,
                  fontSize: '0.76rem', fontWeight: 800, cursor: 'pointer', display: 'flex',
                  alignItems: 'center', justifyContent: 'center', gap: 6,
                  boxShadow: '0 4px 12px rgba(59,130,246,0.2)'
                }}
              >
                <i className="bi bi-arrow-up-right" /> Retrait
              </button>
              <button
                onClick={() => setShowRetraitHistory(true)}
                style={{
                  background: 'rgba(255, 255, 255, 0.08)',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  color: '#e2e8f0', padding: '11px 10px', borderRadius: 12,
                  fontSize: '0.76rem', fontWeight: 800, cursor: 'pointer', display: 'flex',
                  alignItems: 'center', justifyContent: 'center', gap: 6
                }}
              >
                <i className="bi bi-clock-history" /> Historique
              </button>
            </div>
          </div>

          {/* Other Metrics Grid */}
          <div className="pd-metrics" style={{ margin: 0, padding: 0, gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', width: '100%' }}>
            {METRICS.map((m, i) => (
              <div key={i} className="pd-metric" style={{ height: '100%', boxSizing: 'border-box' }}>
                <div className="pd-metric-ico" style={{ background: m.bg }}>
                  <i className={`bi bi-${m.icon}`} style={{ color: m.ic }}></i>
                </div>
                <div>
                  <div className="pd-metric-lbl">{m.lbl}</div>
                  <div className="pd-metric-val">{m.val}</div>
                  <div 
                    className={`pd-metric-trend ${m.trendClass}`} 
                    onClick={m.action} 
                    style={{ cursor: m.action ? 'pointer' : 'default', textDecoration: m.action ? 'underline' : 'none' }}
                  >
                    {m.trend}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── Espace prestataire ── */}
        <div style={{ maxWidth: 1200, margin: '28px auto 0', padding: '0 24px', marginBottom: 28 }}>
          <h2 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-dark, #0c2340)', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
            <i className="bi bi-grid-3x3-gap-fill" style={{ color: '#0284c7' }} /> Espace prestataire
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>

            {/* Card 1 — Vérification du profil */}
            <div style={{ background: 'var(--bg-secondary, #fff)', borderRadius: 18, padding: '20px 22px', border: '1.5px solid var(--border-light, #e2e8f0)', boxShadow: '0 4px 16px rgba(0,0,0,0.05)', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 42, height: 42, borderRadius: 12, background:
                  kycVerif === 'verifie' ? '#d1fae5' :
                  kycVerif === 'en_cours' ? '#fef3c7' :
                  kycVerif === 'rejete'   ? '#fee2e2' : '#e0f2fe',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <i className={`bi bi-${
                    kycVerif === 'verifie'  ? 'patch-check-fill' :
                    kycVerif === 'en_cours' ? 'hourglass-split' :
                    kycVerif === 'rejete'   ? 'x-octagon-fill' : 'patch-exclamation-fill'
                  }`} style={{ fontSize: '1.2rem', color:
                    kycVerif === 'verifie'  ? '#16a34a' :
                    kycVerif === 'en_cours' ? '#d97706' :
                    kycVerif === 'rejete'   ? '#dc2626' : '#0284c7'
                  }} />
                </div>
                <div>
                  <div style={{ fontWeight: 800, fontSize: '0.9rem', color: 'var(--text-dark, #0c2340)' }}>Vérification du profil</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted, #64748b)', marginTop: 2 }}>Statut KYC actuel</div>
                </div>
              </div>
              <div style={{ padding: '8px 12px', borderRadius: 10, fontSize: '0.8rem', fontWeight: 700,
                background:
                  kycVerif === 'verifie'  ? '#d1fae5' :
                  kycVerif === 'en_cours' ? '#fffbeb' :
                  kycVerif === 'rejete'   ? '#fef2f2' : '#e0f2fe',
                color:
                  kycVerif === 'verifie'  ? '#15803d' :
                  kycVerif === 'en_cours' ? '#92400e' :
                  kycVerif === 'rejete'   ? '#991b1b' : '#0369a1',
                display: 'flex', alignItems: 'center', gap: 6
              }}>
                {kycVerif === 'verifie'  && <><i className="bi bi-check-circle-fill" /> Artisan Vérifié ✓</>}
                {kycVerif === 'en_cours' && <><i className="bi bi-hourglass-split" /> En examen — 24/48h</>}
                {kycVerif === 'rejete'   && <><i className="bi bi-x-circle-fill" /> Dossier rejeté</>}
                {(!kycVerif || kycVerif === 'non_verifie') && <><i className="bi bi-exclamation-circle-fill" /> Non vérifié</>}
              </div>
              {(kycVerif === 'non_verifie' || kycVerif === 'rejete' || !kycVerif) && (
                <button onClick={() => setShowKycModal(true)} style={{ marginTop: 'auto', padding: '10px 14px', background: kycVerif === 'rejete' ? '#dc2626' : '#0284c7', color: 'white', border: 'none', borderRadius: 12, fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                  <i className="bi bi-cloud-upload-fill" />
                  {kycVerif === 'rejete' ? 'Resoumettre mes documents' : 'Soumettre mes documents'}
                </button>
              )}
            </div>

            {/* Card 2 — Abonnement */}
            <div style={{ background: 'var(--bg-secondary, #fff)', borderRadius: 18, padding: '20px 22px', border: '1.5px solid var(--border-light, #e2e8f0)', boxShadow: '0 4px 16px rgba(0,0,0,0.05)', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 42, height: 42, borderRadius: 12, background: '#ede9fe', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <i className="bi bi-building-check" style={{ fontSize: '1.2rem', color: '#6366f1' }} />
                </div>
                <div>
                  <div style={{ fontWeight: 800, fontSize: '0.9rem', color: 'var(--text-dark, #0c2340)' }}>Abonnement</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted, #64748b)', marginTop: 2 }}>Votre plan actuel</div>
                </div>
              </div>
              <div style={{ padding: '8px 12px', borderRadius: 10, fontSize: '0.8rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6,
                background: stats.type_abonnement === 'entreprise' ? '#fef3c7' : stats.type_abonnement === 'pro' ? '#d1fae5' : '#f1f5f9',
                color:      stats.type_abonnement === 'entreprise' ? '#92400e' : stats.type_abonnement === 'pro' ? '#065f46' : '#475569'
              }}>
                {stats.type_abonnement === 'entreprise' && <><i className="bi bi-building-check" /> Plan Entreprise </>}
                {stats.type_abonnement === 'pro'      && <><i className="bi bi-patch-check-fill" /> Plan Pro ✓</>}
                {(!stats.type_abonnement || stats.type_abonnement === 'standard' || stats.type_abonnement === 'gratuit') && <><i className="bi bi-person-fill" /> Plan Standard</>}
              </div>
              <Link to="/mon-abonnement" style={{ marginTop: 'auto', padding: '10px 14px', background: 'linear-gradient(135deg, #7c3aed, #0284c7)', color: 'white', borderRadius: 12, fontWeight: 700, fontSize: '0.82rem', textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <i className="bi bi-arrow-up-circle-fill" /> Gérer mon abonnement
              </Link>
            </div>

            {/* Card 3 — Historique des retraits */}
            <div style={{ background: 'var(--bg-secondary, #fff)', borderRadius: 18, padding: '20px 22px', border: '1.5px solid var(--border-light, #e2e8f0)', boxShadow: '0 4px 16px rgba(0,0,0,0.05)', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 42, height: 42, borderRadius: 12, background: '#f0fdf4', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <i className="bi bi-cash-stack" style={{ fontSize: '1.2rem', color: '#22c55e' }} />
                </div>
                <div>
                  <div style={{ fontWeight: 800, fontSize: '0.9rem', color: 'var(--text-dark, #0c2340)' }}>Historique des retraits</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted, #64748b)', marginTop: 2 }}>{retraitHistory.length} retrait{retraitHistory.length !== 1 ? 's' : ''} enregistré{retraitHistory.length !== 1 ? 's' : ''}</div>
                </div>
              </div>
              <div style={{ padding: '8px 12px', borderRadius: 10, fontSize: '0.8rem', fontWeight: 700, background: '#f0fdf4', color: '#065f46', display: 'flex', alignItems: 'center', gap: 6 }}>
                <i className="bi bi-wallet2" /> Solde : {(stats.solde || 0).toLocaleString()} F
              </div>
              <button onClick={() => setShowRetraitHistory(true)} style={{ marginTop: 'auto', padding: '10px 14px', background: '#0f172a', color: 'white', border: 'none', borderRadius: 12, fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <i className="bi bi-clock-history" /> Voir l'historique
              </button>
              <button onClick={handleReleve} disabled={releveLoading} style={{ padding: '10px 14px', background: 'var(--bg-tertiary)', color: 'var(--text-dark)', border: '1px solid var(--border-light)', borderRadius: 12, fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <i className="bi bi-file-earmark-pdf" /> {releveLoading ? 'Préparation…' : 'Relevé PDF'}
              </button>
            </div>

          </div>
        </div>

        {/* Modal Retrait */}
        {showRetrait && (
          <div style={{ position:'fixed', top:0, left:0, right:0, bottom:0, background:'rgba(0,0,0,0.5)', zIndex:1000, display:'flex', alignItems:'center', justifyContent:'center', padding:20 }}>
            <div className="modal-box" style={{ background:'var(--bg-secondary, #fff)', borderRadius:20, padding:24, maxWidth:400, width:'100%', boxShadow:'0 20px 40px rgba(0,0,0,0.2)', border: '1px solid var(--border-light, transparent)' }}>
              <h2 style={{ fontSize:'1.2rem', fontWeight:800, color:'var(--text-dark, #0c2340)', marginBottom:6 }}>Demander un retrait</h2>
              <p style={{ fontSize:'.85rem', color:'var(--text-muted, #64748b)', marginBottom:20 }}>Votre solde actuel est de <strong style={{ color: 'var(--text-dark)' }}>{(stats?.solde || 0).toLocaleString()} F</strong></p>
              
              <form onSubmit={handleRetrait}>
                <div style={{ marginBottom:14 }}>
                  <label style={{ display:'block', fontSize:'.8rem', fontWeight:600, color:'var(--text-muted, #64748b)', marginBottom:4 }}>Montant (FCFA)</label>
                  <input type="number" required value={retraitAmount} onChange={e => setRetraitAmount(e.target.value)} 
                         style={{ width:'100%', padding:12, borderRadius:10, border:'1.5px solid var(--border-light, #e0f2fe)', outline:'none', background: 'var(--bg-tertiary, #fff)', color: 'var(--text-dark, #0c2340)' }} placeholder="Ex: 5000" />
                </div>
                
                <div style={{ marginBottom:14 }}>
                  <label style={{ display:'block', fontSize:'.8rem', fontWeight:600, color:'var(--text-muted, #64748b)', marginBottom:4 }}>Méthode de paiement</label>
                  <select value={retraitMethode} onChange={e => setRetraitMethode(e.target.value)}
                          style={{ width:'100%', padding:12, borderRadius:10, border:'1.5px solid var(--border-light, #e0f2fe)', outline:'none', background: 'var(--bg-tertiary, #fff)', color: 'var(--text-dark, #0c2340)' }}>
                    <option value="flooz">Flooz</option>
                    <option value="tmoney">T-Money / Mix</option>
                  </select>
                </div>

                <div style={{ marginBottom:20 }}>
                  <label style={{ display:'block', fontSize:'.8rem', fontWeight:600, color: 'var(--text-muted)', marginBottom:4 }}>Numéro de paiement</label>
                  <input type="text" required value={retraitNumero} onChange={e => setRetraitNumero(e.target.value)} readOnly={!!retraitCodeInfo}
                         style={{ width:'100%', padding:12, borderRadius:10, border:'1.5px solid #e0f2fe', outline:'none' }} placeholder="Ex: 97430290" />
                </div>

                {retraitCodeInfo && (
                  <div style={{ marginBottom:20 }}>
                    <label htmlFor="retrait-code" style={{ display:'block', fontSize:'.8rem', fontWeight:600, color: 'var(--text-muted)', marginBottom:4 }}>
                      Code de confirmation envoyé par {{ whatsapp: 'WhatsApp', sms: 'SMS' }[retraitCodeInfo.canal] || 'email'} au {retraitCodeInfo.destination}
                    </label>
                    <input id="retrait-code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required
                           value={retraitCode} onChange={e => setRetraitCode(e.target.value.replace(/\D/g, ''))}
                           style={{ width:'100%', padding:12, borderRadius:10, border:'1.5px solid #e0f2fe', outline:'none', letterSpacing:6, textAlign:'center', fontSize:'1.1rem' }} placeholder="••••••" />
                  </div>
                )}

                <div style={{ display:'flex', gap:10 }}>
                  <button type="button" onClick={fermerRetrait} style={{ flex:1, padding:12, borderRadius:10, border:'none', background: 'var(--bg-tertiary)', color: 'var(--text-muted)', fontWeight:700 }}>Annuler</button>
                  <button type="submit" disabled={retraitLoading} style={{ flex:1, padding:12, borderRadius:10, border:'none', background:'#0284c7', color:'white', fontWeight:700 }}>
                    {retraitLoading ? 'Envoi...' : retraitCodeInfo ? 'Confirmer' : 'Recevoir le code'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ── Charts ── */}
        <div className="pd-charts">

          {/* Area chart — revenus */}
          <div className="pd-chart-card">
            <div className="pd-chart-head">
              <h3><i className="bi bi-graph-up"></i> Évolution des revenus</h3>
              <span className="pd-chart-pill">6 derniers mois</span>
            </div>
            <div style={{ padding: '8px 4px 4px' }}>
              <ResponsiveContainer width="100%" height={270}>
                <AreaChart data={monthlyData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%"  stopColor="#0284c7" stopOpacity={0.18} />
                      <stop offset="95%" stopColor="#0284c7" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="month" fontSize={12} tick={{ fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <YAxis fontSize={11} tick={{ fill: '#94a3b8' }} axisLine={false} tickLine={false} width={55}
                    tickFormatter={v => v >= 1000 ? `${(v/1000).toFixed(0)}k` : v} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="revenue" stroke="#0284c7" strokeWidth={3}
                    fill="url(#revGrad)"
                    dot={{ fill: '#0284c7', r: 4, strokeWidth: 2, stroke: 'white' }}
                    activeDot={{ r: 7, stroke: '#0284c7', strokeWidth: 2, fill: 'white' }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Pie + legend — top services */}
          <div className="pd-chart-card">
            <div className="pd-chart-head">
              <h3><i className="bi bi-pie-chart-fill" style={{ color: '#f59e0b' }}></i> Top Services</h3>
            </div>
            {pieData.length > 0 ? (
              <>
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart>
                    <Pie data={pieData} dataKey="value" nameKey="name"
                      cx="50%" cy="50%" outerRadius={76} innerRadius={38}
                      paddingAngle={3} startAngle={90} endAngle={-270}>
                      {pieData.map((e, i) => <Cell key={i} fill={e.fill} />)}
                    </Pie>
                    <Tooltip formatter={v => [`${Number(v).toLocaleString()} FCFA`]} contentStyle={{ borderRadius: 10, border: '1px solid #e0f2fe' }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pd-pie-legend">
                  {pieData.map((e, i) => (
                    <div key={i} className="pd-pie-item">
                      <div className="pd-pie-dot" style={{ background: e.fill }}></div>
                      <span className="pd-pie-name">{e.name}</span>
                      <span className="pd-pie-rev">{e.value.toLocaleString()} F</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div style={{ padding: 40, textAlign: 'center', color: '#94a3b8' }}>
                <i className="bi bi-pie-chart" style={{ fontSize: '2.2rem', display: 'block', marginBottom: 10, color: '#bae6fd' }}></i>
                <p style={{ margin: 0, fontSize: '0.87rem' }}>Aucune donnée disponible</p>
              </div>
            )}
          </div>
        </div>

        {/* ── Recent Reservations ── */}
        <div className="pd-reservations">
          <div className="pd-res-card">
            <div className="pd-res-head">
              <h3><i className="bi bi-calendar-check-fill"></i> Réservations récentes</h3>
              <Link to="/prestataire-reservations" className="pd-res-link">
                Voir tout <i className="bi bi-arrow-right"></i>
              </Link>
            </div>

            {reservations.length === 0 ? (
              <div className="pd-res-empty">
                <i className="bi bi-calendar-x"></i>
                <p>Aucune réservation récente.</p>
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table className="pd-res-table">
                  <thead>
                    <tr>
                      <th>Client</th>
                      <th>Service</th>
                      <th>Date</th>
                      <th>Montant</th>
                      <th>Statut</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {reservations.map(r => {
                      const s = STATUT_LABEL[r.statut] || STATUT_LABEL.en_attente;
                      const clientNom = `${r.client?.first_name || ''} ${r.client?.last_name || ''}`.trim() || r.client?.username || 'Client';
                      const initials  = clientNom.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase();
                      return (
                        <tr key={r.id}>
                          <td>
                            <div className="pd-res-client">
                              <div className="pd-res-avatar">{initials}</div>
                              <div>
                                <div className="pd-res-client-name">{clientNom}</div>
                                <div className="pd-res-client-date">{fmt(r.created_at)}</div>
                              </div>
                            </div>
                          </td>
                          <td style={{ fontWeight: 600, color: 'var(--text-dark, #0c2340)', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {r.service?.nom || '—'}
                          </td>
                          <td style={{ color: 'var(--text-muted, #64748b)', whiteSpace: 'nowrap' }}>
                            {r.date_debut ? fmt(r.date_debut) : '—'}
                          </td>
                          <td className="pd-res-amount">
                            {Number(r.montant || 0).toLocaleString()} F
                          </td>
                          <td>
                            <span className="pd-status-badge" style={{ background: s.bg, color: s.color }}>
                              <i className={`bi bi-${s.icon}`}></i> {s.label}
                            </span>
                          </td>
                          <td>
                            {r.statut === 'en_attente' && (
                              <div style={{ display: 'flex', gap: 8 }}>
                                <button className="pd-confirm-btn" onClick={() => confirmerRes(r)}>
                                  <i className="bi bi-check-lg"></i> Confirmer
                                </button>
                                <button className="pd-refuse-btn" onClick={() => refuserRes(r.id)} style={{
                                  background: 'rgba(239,68,68,0.1)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.2)',
                                  padding: '6px 12px', borderRadius: 8, fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer',
                                  display: 'flex', alignItems: 'center', gap: 4
                                }}>
                                  <i className="bi bi-x-lg"></i> Refuser
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>



      </div>

      {/* ── Modale : fixer le prix avant confirmation ── */}
      {confirmModal && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 2000,
                   display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}
          onClick={() => !confirmLoading && setConfirmModal(null)}
        >
          <div
            style={{ background: 'var(--bg-secondary, #fff)', borderRadius: 20, padding: 0,
                     maxWidth: 460, width: '100%', boxShadow: '0 20px 40px rgba(0,0,0,0.25)',
                     border: '1px solid var(--border-light, transparent)', overflow: 'hidden' }}
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div style={{ padding: '18px 24px', borderBottom: '1px solid var(--border-light, #e2e8f0)',
                          display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800,
                           color: 'var(--text-dark, #0c2340)', display: 'flex', alignItems: 'center', gap: 8 }}>
                <i className="bi bi-currency-exchange" style={{ color: '#0284c7' }} />
                Fixer le prix & confirmer
              </h2>
              <button onClick={() => setConfirmModal(null)} disabled={confirmLoading}
                style={{ background: 'none', border: 'none', fontSize: '1.4rem', cursor: 'pointer',
                         color: 'var(--text-muted, #64748b)', lineHeight: 1 }}>×</button>
            </div>

            {/* Body */}
            <div style={{ padding: '20px 24px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Récap réservation */}
              <div style={{ background: 'var(--bg-primary, #f8fafc)', borderRadius: 12,
                            padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted, #64748b)', fontWeight: 600 }}>CLIENT</div>
                <div style={{ fontWeight: 700, color: 'var(--text-dark, #0c2340)' }}>{confirmModal.clientNom}</div>
                {confirmModal.serviceNom && (
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted, #64748b)', marginTop: 2 }}>
                    <i className="bi bi-briefcase" style={{ marginRight: 4 }} />{confirmModal.serviceNom}
                  </div>
                )}
              </div>

              {/* Montant */}
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700,
                                color: 'var(--text-dark, #0c2340)', marginBottom: 6 }}>
                  Montant à facturer (FCFA) <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="number"
                    min="1"
                    placeholder="Ex : 15000"
                    value={confirmMontant}
                    onChange={e => setConfirmMontant(e.target.value)}
                    disabled={confirmLoading}
                    style={{ width: '100%', padding: '10px 48px 10px 14px', borderRadius: 10,
                             border: '2px solid var(--border-light, #e2e8f0)', fontSize: '1rem',
                             fontWeight: 700, outline: 'none', boxSizing: 'border-box',
                             background: 'var(--bg-primary, #f8fafc)', color: 'var(--text-dark, #0c2340)' }}
                  />
                  <span style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)',
                                 fontWeight: 800, color: 'var(--text-muted)', fontSize: '0.85rem' }}>F</span>
                </div>
              </div>

              {/* Message optionnel */}
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700,
                                color: 'var(--text-dark, #0c2340)', marginBottom: 6 }}>
                  Message au client <span style={{ color: '#94a3b8', fontWeight: 400 }}>(optionnel)</span>
                </label>
                <textarea
                  rows={3}
                  placeholder="Ex : Je confirme votre demande pour le 5 août à 10h."
                  value={confirmMessage}
                  onChange={e => setConfirmMessage(e.target.value)}
                  disabled={confirmLoading}
                  style={{ width: '100%', padding: '10px 14px', borderRadius: 10, resize: 'vertical',
                           border: '2px solid var(--border-light, #e2e8f0)', fontSize: '0.9rem',
                           outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit',
                           background: 'var(--bg-primary, #f8fafc)', color: 'var(--text-dark, #0c2340)' }}
                />
              </div>

              {/* Boutons */}
              <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
                <button
                  onClick={() => setConfirmModal(null)}
                  disabled={confirmLoading}
                  style={{ flex: 1, padding: '11px 0', borderRadius: 10, border: '2px solid var(--border-light, #e2e8f0)',
                           background: 'transparent', fontWeight: 700, cursor: 'pointer',
                           color: 'var(--text-muted, #64748b)', fontSize: '0.95rem' }}
                >
                  Annuler
                </button>
                <button
                  onClick={confirmerAvecPrix}
                  disabled={confirmLoading || !confirmMontant}
                  style={{ flex: 2, padding: '11px 0', borderRadius: 10, border: 'none',
                           background: confirmLoading || !confirmMontant ? '#94a3b8' : 'linear-gradient(135deg, #0284c7, #0369a1)',
                           color: '#fff', fontWeight: 800, cursor: confirmLoading || !confirmMontant ? 'not-allowed' : 'pointer',
                           fontSize: '0.95rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
                >
                  {confirmLoading
                    ? <><i className="bi bi-arrow-repeat" style={{ animation: 'spin 1s linear infinite' }} /> Confirmation...</>
                    : <><i className="bi bi-check-lg" /> Confirmer &amp; envoyer le prix</>}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast removed (using global toast) */}

      {/* Modal Historique des retraits */}
      {showRetraitHistory && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.55)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }} onClick={() => setShowRetraitHistory(false)}>
          <div style={{ background: 'var(--bg-secondary, #fff)', borderRadius: 20, padding: 0, maxWidth: 760, width: '100%', maxHeight: '85vh', display: 'flex', flexDirection: 'column', boxShadow: '0 20px 40px rgba(0,0,0,0.2)', border: '1px solid var(--border-light, transparent)' }} onClick={e => e.stopPropagation()}>
            <div style={{ padding: '18px 24px', borderBottom: '1px solid var(--border-light, #e2e8f0)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-dark, #0c2340)', display: 'flex', alignItems: 'center', gap: 8 }}>
                <i className="bi bi-cash-stack" style={{ color: '#22c55e' }} /> Historique des retraits
              </h2>
              <button onClick={() => setShowRetraitHistory(false)} style={{ background: 'none', border: 'none', fontSize: '1.4rem', cursor: 'pointer', color: 'var(--text-muted, #64748b)', lineHeight: 1 }}>×</button>
            </div>
            <div style={{ overflowY: 'auto', padding: '16px 24px 24px' }}>
              {retraitHistory.length === 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '40px 16px', gap: 10 }}>
                  <i className="bi bi-wallet" style={{ fontSize: '2.5rem', color: '#cbd5e1' }} />
                  <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem', fontWeight: 600 }}>Aucun retrait effectué pour le moment.</p>
                </div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table className="pd-res-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Montant</th>
                        <th>Méthode</th>
                        <th>Numéro</th>
                        <th>Statut</th>
                        <th>Notes Admin</th>
                      </tr>
                    </thead>
                    <tbody>
                      {retraitHistory.map(r => {
                        let badgeBg = '#fef3c7';
                        let badgeColor = '#d97706';
                        let badgeIcon = 'clock-fill';
                        let label = 'En attente';
                        if (r.statut === 'validee') {
                          badgeBg = '#d1fae5';
                          badgeColor = '#065f46';
                          badgeIcon = 'check-circle-fill';
                          label = 'Validée';
                        } else if (r.statut === 'rejetee') {
                          badgeBg = '#fee2e2';
                          badgeColor = '#991b1b';
                          badgeIcon = 'x-circle-fill';
                          label = 'Rejetée';
                        }
                        return (
                          <tr key={r.id}>
                            <td style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{fmt(r.date_demande)}</td>
                            <td className="pd-res-amount" style={{ fontWeight: 700, color: 'var(--text-dark, #0c2340)' }}>{Number(r.montant || 0).toLocaleString()} F</td>
                            <td style={{ textTransform: 'uppercase', fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted, #475569)' }}>{r.methode}</td>
                            <td style={{ fontStyle: 'italic', color: 'var(--text-muted, #64748b)' }}>{r.numero_paiement}</td>
                            <td>
                              <span className="pd-status-badge" style={{ background: badgeBg, color: badgeColor }}>
                                <i className={`bi bi-${badgeIcon}`} /> {label}
                              </span>
                            </td>
                            <td style={{ color: 'var(--text-muted)', fontSize: '0.8rem', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.notes_admin}>{r.notes_admin || '—'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal KYC */}
      {showKycModal && (
        <div className="modal-overlay" onClick={() => setShowKycModal(false)} style={{ background: 'rgba(12,35,64,0.7)', backdropFilter: 'blur(8px)' }}>
          <div className="modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: '520px', borderRadius: '24px', overflow: 'hidden', padding: 0 }}>
            <div style={{ background: 'linear-gradient(135deg, #0c2340 0%, #1e3a8a 100%)', padding: '20px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'white', display: 'flex', alignItems: 'center', gap: 10, fontWeight: 800 }}>
                <span style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(255,255,255,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <i className="bi bi-patch-check-fill" style={{ fontSize: '1.1rem' }}></i>
                </span>
                Vérification d'identité (KYC)
              </h3>
              <button onClick={() => setShowKycModal(false)} style={{ background: 'rgba(255,255,255,0.1)', border: 'none', width: 32, height: 32, borderRadius: 8, cursor: 'pointer', color: 'white', fontSize: '1.1rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>×</button>
            </div>
            <form onSubmit={handleKycSubmit}>
              <div style={{ padding: '20px 24px', background: 'var(--bg-secondary)' }}>
                <div style={{ background: 'linear-gradient(135deg, #eff6ff, #f0f9ff)', border: '1px solid #bae6fd', borderRadius: 14, padding: '12px 14px', marginBottom: 20, fontSize: '0.82rem', color: '#0369a1', display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                  <i className="bi bi-info-circle-fill" style={{ fontSize: '1rem', flexShrink: 0, marginTop: 1 }}></i>
                  <span>Votre dossier sera examiné par notre équipe dans les <strong>24-48h</strong>. Vous recevrez une notification dès la validation.</span>
                </div>

                {/* Upload Pièce d'identité */}
                <div style={{ marginBottom: 16 }}>
                  <label style={{ fontWeight: 700, fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10, color: 'var(--text-dark)' }}>
                    <i className="bi bi-card-text" style={{ color: '#0284c7' }}></i>
                    Pièce d'identité — RECTO <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <div
                    onClick={() => document.getElementById('kyc-identite-input').click()}
                    style={{
                      border: `2px dashed ${kycDocIdentite ? '#0284c7' : '#cbd5e1'}`,
                      borderRadius: 16, padding: '24px 16px', textAlign: 'center', cursor: 'pointer',
                      background: kycDocIdentite ? 'linear-gradient(135deg, #eff6ff, #f0f9ff)' : '#f8fafc',
                      transition: 'all 0.2s ease',
                    }}
                  >
                    <input type="file" id="kyc-identite-input" hidden accept="image/*"
                      onChange={(e) => setKycDocIdentite(e.target.files[0])} />
                    {kycDocIdentite ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'center' }}>
                        <div style={{ width: 42, height: 42, borderRadius: 12, background: 'linear-gradient(135deg, #0284c7, #0369a1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <i className="bi bi-file-earmark-check-fill" style={{ color: 'white', fontSize: '1.2rem' }}></i>
                        </div>
                        <div style={{ textAlign: 'left' }}>
                          <div style={{ fontWeight: 700, color: '#0284c7', fontSize: '0.85rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 240 }}>{kycDocIdentite.name}</div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{(kycDocIdentite.size / 1024).toFixed(0)} KB · Cliquer pour changer</div>
                        </div>
                      </div>
                    ) : (
                      <>
                        <i className="bi bi-cloud-arrow-up" style={{ fontSize: '2rem', color: '#7dd3fc', display: 'block', marginBottom: 8 }}></i>
                        <div style={{ fontWeight: 700, color: 'var(--text-dark)', fontSize: '0.85rem', marginBottom: 4 }}>Cliquer pour téléverser</div>
                        <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Photo JPG ou PNG, bien lisible</div>
                      </>
                    )}
                  </div>
                </div>

                {/* Upload Pièce d'identité — verso */}
                <div style={{ marginBottom: 16 }}>
                  <label style={{ fontWeight: 700, fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10, color: 'var(--text-dark)' }}>
                    <i className="bi bi-card-text" style={{ color: '#0284c7' }}></i>
                    Pièce d'identité — VERSO <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <div
                    onClick={() => document.getElementById('kyc-verso-input').click()}
                    style={{
                      border: `2px dashed ${kycDocVerso ? '#0284c7' : '#cbd5e1'}`,
                      borderRadius: 16, padding: '24px 16px', textAlign: 'center', cursor: 'pointer',
                      background: kycDocVerso ? 'linear-gradient(135deg, #eff6ff, #f0f9ff)' : '#f8fafc',
                      transition: 'all 0.2s ease',
                    }}
                  >
                    <input type="file" id="kyc-verso-input" hidden accept="image/*"
                      onChange={(e) => setKycDocVerso(e.target.files[0])} />
                    {kycDocVerso ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'center' }}>
                        <div style={{ width: 42, height: 42, borderRadius: 12, background: 'linear-gradient(135deg, #0284c7, #0369a1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <i className="bi bi-file-earmark-check-fill" style={{ color: 'white', fontSize: '1.2rem' }}></i>
                        </div>
                        <div style={{ textAlign: 'left' }}>
                          <div style={{ fontWeight: 700, color: '#0284c7', fontSize: '0.85rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 240 }}>{kycDocVerso.name}</div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{(kycDocVerso.size / 1024).toFixed(0)} KB · Cliquer pour changer</div>
                        </div>
                      </div>
                    ) : (
                      <>
                        <i className="bi bi-cloud-arrow-up" style={{ fontSize: '2rem', color: '#7dd3fc', display: 'block', marginBottom: 8 }}></i>
                        <div style={{ fontWeight: 700, color: 'var(--text-dark)', fontSize: '0.85rem', marginBottom: 4 }}>Cliquer pour téléverser</div>
                        <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Photo JPG ou PNG, bien lisible</div>
                      </>
                    )}
                  </div>
                </div>

                {/* Selfie avec le geste demandé (vérification du visage) */}
                <div style={{ marginBottom: 16 }}>
                  <label style={{ fontWeight: 700, fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10, color: 'var(--text-dark)' }}>
                    <i className="bi bi-person-bounding-box" style={{ color: '#0284c7' }}></i>
                    Selfie de vérification <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  {kycDefi ? (
                    <div style={{ background: '#fef3c7', border: '1px solid #fcd34d', borderRadius: 12, padding: '10px 12px', fontSize: '0.82rem', marginBottom: 10 }}>
                      <strong>Geste à faire sur la photo (valable 15 min) :</strong> {kycDefi}
                    </div>
                  ) : (
                    <button type="button" className="btn-outline-primary-custom btn-sm-custom" onClick={obtenirDefiKyc} style={{ marginBottom: 10 }}>
                      <i className="bi bi-shuffle"></i> Afficher le geste à faire
                    </button>
                  )}
                  <input type="file" id="kyc-selfie-input" accept="image/*" capture="user" disabled={!kycDefi}
                    onChange={(e) => setKycSelfie(e.target.files[0])} />
                  {kycSelfie && <div style={{ fontSize: '0.75rem', color: '#0284c7', marginTop: 6 }}>{kycSelfie.name}</div>}
                </div>

                {/* Upload Diplôme */}
                <div>
                  <label style={{ fontWeight: 700, fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10, color: 'var(--text-dark)' }}>
                    <i className="bi bi-award-fill" style={{ color: '#059669' }}></i>
                    Diplôme / Attestation de qualification <span style={{ color: '#94a3b8', fontWeight: 500 }}>(optionnel)</span>
                  </label>
                  <div
                    onClick={() => document.getElementById('kyc-certif-input').click()}
                    style={{
                      border: `2px dashed ${kycDocCertif ? '#059669' : '#cbd5e1'}`,
                      borderRadius: 16, padding: '24px 16px', textAlign: 'center', cursor: 'pointer',
                      background: kycDocCertif ? 'linear-gradient(135deg, #f0fdf4, #ecfdf5)' : '#f8fafc',
                      transition: 'all 0.2s ease',
                    }}
                  >
                    <input type="file" id="kyc-certif-input" hidden accept="image/*,application/pdf"
                      onChange={(e) => setKycDocCertif(e.target.files[0])} />
                    {kycDocCertif ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'center' }}>
                        <div style={{ width: 42, height: 42, borderRadius: 12, background: 'linear-gradient(135deg, #059669, #047857)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <i className="bi bi-file-earmark-check-fill" style={{ color: 'white', fontSize: '1.2rem' }}></i>
                        </div>
                        <div style={{ textAlign: 'left' }}>
                          <div style={{ fontWeight: 700, color: '#059669', fontSize: '0.85rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 240 }}>{kycDocCertif.name}</div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{(kycDocCertif.size / 1024).toFixed(0)} KB · Cliquer pour changer</div>
                        </div>
                      </div>
                    ) : (
                      <>
                        <i className="bi bi-cloud-arrow-up" style={{ fontSize: '2rem', color: '#6ee7b7', display: 'block', marginBottom: 8 }}></i>
                        <div style={{ fontWeight: 700, color: 'var(--text-dark)', fontSize: '0.85rem', marginBottom: 4 }}>Cliquer pour téléverser</div>
                        <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Attestation professionnelle, certificat · Max 5 MB</div>
                      </>
                    )}
                  </div>
                </div>
              </div>
              <div style={{ padding: '16px 24px', borderTop: '1px solid #e2e8f0', display: 'flex', gap: '12px', justifyContent: 'flex-end', background: 'var(--bg-tertiary)' }}>
                <button type="button" className="btn-secondary-custom" onClick={() => setShowKycModal(false)}>Annuler</button>
                <button type="submit" className="btn-primary-custom" disabled={kycUploading}
                  style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {kycUploading ? <><span style={{ width: 14, height: 14, border: '2px solid white', borderTop: '2px solid transparent', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.8s linear infinite' }}></span> Envoi...</> : <><i className="bi bi-cloud-upload"></i> Soumettre mon dossier</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}


      {/* Modal Portfolio */}
      {showPortfolioModal && (
        <div style={{ position:'fixed', top:0, left:0, right:0, bottom:0, background:'rgba(12,35,64,0.6)', backdropFilter: 'blur(5px)', zIndex:10000, display:'flex', alignItems:'center', justifyContent:'center', padding:20 }} onClick={() => setShowPortfolioModal(false)}>
          <div className="modal-box" onClick={e => e.stopPropagation()} style={{ background:'var(--bg-secondary, #fff)', borderRadius:24, padding:28, maxWidth:600, width:'100%', maxHeight: '90vh', overflowY: 'auto', boxShadow:'0 25px 50px rgba(0,0,0,0.22)', border: '1px solid var(--border-light, rgba(56, 189, 248, 0.15))' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ fontSize:'1.25rem', fontWeight:800, color:'var(--text-dark, #0c2340)', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <i className="bi bi-images" style={{ color: '#6366f1' }}></i> Mon Portfolio de Réalisations
              </h3>
              <button 
                onClick={() => setShowPortfolioModal(false)} 
                style={{ background: 'var(--bg-tertiary)', border: 'none', borderRadius: 10, width: 34, height: 34, cursor: 'pointer', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.95rem', fontWeight: 'bold' }}
              >
                ✕
              </button>
            </div>

            {/* Formulaire d'ajout */}
            <form onSubmit={handlePortfolioAdd} style={{ background: 'var(--bg-tertiary, #f8fafc)', borderRadius: 16, padding: 18, border: '1px solid var(--border-light, #e2e8f0)', marginBottom: 20 }}>
              <h4 style={{ margin: '0 0 12px', fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-dark, #0c2340)' }}>Ajouter des réalisations au portfolio</h4>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14, alignItems: 'end' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted, #475569)', marginBottom: 6 }}>Sélectionner des images</label>
                  <input type="file" id="portfolio-file-input" multiple accept="image/*" onChange={(e) => setPortfolioFiles(Array.from(e.target.files))} style={{ fontSize: '0.8rem', width: '100%' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted, #475569)', marginBottom: 6 }}>Description courte (optionnel)</label>
                  <input type="text" placeholder="Ex: Pose de carrelage salon" value={portfolioDesc} onChange={(e) => setPortfolioDesc(e.target.value)} style={{ padding: '8px 12px', borderRadius: 10, border: '1px solid var(--border-light, #cbd5e1)', background: 'var(--bg-primary, #fff)', color: 'var(--text-dark)', fontSize: '0.8rem', width: '100%', outline: 'none' }} />
                </div>
              </div>
              <button type="submit" disabled={portfolioUploading} style={{ marginTop: 14, padding: '8px 16px', background: 'linear-gradient(135deg,#0284c7,#0369a1)', color: 'white', border: 'none', borderRadius: 10, fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
                {portfolioUploading ? 'Téléversement...' : <><i className="bi bi-cloud-arrow-up-fill"></i> Ajouter au portfolio</>}
              </button>
            </form>

            {/* Galerie actuelle */}
            {portfolioItems.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '30px 10px', border: '2px dashed #cbd5e1', borderRadius: 16 }}>
                <i className="bi bi-camera" style={{ fontSize: '2rem', color: '#94a3b8', display: 'block', marginBottom: 8 }} />
                <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: 600 }}>Votre portfolio est vide. Ajoutez vos premières photos de réalisations ci-dessus !</span>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: 14 }}>
                {portfolioItems.map(item => (
                  <div key={item.id} style={{ position: 'relative', borderRadius: 14, overflow: 'hidden', border: '1px solid var(--border-light)', boxShadow: '0 4px 12px rgba(0,0,0,0.03)', background: 'var(--bg-secondary)' }}>
                    <div style={{ width: '100%', height: 110 }}>
                      <img src={item.image_url} alt={item.description} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    </div>
                    {item.description && (
                      <div style={{ padding: '6px 8px', fontSize: '0.68rem', fontWeight: 600, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={item.description}>
                        {item.description}
                      </div>
                    )}
                    <button type="button" onClick={() => handlePortfolioDelete(item.id)} style={{ position: 'absolute', top: 6, right: 6, background: 'rgba(239, 68, 68, 0.95)', border: 'none', color: 'white', width: 22, height: 22, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontSize: '0.75rem', boxShadow: '0 2px 6px rgba(0,0,0,0.15)', padding: 0 }}>
                      <i className="bi bi-trash-fill" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}