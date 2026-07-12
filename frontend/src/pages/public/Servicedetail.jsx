import '../../styles/servicedetail.css';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';



function StarRating({ value, onChange, size = '1.4rem', readOnly = false }) {
  const [hovered, setHovered] = useState(0);
  const display = readOnly ? value : (hovered || value);
  return (
    <div style={{ display: 'flex', gap: 4 }}>
      {[1, 2, 3, 4, 5].map(s => (
        <span
          key={s}
          onClick={() => !readOnly && onChange?.(s)}
          onMouseEnter={() => !readOnly && setHovered(s)}
          onMouseLeave={() => !readOnly && setHovered(0)}
          style={{
            fontSize: size,
            cursor: readOnly ? 'default' : 'pointer',
            color: s <= display ? '#f59e0b' : '#e2e8f0',
            display: 'inline-block',
            transition: 'color 0.15s, transform 0.15s',
            transform: (!readOnly && s <= display) ? 'scale(1.2)' : 'scale(1)'
          }}
        >
          ★
        </span>
      ))}
    </div>
  );
}

function EvalModal({ reservationId, onClose, onSubmitted }) {
  const [note, setNote] = useState(0);
  const [comm, setComm] = useState('');
  const [sub, setSub] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    if (!note) { setErr('Veuillez sélectionner une note.'); return; }
    setSub(true);
    setErr('');
    try {
      await api.post(`/reservations/${reservationId}/evaluer/`, { note, commentaire: comm });
      onSubmitted();
      onClose();
    } catch (e) {
      setErr(e.response?.data?.error || 'Une erreur est survenue lors de l\'envoi.');
    } finally {
      setSub(false);
    }
  };

  const labels = ['', 'Très déçu 😞', 'Déçu 😕', 'Moyen 😐', 'Satisfait 😊', 'Excellent ! 🌟'];

  return (
    <div className="sd-modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="sd-modal-box">
        <div className="sd-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 44, height: 44, borderRadius: 14, background: '#fffbeb', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1.5px solid #fde68a' }}>
              <i className="bi bi-star-fill" style={{ color: '#f59e0b', fontSize: '1.2rem' }} />
            </div>
            <h4 style={{ fontWeight: 800, color: 'var(--text-dark, #0c2340)', margin: 0, fontFamily: 'Outfit, sans-serif' }}>Laisser un avis</h4>
          </div>
          <button onClick={onClose} className="sd-modal-close-btn">✕</button>
        </div>

        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <p style={{ color: 'var(--text-muted, #64748b)', marginBottom: 12, fontSize: '0.9rem', fontWeight: 500 }}>Quelle note donnez-vous à ce service ?</p>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <StarRating value={note} onChange={setNote} size="2.4rem" />
          </div>
          {note > 0 && <div style={{ marginTop: 10, fontWeight: 800, color: '#f59e0b', fontSize: '0.95rem', animation: 'sd-fadeUp 0.2s ease' }}>{labels[note]}</div>}
        </div>

        <div style={{ marginBottom: 24 }}>
          <label style={{ fontWeight: 700, fontSize: '0.75rem', color: '#94a3b8', display: 'block', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '.05em' }}>
            Votre commentaire
          </label>
          <textarea
            value={comm}
            onChange={e => setComm(e.target.value)}
            rows={4}
            placeholder="Partagez votre expérience sur la qualité, la ponctualité ou l'accueil du prestataire..."
            style={{
              width: '100%',
              border: '1.5px solid #e2e8f0',
              borderRadius: 16,
              padding: '14px 16px',
              fontSize: '0.9rem',
              resize: 'vertical',
              outline: 'none',
              fontFamily: 'inherit',
              boxSizing: 'border-box',
              background: '#f8fafc',
              transition: 'all 0.2s'
            }}
            onFocus={e => { e.target.style.borderColor = '#0284c7'; e.target.style.background = 'white'; }}
            onBlur={e => { e.target.style.borderColor = '#e2e8f0'; e.target.style.background = '#f8fafc'; }}
          />
        </div>

        {err && (
          <div style={{
            background: 'rgba(239, 68, 68, 0.08)',
            border: '1px solid rgba(239, 68, 68, 0.15)',
            borderRadius: '14px',
            padding: '12px 16px',
            marginBottom: '20px',
            color: '#ef4444',
            fontSize: '0.85rem',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <i className="bi bi-exclamation-triangle-fill" />
            <span>{err}</span>
          </div>
        )}

        <div style={{ display: 'flex', gap: 12 }}>
          <button onClick={onClose} style={{ flex: 1, padding: '14px', borderRadius: 16, border: '1.5px solid #e2e8f0', background: 'transparent', color: 'var(--text-muted, #64748b)', fontWeight: 700, cursor: 'pointer', fontSize: '0.9rem', fontFamily: 'inherit' }}>Annuler</button>
          <button
            onClick={submit}
            disabled={sub || !note}
            style={{
              flex: 1,
              padding: '14px',
              borderRadius: 16,
              border: 'none',
              background: !note ? '#cbd5e1' : 'linear-gradient(135deg, #0c2340, #0284c7)',
              color: !note ? '#94a3b8' : '#fff',
              fontWeight: 800,
              cursor: !note ? 'not-allowed' : 'pointer',
              fontSize: '0.9rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              fontFamily: 'inherit'
            }}
          >
            {sub ? (
              <>
                <span className="rf-spinner" style={{ width: 16, height: 16 }}></span>
                Envoi...
              </>
            ) : (
              <>
                <i className="bi bi-send" />
                Publier
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}


export default function ServiceDetail() {
  const { id }   = useParams();
  const { user } = useAuth();


  const [service,     setService]    = useState(null);
  const [evaluations, setEvals]      = useState([]);
  const [loading,     setLoading]    = useState(true);
  const [showEval,    setShowEval]   = useState(false);
  const [eligibleId,  setEligibleId] = useState(null);

  const fetchData = () => {
    Promise.all([
      api.get(`/services/${id}/`),
      api.get(`/evaluations/?service=${id}`).catch(() => ({ data:[] })),
      user ? api.get('/reservations/').catch(() => ({ data:[] })) : Promise.resolve({ data:[] })
    ]).then(([sRes, eRes, rRes]) => {
      setService(sRes.data);
      const evals = eRes.data?.results ?? eRes.data ?? [];
      setEvals(Array.isArray(evals) ? evals : []);
      const reservations = Array.isArray(rRes.data) ? rRes.data : (rRes.data?.results ?? []);
      const eligible = reservations.find(r =>
        (r.service?.id === parseInt(id) || r.service === parseInt(id)) &&
        ['confirmee','terminee'].includes(r.statut) && !r.evaluation
      );
      setEligibleId(eligible?.id || null);
    }).catch(console.error).finally(() => setLoading(false));
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(fetchData, [id]);

  if (loading) return (
    <div style={{ minHeight: '80vh', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 16, background: '#f8fafc' }}>
      <div style={{ width: 44, height: 44, borderRadius: '50%', border: '4px solid #e2e8f0', borderTopColor: '#0284c7', animation: 'sd-spin .8s linear infinite' }} />
      <span style={{ fontSize: '0.9rem', color: 'var(--text-muted, #64748b)', fontWeight: 600 }}>Chargement du service...</span>
    </div>
  );

  if (!service) return (
    <div className="container py-5">
      <div className="alert alert-danger" style={{ borderRadius: 16, border: 'none', background: '#fef2f2', color: '#dc2626', padding: '16px 20px', fontWeight: 600 }}>
        <i className="bi bi-exclamation-octagon-fill" style={{ marginRight: 8 }} />
        Service introuvable.
      </div>
    </div>
  );

  const avgNote = evaluations.length ? (evaluations.reduce((a,e) => a+e.note, 0)/evaluations.length).toFixed(1) : null;
  const prix    = parseFloat(service.prix) || 0; // eslint-disable-line no-unused-vars
  const noteDist = [5,4,3,2,1].map(n => ({ 
    n, 
    count: evaluations.filter(e=>e.note===n).length, 
    pct: evaluations.length ? Math.round(evaluations.filter(e=>e.note===n).length/evaluations.length*100) : 0 
  }));

  // Calculer une couleur de gradient abstraite et élégante si le service n'a pas d'image
  const gradients = [
    'linear-gradient(135deg, #0f172a 0%, #0284c7 100%)',
    'linear-gradient(135deg, #0c2340 0%, #4f46e5 100%)',
    'linear-gradient(135deg, #0f172a 0%, #10b981 100%)',
    'linear-gradient(135deg, #1e1b4b 0%, #db2777 100%)',
    'linear-gradient(135deg, #180828 0%, #7c3aed 100%)',
  ];
  const gradIdx = (service.id || 0) % gradients.length;

  return (
    <>
      {showEval && <EvalModal reservationId={eligibleId} onClose={() => setShowEval(false)} onSubmitted={fetchData} />}

      <div className="sd-page-new">
        {/* --- BREADCRUMBS & TITLE HEADER --- */}
        <div className="sd-header-wrap">
          <div className="sd-container">
            <div className="sd-breadcrumbs">
              <Link to="/">Accueil</Link>
              <i className="bi bi-chevron-right" />
              <Link to="/services">Services</Link>
              <i className="bi bi-chevron-right" />
              <span className="sd-active-crumb">{service.nom}</span>
            </div>

            <h1 className="sd-title-main">{service.nom}</h1>

            <div className="sd-meta-row">
              {avgNote ? (
                <div className="sd-meta-item rating">
                  <i className="bi bi-star-fill" />
                  <strong>{avgNote}</strong>
                  <span>({evaluations.length} avis)</span>
                </div>
              ) : (
                <div className="sd-meta-item rating empty">
                  <i className="bi bi-star" />
                  <span>Aucun avis</span>
                </div>
              )}
              <span className="sd-meta-dot">•</span>
              {service.categorie?.nom && (
                <span className="sd-meta-item category">
                  <i className={`bi ${service.categorie.icone || 'bi-tag'}`} />
                  {service.categorie.nom}
                </span>
              )}
              <span className="sd-meta-dot">•</span>
              <span className={`sd-meta-item status ${service.disponibilite ? 'available' : 'unavailable'}`}>
                {service.disponibilite ? '● Disponible' : '○ Indisponible'}
              </span>
            </div>
          </div>
        </div>

        {/* --- PREMIUM SHOWCASE GALLERY --- */}
        <div className="sd-container">
          {(() => {
            const urls = [
              service?.image_url,
              ...(service?.images || []).map(img => img.image_url)
            ].filter(Boolean);

            if (urls.length === 0) {
              return (
                <div className="sd-gallery-fallback-banner" style={{ background: gradients[gradIdx] }}>
                  <i className={`bi ${service.categorie?.icone || 'bi-briefcase'}`} />
                </div>
              );
            }

            if (urls.length === 1) {
              return (
                <div className="sd-gallery-layout single">
                  <div className="sd-gallery-item main">
                    <img src={urls[0]} alt={service.nom} />
                  </div>
                </div>
              );
            }

            return (
              <div className="sd-gallery-layout grid">
                <div className="sd-gallery-item main">
                  <img src={urls[0]} alt={service.nom} />
                </div>
                <div className="sd-gallery-side-grid">
                  {urls.slice(1, 3).map((url, index) => (
                    <div key={index} className="sd-gallery-item thumb">
                      <img src={url} alt={`${service.nom} visuel ${index + 2}`} />
                      {index === 1 && urls.length > 3 && (
                        <div className="sd-gallery-more-overlay">
                          <span>+{urls.length - 3} Photos</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}
        </div>

        {/* --- TWO-COLUMN DETAILS GRID --- */}
        <div className="sd-container">
          <div className="sd-main-layout-grid">
            
            {/* Left Column (Main Info - Stacked Sections) */}
            <div className="sd-main-content-col">
              
              {/* Mobile Inline Booking Card (displays instead of floating bar to avoid covering bottom menu and chatbot) */}
              <div className="sd-mobile-inline-booking-card">
                <div className="sd-widget-price-section">
                  <span className="sd-widget-price-label">Tarif</span>
                  <span className="sd-widget-price-value">Sur devis</span>
                  <span className="sd-widget-price-subtext">Négociation directe avec l'artisan</span>
                </div>

                {user ? (
                  service.disponibilite ? (
                    <Link to={`/reserver/${service.id}`} className="sd-btn-primary-gradient">
                      <i className="bi bi-calendar-check-fill" /> Réserver ce service
                    </Link>
                  ) : (
                    <div className="sd-widget-unavailable-tag">
                      <i className="bi bi-calendar-x-fill" /> Prestataire indisponible
                    </div>
                  )
                ) : (
                  <Link to="/login" className="sd-btn-primary-gradient">
                    <i className="bi bi-box-arrow-in-right" /> Se connecter
                  </Link>
                )}

                {user?.type_compte === 'client' && eligibleId && (
                  <button onClick={() => setShowEval(true)} className="sd-btn-outline-primary" style={{ marginTop: 12, width: '100%' }}>
                    <i className="bi bi-star-fill" /> Laisser un avis
                  </button>
                )}

                <div className="sd-secure-pay-badge">
                  <i className="bi bi-shield-fill-check" />
                  <span>Paiements sécurisés via PayGate</span>
                </div>
              </div>

              {/* 1. Description Section */}
              <div className="sd-tab-content-panel" style={{ marginBottom: 20 }}>
                <div className="sd-description-section">
                  <h3>Description du service</h3>
                  <p className="sd-description-text">{service.description || 'Aucune description disponible pour ce service.'}</p>
                </div>

                <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-dark, #0c2340)', margin: '32px 0 16px' }}>Détails clés</h3>
                <div className="sd-features-grid">
                  {[
                    { icon: 'clock',         title: 'Durée moyenne', value: '1h à 3h',              color: '#0284c7', bg: 'rgba(2, 132, 199, 0.05)' },
                    { icon: 'geo-alt',        title: 'Zone d\'action', value: 'Tout le Togo',        color: '#10b981', bg: 'rgba(16, 185, 129, 0.05)' },
                    { icon: 'shield-check',   title: 'Garantie Pro',  value: 'Satisfaction assurée', color: '#8b5cf6', bg: 'rgba(139, 92, 246, 0.05)' },
                    { icon: 'bell',           title: 'Temps de réponse', value: 'Sous 24h',          color: '#ea580c', bg: 'rgba(234, 88, 12, 0.05)' },
                  ].map(feat => (
                    <div key={feat.title} className="sd-feature-card">
                      <div className="sd-feature-icon-box" style={{ background: feat.bg }}>
                        <i className={`bi bi-${feat.icon}`} style={{ color: feat.color }} />
                      </div>
                      <div>
                        <span className="sd-feature-title">{feat.title}</span>
                        <span className="sd-feature-value">{feat.value}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 2. Prestataire Section */}
              <div className="sd-tab-content-panel" style={{ marginBottom: 20 }}>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-dark, #0c2340)', margin: '0 0 16px' }}>À propos du prestataire</h3>
                <div className="sd-provider-profile-card">
                  <div className="sd-prov-avatar-large">
                    {service.prestataire?.photo_url ? (
                      <img src={service.prestataire?.photo_url} alt="" />
                    ) : (
                      (service.prestataire?.user?.first_name?.[0] || service.prestataire?.user?.username?.[0] || 'P').toUpperCase()
                    )}
                  </div>
                  
                  <div className="sd-prov-details-main">
                    <div className="sd-prov-name-row">
                      <h2>{`${service.prestataire?.user?.first_name || ''} ${service.prestataire?.user?.last_name || ''}`.trim() || service.prestataire?.user?.username}</h2>
                      {service.prestataire?.type_abonnement === 'pro' && (
                        <span className="sd-badge-pro"><i className="bi bi-patch-check-fill" /> PRO</span>
                      )}
                      {service.prestataire?.type_abonnement === 'prestige' && (
                        <span className="sd-badge-prestige"><i className="bi bi-gem" /> PRESTIGE</span>
                      )}
                    </div>

                    {service.prestataire?.specialite && (
                      <div className="sd-prov-specialty">{service.prestataire?.specialite}</div>
                    )}

                    {service.prestataire?.badges && service.prestataire?.badges.length > 0 && (
                      <div className="sd-prov-badges-container">
                        {service.prestataire?.badges.map(b => b && (
                          <span key={b.id} title={b.label} className="sd-prov-badge-item" style={{ background: b.bg, borderColor: b.border, color: b.color }}>
                            <i className={`bi ${b.icon}`} /> {b.label}
                          </span>
                        ))}
                      </div>
                    )}

                    {service.prestataire?.bio && (
                      <p className="sd-prov-bio-text">{service.prestataire?.bio}</p>
                    )}

                    <div className="sd-prov-contact-actions">
                      {service.prestataire?.id && (
                        <Link to={`/prestataire/${service.prestataire?.id}`} className="sd-btn-secondary">
                          <i className="bi bi-person-badge" /> Profil complet
                        </Link>
                      )}
                      {service.prestataire?.telephone && (
                        <a href={`tel:${service.prestataire?.telephone}`} className="sd-btn-secondary phone">
                          <i className="bi bi-telephone-fill" /> Téléphone
                        </a>
                      )}
                      {service.prestataire?.telephone && (
                        <a 
                          href={`https://wa.me/228${service.prestataire?.telephone}?text=${encodeURIComponent(`Bonjour, je vous contacte depuis Service Market pour votre service : ${service.nom}`)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="sd-btn-secondary whatsapp"
                        >
                          <i className="bi bi-whatsapp" /> WhatsApp
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. Evaluations Section */}
              <div className="sd-tab-content-panel">
                <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-dark, #0c2340)', margin: '0 0 16px' }}>Avis et évaluations</h3>
                {evaluations.length > 0 && (
                  <div className="sd-reviews-summary-card" style={{ marginBottom: 24 }}>
                    <div className="sd-rev-summary-score">
                      <div className="sd-score-big">{avgNote}</div>
                      <div className="sd-stars-wrapper">
                        <StarRating value={Math.round(parseFloat(avgNote))} readOnly size="1rem" />
                      </div>
                      <div className="sd-reviews-count-label">{evaluations.length} avis</div>
                    </div>

                    <div className="sd-score-bars-container">
                      {noteDist.map(d => (
                        <div key={d.n} className="sd-score-bar-row">
                          <span className="sd-bar-number">{d.n}</span>
                          <i className="bi bi-star-fill" />
                          <div className="sd-bar-track">
                            <div className="sd-bar-fill" style={{ width: `${d.pct}%` }} />
                          </div>
                          <span className="sd-bar-count">{d.count}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="sd-reviews-header-row">
                  <h3>{evaluations.length === 0 ? 'Aucun avis rédigé' : 'Avis clients'}</h3>
                  {user?.type_compte === 'client' && eligibleId && (
                    <button onClick={() => setShowEval(true)} className="sd-write-review-btn">
                      <i className="bi bi-pencil" /> Écrire un avis
                    </button>
                  )}
                </div>

                {evaluations.length === 0 ? (
                  <div className="sd-reviews-empty-state">
                    <i className="bi bi-chat-square-quote" />
                    <p>Il n'y a pas encore d'évaluations pour ce service. Réservez-le pour laisser le premier avis !</p>
                  </div>
                ) : (
                  <div className="sd-reviews-list-container">
                    {evaluations.map((ev, idx) => (
                      <div key={idx} className="sd-premium-review-card">
                        <div className="sd-rev-card-header">
                          <div className="sd-rev-avatar-box">
                            {typeof ev.client === 'string' ? ev.client[0].toUpperCase() : (ev.client?.user?.first_name?.[0]?.toUpperCase() || ev.client?.user?.username?.[0]?.toUpperCase() || '?')}
                          </div>
                          <div className="sd-rev-meta-info">
                            <span className="sd-rev-user-name">
                              {typeof ev.client === 'string' ? ev.client : (ev.client?.user?.first_name 
                                ? `${ev.client.user.first_name} ${ev.client.user.last_name || ''}`.trim() 
                                : ev.client?.user?.username || 'Client')}
                            </span>
                            <span className="sd-rev-date-text">
                              {new Date(ev.date_eval || ev.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}
                            </span>
                          </div>
                          <div className="sd-rev-score-badge">
                            <i className="bi bi-star-fill" />
                            <span>{ev.note}/5</span>
                          </div>
                        </div>
                        {ev.commentaire && <p className="sd-rev-comment-text">{ev.commentaire}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>

            {/* Right Column (Sticky Booking Widgets) */}
            <div className="sd-sidebar-widgets-col">
              <div className="sd-sticky-widget-card">
                <div className="sd-widget-price-section">
                  <span className="sd-widget-price-label">Tarif</span>
                  <span className="sd-widget-price-value">Sur devis</span>
                  <span className="sd-widget-price-subtext">Négociation directe avec l'artisan</span>
                </div>

                {user ? (
                  service.disponibilite ? (
                    <Link to={`/reserver/${service.id}`} className="sd-btn-primary-gradient">
                      <i className="bi bi-calendar-check-fill" /> Réserver ce service
                    </Link>
                  ) : (
                    <div className="sd-widget-unavailable-tag">
                      <i className="bi bi-calendar-x-fill" /> Prestataire indisponible
                    </div>
                  )
                ) : (
                  <Link to="/login" className="sd-btn-primary-gradient">
                    <i className="bi bi-box-arrow-in-right" /> Se connecter
                  </Link>
                )}

                {user?.type_compte === 'client' && eligibleId && (
                  <button onClick={() => setShowEval(true)} className="sd-btn-outline-primary" style={{ marginTop: 12 }}>
                    <i className="bi bi-star-fill" /> Laisser un avis
                  </button>
                )}

                <div className="sd-secure-pay-badge">
                  <i className="bi bi-shield-fill-check" />
                  <span>Paiements sécurisés via PayGate</span>
                </div>
              </div>

              {/* Direct Communication Widget */}
              {service.prestataire?.telephone && (
                <div className="sd-sidebar-widget-card contact">
                  <h4>Contacter l'artisan</h4>
                  <p>Obtenez une réponse rapide en envoyant un message ou en appelant directement.</p>
                  
                  <div className="sd-contact-action-list">
                    <a href={`tel:${service.prestataire?.telephone}`} className="sd-widget-contact-btn phone">
                      <i className="bi bi-telephone-fill" /> Appeler le prestataire
                    </a>
                    <a 
                      href={`https://wa.me/228${service.prestataire?.telephone}?text=${encodeURIComponent(`Bonjour, je viens de voir votre service "${service.nom}" sur Service Market...`)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="sd-widget-contact-btn whatsapp"
                    >
                      <i className="bi bi-whatsapp" /> WhatsApp
                    </a>
                  </div>
                </div>
              )}

              {/* Quality Commitments Widget */}
              <div className="sd-sidebar-widget-card commitments">
                <h4>Nos engagements</h4>
                <div className="sd-commitment-list">
                  {[
                    { icon: 'shield-fill-check',    color: '#10b981', text: 'Transactions sécurisées sous séquestre' },
                    { icon: 'chat-left-text-fill',  color: '#0284c7', text: 'Assistance client disponible 7j/7' },
                    { icon: 'patch-check-fill',     color: '#8b5cf6', text: 'Prestataires togolais certifiés' },
                    { icon: 'arrow-counterclockwise', color: '#ea580c', text: 'Litige et remboursement garantis' },
                  ].map((item, idx) => (
                    <div key={idx} className="sd-commitment-item">
                      <i className={`bi bi-${item.icon}`} style={{ color: item.color }} />
                      <span>{item.text}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

          </div>
        </div>

      </div>
    </>
  );
}