import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';

export default function AdminAllRetraits() {
  const [retraits, setRetraits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('en_attente'); // 'all', 'en_attente', 'validee', 'rejetee'
  const [actionModal, setActionModal] = useState(null); // { id, action: 'valider' | 'rejeter' }
  const [notesAdmin, setNotesAdmin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    loadRetraits();
  }, []);

  const loadRetraits = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/retraits/');
      setRetraits(res.data || []);
    } catch (err) {
      console.error('Error loading withdrawals:', err);
      setError(err.response?.data?.detail || 'Erreur lors du chargement des demandes de retrait');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenActionModal = (id, action) => {
    setActionModal({ id, action });
    setNotesAdmin('');
    setActionError('');
  };

  const handleActionSubmit = async (e) => {
    e.preventDefault();
    if (actionModal.action === 'rejeter' && !notesAdmin.trim()) {
      setActionError('Le motif du rejet est obligatoire.');
      return;
    }
    setSubmitting(true);
    setActionError('');
    try {
      await api.post(`/retraits/${actionModal.id}/${actionModal.action}/`, { notes_admin: notesAdmin });
      setActionModal(null);
      setNotesAdmin('');
      loadRetraits();
    } catch (err) {
      setActionError(err.response?.data?.error || err.response?.data?.detail || 'Une erreur est survenue.');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredRetraits = retraits.filter(r => {
    if (filter === 'all') return true;
    return r.statut === filter;
  });

  const getStatusBadge = (status) => {
    switch (status) {
      case 'en_attente':
        return <span className="badge bg-warning text-dark"><i className="bi bi-clock-fill"></i> En attente</span>;
      case 'validee':
        return <span className="badge bg-success"><i className="bi bi-check-circle-fill"></i> Validée</span>;
      case 'rejetee':
        return <span className="badge bg-danger"><i className="bi bi-x-circle-fill"></i> Rejetée</span>;
      default:
        return <span className="badge bg-secondary">Inconnu</span>;
    }
  };

  if (loading) {
    return (
      <div className="admin-page">
        <div className="admin-container">
          <div className="admin-loading">
            <div className="admin-loading-spinner"></div>
            <p className="admin-loading-text">Chargement des demandes de retrait...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-page">
      <div className="admin-container">
        
        <div className="admin-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
          <div>
            <h1>
              <i className="bi bi-cash-stack" style={{ color: 'var(--success)', marginRight: 10 }}></i>
              Demandes de Retrait
            </h1>
            <p>Validez ou rejetez les demandes de retrait des prestataires du site</p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Link to="/admin/all-kyc" className="btn-primary-custom btn-sm-custom" style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'var(--accent)', color: 'var(--on-accent)', border: 'none' }}>
              <i className="bi bi-patch-check-fill" /> Dossiers KYC
            </Link>
            <Link to="/admin-dashboard" className="btn-outline-primary-custom btn-sm-custom" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <i className="bi bi-arrow-left" /> Dashboard Admin
            </Link>
          </div>
        </div>

        {error && (
          <div className="admin-alert admin-alert-danger">
            <i className="bi bi-exclamation-triangle"></i>
            <span>{error}</span>
            <button onClick={loadRetraits} className="btn-outline-danger-custom btn-sm-custom ms-auto">Réessayer</button>
          </div>
        )}

        {/* Filtres de statut */}
        <div className="admin-card mb-4" style={{ padding: 12 }}>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button 
              className={filter === 'en_attente' ? 'btn-primary-custom btn-sm-custom' : 'btn-secondary-custom btn-sm-custom'}
              style={filter !== 'en_attente' ? { background: 'transparent', border: '2px solid var(--line-strong)', color: 'var(--text-muted)' } : {}}
              onClick={() => setFilter('en_attente')}
            >
              En attente ({retraits.filter(r => r.statut === 'en_attente').length})
            </button>
            <button 
              className={filter === 'validee' ? 'btn-primary-custom btn-sm-custom' : 'btn-secondary-custom btn-sm-custom'}
              style={filter === 'validee' ? { background: 'var(--success)' } : { background: 'transparent', border: '2px solid var(--line-strong)', color: 'var(--text-muted)' }}
              onClick={() => setFilter('validee')}
            >
              Validées ({retraits.filter(r => r.statut === 'validee').length})
            </button>
            <button 
              className={filter === 'rejetee' ? 'btn-danger-custom btn-sm-custom' : 'btn-secondary-custom btn-sm-custom'}
              style={filter !== 'rejetee' ? { background: 'transparent', border: '2px solid var(--line-strong)', color: 'var(--text-muted)' } : {}}
              onClick={() => setFilter('rejetee')}
            >
              Rejetées ({retraits.filter(r => r.statut === 'rejetee').length})
            </button>
            <button 
              className={filter === 'all' ? 'btn-secondary-custom btn-sm-custom' : 'btn-secondary-custom btn-sm-custom'}
              style={filter !== 'all' ? { background: 'transparent', border: '2px solid var(--line-strong)', color: 'var(--text-muted)' } : {}}
              onClick={() => setFilter('all')}
            >
              Tous ({retraits.length})
            </button>
          </div>
        </div>

        <div className="admin-card">
          <div className="admin-card-body">
            {filteredRetraits.length === 0 ? (
              <div className="admin-empty">
                <div className="admin-empty-icon" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>
                  <i className="bi bi-wallet2"></i>
                </div>
                <p className="admin-empty-title">Aucune demande trouvée</p>
                <p className="admin-empty-text">Aucune demande de retrait ne correspond à ce filtre.</p>
              </div>
            ) : (
              <div className="admin-table-wrapper">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Prestataire</th>
                      <th>Montant</th>
                      <th>Méthode</th>
                      <th>Numéro</th>
                      <th>Date demande</th>
                      <th>Statut</th>
                      <th>Actions / Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRetraits.map(r => (
                      <tr key={r.id}>
                        <td>
                          <strong>{r.prestataire_nom}</strong>
                        </td>
                        <td>
                          <strong style={{ color: 'var(--accent)', fontSize: '1rem' }}>
                            {Number(r.montant).toLocaleString()} F
                          </strong>
                        </td>
                        <td>
                          <span style={{ textTransform: 'uppercase', fontSize: '0.75rem', fontWeight: 700 }}>
                            {r.methode}
                          </span>
                        </td>
                        <td>
                          <span style={{ fontStyle: 'italic' }}>{r.numero_paiement}</span>
                        </td>
                        <td>
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                            {r.date_demande ? new Date(r.date_demande).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'}
                          </span>
                        </td>
                        <td>{getStatusBadge(r.statut)}</td>
                        <td>
                          {r.statut === 'en_attente' ? (
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button
                                onClick={() => handleOpenActionModal(r.id, 'valider')}
                                className="btn-primary-custom btn-sm-custom"
                                style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'var(--success)', border: 'none' }}
                              >
                                <i className="bi bi-check-lg"></i> Valider
                              </button>
                              <button
                                onClick={() => handleOpenActionModal(r.id, 'rejeter')}
                                className="btn-danger-custom btn-sm-custom"
                                style={{ display: 'flex', alignItems: 'center', gap: 4 }}
                              >
                                <i className="bi bi-x-lg"></i> Rejeter
                              </button>
                            </div>
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>{r.notes_admin || '—'}</span>
                          )}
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

      {/* Modal Valider / Rejeter Retrait */}
      {actionModal && (
        <div className="modal-overlay" onClick={() => setActionModal(null)} style={{ background: 'rgba(var(--shade-rgb),0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 99999 }}>
          <div className="modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: '460px', width: '100%', borderRadius: 'var(--r-lg)', background: 'var(--bg-secondary)', overflow: 'hidden', boxShadow: '0 20px 40px rgba(0,0,0,0.15)', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="modal-header-custom" style={{ backgroundColor: actionModal.action === 'valider' ? 'var(--success)' : 'var(--danger)', color: 'var(--on-accent)', padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--on-accent)', display: 'flex', alignItems: 'center', gap: 8 }}>
                <i className={`bi bi-${actionModal.action === 'valider' ? 'check-circle-fill' : 'x-circle-fill'}`}></i>
                {actionModal.action === 'valider' ? 'Valider la demande de retrait' : 'Rejeter la demande de retrait'}
              </h3>
              <button onClick={() => setActionModal(null)} style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: 'var(--on-accent)', lineHeight: 1 }}>×</button>
            </div>
            <form onSubmit={handleActionSubmit}>
              <div className="modal-body-custom" style={{ padding: 20 }}>
                {actionError && (
                  <div style={{ background: 'var(--danger-soft)', border: '1px solid var(--danger)', borderRadius: 'var(--r-sm)', padding: 10, marginBottom: 14, fontSize: '0.8rem', color: 'var(--danger-ink)' }}>
                    {actionError}
                  </div>
                )}
                <div style={{ marginBottom: 16 }}>
                  <label style={{ fontWeight: 700, fontSize: '0.85rem', display: 'block', marginBottom: 6 }}>
                    Notes administratives {actionModal.action === 'rejeter' ? '*' : '(optionnel)'}
                  </label>
                  <textarea
                    rows={4}
                    required={actionModal.action === 'rejeter'}
                    value={notesAdmin}
                    onChange={(e) => setNotesAdmin(e.target.value)}
                    placeholder={actionModal.action === 'valider' ? "Ex: Retrait Flooz envoyé avec succès. Réf transaction: #832791" : "Veuillez saisir le motif du rejet de cette demande..."}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: 'var(--r-md)', border: '1.5px solid var(--line-strong)', fontSize: '0.85rem', boxSizing: 'border-box', fontFamily: 'inherit', outline: 'none' }}
                  />
                  {actionModal.action === 'rejeter' && (
                    <div style={{ fontSize: '0.75rem', color: 'var(--danger)', marginTop: 4 }}>Le motif sera communiqué au prestataire.</div>
                  )}
                </div>
              </div>
              <div className="modal-footer-custom" style={{ padding: '16px 20px', borderTop: '1px solid var(--line)', display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button type="button" className="btn-secondary-custom" onClick={() => setActionModal(null)} style={{ padding: '8px 16px', borderRadius: 'var(--r-md)', border: 'none', background: 'var(--bg-tertiary)', color: 'var(--text-muted)', fontWeight: 700, cursor: 'pointer' }}>Annuler</button>
                <button 
                  type="submit" 
                  disabled={submitting}
                  className="btn-primary-custom"
                  style={{ 
                    padding: '8px 18px', 
                    borderRadius: 'var(--r-md)', 
                    border: 'none', 
                    background: actionModal.action === 'valider' ? 'var(--success)' : 'var(--danger)', 
                    color: 'var(--on-accent)', 
                    fontWeight: 700, 
                    cursor: 'pointer',
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: 6 
                  }}
                >
                  {submitting ? 'Traitement...' : 'Confirmer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
