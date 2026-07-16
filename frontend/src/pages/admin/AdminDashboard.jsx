import '../../styles/admindashboard.css';
import { Link } from 'react-router-dom';
import {
  XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, AreaChart, Area, PieChart, Pie, Cell, BarChart, Bar
} from 'recharts';
import '../../styles/admin.css';
import { COLORS, QUICK_LINKS } from './admindashboard.constants';
import useAdminDashboard from '../../hooks/useAdminDashboard';
import AdminDashboardStatCards from './components/AdminDashboardStatCards';

export default function AdminDashboard() {
  const {
    stats,
    loading,
    error,
    pdfLoading,
    pdfMsg,
    mois,
    setMois,
    annee,
    setAnnee,
    broadcastLoading,
    fetchStats,
    handleBroadcastUpdate,
    downloadPDF,
    getAdminUrl,
    revenueData,
    buildPieData,
    barData,
  } = useAdminDashboard();

  if (loading) {
    return (
      <div className="admin-page">
        <div className="adash-loading-wrapper">
          <div className="admin-loading-spinner" />
          <p className="adash-loading-text">Chargement du dashboard…</p>
        </div>
      </div>
    );
  }

  const pieData = buildPieData(COLORS);

  return (
    <>
      <div className="admin-page" style={{ padding: 0, paddingBottom: 48 }}>
        
        {/* ── Hero ── */}
        <div className="adash-hero">
          <div className="adash-hero-inner">
            <div>
              <h1>⚡ Dashboard Admin</h1>
              <p>Vue d'ensemble en temps réel — Service Market Togo</p>
            </div>
            <div className="adash-hero-btns">
              <button 
                onClick={handleBroadcastUpdate} 
                disabled={broadcastLoading}
                className="adash-btn-white adash-btn-broadcast"
              >
                {broadcastLoading ? (
                  <span className="spinner-border spinner-border-sm" />
                ) : (
                  <i className="bi bi-broadcast" />
                )} Notifier M.À.J App
              </button>
              <a href={getAdminUrl()} target="_blank" rel="noopener noreferrer" className="adash-btn-white">
                <i className="bi bi-gear-fill" /> Django Admin
              </a>
              <Link 
                to="/" 
                className="adash-btn-white" 
                style={{ background: 'rgba(255,255,255,.15)', color: '#fff', border: '1px solid rgba(255,255,255,.25)' }}
              >
                <i className="bi bi-house" /> Site
              </Link>
            </div>
          </div>
        </div>

        {error && (
          <div className="adash-section" style={{ marginTop: 16 }}>
            <div className="adash-error-banner">
              <span><i className="bi bi-exclamation-triangle-fill me-2" />{error}</span>
              <button onClick={fetchStats} className="adash-error-retry">Réessayer</button>
            </div>
          </div>
        )}

        {/* ── Stats cards ── */}
        <AdminDashboardStatCards stats={stats} />

        {/* ── Quick links ── */}
        <div className="adash-section" style={{ marginTop: 32 }}>
          <div className="adash-section-title"><i className="bi bi-grid-fill" />Accès rapide</div>
          <div className="adash-quick">
            {QUICK_LINKS.map((q, i) => (
              <Link key={i} to={q.to} className="adash-quick-card adash-fade">
                <div className="adash-quick-icon" style={{ background: q.bg }}>
                  <i className={`bi bi-${q.icon}`} style={{ color: q.color }} />
                </div>
                <div className="adash-quick-label">{q.label}</div>
                <div className="adash-quick-desc">{q.desc}</div>
              </Link>
            ))}
          </div>
        </div>

        {/* ── Charts ── */}
        <div className="adash-section" style={{ marginTop: 28 }}>
          <div className="adash-section-title"><i className="bi bi-bar-chart-fill" />Analytiques</div>
          <div className="adash-charts">
            
            {/* Area chart revenus */}
            <div className="adash-chart-card">
              <div className="adash-chart-header">
                <i className="bi bi-graph-up" style={{ color: 'var(--primary-color)' }} />
                Évolution revenus (6 mois)
              </div>
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={revenueData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%"  stopColor="var(--primary-color)" stopOpacity={0.15}/>
                      <stop offset="95%" stopColor="var(--primary-color)" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--bg-primary)"/>
                  <XAxis dataKey="month" fontSize={11} tick={{ fill: '#94a3b8' }} axisLine={false} tickLine={false}/>
                  <YAxis fontSize={11} tick={{ fill: '#94a3b8' }} axisLine={false} tickLine={false}/>
                  <Tooltip formatter={v => [`${Number(v).toLocaleString()} FCFA`, 'Revenus']} contentStyle={{ borderRadius: 10, border: '1px solid var(--primary-light)', fontSize: '.82rem' }}/>
                  <Area type="monotone" dataKey="revenue" stroke="var(--primary-color)" strokeWidth={2.5} fill="url(#revGrad)" dot={{ fill: 'var(--primary-color)', r: 3 }} activeDot={{ r: 6 }}/>
                </AreaChart>
              </ResponsiveContainer>
            </div>

            {/* Pie top services */}
            <div className="adash-chart-card">
              <div className="adash-chart-header">
                <i className="bi bi-pie-chart-fill" style={{ color: '#f59e0b' }} />
                Top services
              </div>
              {pieData.length > 0 ? (
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Pie data={pieData} dataKey="value" cx="50%" cy="50%" outerRadius={85} innerRadius={40}
                      label={({ percent }) => `${(percent*100).toFixed(0)}%`} labelLine={false}>
                      {pieData.map((e, i) => <Cell key={i} fill={e.fill}/>)}
                    </Pie>
                    <Tooltip formatter={v => [`${Number(v).toLocaleString()} FCFA`]} contentStyle={{ borderRadius: 10, fontSize: '.82rem' }}/>
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div style={{ padding: 40, textAlign: 'center', color: '#94a3b8' }}>
                  <i className="bi bi-pie-chart" style={{ fontSize: '2.5rem', display: 'block', marginBottom: 8 }} />
                  Pas encore de données
                </div>
              )}
            </div>
          </div>

          {/* Bar chart global */}
          <div className="adash-chart-card" style={{ marginTop: 16 }}>
            <div className="adash-chart-header">
              <i className="bi bi-bar-chart-fill" style={{ color: '#10b981' }} />
              Vue globale de la plateforme
            </div>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={barData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--bg-primary)"/>
                <XAxis dataKey="name" fontSize={11} tick={{ fill: '#94a3b8' }} axisLine={false} tickLine={false}/>
                <YAxis fontSize={11} tick={{ fill: '#94a3b8' }} axisLine={false} tickLine={false}/>
                <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid var(--primary-light)', fontSize: '.82rem' }}/>
                <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                  {barData.map((e, i) => <Cell key={i} fill={COLORS[i % COLORS.length]}/>)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* ── Rapport PDF ── */}
        <div className="adash-section" style={{ marginTop: 28 }}>
          <div className="adash-section-title"><i className="bi bi-file-earmark-pdf-fill" />Rapport mensuel</div>
          <div className="adash-pdf">
            <div className="adash-pdf-icon">📊</div>
            <div style={{ flex: 1 }}>
              <div className="adash-pdf-title">Télécharger le rapport PDF</div>
              <div className="adash-pdf-sub">Statistiques complètes, revenus et activité de la plateforme</div>
              <div className="adash-pdf-controls">
                <select className="adash-pdf-select" value={mois} onChange={e => setMois(Number(e.target.value))}>
                  {['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre']
                    .map((m, i) => <option key={i+1} value={i+1}>{m}</option>)}
                </select>
                <select className="adash-pdf-select" value={annee} onChange={e => setAnnee(Number(e.target.value))}>
                  {[2024, 2025, 2026].map(a => <option key={a} value={a}>{a}</option>)}
                </select>
                <button className="adash-pdf-btn" onClick={downloadPDF} disabled={pdfLoading}>
                  {pdfLoading ? (
                    <><span className="adash-spinner" /> Génération…</>
                  ) : (
                    <><i className="bi bi-download" /> Télécharger PDF</>
                  )}
                </button>
                {pdfMsg && <span style={{ fontSize: '.8rem', fontWeight: 600, opacity: .9 }}>{pdfMsg}</span>}
              </div>
            </div>
          </div>
        </div>

        {/* ── Tableaux récents ── */}
        <div className="adash-section" style={{ marginTop: 28 }}>
          <div className="adash-section-title"><i className="bi bi-clock-history" />Activité récente</div>
          <div className="adash-recent">
            
            {/* Derniers comptes */}
            <div className="adash-table-card">
              <div className="adash-table-head">
                <i className="bi bi-person-plus" style={{ color: 'var(--primary-color)' }} />
                Inscriptions récentes
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table className="adash-tbl">
                  <thead><tr><th>Utilisateur</th><th>Type</th><th>Statut</th></tr></thead>
                  <tbody>
                    {(stats.comptes || []).slice(0, 6).map(c => (
                      <tr key={c.id}>
                        <td>
                          <div className="adash-tbl-cell--bold">{(`${c.first_name||''} ${c.last_name||''}`).trim() || c.username}</div>
                          <div className="adash-tbl-cell--sub">@{c.username}</div>
                        </td>
                        <td>
                          <span className={`adash-tbl-badge ${c.type_compte === 'prestataire' ? 'adash-tbl-badge--prestataire' : 'adash-tbl-badge--client'}`}>
                            {c.type_compte || 'client'}
                          </span>
                        </td>
                        <td>
                          <span className={`adash-tbl-status ${c.is_active ? 'adash-tbl-status--active' : 'adash-tbl-status--blocked'}`}>
                            <i className="bi bi-circle-fill" />
                            {c.is_active ? 'Actif' : 'Bloqué'}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {(!stats.comptes || stats.comptes.length === 0) && (
                      <tr><td colSpan={3} style={{ textAlign: 'center', color: '#94a3b8', padding: 24 }}>Aucune donnée</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Derniers services */}
            <div className="adash-table-card">
              <div className="adash-table-head">
                <i className="bi bi-stars" style={{ color: '#f59e0b' }} />
                Derniers services publiés
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table className="adash-tbl">
                  <thead><tr><th>Service</th><th>Prix</th><th>Prestataire</th></tr></thead>
                  <tbody>
                    {(stats.services || []).slice(0, 6).map(s => (
                      <tr key={s.id}>
                        <td className="adash-tbl-cell--bold">{s.nom}</td>
                        <td className="adash-tbl-cell--primary">{Number(s.prix).toLocaleString()} F</td>
                        <td className="adash-tbl-cell--muted">
                          {(`${s.prestataire?.user?.first_name||''} ${s.prestataire?.user?.last_name||''}`).trim() || s.prestataire?.user?.username || '—'}
                        </td>
                      </tr>
                    ))}
                    {(!stats.services || stats.services.length === 0) && (
                      <tr><td colSpan={3} style={{ textAlign: 'center', color: '#94a3b8', padding: 24 }}>Aucun service</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

      </div>
    </>
  );
}