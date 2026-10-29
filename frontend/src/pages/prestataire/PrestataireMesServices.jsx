import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import { useNotification } from '../../context/NotificationContext';

const PMS_STYLES = `
  .pms-page { background: var(--accent-soft); min-height: 100vh; padding-bottom: 60px; }


  /* Hero */
  .pms-hero {
    background: var(--inverse);
    padding: 28px 0 48px; color: var(--on-accent); position: relative; overflow: hidden;
  }
  .pms-hero::after {
    content: ''; position: absolute; bottom: -2px; left: 0; right: 0;
    height: 36px; background: var(--accent-soft);
    clip-path: ellipse(55% 100% at 50% 100%);
  }
  .pms-hero-deco {
    position: absolute; border-radius: 50%;
    border: 1px solid rgba(255,255,255,0.06); pointer-events: none;
  }
  .pms-hero-inner {
    max-width: 1100px; margin: 0 auto; padding: 0 24px;
    position: relative; z-index: 1;
    display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 16px;
  }
.pms-hero-title {
    font-family: inherit; font-weight: 800;
    font-size: clamp(1.2rem,3vw,1.6rem); margin: 0 0 4px;
    display: flex; align-items: center; gap: 12px;
  }
  .pms-hero-sub { font-size: 0.86rem; opacity: 0.75; margin: 0; }
  .pms-btn-add {
    display: inline-flex; align-items: center; gap: 8px;
    background: var(--surface); color: var(--accent); border: none;
    border-radius: var(--r-md); padding: 11px 20px;
    font-weight: 800; font-size: 0.88rem; font-family: inherit;
    text-decoration: none; cursor: pointer; transition: all .2s;
    box-shadow: 0 4px 14px rgba(0,0,0,0.15);
  }
  .pms-btn-add:hover { background: var(--accent-soft); transform: translateY(-1px); color: var(--accent); }

  /* Search */
  .pms-search-wrap { max-width: 1100px; margin: -18px auto 0; padding: 0 24px; position: relative; z-index: 2; }
  .pms-search {
    display: flex; align-items: center;
    background: var(--surface); border-radius: var(--r-lg);
    border: 1.5px solid var(--accent-line);
    box-shadow: var(--shadow-md);
    overflow: hidden;
  }
  .pms-search-icon { padding: 0 14px; color: var(--accent); font-size: 1rem; }
  .pms-search input {
    flex: 1; border: none; outline: none;
    padding: 13px 0; font-size: 0.9rem; background: transparent; font-family: inherit;
  }
  .pms-search-clear {
    padding: 0 14px; color: var(--ink-3); cursor: pointer; font-size: 0.85rem;
    background: none; border: none;
  }
  .pms-search-clear:hover { color: var(--danger); }

  /* Stats bar */
  .pms-stats { max-width: 1100px; margin: 16px auto 0; padding: 0 24px; display: flex; gap: 12px; flex-wrap: wrap; }
  .pms-stat {
    background: var(--surface); border-radius: var(--r-md); padding: 10px 18px;
    border: 1.5px solid var(--accent-line); font-size: 0.83rem; font-weight: 700;
    display: flex; align-items: center; gap: 8px; color: var(--ink-2);
    box-shadow: var(--shadow-md);
  }
  .pms-stat i { font-size: 0.95rem; }

  /* Grid */
  .pms-grid {
    display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
    gap: 18px; max-width: 1100px; margin: 20px auto 0; padding: 0 24px;
  }
  @media(max-width:480px) {
    .pms-grid {
      grid-template-columns: repeat(2, 1fr) !important;
      gap: 10px !important;
      padding: 0 10px !important;
    }
    .pms-card {
      border-radius: var(--r-md) !important;
    }
    .pms-thumb {
      height: 90px !important;
    }
    .pms-thumb-icon {
      width: 44px !important;
      height: 44px !important;
      font-size: 1.8rem !important;
      border-radius: var(--r-md) !important;
    }
    .pms-status-badge {
      font-size: 0.6rem !important;
      padding: 2px 6px !important;
      top: 6px !important;
      right: 6px !important;
    }
    .pms-body {
      padding: 10px !important;
      gap: 4px !important;
    }
    .pms-name {
      font-size: 0.78rem !important;
    }
    .pms-cat {
      font-size: 0.65rem !important;
      padding: 2px 6px !important;
    }
    .pms-price {
      font-size: 0.8rem !important;
    }
    .pms-rating {
      font-size: 0.68rem !important;
    }
    .pms-footer {
      padding: 8px !important;
      gap: 4px !important;
      flex-direction: column !important;
      align-items: stretch !important;
    }
    .pms-btn {
      padding: 6px !important;
      font-size: 0.68rem !important;
      border-radius: var(--r-sm) !important;
      justify-content: center !important;
    }
  }

  /* Card */
  .pms-card {
    background: var(--surface); border-radius: var(--r-lg);
    border: 1.5px solid var(--accent-line);
    box-shadow: var(--shadow-md);
    overflow: hidden; display: flex; flex-direction: column;
    transition: all .22s;
  }
  .pms-card:hover { transform: translateY(-4px); box-shadow: var(--shadow-md); border-color: var(--accent); }

  /* Thumbnail */
  .pms-thumb {
    height: 160px;
    background: var(--accent-soft);
    display: flex; align-items: center; justify-content: center;
    position: relative; overflow: hidden;
  }
  .pms-thumb img { width: 100%; height: 100%; object-fit: cover; }
  /* Make the placeholder icon more prominent/visible */
  .pms-thumb-icon {
    font-size: 3.2rem;
    color: var(--accent-strong);
    text-shadow: 0 2px 10px rgba(var(--accent-rgb),.22);
    filter: drop-shadow(0 6px 18px rgba(0,0,0,.08));
    background: rgba(255,255,255,.55);
    border: 1.5px solid rgba(var(--accent-rgb),.95);
    width: 74px; height: 74px;
    border-radius: var(--r-xl);
    display: flex; align-items: center; justify-content: center;
  }

  .pms-status-badge {
    position: absolute; top: 10px; right: 10px;
    padding: 4px 12px; border-radius: 50px; font-size: 0.71rem; font-weight: 800;
    display: flex; align-items: center; gap: 5px;
    -webkit-backdrop-filter: blur(4px);
    backdrop-filter: blur(4px);
  }
  .pms-status-badge.active   { background: rgba(240,253,244,0.92); color: var(--success-ink); }
  .pms-status-badge.inactive { background: rgba(254,243,199,0.92); color: var(--warning-ink); }

  /* Body */
  .pms-body { padding: 16px; flex: 1; display: flex; flex-direction: column; gap: 8px; }
pms-name { font-family: inherit; font-weight: 800; color: var(--ink); font-size: 1rem; line-height: 1.3; }
  .pms-cat {
    display: inline-flex; align-items: center; gap: 5px;
    background: var(--accent-soft); color: var(--accent-strong);
    border-radius: 50px; padding: 3px 10px; font-size: 0.73rem; font-weight: 700;
    width: fit-content;
  }
  .pms-meta { display: flex; align-items: center; justify-content: space-between; margin-top: 4px; }
.pms-price { font-family: inherit; font-weight: 800; color: var(--accent); font-size: 1.05rem; }
  .pms-rating { font-size: 0.8rem; color: var(--ink-3); display: flex; align-items: center; gap: 5px; }
  .pms-rating i { color: var(--warning); }

  /* Footer */
  .pms-footer {
    padding: 12px 16px; border-top: 1px solid var(--line);
    display: flex; gap: 8px;
  }
  .pms-btn {
    padding: 8px 12px; border-radius: var(--r-md); border: none;
    font-weight: 700; font-size: 0.8rem; cursor: pointer;
    font-family: inherit; display: flex; align-items: center; gap: 5px;
    text-decoration: none; transition: all .18s;
  }
  .pms-btn-toggle { flex: 1; justify-content: center; }
  .pms-btn-toggle.on  { background: var(--danger-soft); color: var(--danger); }
  .pms-btn-toggle.off { background: var(--success-soft); color: var(--success-ink); }
  .pms-btn-toggle:hover { filter: brightness(0.95); }
  .pms-btn-edit { background: var(--accent-soft); color: var(--accent); }
  .pms-btn-edit:hover { background: var(--accent-soft); color: var(--accent); }
  .pms-btn-del { background: var(--danger-soft); color: var(--danger); }
  .pms-btn-del:hover { background: var(--danger-soft); }
  .pms-btn-view { background: var(--surface-2); color: var(--ink-3); }
  .pms-btn-view:hover { background: var(--surface-3); }

  /* Empty */
  .pms-empty {
    text-align: center; padding: 64px 24px; color: var(--ink-3);
    background: var(--surface); border-radius: var(--r-lg); border: 1.5px dashed var(--accent-line);
    grid-column: 1 / -1;
  }
  .pms-empty i { font-size: 3rem; display: block; margin-bottom: 12px; color: var(--on-inverse-2); }
  .pms-empty h5 { font-weight: 800; color: var(--ink-3); margin-bottom: 6px; }
  .pms-empty p { font-size: 0.85rem; margin: 0 0 16px; }


  /* Spinner */
  .pms-spin { width: 44px; height: 44px; border: 4px solid var(--accent-line); border-top-color: var(--accent); border-radius: 50%; animation: pms-s .8s linear infinite; margin: 0 auto; }
  @keyframes pms-s { to { transform: rotate(360deg); } }
`;

