import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { GRADIENTS } from '../pages/public/services.constants';
import { formatFCFA } from '../utils/formatters';

export default function ServiceCard({ svc, idx, isMatch }) {
  const { t } = useTranslation();
  const gradIdx = (svc.id || 0) % GRADIENTS.length;
  const abonneTier = svc.prestataire?.type_abonnement || 'gratuit';
  const isPremium = abonneTier === 'pro' || abonneTier === 'prestige';

  return (
    <div
      className={`sv-card ${abonneTier !== 'gratuit' ? `sv-premium-${abonneTier}` : ''} ${isMatch ? 'sv-matched-highlight' : ''}`}
      style={{ animationDelay: `${Math.min(idx, 8) * 0.045}s` }}
    >
      {isMatch && (
        <div className="sv-match-banner">
          <i className="bi bi-stars" /> {t('ia_recommande', 'IA RECOMMANDÉ')}
        </div>
      )}

      {/* Image */}
      <div className="sv-card-img">
        {svc.image_url ? (
          <img src={svc.image_url} alt={svc.nom} />
        ) : (
          <div
            className="sv-card-img-placeholder"
            style={{ background: GRADIENTS[gradIdx] }}
          >
            <i className={`bi ${svc.categorie?.icone || 'bi-briefcase'}`} />
          </div>
        )}

        {isPremium && (
          <span className={`sv-tier-badge badge-${abonneTier}`}>
            {abonneTier === 'prestige' ? (
              <>
                <i className="bi bi-gem" /> Prestige
              </>
            ) : (
              <>
                <i className="bi bi-patch-check-fill" /> Pro
              </>
            )}
          </span>
        )}
      </div>

      {/* Body */}
      <div className="sv-card-body">
        {/* Provider information */}
        <div className="sv-provider-row">
          <div className="sv-provider-avatar-container">
            {svc.prestataire?.photo_url ? (
              <img src={svc.prestataire.photo_url} alt="" className="sv-provider-avatar" />
            ) : (
              <div className="sv-provider-avatar-text">
                {(svc.prestataire_nom || svc.prestataire?.user?.first_name || svc.prestataire?.user?.username || 'P')[0].toUpperCase()}
              </div>
            )}
            {svc.disponibilite && (
              <span className="sv-provider-status-dot" title="Disponible" />
            )}
          </div>

          <span className="sv-provider-name-text">
            {svc.prestataire_nom || svc.prestataire?.user?.first_name || svc.prestataire?.user?.username || 'Prestataire'}
          </span>

          {svc.note_avg && (
            <span className="sv-card-rating-badge">
              <i className="bi bi-star-fill" /> {parseFloat(svc.note_avg).toFixed(1)}
            </span>
          )}
        </div>

        {/* Category text above title */}
        <div className="sv-card-category-text">
          {svc.categorie?.nom || 'Général'}
        </div>

        {/* Badges / Reputation */}
        {svc.prestataire?.badges && svc.prestataire.badges.length > 0 && (
          <div className="sv-card-badge-container">
            {svc.prestataire.badges
              .filter(b => b.id !== 'disponible' && b.id !== 'pro' && b.id !== 'prestige')
              .map(b => (
                <span
                  key={b.id}
                  className="sv-card-badge-item"
                  style={{
                    background: b.bg,
                    border: `1px solid ${b.border}`,
                    color: b.color,
                  }}
                >
                  <i className={`bi ${b.icon}`} /> {b.label}
                </span>
              ))}
          </div>
        )}

        <h4 className="sv-card-title">{svc.nom}</h4>
        <p className="sv-card-desc">
          {svc.description || 'Aucune description disponible pour ce service.'}
        </p>

        <div className="sv-card-footer">
          <div>
            <div className="sv-price-lbl">{t('price_label', 'Tarif')}</div>
            <div className="sv-price-val" style={{ fontSize: '0.95rem' }}>
              {formatFCFA(svc.tarif)}
            </div>
          </div>
          <Link to={`/services/${svc.id}`} className="sv-btn-detail">
            {t('reserver', 'Réserver')} <i className="bi bi-arrow-right-short" />
          </Link>
        </div>
      </div>
    </div>
  );
}
