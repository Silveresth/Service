import { Link } from 'react-router-dom';

/**
 * Showcase of PRO and Prestige certified providers.
 *
 * @param {object} props
 * @param {Array} props.proServices - List of pro services to display
 * @param {Function} props.t - translation helper
 */
export default function ProServicesSlider({ proServices, t }) {
  if (!proServices || proServices.length === 0) return null;

  return (
    <section className="pro-showcase-section">
      <div className="pro-showcase-bg-circle" />
      
      <div className="container">
        <div style={{ display: 'flex', justifyContent: 'center', textAlign: 'center', marginBottom: 28 }}>
          <div>
            <span className="pro-section-title-tag">
              {t('selection_premium', 'Sélection Premium')}
            </span>
            <h2 className="pro-section-title-text">
              {t('selection_premium_title', 'Nos Prestataires Certifiés PRO & Prestige')}
            </h2>
          </div>
        </div>

        <div className="pro-slider-container">
          <div className="pro-slider-track-animated">
            {[...proServices, ...proServices, ...proServices].map((s, idx) => {
              const isPres = s.prestataire?.type_abonnement === 'prestige';
              const color = isPres ? '#fbbf24' : '#22c55e';
              const bgGrad = isPres 
                ? 'linear-gradient(135deg, #fbbf24 0%, #d97706 100%)'
                : 'linear-gradient(135deg, #22c55e 0%, #15803d 100%)';
                
              return (
                <Link 
                  key={`${s.id}-marquee-${idx}`} 
                  to={`/services/${s.id}`} 
                  className="pro-slider-card-wrap"
                >
                  <div className="pro-service-card-inner pro-service-card">
                    <div className="pro-service-card-image-box">
                      {s.image_url ? (
                        <img src={s.image_url} alt={s.nom} />
                      ) : (
                        <i className={`bi ${s.categorie?.icone || 'bi-briefcase'}`} />
                      )}
                      <span className="pro-service-card-badge" style={{ background: bgGrad }}>
                        {isPres ? 'Prestige' : 'Pro'}
                      </span>
                    </div>

                    <div>
                      <h4 className="pro-service-card-title">
                        {s.nom}
                      </h4>
                      <div className="pro-service-card-provider">
                        <i className="bi bi-person-fill" style={{ color }} />
                        <span style={{ color: 'var(--bg-tertiary)' }}>
                          {s.prestataire?.user?.first_name || s.prestataire?.user?.username}
                        </span>
                      </div>
                    </div>

                    <div className="pro-service-card-footer">
                      <div>
                        <div className="pro-service-card-footer-lbl">Tarif</div>
                        <span className="pro-service-card-footer-val">
                          {s.tarif ? `${parseFloat(s.tarif).toLocaleString('fr-FR')} F` : 'Sur devis'}
                        </span>
                      </div>
                      <span className="pro-service-card-footer-btn" style={{ color }}>
                        Réserver <i className="bi bi-arrow-right" />
                      </span>
                    </div>

                  </div>
                </Link>
              );
            })}
          </div>
        </div>

      </div>
    </section>
  );
}
