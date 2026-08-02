import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import MobileHeader from '../components/MobileHeader';
import MobileBottomNav from '../components/MobileBottomNav';
import api from '../api/axios';

export default function ServicesMobile() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const catParam = searchParams.get('cat') || 'all';
  const qParam = searchParams.get('q') || '';

  const [services, setServices] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState(qParam);
  const [activeCategory, setActiveCategory] = useState(catParam);
  const [viewMode, setViewMode] = useState('grid'); // grid | list
  const [debouncedQuery, setDebouncedQuery] = useState(qParam);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(searchQuery), 400);
    return () => clearTimeout(t);
  }, [searchQuery]);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.get('/categories/'),
      api.get(`/services/${debouncedQuery ? `?search=${encodeURIComponent(debouncedQuery)}` : ''}`)
    ])
      .then(([cRes, sRes]) => {
        setCategories(cRes.data || []);
        setServices(sRes.data?.results || sRes.data || []);
      })
      .catch(err => console.error('Erreur services:', err))
      .finally(() => setLoading(false));
  }, [debouncedQuery]);

  const filteredServices = React.useMemo(() => {
    const res = services.filter(svc => {
      if (activeCategory === 'all') return true;
      return svc.categorie?.id?.toString() === activeCategory.toString();
    });
    return res.sort((a, b) => {
      const planA = a.prestataire?.type_abonnement || 'standard';
      const planB = b.prestataire?.type_abonnement || 'standard';
      const rank = { prestige: 3, pro: 2, standard: 1, gratuit: 1 };
      return (rank[planB] || 1) - (rank[planA] || 1);
    });
  }, [services, activeCategory]);

  const getInitials = (name = '') => name.slice(0, 2).toUpperCase();

  return (
    <>
      <MobileHeader title="Services" />

      <main className="mb-page animate-fadeIn" style={{ paddingBottom: 90 }}>

        {/* Search bar + view toggle row */}
        <div style={{ display: 'flex', gap: 10, marginBottom: 14, alignItems: 'center' }}>
          <div className="mb-search-box" style={{ flex: 1, marginBottom: 0 }}>
            <i className="bi bi-search mb-search-icon" />
            <input
              type="text"
              className="mb-search-input"
              placeholder="Rechercher un service, artisan..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', fontSize: '1rem' }}>
                <i className="bi bi-x-lg" />
              </button>
            )}
          </div>
          {/* Grid/List toggle */}
          <div style={{ display: 'flex', background: 'var(--mb-card)', borderRadius: 12, border: '1px solid var(--mb-border)', overflow: 'hidden', flexShrink: 0 }}>
            <button onClick={() => setViewMode('grid')} style={{ padding: '10px 12px', border: 'none', background: viewMode === 'grid' ? '#10b981' : 'transparent', color: viewMode === 'grid' ? '#fff' : '#64748b', cursor: 'pointer', transition: 'all 0.2s' }}>
              <i className="bi bi-grid-3x3-gap" />
            </button>
            <button onClick={() => setViewMode('list')} style={{ padding: '10px 12px', border: 'none', background: viewMode === 'list' ? '#10b981' : 'transparent', color: viewMode === 'list' ? '#fff' : '#64748b', cursor: 'pointer', transition: 'all 0.2s' }}>
              <i className="bi bi-list-ul" />
            </button>
          </div>
        </div>

        {/* Categories Chips */}
        <div className="mb-chips-row" style={{ marginBottom: 18 }}>
          <div className={`mb-chip ${activeCategory === 'all' ? 'active' : ''}`} onClick={() => setActiveCategory('all')}>
            <i className="bi bi-grid" /> Tous
          </div>
          {categories.map(cat => (
            <div
              key={cat.id}
              className={`mb-chip ${activeCategory.toString() === cat.id.toString() ? 'active' : ''}`}
              onClick={() => setActiveCategory(cat.id)}
            >
              <i className={`bi ${cat.icone || 'bi-tag'}`} />
              {cat.nom}
            </div>
          ))}
        </div>

        {/* Count + active filter pill */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.05rem', fontWeight: 800, color: 'var(--mb-text-main)' }}>
            {loading ? 'Chargement…' : `${filteredServices.length} prestation${filteredServices.length > 1 ? 's' : ''}`}
          </div>
          {(debouncedQuery || activeCategory !== 'all') && (
            <button onClick={() => { setSearchQuery(''); setActiveCategory('all'); }}
              style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.2)', color: '#fca5a5', padding: '5px 12px', borderRadius: 50, fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}>
              <i className="bi bi-x-circle" /> Effacer filtres
            </button>
          )}
        </div>

        {/* Skeleton loaders */}
        {loading && (
          viewMode === 'grid'
            ? <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                {[1, 2, 3, 4].map(i => <div key={i} style={{ background: 'var(--mb-card)', borderRadius: 18, height: 150, opacity: 0.4, animation: 'mbFadeIn 0.8s infinite alternate' }} />)}
              </div>
            : <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {[1, 2, 3].map(i => <div key={i} style={{ background: 'var(--mb-card)', borderRadius: 18, height: 80, opacity: 0.4 }} />)}
              </div>
        )}

        {/* Empty state */}
        {!loading && filteredServices.length === 0 && (
          <div style={{ textAlign: 'center', padding: '50px 20px' }}>
            <div style={{ fontSize: '3rem', marginBottom: 10 }}>🔍</div>
            <div style={{ fontWeight: 800, color: 'var(--mb-text-main)', marginBottom: 6, fontFamily: 'Outfit' }}>Aucun résultat</div>
            <div style={{ color: '#64748b', fontSize: '0.85rem' }}>Essayez un autre mot-clé ou secteur</div>
          </div>
        )}

        {/* ── GRID VIEW ── */}
        {!loading && filteredServices.length > 0 && viewMode === 'grid' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {filteredServices.map((svc, idx) => (
              <div
                key={svc.id}
                onClick={() => navigate(`/services/${svc.id}`)}
                className="animate-fadeIn"
                style={{
                  background: (svc.prestataire?.type_abonnement === 'pro' || svc.prestataire?.type_abonnement === 'prestige') ? 'linear-gradient(145deg, var(--mb-card-hover), var(--mb-card))' : 'var(--mb-card)',
                  border: svc.prestataire?.type_abonnement === 'prestige' ? '1px solid #fbbf24' : (svc.prestataire?.type_abonnement === 'pro' ? '1px solid #22c55e' : '1px solid var(--mb-border)'),
                  boxShadow: svc.prestataire?.type_abonnement === 'prestige' ? '0 4px 15px rgba(251, 191, 36, 0.15)' : (svc.prestataire?.type_abonnement === 'pro' ? '0 4px 15px rgba(34, 197, 94, 0.1)' : 'none'),
                  borderRadius: 18, padding: 14, cursor: 'pointer', transition: 'all 0.2s',
                  animationDelay: `${idx * 0.05}s`
                }}
              >
                {/* Icon / Image */}
                <div style={{
                  width: '100%', height: 80, borderRadius: 12, marginBottom: 10, overflow: 'hidden',
                  background: 'var(--mb-surface)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative'
                }}>
                  {svc.image_url
                    ? <img src={svc.image_url} alt={svc.nom} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    : <i className={`bi ${svc.categorie?.icone || 'bi-briefcase'}`} style={{ fontSize: '2rem', color: '#38bdf8' }} />
                  }
                  {(svc.prestataire?.type_abonnement === 'pro' || svc.prestataire?.type_abonnement === 'prestige') && (
                    <span style={{
                      position: 'absolute', top: 6, left: 6,
                      background: svc.prestataire.type_abonnement === 'prestige' ? 'linear-gradient(135deg, #fbbf24 0%, #d97706 100%)' : 'linear-gradient(135deg, #22c55e 0%, #15803d 100%)',
                      padding: '3px 8px', borderRadius: 8, fontSize: '0.65rem', fontWeight: 800, color: '#fff',
                      boxShadow: '0 2px 5px rgba(0,0,0,0.3)'
                    }}>
                      <i className={`bi ${svc.prestataire.type_abonnement === 'prestige' ? 'bi-gem' : 'bi-patch-check-fill'}`} style={{ marginRight: 3 }} />
                      {svc.prestataire.type_abonnement === 'prestige' ? 'Prestige' : 'Pro'}
                    </span>
                  )}
                  {svc.note_avg && (
                    <span style={{ position: 'absolute', bottom: 6, right: 6, background: 'rgba(0,0,0,0.6)', color: '#f59e0b', fontSize: '0.68rem', fontWeight: 800, padding: '2px 7px', borderRadius: 8, display: 'flex', alignItems: 'center', gap: 3 }}>
                      <i className="bi bi-star-fill" /> {parseFloat(svc.note_avg).toFixed(1)}
                    </span>
                  )}
                </div>

                <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '0.88rem', color: 'var(--mb-text-main)', marginBottom: 3, lineHeight: 1.2, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                  {svc.nom}
                </div>
                <div style={{ color: '#94a3b8', fontSize: '0.72rem', marginBottom: 8, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {svc.prestataire_nom || svc.prestataire?.user?.first_name || 'Artisan certifié'}
                </div>
                <div style={{ fontWeight: 800, fontSize: '0.82rem', color: '#10b981' }}>
                  {svc.tarif ? `${parseFloat(svc.tarif).toLocaleString('fr-FR')} F` : 'Sur devis'}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── LIST VIEW ── */}
        {!loading && filteredServices.length > 0 && viewMode === 'list' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {filteredServices.map((svc, idx) => (
              <div
                key={svc.id}
                onClick={() => navigate(`/services/${svc.id}`)}
                className="animate-fadeIn"
                style={{
                  background: (svc.prestataire?.type_abonnement === 'pro' || svc.prestataire?.type_abonnement === 'prestige') ? 'linear-gradient(145deg, var(--mb-card-hover), var(--mb-card))' : 'var(--mb-card)',
                  border: svc.prestataire?.type_abonnement === 'prestige' ? '1px solid #fbbf24' : (svc.prestataire?.type_abonnement === 'pro' ? '1px solid #22c55e' : '1px solid var(--mb-border)'),
                  boxShadow: svc.prestataire?.type_abonnement === 'prestige' ? '0 4px 15px rgba(251, 191, 36, 0.15)' : (svc.prestataire?.type_abonnement === 'pro' ? '0 4px 15px rgba(34, 197, 94, 0.1)' : 'none'),
                  borderRadius: 18, padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 14, cursor: 'pointer', transition: 'all 0.2s',
                  animationDelay: `${idx * 0.04}s`
                }}
              >
                <div style={{
                  width: 54, height: 54, borderRadius: 14, flexShrink: 0, overflow: 'hidden',
                  background: 'var(--mb-surface)',
                  border: '1px solid var(--mb-border)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.3rem', color: '#38bdf8',
                  position: 'relative'
                }}>
                  {svc.image_url ? <img src={svc.image_url} alt={svc.nom} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <i className={`bi ${svc.categorie?.icone || 'bi-briefcase'}`} />}
                  {(svc.prestataire?.type_abonnement === 'pro' || svc.prestataire?.type_abonnement === 'prestige') && (
                    <span style={{
                      position: 'absolute', top: 0, right: 0,
                      background: svc.prestataire.type_abonnement === 'prestige' ? 'linear-gradient(135deg, #fbbf24 0%, #d97706 100%)' : 'linear-gradient(135deg, #22c55e 0%, #15803d 100%)',
                      padding: '2px 5px', borderRadius: '0 0 0 8px', fontSize: '0.6rem', fontWeight: 800, color: '#fff',
                      boxShadow: '-1px 1px 3px rgba(0,0,0,0.3)'
                    }}>
                      <i className={`bi ${svc.prestataire.type_abonnement === 'prestige' ? 'bi-gem' : 'bi-patch-check-fill'}`} />
                    </span>
                  )}
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontFamily: 'Outfit', fontWeight: 800, fontSize: '0.92rem', color: 'var(--mb-text-main)', marginBottom: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{svc.nom}</div>
                  <div style={{ color: '#94a3b8', fontSize: '0.76rem', marginBottom: 4 }}>{svc.prestataire_nom || svc.prestataire?.user?.first_name || 'Artisan certifié'}</div>
                  {svc.note_avg && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 3, color: '#f59e0b', fontSize: '0.72rem' }}>
                      <i className="bi bi-star-fill" style={{ fontSize: '0.65rem' }} />
                      <span style={{ fontWeight: 700 }}>{parseFloat(svc.note_avg).toFixed(1)}</span>
                    </div>
                  )}
                </div>

                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div style={{ fontWeight: 800, fontSize: '0.88rem', color: '#10b981' }}>
                    {svc.tarif ? `${parseFloat(svc.tarif).toLocaleString('fr-FR')} F` : 'Sur devis'}
                  </div>
                  <i className="bi bi-chevron-right" style={{ color: '#475569', fontSize: '0.85rem', marginTop: 4, display: 'block' }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <MobileBottomNav />
    </>
  );
}
