import { Link } from 'react-router-dom';
import { GRADIENTS } from '../services.constants';

/**
 * Grid of recommended and popular services.
 *
 * @param {object} props
 * @param {Array} props.recommendedServices - List of recommended services to show
 * @param {boolean} props.loading           - loading state indicator
 */
export default function PopularServices({ recommendedServices, loading }) {
  return (
    <section className="home-sec-gray" style={{ padding: 'clamp(60px, 8vw, 90px) 0', background: 'var(--bg-tertiary)' }}>
      <div className="container">
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 44, flexWrap: 'wrap', gap: 16 }}>
          <div>
            <span style={{ color: '#1d4ed8', fontSize: '0.9rem', fontWeight: 700, display: 'block', marginBottom: 8 }}>Recommandations</span>
            <h2 style={{ fontWeight: 800, fontSize: 'clamp(1.75rem, 4vw, 2.25rem)', color: 'var(--text-dark)', margin: 0, fontFamily: "'Plus Jakarta Sans', sans-serif", letterSpacing: '-0.015em', textWrap: 'balance' }}>Services les plus demandés</h2>
          </div>
          <Link to="/services" className="hcta-link home-card-white" style={{ 
            padding: '11px 24px', 
            borderRadius: 14, 
            border: '2px solid var(--primary-color)', 
            color: 'var(--primary-color)', 
            textDecoration: 'none', 
            fontWeight: 700, 
            fontSize: '0.9rem', 
            display: 'flex', 
            alignItems: 'center', 
            gap: 8, 
            background: '#fff',
            boxShadow: '0 4px 12px rgba(2,132,199,0.06)'
          }}>
            Voir tout le catalogue <i className="bi bi-arrow-right" />
          </Link>
        </div>

        {loading ? (
          <div className="home-sv-grid">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="home-card-white" style={{ borderRadius: 22, overflow: 'hidden', background: '#fff' }}>
                <div className="skeleton" style={{ height: 180 }} />
                <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div className="skeleton" style={{ height: 14, width: '45%' }} />
                  <div className="skeleton" style={{ height: 20, width: '80%' }} />
                  <div className="skeleton" style={{ height: 14, width: '90%' }} />
                  <div className="skeleton" style={{ height: 38 }} />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="home-sv-grid">
            {recommendedServices.map((s, i) => {
              const abonneTier = s.prestataire?.type_abonnement || 'gratuit';
              const isPremium = abonneTier === 'pro' || abonneTier === 'prestige';
              const gradIdx = (s.id || 0) % GRADIENTS.length;
              return (
                <div
                  key={s.id}
                  className={`sv-card ${abonneTier !== 'gratuit' ? `sv-premium-${abonneTier}` : ''}`}
                  style={{ animationDelay: `${Math.min(i, 8) * 0.045}s` }}
                >
                  {/* Image */}
                  <div className="sv-card-img">
                    {s.image_url ? (
                      <img src={s.image_url} alt={s.nom} />
                    ) : (
                      <div
                        className="sv-card-img-placeholder"
                        style={{ background: GRADIENTS[gradIdx] }}
                      >
                        <i className={`bi ${s.categorie?.icone || 'bi-briefcase'}`} />
                      </div>
                    )}

                    {isPremium && (
                      <span className={`sv-tier-badge badge-${abonneTier}`}>
                        {abonneTier === 'prestige' ? (
                          <><i className="bi bi-gem" /> Prestige</>
                        ) : (
                          <><i className="bi bi-patch-check-fill" /> Pro</>
                        )}
                      </span>
                    )}
                  </div>

                  {/* Body */}
                  <div className="sv-card-body">
                    {/* Provider information */}
                    <div className="sv-provider-row">
                      <div className="sv-provider-avatar-container">
                        {s.prestataire?.photo_url ? (
                          <img src={s.prestataire.photo_url} alt="" className="sv-provider-avatar" />
                        ) : (
                          <div className="sv-provider-avatar-text">
                            {(s.prestataire_nom || s.prestataire?.user?.first_name || s.prestataire?.user?.username || 'P')[0].toUpperCase()}
                          </div>
                        )}
                        {s.disponibilite && (
                          <span className="sv-provider-status-dot" title="Disponible" />
                        )}
                      </div>

                      <span className="sv-provider-name-text">
                        {s.prestataire_nom || s.prestataire?.user?.first_name || s.prestataire?.user?.username || 'Prestataire'}
                      </span>

                      {s.note_avg && (
                        <span className="sv-card-rating-badge">
                          <i className="bi bi-star-fill" /> {parseFloat(s.note_avg).toFixed(1)}
                        </span>
                      )}
                    </div>

                    {/* Category text above title */}
                    <div className="sv-card-category-text">
                      {s.categorie?.nom || 'Général'}
                    </div>

                    <h4 className="sv-card-title">{s.nom}</h4>
                    <p className="sv-card-desc">
                      {s.description || 'Aucune description disponible pour ce service.'}
                    </p>

                    <div className="sv-card-footer">
                      <div>
                        <div className="sv-price-lbl">Tarif</div>
                        <div className="sv-price-val" style={{ fontSize: '0.95rem' }}>
                          Sur devis
                        </div>
                      </div>
                      <Link to={`/services/${s.id}`} className="sv-btn-detail">
                        Réserver <i className="bi bi-arrow-right-short" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
