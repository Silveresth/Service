import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import '../../styles/prestataire-mes-services.css';

export default function PrestataireMesServices() {
  const [services, setServices] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [search, setSearch]     = useState('');
  const [toast, setToast]       = useState(null);

  useEffect(() => {
    api.get('/services/mes_services/')
      .then(r => setServices(r.data || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const toggleService = (id, cur) => {
    api.patch(`/services/${id}/`, { disponibilite: !cur })
      .then(() => {
        setServices(prev => prev.map(s => s.id === id ? { ...s, disponibilite: !cur } : s));
        showToast(cur ? 'Service désactivé.' : 'Service activé !', cur ? 'warn' : 'success');
      })
      .catch(console.error);
  };

  const deleteService = (id) => {
    if (!window.confirm('Supprimer ce service définitivement ?')) return;
    api.delete(`/services/${id}/`)
      .then(() => { setServices(prev => prev.filter(s => s.id !== id)); showToast('Service supprimé.', 'warn'); })
      .catch(console.error);
  };

  const filtered = services.filter(s =>
    !search ||
    s.nom?.toLowerCase().includes(search.toLowerCase()) ||
    s.categorie?.nom?.toLowerCase().includes(search.toLowerCase())
  );

  const actifs   = services.filter(s => s.disponibilite).length;
  const inactifs = services.filter(s => !s.disponibilite).length;

  if (loading) return (
    <>
      <div style={{ minHeight: '70vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        <div className="pms-spin"></div>
        <p style={{ color: 'var(--text-muted)' }}>Chargement de vos services…</p>
      </div>
    </>
  );

  return (
    <>
      <div className="pms-page">

        {/* Hero */}
        <div className="pms-hero">
          <div className="pms-hero-deco" style={{ width: 300, height: 300, top: -100, right: -80 }}></div>
          <div className="pms-hero-inner">
            <div>
              <h1 className="pms-hero-title">
                <i className="bi bi-briefcase-fill"></i> Mes Services
              </h1>
              <p className="pms-hero-sub">{services.length} service{services.length > 1 ? 's' : ''} publiés</p>
            </div>
            <Link to="/prestataire-ajouter-service" className="pms-btn-add">
              <i className="bi bi-plus-circle-fill"></i> Ajouter un service
            </Link>
          </div>
        </div>

        {/* Search */}
        <div className="pms-search-wrap">
          <div className="pms-search">
            <span className="pms-search-icon"><i className="bi bi-search"></i></span>
            <input type="text" placeholder="Rechercher parmi vos services…"
              value={search} onChange={e => setSearch(e.target.value)} />
            {search && (
              <button className="pms-search-clear" onClick={() => setSearch('')}>
                <i className="bi bi-x-lg"></i>
              </button>
            )}
          </div>
        </div>

        {/* Stats */}
        <div className="pms-stats">
          <div className="pms-stat"><i className="bi bi-briefcase-fill" style={{ color: 'var(--primary-color)' }}></i> {services.length} total</div>
          <div className="pms-stat"><i className="bi bi-check-circle-fill" style={{ color: '#22c55e' }}></i> {actifs} actifs</div>
          {inactifs > 0 && <div className="pms-stat"><i className="bi bi-pause-circle-fill" style={{ color: '#d97706' }}></i> {inactifs} inactifs</div>}
        </div>

        {/* Grid */}
        <div className="pms-grid">
          {filtered.length === 0 ? (
            <div className="pms-empty">
              <i className="bi bi-briefcase"></i>
              <h5>{search ? 'Aucun résultat' : 'Aucun service publié'}</h5>
              <p>{search ? 'Essayez d\'autres termes.' : 'Publiez votre premier service pour commencer.'}</p>
              {!search && (
                <Link to="/prestataire-ajouter-service" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '11px 24px', background: 'linear-gradient(135deg,var(--primary-color),var(--primary-dark))', color: 'white', borderRadius: 12, textDecoration: 'none', fontWeight: 800, boxShadow: '0 4px 14px rgba(2,132,199,0.28)' }}>
                  <i className="bi bi-plus-circle-fill"></i> Publier un service
                </Link>
              )}
            </div>
          ) : filtered.map(s => (
            <div key={s.id} className="pms-card">
              <div className="pms-thumb">
                {s.image ? <img src={s.image} alt={s.nom} /> : <i className="bi bi-image pms-thumb-icon"></i>}
                <span className={`pms-status-badge ${s.disponibilite ? 'active' : 'inactive'}`}>
                  <i className={`bi bi-${s.disponibilite ? 'check-circle-fill' : 'pause-circle-fill'}`}></i>
                  {s.disponibilite ? 'Actif' : 'Inactif'}
                </span>
              </div>

              <div className="pms-body">
                <div className="pms-name">{s.nom}</div>
                {s.categorie && (
                  <div><span className="pms-cat"><i className={`bi bi-${s.categorie.icone || 'tag'}`}></i> {s.categorie.nom}</span></div>
                )}
                <div className="pms-meta">
                  <span className="pms-price">{Number(s.prix).toLocaleString()} F</span>
                  {s.note_avg ? (
                    <span className="pms-rating"><i className="bi bi-star-fill"></i> {Number(s.note_avg).toFixed(1)} ({s.nb_notes})</span>
                  ) : (
                    <span className="pms-rating" style={{ color: '#cbd5e1' }}>Aucun avis</span>
                  )}
                </div>
              </div>

              <div className="pms-footer">
                <button
                  className={`pms-btn pms-btn-toggle ${s.disponibilite ? 'on' : 'off'}`}
                  onClick={() => toggleService(s.id, s.disponibilite)}>
                  <i className={`bi bi-${s.disponibilite ? 'pause' : 'play'}-fill`}></i>
                  {s.disponibilite ? 'Désactiver' : 'Activer'}
                </button>
                <Link to={`/modifier-service/${s.id}`} className="pms-btn pms-btn-edit">
                  <i className="bi bi-pencil"></i> Éditer
                </Link>
                <Link to={`/services/${s.id}`} className="pms-btn pms-btn-view">
                  <i className="bi bi-eye"></i>
                </Link>
                <button className="pms-btn pms-btn-del" onClick={() => deleteService(s.id)}>
                  <i className="bi bi-trash"></i>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div className={`pms-toast ${toast.type}`}>
          <i className={`bi ${toast.type === 'success' ? 'bi-check-circle-fill' : 'bi-exclamation-triangle-fill'}`}></i>
          {toast.msg}
        </div>
      )}
    </>
  );
}