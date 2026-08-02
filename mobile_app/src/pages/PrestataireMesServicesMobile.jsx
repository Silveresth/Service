import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import MobileHeader from '../components/MobileHeader';
import MobileBottomNav from '../components/MobileBottomNav';
import api from '../api/axios';

export default function PrestataireMesServicesMobile() {
  const navigate = useNavigate();

  const [services, setServices] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterDispo, setFilterDispo] = useState('all'); // all | active | hidden
  const [deletingId, setDeletingId] = useState(null);
  const [togglingId, setTogglingId] = useState(null);
  const [popup, setPopup] = useState({ show: false, title: '', message: '', type: 'info', callback: null });

  const showPopup = (title, message, type = 'info', callback = null) => {
    setPopup({ show: true, title, message, type, callback });
  };

  const loadServices = useCallback(() => {
    setLoading(true);
    api.get('/services/mes_services/')
      .then(res => {
        const data = Array.isArray(res.data) ? res.data : (res.data?.results || []);
        // Filter to only show this user's services
        setServices(data);
      })
      .catch(() => setServices([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { loadServices(); }, [loadServices]);

  useEffect(() => {
    let result = [...services];
    if (filterDispo === 'active') result = result.filter(s => s.disponibilite !== false);
    if (filterDispo === 'hidden') result = result.filter(s => s.disponibilite === false);
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(s => s.nom?.toLowerCase().includes(q) || s.categorie?.nom?.toLowerCase().includes(q));
    }
    setFiltered(result);
  }, [services, search, filterDispo]);

  const toggleDisponibilite = async (svc) => {
    setTogglingId(svc.id);
    try {
      const res = await api.patch(`/services/${svc.id}/`, { disponibilite: !svc.disponibilite });
      setServices(prev => prev.map(s => s.id === svc.id ? { ...s, disponibilite: res.data.disponibilite } : s));
    } catch {
      showPopup('Erreur', 'Impossible de changer la visibilité.', 'warning');
    } finally {
      setTogglingId(null);
    }
  };

  const deleteService = (svcId) => {
    showPopup(
      'Supprimer ce service ?',
      'Cette action est irréversible. Le service sera définitivement supprimé.',
      'danger',
      async () => {
        try {
          await api.delete(`/services/${svcId}/`);
          setServices(prev => prev.filter(s => s.id !== svcId));
          showPopup('Supprimé', 'Le service a été supprimé avec succès.', 'success');
        } catch {
          showPopup('Erreur', 'Impossible de supprimer ce service.', 'warning');
        }
      }
    );
  };

  const totalActifs = services.filter(s => s.disponibilite !== false).length;
  const totalMasques = services.filter(s => s.disponibilite === false).length;

  return (
    <>
      <MobileHeader title="Mes Services" showBack={true} />

      <main className="mb-page animate-fadeIn" style={{ paddingBottom: 100 }}>

        {/* Hero */}
        <div style={{
          background: 'linear-gradient(135deg, #1e3a5f 0%, #1e40af 100%)',
          borderRadius: 20,
          padding: '20px 20px 22px',
          marginBottom: 20,
          position: 'relative',
          overflow: 'hidden',
        }}>
          <div style={{ position: 'absolute', top: -20, right: -20, width: 100, height: 100, borderRadius: '50%', background: 'rgba(255,255,255,0.06)' }} />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'relative', zIndex: 1 }}>
            <div>
              <h1 style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: '1.2rem', color: '#fff', margin: '0 0 4px' }}>
                Mes Services
              </h1>
              <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.8rem', margin: 0 }}>
                {services.length} service{services.length !== 1 ? 's' : ''} · {totalActifs} actif{totalActifs !== 1 ? 's' : ''}
              </p>
            </div>
            <button
              onClick={() => navigate('/prestataire/ajouter-service')}
              style={{
                background: '#10b981',
                border: 'none',
                borderRadius: 14,
                color: '#fff',
                fontWeight: 800,
                fontSize: '0.82rem',
                padding: '10px 16px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                boxShadow: '0 4px 14px rgba(16,185,129,0.4)',
              }}
            >
              <i className="bi bi-plus-lg" /> Ajouter
            </button>
          </div>

          {/* Mini stats */}
          <div style={{ display: 'flex', gap: 8, marginTop: 16, position: 'relative', zIndex: 1 }}>
            {[
              { label: 'Total', value: services.length, color: '#38bdf8' },
              { label: 'Actifs', value: totalActifs, color: '#10b981' },
              { label: 'Masqués', value: totalMasques, color: '#f59e0b' },
            ].map(stat => (
              <div key={stat.label} style={{ flex: 1, background: 'rgba(255,255,255,0.1)', borderRadius: 12, padding: '8px 10px', textAlign: 'center' }}>
                <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: '1.2rem', color: stat.color }}>{stat.value}</div>
                <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.72rem', fontWeight: 600 }}>{stat.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Search bar */}
        <div style={{ position: 'relative', marginBottom: 12 }}>
          <i className="bi bi-search" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--mb-text-sub)', fontSize: '0.9rem' }} />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Rechercher un service…"
            style={{
              width: '100%',
              padding: '12px 14px 12px 40px',
              background: 'var(--mb-card)',
              border: '1px solid var(--mb-border)',
              borderRadius: 14,
              color: 'var(--mb-text-main)',
              fontSize: '0.9rem',
              outline: 'none',
            }}
          />
          {search && (
            <button onClick={() => setSearch('')} style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--mb-text-sub)', cursor: 'pointer', fontSize: '0.9rem' }}>
              <i className="bi bi-x-lg" />
            </button>
          )}
        </div>

        {/* Filter tabs */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          {[
            { key: 'all', label: 'Tous', count: services.length },
            { key: 'active', label: 'Actifs', count: totalActifs },
            { key: 'hidden', label: 'Masqués', count: totalMasques },
          ].map(f => (
            <button
              key={f.key}
              onClick={() => setFilterDispo(f.key)}
              style={{
                flex: 1,
                padding: '8px 4px',
                borderRadius: 12,
                border: 'none',
                background: filterDispo === f.key ? '#10b981' : 'var(--mb-card)',
                color: filterDispo === f.key ? '#fff' : '#94a3b8',
                fontWeight: 700,
                fontSize: '0.8rem',
                cursor: 'pointer',
              }}
            >
              {f.label} <span style={{ opacity: 0.75 }}>({f.count})</span>
            </button>
          ))}
        </div>

        {/* Services list */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--mb-text-sub)' }}>
            <div style={{ width: 36, height: 36, border: '3px solid rgba(16,185,129,0.2)', borderTopColor: '#10b981', borderRadius: '50%', animation: 'spin 0.7s linear infinite', margin: '0 auto 12px' }} />
            Chargement de vos services…
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--mb-text-sub)' }}>
            <i className="bi bi-grid" style={{ fontSize: '2.5rem', opacity: 0.4, display: 'block', marginBottom: 12 }} />
            <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--mb-text-muted)', marginBottom: 6 }}>
              {search ? 'Aucun résultat' : 'Aucun service encore'}
            </div>
            <div style={{ fontSize: '0.82rem', marginBottom: 20 }}>
              {search ? 'Essayez un autre terme.' : 'Commencez par proposer votre premier service !'}
            </div>
            {!search && (
              <button
                onClick={() => navigate('/prestataire/ajouter-service')}
                className="mb-btn mb-btn-primary"
                style={{ width: 'auto', padding: '12px 24px', borderRadius: 14 }}
              >
                <i className="bi bi-plus-lg" /> Proposer un service
              </button>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {filtered.map(svc => (
              <ServiceCard
                key={svc.id}
                svc={svc}
                toggling={togglingId === svc.id}
                onToggle={() => toggleDisponibilite(svc)}
                onEdit={() => navigate(`/prestataire/ajouter-service?edit=${svc.id}`)}
                onDelete={() => deleteService(svc.id)}
              />
            ))}
          </div>
        )}

      </main>

      {/* Custom Popup Modal */}
      {popup.show && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div className="mb-sheet-overlay" onClick={() => setPopup(p => ({ ...p, show: false }))} style={{ position: 'absolute', inset: 0 }} />
          <div style={{
            position: 'relative', background: 'var(--mb-card)', width: '100%', maxWidth: 340, borderRadius: 24, padding: '28px 24px 32px', zIndex: 10000,
            boxShadow: '0 20px 50px rgba(0,0,0,0.5)', border: '1.5px solid var(--mb-border)', textAlign: 'center',
            animation: 'mbScaleUp 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, marginBottom: 14 }}>
              <div style={{
                width: 52, height: 52, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.6rem',
                background: popup.type === 'danger' ? 'rgba(239,68,68,0.15)' : popup.type === 'success' ? 'rgba(16,185,129,0.15)' : 'rgba(59,130,246,0.15)',
                color: popup.type === 'danger' ? '#ef4444' : popup.type === 'success' ? '#10b981' : '#3b82f6',
              }}>
                <i className={`bi bi-${popup.type === 'danger' ? 'exclamation-triangle-fill' : popup.type === 'success' ? 'check-lg' : 'info-circle-fill'}`} />
              </div>
            </div>
            <h3 style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: '1.1rem', color: 'var(--mb-text-main)', margin: '0 0 8px' }}>{popup.title}</h3>
            <p style={{ color: 'var(--mb-text-muted)', fontSize: '0.88rem', lineHeight: 1.5, marginBottom: 24 }}>{popup.message}</p>
            <div style={{ display: 'flex', gap: 10 }}>
              {popup.callback ? (
                <>
                  <button onClick={() => setPopup(p => ({ ...p, show: false }))} style={{ flex: 1, padding: 12, borderRadius: 14, border: '1px solid var(--mb-border)', background: 'transparent', color: 'var(--mb-text-muted)', fontWeight: 700, cursor: 'pointer' }}>
                    Annuler
                  </button>
                  <button
                    onClick={() => { popup.callback(); setPopup(p => ({ ...p, show: false })); }}
                    style={{
                      flex: 1, borderRadius: 14, padding: 12,
                      background: popup.type === 'danger' ? '#ef4444' : '#10b981',
                      color: '#fff', fontWeight: 700, fontSize: '0.9rem', border: 'none', cursor: 'pointer'
                    }}
                  >
                    Confirmer
                  </button>
                </>
              ) : (
                <button onClick={() => setPopup(p => ({ ...p, show: false }))} className="mb-btn mb-btn-secondary" style={{ borderRadius: 14, padding: 12 }}>
                  Fermer
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <MobileBottomNav />
    </>
  );
}

// ─── Service Card Component ──────────────────────────────────────
function ServiceCard({ svc, toggling, onToggle, onEdit, onDelete }) {
  const [expanded, setExpanded] = useState(false);

  const CATEGORY_ICONS = {
    'Plomberie': '🔧', 'Électricité': '⚡', 'Carrelage': '🪨', 'Peinture': '🎨',
    'Menuiserie': '🪵', 'Climatisation': '❄️', 'Jardinage': '🌿', 'Nettoyage': '🧹',
    'Informatique': '💻', 'Soudure': '🔥',
  };
  const catName = svc.categorie?.nom || '';
  const icon = CATEGORY_ICONS[catName] || '🛠️';

  return (
    <div style={{
      background: 'var(--mb-card)',
      borderRadius: 18,
      border: `1.5px solid ${svc.disponibilite !== false ? 'rgba(16,185,129,0.2)' : 'rgba(255,255,255,0.06)'}`,
      overflow: 'hidden',
      transition: 'all 0.2s',
    }}>
      {/* Image or placeholder */}
      {svc.image_url ? (
        <div style={{ height: 140, overflow: 'hidden', position: 'relative' }}>
          <img src={svc.image_url} alt={svc.nom} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          <div style={{
            position: 'absolute', top: 10, right: 10,
            background: svc.disponibilite !== false ? 'rgba(16,185,129,0.9)' : 'rgba(100,116,139,0.9)',
            color: '#fff', padding: '3px 10px', borderRadius: 20, fontSize: '0.72rem', fontWeight: 800,
            backdropFilter: 'blur(8px)',
          }}>
            {svc.disponibilite !== false ? '✓ Actif' : '⊘ Masqué'}
          </div>
        </div>
      ) : (
        <div style={{ height: 80, background: 'var(--mb-surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, position: 'relative' }}>
          <div style={{ fontSize: '2rem' }}>{icon}</div>
          <div style={{
            position: 'absolute', top: 8, right: 10,
            background: svc.disponibilite !== false ? 'rgba(16,185,129,0.2)' : 'rgba(100,116,139,0.2)',
            color: svc.disponibilite !== false ? '#10b981' : '#64748b',
            padding: '2px 8px', borderRadius: 16, fontSize: '0.7rem', fontWeight: 800, border: `1px solid ${svc.disponibilite !== false ? 'rgba(16,185,129,0.3)' : 'rgba(100,116,139,0.3)'}`,
          }}>
            {svc.disponibilite !== false ? '✓ Actif' : '⊘ Masqué'}
          </div>
        </div>
      )}

      {/* Body */}
      <div style={{ padding: '14px 16px' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
          <div style={{ flex: 1 }}>
            <h3 style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: '1rem', color: 'var(--mb-text-main)', margin: '0 0 3px', lineHeight: 1.3 }}>
              {svc.nom}
            </h3>
            {catName && (
              <span style={{ fontSize: '0.75rem', color: '#10b981', fontWeight: 700 }}>
                {icon} {catName}
              </span>
            )}
          </div>
          <button onClick={() => setExpanded(!expanded)} style={{ background: 'none', border: 'none', color: 'var(--mb-text-sub)', cursor: 'pointer', padding: 4 }}>
            <i className={`bi bi-chevron-${expanded ? 'up' : 'down'}`} />
          </button>
        </div>

        {/* Description preview */}
        {svc.description && !expanded && (
          <p style={{ color: 'var(--mb-text-sub)', fontSize: '0.8rem', lineHeight: 1.45, margin: '6px 0 0', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
            {svc.description}
          </p>
        )}
        {svc.description && expanded && (
          <p style={{ color: 'var(--mb-text-muted)', fontSize: '0.82rem', lineHeight: 1.5, margin: '6px 0 0' }}>
            {svc.description}
          </p>
        )}

        {/* Actions */}
        <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
          {/* Toggle visibilité */}
          <button
            onClick={onToggle}
            disabled={toggling}
            style={{
              flex: 1,
              padding: '9px 8px',
              borderRadius: 12,
              border: `1px solid ${svc.disponibilite !== false ? 'rgba(16,185,129,0.3)' : 'rgba(255,255,255,0.1)'}`,
              background: svc.disponibilite !== false ? 'rgba(16,185,129,0.1)' : 'rgba(255,255,255,0.04)',
              color: svc.disponibilite !== false ? '#10b981' : '#94a3b8',
              fontSize: '0.78rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 5,
              opacity: toggling ? 0.5 : 1,
            }}
          >
            <i className={`bi bi-${svc.disponibilite !== false ? 'eye-fill' : 'eye-slash'}`} />
            {svc.disponibilite !== false ? 'Visible' : 'Masqué'}
          </button>

          {/* Modifier */}
          <button
            onClick={onEdit}
            style={{
              flex: 1,
              padding: '9px 8px',
              borderRadius: 12,
              border: '1px solid rgba(59,130,246,0.3)',
              background: 'rgba(59,130,246,0.1)',
              color: '#60a5fa',
              fontSize: '0.78rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 5,
            }}
          >
            <i className="bi bi-pencil-fill" /> Modifier
          </button>

          {/* Supprimer */}
          <button
            onClick={onDelete}
            style={{
              width: 38,
              padding: '9px',
              borderRadius: 12,
              border: '1px solid rgba(239,68,68,0.3)',
              background: 'rgba(239,68,68,0.08)',
              color: '#f87171',
              fontSize: '0.9rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <i className="bi bi-trash3-fill" />
          </button>
        </div>
      </div>
    </div>
  );
}