export default function PrestataireMesServices() {
  const [services, setServices] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [search, setSearch]     = useState('');
  const { showConfirm, showMessage } = useNotification();

  useEffect(() => {
    api.get('/services/mes_services/')
      .then(r => setServices(r.data || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const toggleService = (id, cur) => {
    api.patch(`/services/${id}/`, { disponibilite: !cur })
      .then(() => {
        setServices(prev => prev.map(s => s.id === id ? { ...s, disponibilite: !cur } : s));
        showMessage(cur ? 'Service désactivé.' : 'Service activé !', cur ? 'warning' : 'success');
      })
      .catch(console.error);
  };

  const deleteService = async (id) => {
    const confirmed = await showConfirm('Supprimer ce service définitivement ?');
    if (!confirmed) return;
    api.delete(`/services/${id}/`)
      .then(() => { 
        setServices(prev => prev.filter(s => s.id !== id)); 
        showMessage('Service supprimé.', 'warning'); 
      })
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
      <style>{PMS_STYLES}</style>
      <div style={{ minHeight: '70vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        <div className="pms-spin"></div>
        <p style={{ color: 'var(--text-muted)' }}>Chargement de vos services…</p>
      </div>
    </>
  );

  return (
    <>
      <style>{PMS_STYLES}</style>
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
          <div className="pms-stat"><i className="bi bi-briefcase-fill" style={{ color: 'var(--accent)' }}></i> {services.length} total</div>
          <div className="pms-stat"><i className="bi bi-check-circle-fill" style={{ color: 'var(--success)' }}></i> {actifs} actifs</div>
          {inactifs > 0 && <div className="pms-stat"><i className="bi bi-pause-circle-fill" style={{ color: 'var(--warning)' }}></i> {inactifs} inactifs</div>}
        </div>

        {/* Grid */}
        <div className="pms-grid">
          {filtered.length === 0 ? (
            <div className="pms-empty">
              <i className="bi bi-briefcase"></i>
              <h5>{search ? 'Aucun résultat' : 'Aucun service publié'}</h5>
              <p>{search ? 'Essayez d\'autres termes.' : 'Publiez votre premier service pour commencer.'}</p>
              {!search && (
                <Link to="/prestataire-ajouter-service" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '11px 24px', background: 'var(--accent)', color: 'var(--on-inverse)', borderRadius: 'var(--r-md)', textDecoration: 'none', fontWeight: 800, boxShadow: 'var(--shadow-md)' }}>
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
                    <span className="pms-rating" style={{ color: 'var(--ink-4)' }}>Aucun avis</span>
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

      {/* Toast removed (using global toast) */}
    </>
  );
}