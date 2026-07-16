import { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import GoogleMapAteliers from '../../components/GoogleMapAteliers';
import '../../styles/mes-ateliers.css';

export default function MesAteliers() {
  const [ateliers, setAteliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleteModal, setDeleteModal] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [toastMessage, setToastMessage] = useState('');

  const triggerToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3000);
  };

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
      triggerToast('Atelier supprimé avec succès.');
    } catch {
      triggerToast('Erreur lors de la suppression.');
    }
  };

  const copyToClipboard = (lat, lng) => {
    navigator.clipboard.writeText(`${lat}, ${lng}`);
    triggerToast('Coordonnées copiées dans le presse-papiers.');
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
        <i className="bi bi-hourglass-split" style={{ fontSize: '3rem', color: 'var(--primary-color)', animation: 'spinRing 1.5s linear infinite' }} />
      </div>
    );
  }

  return (
    <>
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
                <Link to="/ateliers" className="ma-btn-add" style={{ background: 'var(--text-dark)', boxShadow: '0 10px 20px rgba(12,35,64,0.15)' }}>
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
              <div className="ma-kpi-icon" style={{ background: '#f0fdf4', color: '#16a34a' }}>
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
                      background: a.est_actif ? '#f0fdf4' : 'var(--bg-primary)', 
                      color: a.est_actif ? '#16a34a' : 'var(--text-muted, #475569)' 
                    }}>
                      <span className="ma-status-dot" style={{ background: a.est_actif ? '#16a34a' : '#94a3b8' }} />
                      {a.est_actif ? 'Actif' : 'Inactif'}
                    </span>
                  </div>

                  {a.description ? (
                    <p className="ma-card-desc">
                      {a.description.split(' ').slice(0, 16).join(' ')}
                      {a.description.split(' ').length > 16 ? '...' : ''}
                    </p>
                  ) : (
                    <p className="ma-card-desc" style={{ fontStyle: 'italic', color: '#94a3b8' }}>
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
                        <i className="bi bi-clipboard" style={{ fontSize: '0.8rem', color: '#94a3b8' }} />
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
                      <i className="bi bi-navigation-fill" style={{ color: '#16a34a' }} /> GPS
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
                <i className="bi bi-map-fill" style={{ color: 'var(--primary-color)' }} /> Vos ateliers sur la carte
              </h5>
              <div style={{ height: 360, borderRadius: 16, overflow: 'hidden', border: '1.5px solid var(--border-light)' }}>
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

      {/* TOAST MESSAGE */}
      {toastMessage && (
        <div className="ma-toast">
          <i className="bi bi-info-circle-fill" />
          <span>{toastMessage}</span>
        </div>
      )}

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