import { Link } from 'react-router-dom';

/**
 * Hero section for the landing page.
 *
 * @param {object} props
 * @param {Function} props.t - translation helper
 */
export default function HeroSection({ t }) {
  return (
    <section className="hero-section hero-section-wrap">
      {/* Luminescent background circles */}
      <div className="hero-circle-1" />
      <div className="hero-circle-2" />

      <div className="container hero-container-inner">
        <div className="hero-flex-row">
          
          {/* Left Column (Text) */}
          <div className="hero-col-left col-lg-6-custom">
            {/* Animated Badge */}
            <div className="hero-badge-container">
              <span className="hero-badge-dot" />
              <span className="hero-badge-text">
                {t('hero_badge', 'Plateforme certifiée de services au Togo')}
              </span>
            </div>

            <h1 className="hero-title-main">
              {t('hero_title_1', 'Trouvez le meilleur ')}
              <span>{t('hero_title_2', 'prestataire')}</span>
              {t('hero_title_3', ' pour vos besoins quotidiens.')}
            </h1>
            
            <p className="hero-desc-text">
              {t('hero_desc', 'Ménage, plomberie, électricité, jardinage et bien plus encore. Commandes fiables, tarifs transparents et prestataires locaux vérifiés.')}
            </p>

            <div className="hero-buttons-group">
              <Link to="/services" className="btn-primary-custom hero-btn-primary">
                <i className="bi bi-search" style={{ marginRight: 6 }}></i> {t('hero_btn_services', 'Voir les services')}
              </Link>
              <Link to="/ateliers" className="btn-outline-primary-custom hero-btn-outline">
                <i className="bi bi-map" style={{ marginRight: 6 }}></i> {t('hero_btn_map', 'Explorer la carte')}
              </Link>
            </div>

            {/* Key stats */}
            <div className="hero-stats-row">
              {[
                ['500+', t('stat_artisans', 'Artisans Vérifiés')],
                ['2k+', t('stat_prestations', 'Prestations Réalisées')],
                ['98.4%', t('stat_clients', 'Clients Satisfaits')]
              ].map(([n, l]) => (
                <div key={l}>
                  <div className="hero-stat-item-val">{n}</div>
                  <div className="hero-stat-item-lbl">{l}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column (Hero Visual) */}
          <div className="hero-col-right col-lg-6-custom hero-right-visual">
            <div className="hero-visual-container">
              {/* Main image frame */}
              <div className="hero-image-frame">
                <img src="/hero_marketplace.jpg" alt="Prestataires Togo" />
              </div>

              {/* Floating Badge 1 (Rating) */}
              <div className="hero-badge-floating-1">
                <div className="hero-badge-floating-1-icon">⭐</div>
                <div>
                  <div className="hero-badge-floating-1-text-1">4.9/5 {t('badge_rating', 'Général')}</div>
                  <div className="hero-badge-floating-1-text-2">{t('badge_rating_sub', 'Plus de 800 avis')}</div>
                </div>
              </div>

              {/* Floating Badge 2 (Security) */}
              <div className="hero-badge-floating-2">
                <div className="hero-badge-floating-2-icon">
                  <i className="bi bi-shield-check" />
                </div>
                <div>
                  <div className="hero-badge-floating-2-text-1">{t('badge_profiles', 'Profils Vérifiés')}</div>
                  <div className="hero-badge-floating-2-text-2">{t('badge_profiles_sub', 'Identités 100% sûres')}</div>
                </div>
              </div>

            </div>
          </div>

        </div>
      </div>
    </section>
  );
}
