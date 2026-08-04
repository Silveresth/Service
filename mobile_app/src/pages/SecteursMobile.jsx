import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import MobileHeader from '../components/MobileHeader';
import MobileBottomNav from '../components/MobileBottomNav';
import api from '../api/axios';

const CAT_COLORS = [
  '#10b981', '#0284c7', '#a855f7', '#f59e0b',
  '#ec4899', '#3b82f6', '#e11d48', '#0d9488', '#4f46e5', '#f97316'
];
const CAT_ICONS = {
  artisanat: 'bi-tools',
  assainissement: 'bi-droplet-fill',
  automobile: 'bi-car-front-fill',
  btp: 'bi-building',
  beaute: 'bi-flower1',
  industrie: 'bi-boxes',
  numerique: 'bi-laptop',
  default: 'bi-grid-3x3-gap-fill'
};

function getCatIcon(name) {
  const n = (name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  for (const [key, icon] of Object.entries(CAT_ICONS)) {
    if (n.includes(key)) return icon;
  }
  return CAT_ICONS.default;
}

export default function SecteursMobile() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/categories/')
      .then(res => setCategories(res.data || []))
      .catch(() => setCategories([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = categories.filter(c =>
    (c.nom || c.name || '').toLowerCase().includes(query.toLowerCase()) ||
    (c.description || '').toLowerCase().includes(query.toLowerCase())
  );

  return (
    <>
      <MobileHeader title="Secteurs d'activité" showBack={false} />

      <main className="mb-page" style={{ paddingBottom: 90 }}>

        {/* Header banner */}
        <div style={{
          background: 'var(--mb-card)',
          border: '1px solid var(--mb-border)',
          borderRadius: 20, padding: '18px 20px', marginBottom: 16,
          display: 'flex', alignItems: 'center', gap: 14
        }}>
          <div style={{
            width: 52, height: 52, borderRadius: 16,
            background: 'rgba(2,132,199,0.15)', color: '#38bdf8',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '1.5rem', flexShrink: 0
          }}>
            <i className="bi bi-grid-3x3-gap-fill" />
          </div>
          <div>
            <h2 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.1rem', fontWeight: 800, color: 'var(--mb-text-main)', margin: 0 }}>
              {loading ? '...' : categories.length} secteurs disponibles
            </h2>
            <p style={{ color: 'var(--mb-text-sub)', fontSize: '0.78rem', margin: '3px 0 0' }}>
              Trouvez un artisan par domaine d'activité
            </p>
          </div>
        </div>

        {/* Search */}
        <div className="mb-search-box" style={{ marginBottom: 16 }}>
          <i className="bi bi-search mb-search-icon" />
          <input
            type="text"
            className="mb-search-input"
            placeholder="Rechercher un secteur..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              style={{ background: 'none', border: 'none', color: 'var(--mb-text-sub)', cursor: 'pointer', padding: '0 8px', fontSize: '1rem' }}
            >
              <i className="bi bi-x-circle-fill" />
            </button>
          )}
        </div>

        {/* Loading skeleton */}
        {loading && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {[...Array(6)].map((_, i) => (
              <div key={i} style={{
                background: 'var(--mb-card)', borderRadius: 20, padding: '16px 18px',
                display: 'flex', alignItems: 'center', gap: 16, opacity: 0.5
              }}>
                <div style={{ width: 52, height: 52, borderRadius: 16, background: 'var(--mb-surface)', flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <div style={{ height: 16, background: 'var(--mb-surface)', borderRadius: 8, width: '60%', marginBottom: 8 }} />
                  <div style={{ height: 12, background: 'var(--mb-surface)', borderRadius: 8, width: '80%' }} />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Sectors List */}
        {!loading && (
          <>
            {filtered.length === 0 ? (
              <div style={{ textAlign: 'center', paddingTop: 40 }}>
                <div style={{ fontSize: '2.5rem', marginBottom: 12 }}>🔍</div>
                <p style={{ color: 'var(--mb-text-sub)', fontSize: '0.9rem' }}>
                  Aucun secteur trouvé pour « {query} »
                </p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {filtered.map((cat, idx) => {
                  const name = cat.nom || cat.name || 'Secteur';
                  const color = CAT_COLORS[idx % CAT_COLORS.length];
                  const icon = getCatIcon(name);
                  return (
                    <div
                      key={cat.id || idx}
                      onClick={() => navigate(`/services?categorie=${cat.id}`)}
                      style={{
                        background: 'var(--mb-card)',
                        border: '1px solid var(--mb-border)',
                        borderRadius: 20, padding: '16px 18px',
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        cursor: 'pointer',
                        transition: 'border-color 0.2s, background 0.2s',
                        WebkitTapHighlightColor: 'transparent'
                      }}
                      onTouchStart={e => e.currentTarget.style.background = 'var(--mb-card-hover)'}
                      onTouchEnd={e => e.currentTarget.style.background = 'var(--mb-card)'}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                        <div style={{
                          width: 52, height: 52, borderRadius: 16,
                          background: color,
                          color: '#ffffff',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontSize: '1.4rem', flexShrink: 0,
                          boxShadow: `0 6px 16px ${color}40`
                        }}>
                          <i className={`bi ${icon}`} />
                        </div>
                        <div>
                          <h3 style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 700, fontSize: '1.02rem', color: 'var(--mb-text-main)', margin: 0 }}>
                            {name}
                          </h3>
                          {cat.description && (
                            <p style={{
                              color: 'var(--mb-text-muted)', fontSize: '0.78rem', margin: '4px 0 0',
                              lineHeight: 1.35,
                              display: '-webkit-box', WebkitLineClamp: 2,
                              WebkitBoxOrient: 'vertical', overflow: 'hidden'
                            }}>
                              {cat.description}
                            </p>
                          )}
                          {cat.service_count !== undefined && (
                            <span style={{
                              display: 'inline-block', marginTop: 4,
                              background: `${color}20`, color: color,
                              borderRadius: 8, padding: '2px 8px',
                              fontSize: '0.7rem', fontWeight: 700
                            }}>
                              {cat.service_count} service{cat.service_count !== 1 ? 's' : ''}
                            </span>
                          )}
                        </div>
                      </div>
                      <i className="bi bi-chevron-right" style={{ color: 'var(--mb-text-sub)', fontSize: '1.1rem', flexShrink: 0 }} />
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </main>

      <MobileBottomNav />
    </>
  );
}
