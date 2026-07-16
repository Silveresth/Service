import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { formatFCFA } from '../utils/formatters';

export default function ServicesSidebar({ services, loading }) {
  const { t } = useTranslation();
  if (loading) return null;

  const premiumServices = services.filter(
    (s) => s.prestataire && (s.prestataire.type_abonnement === 'pro' || s.prestataire.type_abonnement === 'prestige')
  );

  return (
    <div className="sv-sidebar-showcase">
      <div className="sv-sidebar-title">
        <i className="bi bi-patch-check-fill" style={{ color: 'var(--primary-color)' }} />
        <span>{t('artisans_a_la_une', 'Artisans à la Une')}</span>
      </div>
      <div className="sv-sidebar-scroll-wrapper">
        <div className="sv-sidebar-track">
          {premiumServices.length === 0 ? (
            <div style={{ color: 'rgba(255,255,255,0.4)', textAlign: 'center', fontSize: '0.8rem', padding: '20px 0' }}>
              {t('aucun_artisan_premium', 'Aucun artisan PRO/Prestige disponible.')}
            </div>
          ) : (
            [...premiumServices, ...premiumServices].map((svc, idx) => {
              const isPres = svc.prestataire?.type_abonnement === 'prestige';
              return (
                <Link key={`${svc.id}-scroll-${idx}`} to={`/services/${svc.id}`} style={{ textDecoration: 'none' }}>
                  <div className="pro-sidebar-card">
                    <div className="pro-sidebar-img-container">
                      <img src={svc.image_url || '/SM.jpg'} alt={svc.nom} className="pro-sidebar-img" />
                      <span className={`pro-sidebar-badge ${isPres ? 'pro-sidebar-badge-prestige' : 'pro-sidebar-badge-pro'}`}>
                        {svc.prestataire?.type_abonnement}
                      </span>
                    </div>
                    <div>
                      <div className="pro-sidebar-title-text">{svc.nom}</div>
                      <div className="pro-sidebar-author">
                        Par {svc.prestataire_nom || svc.prestataire?.user?.username}
                      </div>
                      <div className="pro-sidebar-price-row">
                        <span className="pro-sidebar-price">
                          {formatFCFA(svc.tarif)}
                        </span>
                        {svc.note_avg && (
                          <span className="pro-sidebar-rating">
                            ★ {parseFloat(svc.note_avg).toFixed(1)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
