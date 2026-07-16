import React from 'react';
import { Link } from 'react-router-dom';
import { RANK_CFG } from '../pages/public/services.constants';

export default function SmartMatchModal({ showModal, setShowModal, matches, parsedFilters }) {
  if (!showModal) return null;

  return (
    <div className="sv-modal-backdrop" onClick={() => setShowModal(false)}>
      <div className="sv-modal-box" onClick={e => e.stopPropagation()}>
        {/* Head */}
        <div className="sv-modal-head">
          <div className="sv-modal-head-icon">
            <i className="bi bi-stars" style={{ color: 'white' }} />
          </div>
          <div className="sv-modal-head-title-wrap">
            <h3 className="sv-modal-head-title">
              {matches.length} recommandation{matches.length > 1 ? 's' : ''} IA
            </h3>
            <p className="sv-modal-head-subtitle">
              Classées par pertinence · distance · note
            </p>
          </div>
          <button className="sv-modal-close" onClick={() => setShowModal(false)}>
            <i className="bi bi-x-lg" />
          </button>
        </div>

        {/* Body */}
        <div className="sv-modal-body">
          {parsedFilters && (
            <div className="sv-modal-interpretation-box">
              <div className="sv-modal-interpretation-header">
                <i className="bi bi-stars sv-modal-interpretation-icon" />
                <span>Interprétation IA de votre recherche :</span>
              </div>
              <div className="sv-modal-interpretation-tags">
                {parsedFilters.categories && parsedFilters.categories.length > 0 && (
                  <span className="sv-match-tag sv-match-tag-cat">
                    🔍 {parsedFilters.categories.join(', ')}
                  </span>
                )}
                {parsedFilters.distance_max && (
                  <span className="sv-match-tag sv-match-tag-dist">
                    📍 Rayon: {parsedFilters.distance_max} km
                  </span>
                )}
                {parsedFilters.mieux_note && (
                  <span className="sv-match-tag sv-match-tag-rating">
                    ⭐ Mieux notés
                  </span>
                )}
                {parsedFilters.disponibilite && (
                  <span className="sv-match-tag sv-match-tag-dispo">
                    ⚡ Disponible
                  </span>
                )}
              </div>
            </div>
          )}

          {matches.length === 0 ? (
            <div className="sv-match-empty">
              <i className="bi bi-exclamation-circle sv-match-empty-icon" />
              Aucun prestataire ne correspond à ces critères dans notre base de données.
            </div>
          ) : (
            matches.slice(0, 3).map((match, idx) => {
              const cfg = RANK_CFG[idx] || RANK_CFG[2];
              const score = Math.min(100, Math.max(0, Math.round((match.similarity || 0) * 100)));
              const isTop = idx === 0;
              return (
                <div
                  key={match.service_id}
                  className="sv-match-card"
                  style={{ background: cfg.cardBg, border: `1.5px solid ${cfg.border}` }}
                >
                  <div className="sv-match-body">
                    <div className="sv-match-rank">
                      <span className="sv-match-emoji">{cfg.emoji}</span>
                      <span
                        className="sv-match-score"
                        style={{ color: cfg.scoreColor, background: cfg.scoreBg }}
                      >
                        {score}%
                      </span>
                    </div>
                    <div className="sv-match-info">
                      <div className="sv-match-nom">{match.nom}</div>
                      <div className="sv-match-prest">
                        <i className="bi bi-person" />
                        {match.prestataire}
                        {match.note_moyenne > 0 && (
                          <span className="sv-match-rating-star">
                            ★ {match.note_moyenne.toFixed(1)}
                          </span>
                        )}
                      </div>
                      {/* Match badges */}
                      {match.badges && match.badges.length > 0 && (
                        <div className="sv-match-badges-wrap">
                          {match.badges.filter(b => b.id !== 'disponible').map(b => (
                            <span
                              key={b.id}
                              className="sv-match-badge-item"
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
                    </div>
                  </div>

                  <div className="sv-match-bar-wrap">
                    <div
                      className="sv-match-bar-fill"
                      style={{
                        width: `${score}%`,
                        background: `linear-gradient(90deg, ${cfg.scoreColor}80, ${cfg.scoreColor})`,
                      }}
                    />
                  </div>

                  <div className="sv-match-footer">
                    {match.distance != null && (
                      <span className="sv-match-tag sv-match-tag-success">
                        <i className="bi bi-geo-alt-fill" style={{ fontSize: '0.68rem' }} />
                        {match.distance.toFixed(1)} km
                      </span>
                    )}
                    {match.categorie && (
                      <span className="sv-match-tag sv-match-tag-blue">
                        {match.categorie}
                      </span>
                    )}
                    <Link
                      to={`/services/${match.service_id}`}
                      onClick={() => setShowModal(false)}
                      className={`sv-match-btn ${isTop ? 'sv-match-btn-top' : 'sv-match-btn-normal'}`}
                    >
                      <i className="bi bi-calendar-plus" />
                      Réserver
                    </Link>
                  </div>
                </div>
              );
            })
          )}

          <p className="sv-modal-info-footer">
            <i className="bi bi-info-circle" />
            Algorithme combinant distance et notations clients
          </p>
        </div>
      </div>
    </div>
  );
}
