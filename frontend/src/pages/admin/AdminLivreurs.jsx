import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import { useNotification } from '../../context/NotificationContext';

// Vérification des livreurs (zémidjans) : pièce d'identité recto / verso avant la première course.
const FILTRES = [
  { valeur: 'en_attente', label: 'À vérifier' },
  { valeur: 'valide', label: 'Validés' },
  { valeur: 'refuse', label: 'Refusés' },
  { valeur: 'suspendu', label: 'Suspendus' },
  { valeur: '', label: 'Tous' },
];

const BADGES = {
  en_attente: <span className="badge bg-warning text-dark"><i className="bi bi-hourglass-split"></i> À vérifier</span>,
  valide: <span className="badge bg-success"><i className="bi bi-patch-check-fill"></i> Validé</span>,
  refuse: <span className="badge bg-danger"><i className="bi bi-x-circle-fill"></i> Refusé</span>,
  suspendu: <span className="badge bg-secondary"><i className="bi bi-slash-circle"></i> Suspendu</span>,
};

export default function AdminLivreurs() {
  const [livreurs, setLivreurs] = useState([]);
  const [filtre, setFiltre] = useState('en_attente');
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState(null);
  const [document, setDocument] = useState(null); // { titre, url }
  const [refus, setRefus] = useState(null); // { livreur, suspendre }
  const [motif, setMotif] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const { showConfirm, showMessage } = useNotification();

  const charger = async () => {
    setChargement(true);
    setErreur(null);
    try {
      const res = await api.get('/admin/livreurs/', { params: filtre ? { statut: filtre } : {} });
      setLivreurs(res.data || []);
    } catch (err) {
      setErreur(err.response?.data?.error || 'Erreur lors du chargement des livreurs');
    } finally {
      setChargement(false);
    }
  };

  useEffect(() => {
    charger();
  }, [filtre]);

  const valider = async (l) => {
    if (!(await showConfirm(`Valider le livreur ${l.nom} ? Il pourra recevoir des courses.`))) return;
    try {
      await api.post(`/admin/${l.id}/valider-livreur/`);
      showMessage('Livreur validé.', 'success');
      charger();
    } catch (err) {
      showMessage(err.response?.data?.error || 'Erreur lors de la validation', 'error');
    }
  };

  const confirmerRefus = async () => {
    if (!motif.trim()) {
      showMessage('Indiquez le motif (il est envoyé au livreur).', 'warning');
      return;
    }
    setEnvoi(true);
    try {
      await api.post(`/admin/${refus.livreur.id}/rejeter-livreur/`, { motif, suspendre: refus.suspendre });
      showMessage(refus.suspendre ? 'Livreur suspendu.' : 'Inscription refusée.', 'success');
      setRefus(null);
      setMotif('');
      charger();
    } catch (err) {
      showMessage(err.response?.data?.error || 'Erreur', 'error');
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <div className="admin-page">
      <div className="admin-container">
        <div className="admin-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
          <div>
            <h1>
              <i className="bi bi-bicycle" style={{ color: 'var(--success)', marginRight: 10 }}></i>
              Vérification des livreurs
            </h1>
            <p>Contrôlez la pièce d'identité (recto et verso), le selfie (même visage, geste demandé), le permis, le véhicule et sa plaque avant d'autoriser les courses</p>
          </div>
          <Link to="/admin-dashboard" className="btn-outline-primary-custom btn-sm-custom" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <i className="bi bi-arrow-left" /> Dashboard Admin
          </Link>
        </div>

        <div className="admin-card mb-4" style={{ padding: 12 }}>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {FILTRES.map((f) => (
              <button
                key={f.valeur || 'tous'}
                className={filtre === f.valeur ? 'btn-primary-custom btn-sm-custom' : 'btn-secondary-custom btn-sm-custom'}
                style={filtre !== f.valeur ? { background: 'transparent', border: '2px solid var(--line-strong)', color: 'var(--text-muted)' } : {}}
                onClick={() => setFiltre(f.valeur)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {erreur && (
          <div className="admin-alert admin-alert-danger">
            <i className="bi bi-exclamation-triangle"></i>
            <span>{erreur}</span>
            <button onClick={charger} className="btn-outline-danger-custom btn-sm-custom ms-auto">Réessayer</button>
          </div>
        )}

        <div className="admin-card">
          <div className="admin-card-body">
            {chargement ? (
              <div className="admin-loading">
                <div className="admin-loading-spinner"></div>
                <p className="admin-loading-text">Chargement des livreurs...</p>
              </div>
            ) : livreurs.length === 0 ? (
              <div className="admin-empty">
                <div className="admin-empty-icon" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>
                  <i className="bi bi-bicycle"></i>
                </div>
                <p className="admin-empty-title">Aucun livreur</p>
                <p className="admin-empty-text">Aucun livreur ne correspond à ce filtre.</p>
              </div>
            ) : (
              <div className="admin-table-wrapper">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Livreur</th>
                      <th>Véhicule</th>
                      <th>Statut</th>
                      <th>Dossier (identité, selfie, permis, véhicule)</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {livreurs.map((l) => (
                      <tr key={l.id}>
                        <td>
                          <strong>{l.nom}</strong>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>@{l.username} · {l.reference}</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                            <i className="bi bi-phone"></i> {l.telephone || 'Non renseigné'}
                          </div>
                        </td>
                        <td>
                          <div><strong>{l.vehicule}</strong> · {l.immatriculation}</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{l.zone || '—'}</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{l.nb_courses_livrees} course(s) livrée(s)</div>
                        </td>
                        <td>
                          {BADGES[l.statut] || l.statut}
                          {l.motif_refus && <div style={{ fontSize: '0.75rem', color: 'var(--danger)', marginTop: 4 }}>Motif : {l.motif_refus}</div>}
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            {(l.documents || []).map((d) =>
                              d.url ? (
                                <button
                                  key={d.champ}
                                  onClick={() => setDocument({ titre: `${l.nom} — ${d.libelle}`, url: d.url, defi: d.champ === 'selfie' ? l.selfie_defi : '' })}
                                  className="btn-outline-primary-custom btn-sm-custom"
                                  style={{ display: 'flex', alignItems: 'center', gap: 4 }}
                                >
                                  <i className="bi bi-eye"></i> {d.libelle}
                                </button>
                              ) : (
                                <span key={d.champ} style={{ fontSize: '0.8rem', color: 'var(--danger)' }}>{d.libelle} : manquant</span>
                              )
                            )}
                          </div>
                          {l.selfie_defi && (
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 4 }}>
                              Geste demandé sur le selfie : <em>{l.selfie_defi}</em>
                            </div>
                          )}
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            {l.statut !== 'valide' && (
                              <button
                                onClick={() => valider(l)}
                                disabled={!l.documents_envoyes}
                                title={l.documents_envoyes ? '' : 'Dossier incomplet'}
                                className="btn-primary-custom btn-sm-custom"
                                style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'var(--success)', border: 'none' }}
                              >
                                <i className="bi bi-check-lg"></i> Valider
                              </button>
                            )}
                            {l.statut === 'en_attente' && (
                              <button onClick={() => setRefus({ livreur: l, suspendre: false })} className="btn-danger-custom btn-sm-custom" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                <i className="bi bi-x-lg"></i> Refuser
                              </button>
                            )}
                            {l.statut === 'valide' && (
                              <button onClick={() => setRefus({ livreur: l, suspendre: true })} className="btn-danger-custom btn-sm-custom" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                <i className="bi bi-slash-circle"></i> Suspendre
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

      {document && (
        <div className="modal-overlay" onClick={() => setDocument(null)} style={{ background: 'rgba(var(--shade-rgb),0.6)' }}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '800px', borderRadius: 'var(--r-lg)', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="modal-header-custom" style={{ backgroundColor: 'var(--inverse)', color: 'var(--on-inverse)' }}>
              <h3 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--on-inverse)' }}>{document.titre}</h3>
              <button onClick={() => setDocument(null)} style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: 'var(--on-inverse)' }}>×</button>
            </div>
            <div className="modal-body-custom" style={{ background: 'var(--bg-tertiary)', padding: 20, textAlign: 'center' }}>
              {document.defi && (
                <p style={{ fontWeight: 700, marginBottom: 12 }}>
                  Vérifiez que le visage correspond à la pièce d'identité et que la personne fait : « {document.defi} »
                </p>
              )}
              <img src={document.url} alt="Document" style={{ maxWidth: '100%', maxHeight: '70vh', objectFit: 'contain', borderRadius: 'var(--r-sm)' }} />
            </div>
            <div className="modal-footer-custom" style={{ background: 'var(--bg-tertiary)', display: 'flex', gap: '12px', justifyContent: 'flex-end', padding: '16px 20px' }}>
              <a href={document.url} target="_blank" rel="noreferrer" className="btn-primary-custom" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <i className="bi bi-box-arrow-up-right"></i> Ouvrir dans un nouvel onglet
              </a>
              <button type="button" className="btn-secondary-custom" onClick={() => setDocument(null)}>Fermer</button>
            </div>
          </div>
        </div>
      )}

      {refus && (
        <div className="modal-overlay" onClick={() => setRefus(null)} style={{ background: 'rgba(var(--shade-rgb),0.6)' }}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px', borderRadius: 'var(--r-lg)' }}>
            <div className="modal-header-custom" style={{ backgroundColor: 'var(--danger)', color: 'var(--on-accent)' }}>
              <h3 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--on-accent)' }}>
                {refus.suspendre ? 'Suspendre' : 'Refuser'} {refus.livreur.nom}
              </h3>
              <button onClick={() => setRefus(null)} style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: 'var(--on-accent)' }}>×</button>
            </div>
            <div className="modal-body-custom" style={{ padding: 20 }}>
              <label className="form-label" style={{ fontWeight: 600, display: 'block', marginBottom: 8, fontSize: '0.9rem' }}>
                Motif (envoyé au livreur par notification) :
              </label>
              <textarea
                className="form-control"
                rows="4"
                value={motif}
                onChange={(e) => setMotif(e.target.value)}
                placeholder="Ex : Photo du verso floue, merci de la reprendre."
                style={{ width: '100%', padding: '10px 12px', borderRadius: 'var(--r-sm)', border: '1.5px solid var(--line-strong)', boxSizing: 'border-box' }}
              ></textarea>
            </div>
            <div className="modal-footer-custom" style={{ padding: '16px 20px', display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
              <button type="button" className="btn-secondary-custom" onClick={() => setRefus(null)}>Annuler</button>
              <button type="button" className="btn-danger-custom" onClick={confirmerRefus} disabled={envoi}>
                {envoi ? 'Traitement...' : 'Confirmer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
