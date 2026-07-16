import '../../styles/admin.css';
import { Link } from 'react-router-dom';
import useAdminLitiges from '../../hooks/useAdminLitiges';
import AdminLitigeDetailModal from './components/AdminLitigeDetailModal';
import AdminLitigeArbitrageModal from './components/AdminLitigeArbitrageModal';
import { formatDateLocale } from '../../utils/formatters';

export default function AdminAllLitiges() {
  const {
    litiges,
    loading,
    error,
    arbitrageModal,
    setArbitrageModal,
    decision,
    setDecision,
    submitting,
    detailModal,
    setDetailModal,
    loadLitiges,
    handleResoudre,
  } = useAdminLitiges();

  const getAuteurBadge = (auteur) => {
    if (auteur === 'client') {
      return <span className="al-badge-client">Client</span>;
    }
    if (auteur === 'prestataire') {
      return <span className="al-badge-prestataire">Artisan</span>;
    }
    return <span className="al-badge-unknown">—</span>;
  };

  if (loading) {
    return (
      <div className="admin-page">
        <div className="admin-container">
          <div className="admin-loading">
            <div className="admin-loading-spinner" />
            <p className="admin-loading-text">Chargement des litiges...</p>
          </div>
        </div>
      </div>
    );
  }

  const totalEscrow = litiges.reduce((s, l) => s + parseFloat(l.montant || 0), 0);

  return (
    <div className="admin-page">
      <div className="admin-container">
        
        {/* Header */}
        <div className="admin-header admin-header--flex">
          <div>
            <h1>
              <i className="bi bi-shield-exclamation" style={{ color: '#ef4444', marginRight: 10 }} />
              Gestion des Litiges &amp; Arbitrage
            </h1>
            <p>Arbitrez les conflits entre clients et artisans. Liberez les fonds ou initiez un remboursement.</p>
          </div>
          <div className="admin-header-btn-group">
            <button onClick={loadLitiges} className="btn-outline-primary-custom btn-sm-custom">
              <i className="bi bi-arrow-clockwise" /> Actualiser
            </button>
            <Link to="/admin-dashboard" className="btn-outline-primary-custom btn-sm-custom">
              <i className="bi bi-arrow-left" /> Dashboard
            </Link>
          </div>
        </div>

        {error && (
          <div className="admin-alert admin-alert-danger">
            <i className="bi bi-exclamation-triangle" />
            <span>{error}</span>
            <button onClick={loadLitiges} className="btn-outline-danger-custom btn-sm-custom ms-auto">Reessayer</button>
          </div>
        )}

        {/* Stats cards */}
        <div className="al-stats-row">
          <div className="al-stat-card al-stat-card--danger">
            <i className="bi bi-exclamation-triangle-fill al-stat-card-icon" />
            <div>
              <div className="al-stat-card-value">{litiges.length}</div>
              <div className="al-stat-card-label">Litige(s) en attente</div>
            </div>
          </div>
          <div className="al-stat-card al-stat-card--warning">
            <i className="bi bi-cash-coin al-stat-card-icon" />
            <div>
              <div className="al-stat-card-value">{totalEscrow.toLocaleString('fr-FR')} F</div>
              <div className="al-stat-card-label">Montant total en escrow</div>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="admin-card">
          <div className="admin-card-header">
            <h2 className="admin-card-title">
              <i className="bi bi-list-ul" /> Liste des Litiges ({litiges.length})
            </h2>
          </div>
          <div className="admin-card-body">
            {litiges.length === 0 ? (
              <div className="admin-empty">
                <div className="admin-empty-icon admin-empty-icon--danger">
                  <i className="bi bi-shield-check" />
                </div>
                <p className="admin-empty-title">Aucun litige actif</p>
                <p className="admin-empty-text">Tous les litiges ont ete resolus. Felicitations !</p>
              </div>
            ) : (
              <div className="admin-table-wrapper">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>#Res.</th>
                      <th>Service</th>
                      <th>Client</th>
                      <th>Artisan</th>
                      <th>Declare par</th>
                      <th>Motif</th>
                      <th>Montant (Escrow)</th>
                      <th>Date litige</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {litiges.map(l => (
                      <tr key={l.id}>
                        <td><strong>#{l.id}</strong></td>
                        <td><strong>{l.service_nom || '—'}</strong></td>
                        <td>
                          <div className="al-tbl-cell-name">{l.client_nom}</div>
                          <div className="al-tbl-cell-phone">
                            <i className="bi bi-phone" /> {l.client_telephone || '—'}
                          </div>
                        </td>
                        <td>
                          <div className="al-tbl-cell-name">{l.prestataire_nom}</div>
                          <div className="al-tbl-cell-phone">
                            <i className="bi bi-phone" /> {l.prestataire_telephone || '—'}
                          </div>
                        </td>
                        <td>{getAuteurBadge(l.litige_auteur)}</td>
                        <td>
                          <div className="al-tbl-motif">
                            {l.litige_motif || '—'}
                          </div>
                        </td>
                        <td>
                          <strong className="al-tbl-amount">
                            {parseFloat(l.montant).toLocaleString('fr-FR')} F
                          </strong>
                          <div className="al-tbl-escrow-status">
                            {l.fonds_liberes ? (
                              <span className="al-tbl-escrow-status--freed"><i className="bi bi-unlock-fill" /> Liberes</span>
                            ) : (
                              <span className="al-tbl-escrow-status--blocked"><i className="bi bi-lock-fill" /> Bloques</span>
                            )}
                          </div>
                        </td>
                        <td className="al-tbl-date">{formatDateLocale(l.date_litige, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</td>
                        <td>
                          <div className="al-tbl-actions">
                            <button
                              className="btn-outline-primary-custom btn-sm-custom"
                              onClick={() => setDetailModal(l)}
                              title="Voir les details"
                            >
                              <i className="bi bi-eye" />
                            </button>
                            <button
                              className="btn-primary-custom btn-sm-custom al-tbl-btn-arbitrate"
                              onClick={() => { setArbitrageModal(l); setDecision(''); }}
                              title="Arbitrer"
                            >
                              <i className="bi bi-hammer" /> Arbitrer
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal Detail */}
      {detailModal && (
        <AdminLitigeDetailModal
          litige={detailModal}
          onClose={() => setDetailModal(null)}
          onArbitrate={(lit) => { setArbitrageModal(lit); setDecision(''); }}
          formatDate={(d) => formatDateLocale(d, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
        />
      )}

      {/* Modal Arbitrage */}
      {arbitrageModal && (
        <AdminLitigeArbitrageModal
          litige={arbitrageModal}
          decision={decision}
          submitting={submitting}
          onClose={() => setArbitrageModal(null)}
          onDecisionChange={setDecision}
          onResoudre={handleResoudre}
        />
      )}
    </div>
  );
}
