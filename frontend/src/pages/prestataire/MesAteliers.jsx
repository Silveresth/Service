import { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import { useNotification } from '../../context/NotificationContext';
import GoogleMapAteliers from '../../components/GoogleMapAteliers';

const STYLE = `

.ma-container {
  font-family: var(--font-body);
  background: var(--surface-2);
  min-height: 100vh;
  padding: 40px 0 80px;
}

.ma-header {
  margin-bottom: 32px;
}

.ma-title-wrap {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 20px;
  margin-bottom: 24px;
}

.ma-title-box h2 {
  font-family: var(--font-display);
  font-weight: 800;
  font-size: 2.2rem;
  color: var(--ink);
  margin: 0;
  display: flex;
  align-items: center;
  gap: 12px;
}

.ma-title-box p {
  color: var(--ink-3);
  margin: 6px 0 0;
  font-size: 0.95rem;
}

.ma-btn-add {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 12px 24px;
  border-radius: var(--r-lg);
  background: var(--accent);
  color: var(--on-inverse);
  font-weight: 700;
  font-size: 0.92rem;
  text-decoration: none;
  box-shadow: var(--shadow-md);
  transition: all 0.2s cubic-bezier(0.25, 0.8, 0.25, 1);
}

.ma-btn-add:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-md);
  color: var(--on-inverse);
}

/* KPI CARD ROW */
.ma-kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 20px;
  margin-bottom: 32px;
}

.ma-kpi-card {
  background: var(--surface);
  border-radius: var(--r-xl);
  border: 1.5px solid var(--line);
  padding: 22px;
  display: flex;
  align-items: center;
  gap: 18px;
  box-shadow: 0 4px 12px rgba(var(--shade-rgb), 0.02);
  transition: transform 0.2s;
}

.ma-kpi-card:hover {
  transform: translateY(-2px);
}

.ma-kpi-icon {
  width: 52px;
  height: 52px;
  border-radius: var(--r-lg);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.5rem;
  flex-shrink: 0;
}

.ma-kpi-val {
  font-family: var(--font-display);
  font-weight: 800;
  font-size: 1.8rem;
  color: var(--ink);
  line-height: 1.1;
}

.ma-kpi-lbl {
  color: var(--ink-3);
  font-size: 0.8rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  margin-top: 3px;
}

/* SEARCH ROW */
.ma-search-row {
  background: var(--surface);
  border-radius: var(--r-lg);
  border: 1.5px solid var(--line);
  padding: 16px;
  margin-bottom: 24px;
  display: flex;
  gap: 16px;
  align-items: center;
  flex-wrap: wrap;
}

.ma-search-box {
  position: relative;
  flex: 1;
  min-width: 240px;
}

.ma-search-box i {
  position: absolute;
  left: 16px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--ink-3);
  font-size: 1.05rem;
}

.ma-search-input {
  width: 100%;
  padding: 11px 16px 11px 44px;
  border-radius: var(--r-md);
  border: 1.5px solid var(--line);
  outline: none;
  font-family: inherit;
  font-size: 0.9rem;
  background: var(--surface-2);
  transition: all 0.2s;
}

.ma-search-input:focus {
  border-color: var(--accent);
  background: var(--surface);
  box-shadow: 0 0 0 3px rgba(var(--accent-rgb), 0.1);
}

.ma-filter-select {
  padding: 11px 16px;
  border-radius: var(--r-md);
  border: 1.5px solid var(--line);
  outline: none;
  font-family: inherit;
  font-size: 0.88rem;
  background: var(--surface-2);
  font-weight: 600;
  color: var(--ink-2);
  cursor: pointer;
  min-width: 160px;
}

.ma-filter-select:focus {
  border-color: var(--accent);
}

/* CARDS GRID */
.ma-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 20px;
  margin-bottom: 36px;
}

.ma-card {
  background: var(--surface);
  border-radius: var(--r-xl);
  border: 1.5px solid var(--line);
  padding: 24px;
  position: relative;
  display: flex;
  flex-direction: column;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.02);
  transition: all 0.25s cubic-bezier(0.25, 0.8, 0.25, 1);
}

.ma-card:hover {
  border-color: var(--accent);
  transform: translateY(-4px);
  box-shadow: var(--shadow-md);
}

.ma-card-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 14px;
}

.ma-card-icon {
  width: 48px;
  height: 48px;
  border-radius: var(--r-lg);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.4rem;
  flex-shrink: 0;
}

.ma-card-title {
  font-family: var(--font-display);
  font-weight: 800;
  font-size: 1.15rem;
  color: var(--ink);
  margin: 0;
  line-height: 1.3;
}

.ma-status-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 12px;
  border-radius: var(--r-xl);
  font-size: 0.72rem;
  font-weight: 800;
  text-transform: uppercase;
}

.ma-status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  display: inline-block;
}

.ma-card-desc {
  color: var(--ink-3);
  font-size: 0.84rem;
  line-height: 1.6;
  margin: 0 0 18px;
  flex-grow: 1;
}

.ma-card-details {
  border-top: 1.5px solid var(--line);
  padding-top: 16px;
  margin-bottom: 20px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ma-detail-item {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 0.82rem;
  color: var(--ink-2);
}

.ma-detail-item i {
  color: var(--accent);
  font-size: 0.95rem;
}

.ma-detail-link {
  color: inherit;
  text-decoration: none;
  font-weight: 600;
  transition: color 0.15s;
}

.ma-detail-link:hover {
  color: var(--accent);
  text-decoration: underline;
}

.ma-card-actions {
  display: flex;
  gap: 10px;
  margin-top: auto;
}

.ma-btn-action {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 10px 14px;
  border-radius: var(--r-md);
  font-weight: 700;
  font-size: 0.8rem;
  text-decoration: none;
  border: 1.5px solid var(--line);
  background: var(--surface);
  color: var(--ink-2);
  cursor: pointer;
  transition: all 0.2s;
}

.ma-btn-action:hover {
  border-color: var(--accent);
  color: var(--accent);
  background: var(--accent-soft);
}

.ma-btn-action-delete {
  border-color: var(--danger);
  color: var(--danger);
  background: #fff5f5;
}

.ma-btn-action-delete:hover {
  background: var(--danger-soft);
  border-color: var(--danger);
  color: var(--danger-ink);
}

/* MAP PREVIEW CARD */
.ma-map-card {
  background: var(--surface);
  border-radius: var(--r-xl);
  border: 1.5px solid var(--line);
  padding: 24px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.02);
}

.ma-map-title {
  font-family: var(--font-display);
  font-weight: 800;
  font-size: 1.25rem;
  color: var(--ink);
  margin: 0 0 16px;
  display: flex;
  align-items: center;
  gap: 10px;
}

/* EMPTY STATE */
.ma-empty {
  text-align: center;
  padding: 60px 24px;
  background: var(--surface);
  border-radius: var(--r-xl);
  border: 2px dashed var(--line-strong);
}

.ma-empty-icon {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  background: var(--accent-soft);
  color: var(--accent);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 2.2rem;
  margin: 0 auto 20px;
}

.ma-empty h4 {
  font-family: var(--font-display);
  font-weight: 800;
  font-size: 1.3rem;
  color: var(--ink);
  margin: 0 0 8px;
}

.ma-empty p {
  color: var(--ink-3);
  max-width: 380px;
  margin: 0 auto 24px;
  font-size: 0.9rem;
  line-height: 1.6;
}

/* MODAL REDESIGN */
.ma-modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(var(--shade-rgb), 0.4);
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  z-index: 999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  animation: fadeIn 0.25s ease-out;
}

.ma-modal-box {
  background: var(--surface);
  border-radius: var(--r-xl);
  width: 100%;
  max-width: 480px;
  box-shadow: 0 25px 50px -12px rgba(var(--shade-rgb), 0.25);
  border: 1px solid rgba(255,255,255,0.8);
  overflow: hidden;
  animation: slideUp 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.ma-modal-header {
  padding: 20px 24px;
  border-bottom: 1.5px solid var(--line);
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.ma-modal-header h5 {
  font-family: var(--font-display);
  font-weight: 800;
  font-size: 1.15rem;
  color: var(--ink);
  margin: 0;
}

.ma-modal-close {
  background: var(--surface-2);
  border: none;
  border-radius: 50%;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: var(--ink-3);
  font-size: 1.1rem;
  transition: all 0.15s;
}

.ma-modal-close:hover {
  background: var(--surface-3);
  color: var(--ink);
}

.ma-modal-body {
  padding: 24px;
}

.ma-modal-body p {
  margin: 0 0 16px;
  color: var(--ink-2);
  font-size: 0.92rem;
  line-height: 1.6;
}

.ma-modal-alert {
  padding: 12px 16px;
  border-radius: var(--r-md);
  background: var(--warning-soft);
  border: 1.5px solid rgba(var(--warning-rgb), .3);
  color: var(--warning-ink);
  font-size: 0.8rem;
  font-weight: 700;
  display: flex;
  align-items: center;
  gap: 8px;
}

.ma-modal-footer {
  padding: 16px 24px;
  background: var(--surface-2);
  border-top: 1.5px solid var(--line);
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

.ma-btn-modal-cancel {
  padding: 10px 18px;
  border-radius: var(--r-md);
  border: 1.5px solid var(--line-strong);
  background: var(--surface);
  color: var(--ink-2);
  font-weight: 700;
  font-size: 0.84rem;
  cursor: pointer;
  transition: all 0.15s;
}

.ma-btn-modal-cancel:hover {
  background: var(--surface-2);
  color: var(--ink);
}

.ma-btn-modal-delete {
  padding: 10px 18px;
  border-radius: var(--r-md);
  border: none;
  background: var(--danger);
  color: var(--on-accent);
  font-weight: 700;
  font-size: 0.84rem;
  cursor: pointer;
  transition: all 0.15s;
  box-shadow: var(--shadow-md);
}

.ma-btn-modal-delete:hover {
  background: var(--danger);
  box-shadow: var(--shadow-md);
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes slideUp {
  from { transform: translateY(20px); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}

@media (max-width: 576px) {
  .ma-container { padding: 24px 0 60px; }
  .ma-title-box h2 { font-size: 1.7rem; }
  .ma-search-row { gap: 10px; padding: 12px; }
  .ma-search-input { font-size: 0.85rem; }
  .ma-filter-select { font-size: 0.82rem; min-width: 100%; }
}
`;

export default function MesAteliers() {
  const [ateliers, setAteliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleteModal, setDeleteModal] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const { showMessage } = useNotification();

  useEffect(() => {
    api.get('/ateliers/mes_ateliers/')
      .then(r => setAteliers(r.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const handleDelete = async (id) => {
    try {
      await api.delete(`/ateliers/${id}/`);
      setAteliers(p => p.filter(a => a.id !== id));
      setDeleteModal(null);
      showMessage('Atelier supprimé avec succès.', 'success');
    } catch {
      showMessage('Erreur lors de la suppression.', 'error');
    }
  };

  const copyToClipboard = (lat, lng) => {
    navigator.clipboard.writeText(`${lat}, ${lng}`);
    showMessage('Coordonnées copiées dans le presse-papiers.', 'success');
  };

  // Real-time search and filter logic
  const filteredAteliers = useMemo(() => {
    return ateliers.filter(a => {
      const matchesSearch = !searchQuery || 
        a.nom.toLowerCase().includes(searchQuery.toLowerCase()) ||
        a.adresse.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesStatus = statusFilter === 'all' || 
        (statusFilter === 'active' && a.est_actif) ||
        (statusFilter === 'inactive' && !a.est_actif);

      return matchesSearch && matchesStatus;
    });
  }, [ateliers, searchQuery, statusFilter]);

  const activeCount = useMemo(() => ateliers.filter(a => a.est_actif).length, [ateliers]);
  const inactiveCount = ateliers.length - activeCount;

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: 'var(--bg-tertiary)' }}>
        <i className="bi bi-hourglass-split" style={{ fontSize: '3rem', color: 'var(--accent)', animation: 'spinRing 1.5s linear infinite' }} />
      </div>
    );
  }

  return (
    <>
      <style>{STYLE}</style>
      <div className="ma-container">
        <div className="container">
          
          {/* HEADER */}
          <div className="ma-header">
            <div className="ma-title-wrap">
              <div className="ma-title-box">
                <h2>
                  <i className="bi bi-shop text-primary" /> Mes Ateliers
                </h2>
                <p>Gérez vos ateliers, adresses et localisations GPS pour vos clients</p>
              </div>
              <div style={{ display: 'flex', gap: 12 }}>
                <Link to="/ajouter-atelier" className="ma-btn-add">
                  <i className="bi bi-plus-circle-fill" /> Ajouter un atelier
                </Link>
                <Link to="/ateliers" className="ma-btn-add" style={{ background: 'var(--inverse)', boxShadow: '0 10px 20px rgba(var(--shade-rgb),0.15)' }}>
                  <i className="bi bi-map-fill" /> Carte publique
                </Link>
              </div>
            </div>
          </div>

          {/* KPI CARDS */}
          <div className="ma-kpi-grid">
            <div className="ma-kpi-card">
              <div className="ma-kpi-icon" style={{ background: '#f0fdfa', color: '#0d9488' }}>
                <i className="bi bi-shop" />
              </div>
              <div>
                <div className="ma-kpi-val">{ateliers.length}</div>
                <div className="ma-kpi-lbl">Total Ateliers</div>
              </div>
            </div>
            <div className="ma-kpi-card">
              <div className="ma-kpi-icon" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>
                <i className="bi bi-check-circle" />
              </div>
              <div>
                <div className="ma-kpi-val">{activeCount}</div>
                <div className="ma-kpi-lbl">Actifs sur Carte</div>
              </div>
            </div>
            <div className="ma-kpi-card">
              <div className="ma-kpi-icon" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-muted)' }}>
                <i className="bi bi-eye-slash" />
              </div>
              <div>
                <div className="ma-kpi-val">{inactiveCount}</div>
                <div className="ma-kpi-lbl">Inactifs (Masqués)</div>
              </div>
            </div>
          </div>

          {/* SEARCH ROW */}
          <div className="ma-search-row">
            <div className="ma-search-box">
              <i className="bi bi-search" />
              <input 
                type="text" 
                placeholder="Rechercher par nom ou adresse..." 
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="ma-search-input"
              />
            </div>
            <select 
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="ma-filter-select"
            >
              <option value="all">Tous les statuts</option>
              <option value="active">Actif (Visible)</option>
              <option value="inactive">Inactif (Masqué)</option>
            </select>
          </div>

          {/* LIST/GRID SECTION */}
          {filteredAteliers.length > 0 ? (
            <div className="ma-grid">
              {filteredAteliers.map(a => (
                <div className="ma-card" key={a.id}>
                  
                  <div className="ma-card-header">
                    <div className="ma-title-box">
                      <h5 className="ma-card-title">{a.nom}</h5>
                    </div>
                    <span className="ma-status-badge" style={{ 
                      background: a.est_actif ? 'var(--success-soft)' : 'var(--surface-2)', 
                      color: a.est_actif ? 'var(--success)' : 'var(--ink-2)' 
                    }}>
                      <span className="ma-status-dot" style={{ background: a.est_actif ? 'var(--success)' : 'var(--line-strong)' }} />
                      {a.est_actif ? 'Actif' : 'Inactif'}
                    </span>
                  </div>

                  {a.description ? (
                    <p className="ma-card-desc">
                      {a.description.split(' ').slice(0, 16).join(' ')}
                      {a.description.split(' ').length > 16 ? '...' : ''}
                    </p>
                  ) : (
                    <p className="ma-card-desc" style={{ fontStyle: 'italic', color: 'var(--ink-3)' }}>
                      Aucune description spécifiée.
                    </p>
                  )}

                  <div className="ma-card-details">
                    <div className="ma-detail-item">
                      <i className="bi bi-geo-alt-fill" />
                      <span>{a.adresse}</span>
                    </div>
                    {a.telephone && (
                      <div className="ma-detail-item">
                        <i className="bi bi-telephone-fill" />
                        <a href={`tel:${a.telephone}`} className="ma-detail-link">{a.telephone}</a>
                      </div>
                    )}
                    <div className="ma-detail-item">
                      <i className="bi bi-pin-angle-fill" />
                      <button 
                        onClick={() => copyToClipboard(a.latitude, a.longitude)}
                        style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', color: 'inherit', display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontWeight: 600 }}
                        title="Copier les coordonnées GPS"
                      >
                        {a.latitude.slice(0, 8)}, {a.longitude.slice(0, 8)}
                        <i className="bi bi-clipboard" style={{ fontSize: '0.8rem', color: 'var(--ink-3)' }} />
                      </button>
                    </div>
                  </div>

                  <div className="ma-card-actions">
                    <Link to={`/modifier-atelier/${a.id}`} className="ma-btn-action">
                      <i className="bi bi-pencil-fill" /> Modifier
                    </Link>
                    <a 
                      href={`https://www.google.com/maps/dir/?api=1&destination=${a.latitude},${a.longitude}`} 
                      target="_blank" 
                      rel="noreferrer"
                      className="ma-btn-action"
                    >
                      <i className="bi bi-navigation-fill" style={{ color: 'var(--success)' }} /> GPS
                    </a>
                    <button 
                      onClick={() => setDeleteModal(a)} 
                      className="ma-btn-action ma-btn-action-delete"
                    >
                      <i className="bi bi-trash-fill" />
                    </button>
                  </div>

                </div>
              ))}
            </div>
          ) : (
            <div className="ma-empty">
              <div className="ma-empty-icon">
                <i className="bi bi-shop" />
              </div>
              <h4>Aucun atelier trouvé</h4>
              <p>
                {searchQuery || statusFilter !== 'all' 
                  ? 'Modifiez vos filtres de recherche pour afficher vos autres ateliers.'
                  : 'Ajoutez votre premier atelier professionnel pour être géolocalisé par les clients.'}
              </p>
              <Link to="/ajouter-atelier" className="ma-btn-add">
                <i className="bi bi-plus-circle-fill" /> Ajouter mon premier atelier
              </Link>
            </div>
          )}

          {/* MAP SUMMARY */}
          {filteredAteliers.length > 0 && (
            <div className="ma-map-card">
              <h5 className="ma-map-title">
                <i className="bi bi-map-fill" style={{ color: 'var(--accent)' }} /> Vos ateliers sur la carte
              </h5>
              <div style={{ height: 360, borderRadius: 'var(--r-lg)', overflow: 'hidden', border: '1.5px solid var(--border-light)' }}>
                <GoogleMapAteliers 
                  ateliers={filteredAteliers} 
                  selectedAtelier={null} 
                  onSelectAtelier={() => {}} 
                  zoom={7} 
                  searchLatLng={{ lat: 6.125580, lng: 1.232456 }} 
                  style={{ height: '100%', width: '100%' }} 
                />
              </div>
            </div>
          )}

        </div>
      </div>

      {/* DELETE MODAL */}
      {deleteModal && (
        <div className="ma-modal-overlay" onClick={() => setDeleteModal(null)}>
          <div className="ma-modal-box" onClick={e => e.stopPropagation()}>
            
            <div className="ma-modal-header">
              <h5>Supprimer l'atelier</h5>
              <button className="ma-modal-close" onClick={() => setDeleteModal(null)}>×</button>
            </div>

            <div className="ma-modal-body">
              <p>
                Êtes-vous sûr de vouloir supprimer l'atelier <strong>{deleteModal.nom}</strong> ?
              </p>
              <div className="ma-modal-alert">
                <i className="bi bi-exclamation-triangle-fill" />
                <span>Cette action est définitive et masquera l'atelier de la carte.</span>
              </div>
            </div>

            <div className="ma-modal-footer">
              <button onClick={() => setDeleteModal(null)} className="ma-btn-modal-cancel">
                Annuler
              </button>
              <button onClick={() => handleDelete(deleteModal.id)} className="ma-btn-modal-delete">
                Supprimer
              </button>
            </div>

          </div>
        </div>
      )}
    </>
  );
}