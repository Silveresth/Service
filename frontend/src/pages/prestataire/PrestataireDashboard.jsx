import '../../styles/prestatairedashboard.css';
import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, AreaChart, Area
} from 'recharts';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import ChartTooltip from '../../components/ChartTooltip';
import { COLORS, BADGES, getBadge, getPoints, STATUT_LABEL, fmt } from './prestatairedashboard.constants';
import PrestataireKYCModal from './components/PrestataireKYCModal';
import PrestatairePortfolioModal from './components/PrestatairePortfolioModal';
import PrestataireWithdrawModal from './components/PrestataireWithdrawModal';
import DashboardInfoCards from './components/DashboardInfoCards';

export default function PrestataireDashboard() {
  const { user } = useAuth();
  const [stats, setStats]           = useState(null);
  const [reservations, setRes]      = useState([]);
  const [retraitHistory, setRetraitHistory] = useState([]);
  const [portfolioItems, setPortfolioItems] = useState([]);
  const [kycVerif, setKycVerif] = useState(null); // null | 'non_verifie' | 'en_cours' | 'verifie' | 'rejete'
  const [showKycModal, setShowKycModal] = useState(false);
  const [showPortfolioModal, setShowPortfolioModal] = useState(false);
  const [loading, setLoading]       = useState(true);
  const [toast, setToast]           = useState('');
  const [now, setNow]               = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(t);
  }, []);

  const pollingRef = useRef(null);

  const fetchDashboardData = useCallback(() => {
    return Promise.all([
      api.get('/prestataires/stats/'),
      api.get('/reservations/').catch(() => ({ data: [] })),
      api.get('/retraits/').catch(() => ({ data: [] })),
    ]).then(([s, r, rt]) => {
      setStats(s.data);
      setRes((r.data || []).slice(0, 6));
      setRetraitHistory(rt.data || []);
      setPortfolioItems(s.data.portfolio || []);
      setKycVerif(s.data.statut_verification || 'non_verifie');
    }).catch(console.error).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchDashboardData();

    const handleNotif = (e) => {
      const data = e.detail;
      if (data && (data.notif_type === 'reservation' || data.notif_type === 'retrait' || data.notif_type === 'chat' || data.notif_type === 'systeme')) {
        fetchDashboardData();
      }
    };

    // Mise à jour en temps réel du statut de réservation sans rechargement complet
    const handleStatusUpdate = (e) => {
      const { reservation_id, statut } = e.detail || {};
      if (reservation_id && statut) {
        setRes(prev =>
          prev.map(r => Number(r.id) === Number(reservation_id) ? { ...r, statut } : r)
        );
        setTimeout(fetchDashboardData, 500);
      }
    };

    window.addEventListener('app_notification', handleNotif);
    window.addEventListener('reservation_status_update', handleStatusUpdate);

    // Refresh immédiat au retour sur l'onglet / l'app mobile
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchDashboardData();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    // ── Polling de fallback toutes les 10s si WebSocket indisponible ──
    pollingRef.current = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchDashboardData();
      }
    }, 10000);

    return () => {
      window.removeEventListener('app_notification', handleNotif);
      window.removeEventListener('reservation_status_update', handleStatusUpdate);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, [fetchDashboardData]);

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  const confirmerRes = async (id) => {
    try {
      await api.patch(`/reservations/${id}/`, { statut: 'en_attente_paiement' });
      setRes(prev => prev.map(r => r.id === id ? { ...r, statut: 'en_attente_paiement' } : r));
      showToast('Réservation confirmée !');
    } catch { showToast('Erreur de confirmation.'); }
  };

  const getGreeting = () => {
    const h = now.getHours();
    if (h < 12) return 'Bonjour';
    if (h < 18) return 'Bon après-midi';
    return 'Bonsoir';
  };

  const [showRetrait, setShowRetrait] = useState(false);
  const [showRetraitHistory, setShowRetraitHistory] = useState(false);
  const [refreshing, setRefreshing] = useState(false);



  if (loading) return (
    <div style={{ minHeight: '80vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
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

  const QUICK = [
    { to: '/prestataire-mes-services',      icon: 'list-check',       title: 'Mes Services',    color: 'var(--primary-light)', ic: 'var(--primary-color)', count: stats.services_count || 0 },
    { to: '/prestataire-ajouter-service',   icon: 'plus-circle-fill', title: 'Ajouter Service', color: '#f0fdf4', ic: '#22c55e', count: '+' },
    { to: '/mes-reservations',              icon: 'calendar-check-fill', title: 'Réservations',  color: '#fef3c7', ic: '#d97706', count: stats.total_reservations || 0 },
    { to: '/mes-ateliers',                  icon: 'geo-alt-fill',     title: 'Ateliers',         color: '#fce7f3', ic: '#ec4899', count: stats.ateliers_count || 0 },
    { action: () => setShowPortfolioModal(true), icon: 'images',       title: 'Réalisations',     color: '#ede9fe', ic: '#6366f1', count: portfolioItems.length },
  ];

  const METRICS = [
    { lbl: 'Solde disponible', val: `${(stats.solde || 0).toLocaleString()} F`, icon: 'wallet2', bg: '#f0fdf4', ic: '#22c55e', trend: 'Demander retrait', trendClass: 'up', action: () => setShowRetrait(true) },
    { lbl: 'Taux acceptation',  val: `${(stats.acceptance_rate || 0).toFixed(1)}%`,       icon: 'graph-up-arrow',    bg: 'var(--primary-light)', ic: 'var(--primary-color)', trend: '+4.2%',            trendClass: 'up' },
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
                  {getGreeting()}, {user?.first_name || user?.username} 👋
                  {stats.type_abonnement === 'pro' && (
                    <span style={{ fontSize: '0.72rem', background: '#22c55e', color: 'white', padding: '4px 10px', borderRadius: 20, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.03em', border: '1px solid rgba(255,255,255,0.2)', display: 'inline-flex', alignItems: 'center' }}>
                      <i className="bi bi-patch-check-fill" style={{ marginRight: 4 }} /> PRO
                    </span>
                  )}
                  {stats.type_abonnement === 'prestige' && (
                    <span style={{ fontSize: '0.72rem', background: 'linear-gradient(135deg, #fbbf24, #d97706)', color: 'white', padding: '4px 10px', borderRadius: 20, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.03em', border: '1px solid rgba(255,255,255,0.2)', display: 'inline-flex', alignItems: 'center', boxShadow: '0 4px 10px rgba(217,119,6,0.2)' }}>
                      <i className="bi bi-gem" style={{ marginRight: 4 }} /> PRESTIGE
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
                      <option value="disponible" style={{ color: 'var(--text-dark, #0f172a)' }}>Disponible immédiatement</option>
                      <option value="occupe" style={{ color: 'var(--text-dark, #0f172a)' }}>Occupé / En chantier</option>
                      <option value="hors_ligne" style={{ color: 'var(--text-dark, #0f172a)' }}>Hors ligne</option>
                    </select>
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div className="pd-greeting-time" style={{ margin: 0 }}>
                  <i className="bi bi-clock-fill" style={{ color: '#38bdf8' }}></i>
                  {now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    setRefreshing(true);
                    try {
                      await fetchDashboardData();
                    } catch (e) {}
                    setRefreshing(false);
                  }}
                  disabled={refreshing}
                  style={{
                    background: 'rgba(255, 255, 255, 0.12)',
                    border: 'none',
                    borderRadius: '50%',
                    width: 36,
                    height: 36,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'white',
                    cursor: refreshing ? 'not-allowed' : 'pointer',
                    fontSize: '1.1rem',
                    transition: 'all 0.2s',
                    boxShadow: '0 4px 10px rgba(0,0,0,0.15)',
                    opacity: refreshing ? 0.6 : 1
                  }}
                  onMouseOver={e => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.2)'}
                  onMouseOut={e => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.12)'}
                  title="Actualiser"
                >
                  <i className={`bi bi-arrow-clockwise${refreshing ? ' spin-icon' : ''}`} />
                </button>
              </div>
            </div>

            {/* Badge fidélité */}
            <div className="pd-badge-card">
              <div className="pd-badge-ring" style={{ background: badge.bg, boxShadow: `0 0 0 6px ${badge.ring}` }}>
                <i className={`bi ${badge.icon}`} style={{ color: badge.color }}></i>
              </div>
              <div className="pd-badge-info">
                <div className="pd-badge-level">
                  Niveau {badge.level}{badge.level === 'Platine' && ' 🏆'}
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
                    : '🎉 Niveau maximum atteint !'}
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
                  style={{ cursor: 'pointer', outline: 'none', fontFamily: 'inherit', width: '100%', border: '1.5px solid var(--primary-light)' }}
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
              >
                <div className="pd-action-icon" style={{ background: a.color }}>
                  <i className={`bi bi-${a.icon}`} style={{ color: a.ic }}></i>
                </div>
                <span className="pd-action-title">{a.title}</span>
                <span className="pd-action-badge">{a.count}</span>
              </Link>
            );
          })}
        </div>

        {/* ── Metrics ── */}
        <div className="pd-metrics">
          {METRICS.map((m, i) => (
            <div key={i} className="pd-metric">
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

        {/* ── Espace prestataire ── */}
        <DashboardInfoCards
          stats={stats}
          kycVerif={kycVerif}
          retraitHistory={retraitHistory}
          portfolioItems={portfolioItems}
          onKycClick={() => setShowKycModal(true)}
          onRetraitHistoryClick={() => setShowRetraitHistory(true)}
          onPortfolioClick={() => setShowPortfolioModal(true)}
        />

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
                      <stop offset="5%"  stopColor="var(--primary-color)" stopOpacity={0.18} />
                      <stop offset="95%" stopColor="var(--primary-color)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--bg-primary)" />
                  <XAxis dataKey="month" fontSize={12} tick={{ fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <YAxis fontSize={11} tick={{ fill: '#94a3b8' }} axisLine={false} tickLine={false} width={55}
                    tickFormatter={v => v >= 1000 ? `${(v/1000).toFixed(0)}k` : v} />
                  <Tooltip content={<ChartTooltip />} />
                  <Area type="monotone" dataKey="revenue" stroke="var(--primary-color)" strokeWidth={3}
                    fill="url(#revGrad)"
                    dot={{ fill: 'var(--primary-color)', r: 4, strokeWidth: 2, stroke: 'white' }}
                    activeDot={{ r: 7, stroke: 'var(--primary-color)', strokeWidth: 2, fill: 'white' }} />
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
                    <Tooltip formatter={v => [`${Number(v).toLocaleString()} FCFA`]} contentStyle={{ borderRadius: 10, border: '1px solid var(--primary-light)' }} />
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
                <i className="bi bi-pie-chart" style={{ fontSize: '2.2rem', display: 'block', marginBottom: 10, color: 'var(--border-color)' }}></i>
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
              <Link to="/mes-reservations" className="pd-res-link">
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
                          <td style={{ fontWeight: 600, color: 'var(--text-dark)', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {r.service?.nom || '—'}
                          </td>
                          <td style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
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
                              <button className="pd-confirm-btn" onClick={() => confirmerRes(r.id)}>
                                <i className="bi bi-check-lg"></i> Confirmer
                              </button>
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

      {/* Toast */}
      {toast && (
        <div className="pd-toast">
          <i className="bi bi-check-circle-fill"></i> {toast}
        </div>
      )}

      {/* Decoupled Modals */}
      <PrestataireWithdrawModal
        stats={stats}
        setStats={setStats}
        showRetrait={showRetrait}
        setShowRetrait={setShowRetrait}
        showRetraitHistory={showRetraitHistory}
        setShowRetraitHistory={setShowRetraitHistory}
        retraitHistory={retraitHistory}
        setRetraitHistory={setRetraitHistory}
        showToast={showToast}
      />

      <PrestataireKYCModal
        isOpen={showKycModal}
        onClose={() => setShowKycModal(false)}
        onKycSubmitted={setKycVerif}
        showToast={showToast}
      />

      <PrestatairePortfolioModal
        isOpen={showPortfolioModal}
        onClose={() => setShowPortfolioModal(false)}
        portfolioItems={portfolioItems}
        setPortfolioItems={setPortfolioItems}
        showToast={showToast}
      />
    </>
  );
}