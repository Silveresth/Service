import '../../styles/servicedetail.css';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import useServiceDetail from '../../hooks/useServiceDetail';
import StarRating from '../../components/StarRating';
import EvalModal from '../../components/EvalModal';
import { formatWhatsAppUrl, formatDateLocale } from '../../utils/formatters';

export default function ServiceDetail() {
  const { id } = useParams();
  const { user } = useAuth();

  const {
    service,
    evaluations,
    loading,
    showEval,
    setShowEval,
    eligibleId,
    avgNote,
    noteDist,
    gradients,
    gradIdx,
    fetchData,
  } = useServiceDetail(id, user);

  if (loading) {
    return (
      <div className="sd-loading-container" style={{ minHeight: '80vh', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 16, background: 'var(--bg-tertiary)' }}>
        <div style={{ width: 44, height: 44, borderRadius: '50%', border: '4px solid var(--border-light)', borderTopColor: 'var(--primary-color)', animation: 'sd-spin .8s linear infinite' }} />
        <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)', fontWeight: 600 }}>Chargement du service...</span>
      </div>
    );
  }

  if (!service) {
    return (
      <div className="container py-5">
        <div className="alert alert-danger" style={{ borderRadius: 16, border: 'none', background: '#fef2f2', color: '#dc2626', padding: '16px 20px', fontWeight: 600 }}>
          <i className="bi bi-exclamation-octagon-fill" style={{ marginRight: 8 }} />
          Service introuvable.
        </div>
      </div>
    );
  }

  return (
    <>
      {showEval && (
        <EvalModal
          reservationId={eligibleId}
          onClose={() => setShowEval(false)}
          onSubmitted={fetchData}
        />
      )}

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
              
              {/* Mobile Inline Booking Card */}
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

                <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-dark)', margin: '32px 0 16px' }}>Détails clés</h3>
                <div className="sd-features-grid">
                  {[
                    { icon: 'clock', className: 'sd-feature-icon-box--duration', title: 'Durée moyenne', value: '1h à 3h' },
                    { icon: 'geo-alt', className: 'sd-feature-icon-box--zone', title: "Zone d'action", value: 'Tout le Togo' },
                    { icon: 'shield-check', className: 'sd-feature-icon-box--warranty', title: 'Garantie Pro', value: 'Satisfaction assurée' },
                    { icon: 'bell', className: 'sd-feature-icon-box--response', title: 'Temps de réponse', value: 'Sous 24h' },
                  ].map(feat => (
                    <div key={feat.title} className="sd-feature-card">
                      <div className={`sd-feature-icon-box ${feat.className}`}>
                        <i className={`bi bi-${feat.icon}`} />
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
                <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-dark)', margin: '0 0 16px' }}>À propos du prestataire</h3>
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
                          href={formatWhatsAppUrl(
                            service.prestataire.telephone,
                            `Bonjour, je vous contacte depuis Service Market pour votre service : ${service.nom}`
                          )}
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
                <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-dark)', margin: '0 0 16px' }}>Avis et évaluations</h3>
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
                            {typeof ev.client === 'string' 
                              ? ev.client[0].toUpperCase() 
                              : (ev.client?.user?.first_name?.[0]?.toUpperCase() || ev.client?.user?.username?.[0]?.toUpperCase() || '?')}
                          </div>
                          <div className="sd-rev-meta-info">
                            <span className="sd-rev-user-name">
                              {typeof ev.client === 'string' 
                                ? ev.client 
                                : (ev.client?.user?.first_name 
                                  ? `${ev.client.user.first_name} ${ev.client.user.last_name || ''}`.trim() 
                                  : ev.client?.user?.username || 'Client')}
                            </span>
                            <span className="sd-rev-date-text">
                              {formatDateLocale(ev.date_eval || ev.created_at)}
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
                      href={formatWhatsAppUrl(
                        service.prestataire.telephone,
                        `Bonjour, je viens de voir votre service "${service.nom}" sur Service Market...`
                      )}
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
                    { icon: 'shield-fill-check', className: 'sd-commitment-item-icon--escrow', text: 'Transactions sécurisées sous séquestre' },
                    { icon: 'chat-left-text-fill', className: 'sd-commitment-item-icon--support', text: 'Assistance client disponible 7j/7' },
                    { icon: 'patch-check-fill', className: 'sd-commitment-item-icon--certified', text: 'Prestataires togolais certifiés' },
                    { icon: 'arrow-counterclockwise', className: 'sd-commitment-item-icon--dispute', text: 'Litige et remboursement garantis' },
                  ].map((item, idx) => (
                    <div key={idx} className="sd-commitment-item">
                      <i className={`bi bi-${item.icon} ${item.className}`} />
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