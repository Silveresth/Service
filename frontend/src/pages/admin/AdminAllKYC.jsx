import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import { useNotification } from '../../context/NotificationContext';

export default function AdminAllKYC() {
  const [kycs, setKycs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('en_cours'); // 'all', 'en_cours', 'verifie', 'rejete'
  const [selectedKyc, setSelectedKyc] = useState(null); // For viewing documents modal
  const [rejectionModal, setRejectionModal] = useState(null); // Prestataire object
  const [rejectionReason, setRejectionReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { showConfirm, showMessage } = useNotification();

  useEffect(() => {
    loadKycs();
  }, []);

  const loadKycs = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/admin/all_kyc/');
      setKycs(res.data || []);
    } catch (err) {
      console.error('Error loading KYCs:', err);
      setError(err.response?.data?.detail || 'Erreur lors du chargement des dossiers KYC');
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (id) => {
    const confirmed = await showConfirm('Voulez-vous vraiment valider ce dossier de vérification ?');
    if (!confirmed) return;
    try {
      await api.post(`/admin/${id}/valider-kyc/`);
      showMessage('KYC validé avec succès !', 'success');
      loadKycs();
    } catch (err) {
      showMessage(err.response?.data?.error || 'Erreur lors de la validation', 'error');
    }
  };

  const handleRejectSubmit = async () => {
    if (!rejectionReason.trim()) {
      showMessage('Veuillez spécifier le motif du rejet.', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      await api.post(`/admin/${rejectionModal.id}/rejeter-kyc/`, { motif: rejectionReason });
      showMessage('Dossier KYC rejeté.', 'success');
      setRejectionModal(null);
      setRejectionReason('');
      loadKycs();
    } catch (err) {
      showMessage(err.response?.data?.error || 'Erreur lors du rejet', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredKycs = kycs.filter(k => {
    if (filter === 'all') return true;
    return k.statut_verification === filter;
  });

  const getStatusBadge = (status) => {
    switch (status) {
      case 'en_cours':
        return <span className="badge bg-warning text-dark"><i className="bi bi-hourglass-split"></i> En cours</span>;
      case 'verifie':
        return <span className="badge bg-success"><i className="bi bi-patch-check-fill"></i> Vérifié</span>;
      case 'rejete':
        return <span className="badge bg-danger"><i className="bi bi-exclamation-triangle-fill"></i> Rejeté</span>;
      default:
        return <span className="badge bg-secondary">Non soumis</span>;
    }
  };

  if (loading) {
    return (
      <div className="admin-page">
        <div className="admin-container">
          <div className="admin-loading">
            <div className="admin-loading-spinner"></div>
            <p className="admin-loading-text">Chargement des dossiers de vérification (KYC)...</p>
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
              <i className="bi bi-patch-check-fill" style={{ color: 'var(--accent)', marginRight: 10 }}></i>
              Vérification des Prestataires (KYC)
            </h1>
            <p>Validez ou rejetez les justificatifs d'identité et de qualifications professionnelles des artisans</p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Link to="/admin/all-litiges" className="btn-primary-custom btn-sm-custom" style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'var(--warning)', color: 'var(--on-accent)', border: 'none' }}>
              <i className="bi bi-shield-exclamation" /> Litiges &amp; Arbitrage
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
            <button onClick={loadKycs} className="btn-outline-danger-custom btn-sm-custom ms-auto">Réessayer</button>
          </div>
        )}

        {/* Filtres de statut */}
        <div className="admin-card mb-4" style={{ padding: 12 }}>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button 
              className={filter === 'en_cours' ? 'btn-primary-custom btn-sm-custom' : 'btn-secondary-custom btn-sm-custom'}
              style={filter !== 'en_cours' ? { background: 'transparent', border: '2px solid var(--line-strong)', color: 'var(--text-muted)' } : {}}
              onClick={() => setFilter('en_cours')}
            >
              À vérifier ({kycs.filter(k => k.statut_verification === 'en_cours').length})
            </button>
            <button 
              className={filter === 'verifie' ? 'btn-primary-custom btn-sm-custom' : 'btn-secondary-custom btn-sm-custom'}
              style={filter === 'verifie' ? { background: 'var(--success)' } : { background: 'transparent', border: '2px solid var(--line-strong)', color: 'var(--text-muted)' }}
              onClick={() => setFilter('verifie')}
            >
              Vérifiés ({kycs.filter(k => k.statut_verification === 'verifie').length})
            </button>
            <button 
              className={filter === 'rejete' ? 'btn-danger-custom btn-sm-custom' : 'btn-secondary-custom btn-sm-custom'}
              style={filter !== 'rejete' ? { background: 'transparent', border: '2px solid var(--line-strong)', color: 'var(--text-muted)' } : {}}
              onClick={() => setFilter('rejete')}
            >
              Rejetés ({kycs.filter(k => k.statut_verification === 'rejete').length})
            </button>
            <button 
              className={filter === 'all' ? 'btn-secondary-custom btn-sm-custom' : 'btn-secondary-custom btn-sm-custom'}
              style={filter !== 'all' ? { background: 'transparent', border: '2px solid var(--line-strong)', color: 'var(--text-muted)' } : {}}
              onClick={() => setFilter('all')}
            >
              Tous ({kycs.length})
            </button>
          </div>
        </div>

        <div className="admin-card">
          <div className="admin-card-body">
            {filteredKycs.length === 0 ? (
              <div className="admin-empty">
                <div className="admin-empty-icon" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>
                  <i className="bi bi-patch-check"></i>
                </div>
                <p className="admin-empty-title">Aucun dossier trouvé</p>
                <p className="admin-empty-text">Aucun prestataire ne correspond à ce filtre.</p>
              </div>
            ) : (
              <div className="admin-table-wrapper">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Prestataire</th>
                      <th>Spécialité & Contact</th>
                      <th>Statut</th>
                      <th>Pièce d'Identité</th>
                      <th>Certification / Atelier</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredKycs.map(k => (
                      <tr key={k.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            {k.photo_url ? (
                              <img src={k.photo_url} alt="" style={{ width: 40, height: 40, borderRadius: '50%', objectFit: 'cover' }} />
                            ) : (
                              <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'var(--surface-3)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <i className="bi bi-person"></i>
                              </div>
                            )}
                            <div>
                              <strong>{k.user?.first_name || k.user?.username}</strong>
                              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>@{k.user?.username}</div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div><strong>{k.specialite}</strong></div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                            <i className="bi bi-phone"></i> {k.user?.telephone || 'Non renseigné'}
                          </div>
                        </td>
                        <td>{getStatusBadge(k.statut_verification)}</td>
                        <td>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            {[['Recto', k.document_identite_url], ['Verso', k.document_identite_verso_url], ['Selfie', k.selfie_url], ['Atelier', k.photo_atelier_url]].map(([face, url]) =>
                              url ? (
                                <button
                                  key={face}
                                  onClick={() => setSelectedKyc({ type: face === 'Selfie' || face === 'Atelier' ? face : `Pièce d'identité — ${face}`, url, defi: face === 'Selfie' ? k.selfie_defi : '' })}
                                  className="btn-outline-primary-custom btn-sm-custom"
                                  style={{ display: 'flex', alignItems: 'center', gap: 4 }}
                                >
                                  <i className="bi bi-eye"></i> {face}
                                </button>
                              ) : face === 'Atelier' ? null : (
                                <span key={face} className="text-muted" style={{ fontSize: '0.85rem' }}>{face} manquant</span>
                              )
                            )}
                          </div>
                          {k.motif_rejet_kyc && (
                            <div style={{ fontSize: '0.75rem', color: 'var(--danger)', marginTop: 4 }}>Motif : {k.motif_rejet_kyc}</div>
                          )}
                        </td>
                        <td>
                          {k.document_certification_url ? (
                            <button 
                              onClick={() => setSelectedKyc({ type: "Diplôme / Certification", url: k.document_certification_url })}
                              className="btn-outline-primary-custom btn-sm-custom"
                              style={{ display: 'flex', alignItems: 'center', gap: 4 }}
                            >
                              <i className="bi bi-eye"></i> Voir Attestation
                            </button>
                          ) : (
                            <span className="text-muted" style={{ fontSize: '0.85rem' }}>Non fourni</span>
                          )}
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            {k.statut_verification !== 'verifie' && (
                              <button
                                disabled={!k.document_identite_url || !k.document_identite_verso_url || !k.selfie_url}
                                title={!k.document_identite_url || !k.document_identite_verso_url || !k.selfie_url ? 'Recto, verso et selfie requis' : ''}
                                onClick={() => handleApprove(k.id)}
                                className="btn-primary-custom btn-sm-custom"
                                style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'var(--success)', border: 'none' }}
                              >
                                <i className="bi bi-check-lg"></i> Valider
                              </button>
                            )}
                            {k.statut_verification !== 'rejete' && (
                              <button
                                onClick={() => setRejectionModal(k)}
                                className="btn-danger-custom btn-sm-custom"
                                style={{ display: 'flex', alignItems: 'center', gap: 4 }}
                              >
                                <i className="bi bi-x-lg"></i> Rejeter
                              </button>
                            )}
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

      {/* Modal Visualiseur Documents */}
      {selectedKyc && (
        <div className="modal-overlay" onClick={() => setSelectedKyc(null)} style={{ background: 'rgba(var(--shade-rgb),0.6)' }}>
          <div className="modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: '800px', borderRadius: 'var(--r-lg)', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="modal-header-custom" style={{ backgroundColor: 'var(--inverse)', color: 'var(--on-inverse)' }}>
              <h3 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--on-inverse)' }}>{selectedKyc.type}</h3>
              <button onClick={() => setSelectedKyc(null)} style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: 'var(--on-inverse)' }}>×</button>
            </div>
            <div className="modal-body-custom" style={{ background: 'var(--bg-tertiary)', padding: 20, textAlign: 'center' }}>
              {selectedKyc.defi && (
                <p style={{ fontWeight: 700, marginBottom: 12 }}>
                  Vérifiez que le visage correspond à la pièce d'identité et que la personne fait : « {selectedKyc.defi} »
                </p>
              )}
              {selectedKyc.url.match(/\.(pdf)$/i) ? (
                <iframe src={selectedKyc.url} title="Document" style={{ width: '100%', height: '500px', border: 'none' }}></iframe>
              ) : (
                <img src={selectedKyc.url} alt="KYC Document" style={{ maxWidth: '100%', maxHeight: '70vh', objectFit: 'contain', borderRadius: 'var(--r-sm)', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }} />
              )}
            </div>
            <div className="modal-footer-custom" style={{ background: 'var(--bg-tertiary)', display: 'flex', gap: '12px', justifyContent: 'flex-end', padding: '16px 20px', borderTop: '1px solid var(--line)' }}>
              <a href={selectedKyc.url} target="_blank" rel="noreferrer" className="btn-primary-custom" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <i className="bi bi-box-arrow-up-right"></i> Ouvrir dans un nouvel onglet
              </a>
              <button type="button" className="btn-secondary-custom" onClick={() => setSelectedKyc(null)}>Fermer</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Rejet */}
      {rejectionModal && (
        <div className="modal-overlay" onClick={() => setRejectionModal(null)} style={{ background: 'rgba(var(--shade-rgb),0.6)' }}>
          <div className="modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: '480px', borderRadius: 'var(--r-lg)', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="modal-header-custom" style={{ backgroundColor: 'var(--danger)', color: 'var(--on-accent)' }}>
              <h3 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--on-accent)' }}>Rejeter le dossier de {rejectionModal.user?.first_name || rejectionModal.user?.username}</h3>
              <button onClick={() => setRejectionModal(null)} style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: 'var(--on-accent)' }}>×</button>
            </div>
            <div className="modal-body-custom" style={{ padding: 20 }}>
              <label className="form-label" style={{ fontWeight: 600, display: 'block', marginBottom: 8, fontSize: '0.9rem' }}>Motif du rejet (Sera envoyé par notification au prestataire) :</label>
              <textarea
                className="form-control"
                rows="4"
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Ex : La pièce d'identité est expirée ou floue. Veuillez uploader une photo nette."
                style={{ width: '100%', padding: '10px 12px', borderRadius: 'var(--r-sm)', border: '1.5px solid var(--line-strong)', outline: 'none', boxSizing: 'border-box' }}
              ></textarea>
            </div>
            <div className="modal-footer-custom" style={{ padding: '16px 20px', borderTop: '1px solid var(--line)', display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
              <button type="button" className="btn-secondary-custom" onClick={() => setRejectionModal(null)}>Annuler</button>
              <button 
                type="button" 
                className="btn-danger-custom" 
                onClick={handleRejectSubmit}
                disabled={submitting}
                style={{ display: 'flex', alignItems: 'center', gap: 6 }}
              >
                {submitting ? 'Traitement...' : 'Confirmer le rejet'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
