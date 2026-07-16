import React from 'react';
import { Link } from 'react-router-dom';

/**
 * DashboardInfoCards — section "Espace prestataire" du tableau de bord.
 * Affiche les cartes KYC, Abonnement et Historique des retraits.
 */
export default function DashboardInfoCards({
  stats,
  kycVerif,
  retraitHistory,
  portfolioItems,
  onKycClick,
  onRetraitHistoryClick,
  onPortfolioClick,
}) {
  const kycStatusStyle = {
    verifie:     { bg: '#d1fae5', color: '#15803d' },
    en_cours:    { bg: '#fffbeb', color: '#92400e' },
    rejete:      { bg: '#fef2f2', color: '#991b1b' },
    non_verifie: { bg: 'var(--primary-light)', color: 'var(--primary-dark)' },
  };

  const kycStatus = kycVerif in kycStatusStyle ? kycVerif : 'non_verifie';
  const kycStyle  = kycStatusStyle[kycStatus];

  const kycIconBg = {
    verifie:     '#d1fae5',
    en_cours:    '#fef3c7',
    rejete:      '#fee2e2',
    non_verifie: 'var(--primary-light)',
  }[kycStatus];

  const kycIconName = {
    verifie:     'patch-check-fill',
    en_cours:    'hourglass-split',
    rejete:      'x-octagon-fill',
    non_verifie: 'patch-exclamation-fill',
  }[kycStatus];

  const kycIconColor = {
    verifie:     '#16a34a',
    en_cours:    '#d97706',
    rejete:      '#dc2626',
    non_verifie: 'var(--primary-color)',
  }[kycStatus];

  return (
    <div className="pd-info-section">
      <h2 className="pd-info-section-title">
        <i className="bi bi-grid-3x3-gap-fill" style={{ color: 'var(--primary-color)' }} /> Espace prestataire
      </h2>

      <div className="pd-info-grid">

        {/* Card 1 — Vérification du profil (KYC) */}
        <div className="pd-info-card">
          <div className="pd-info-card-header">
            <div className="pd-info-icon-wrap" style={{ background: kycIconBg }}>
              <i className={`bi bi-${kycIconName}`} style={{ fontSize: '1.2rem', color: kycIconColor }} />
            </div>
            <div>
              <div className="pd-info-card-title">Vérification du profil</div>
              <div className="pd-info-card-sub">Statut KYC actuel</div>
            </div>
          </div>

          <div className="pd-info-badge" style={{ background: kycStyle.bg, color: kycStyle.color }}>
            {kycVerif === 'verifie'     && <><i className="bi bi-check-circle-fill" /> Artisan Vérifié ✓</>}
            {kycVerif === 'en_cours'    && <><i className="bi bi-hourglass-split" /> En examen — 24/48h</>}
            {kycVerif === 'rejete'      && <><i className="bi bi-x-circle-fill" /> Dossier rejeté</>}
            {(!kycVerif || kycVerif === 'non_verifie') && <><i className="bi bi-exclamation-circle-fill" /> Non vérifié</>}
          </div>

          {(kycVerif === 'non_verifie' || kycVerif === 'rejete' || !kycVerif) && (
            <button
              onClick={onKycClick}
              className="pd-info-action-btn"
              style={{ background: kycVerif === 'rejete' ? '#dc2626' : 'var(--primary-color)' }}
            >
              <i className="bi bi-cloud-upload-fill" />
              {kycVerif === 'rejete' ? 'Resoumettre mes documents' : 'Soumettre mes documents'}
            </button>
          )}
        </div>

        {/* Card 2 — Abonnement */}
        <div className="pd-info-card">
          <div className="pd-info-card-header">
            <div className="pd-info-icon-wrap" style={{ background: '#ede9fe' }}>
              <i className="bi bi-gem" style={{ fontSize: '1.2rem', color: '#6366f1' }} />
            </div>
            <div>
              <div className="pd-info-card-title">Abonnement</div>
              <div className="pd-info-card-sub">Votre plan actuel</div>
            </div>
          </div>

          <div
            className="pd-info-badge"
            style={{
              background: stats.type_abonnement === 'prestige' ? '#fef3c7' : stats.type_abonnement === 'pro' ? '#d1fae5' : 'var(--bg-primary)',
              color:      stats.type_abonnement === 'prestige' ? '#92400e' : stats.type_abonnement === 'pro' ? '#065f46' : 'var(--text-muted, #475569)',
            }}
          >
            {stats.type_abonnement === 'prestige' && <><i className="bi bi-gem" /> Plan Prestige 🌟</>}
            {stats.type_abonnement === 'pro'      && <><i className="bi bi-patch-check-fill" /> Plan Pro ✓</>}
            {(!stats.type_abonnement || stats.type_abonnement === 'standard' || stats.type_abonnement === 'gratuit') && (
              <><i className="bi bi-person-fill" /> Plan Standard</>
            )}
          </div>

          <Link
            to="/mon-abonnement"
            className="pd-info-action-btn pd-info-action-link"
            style={{ background: 'linear-gradient(135deg, #7c3aed, var(--primary-color))' }}
          >
            <i className="bi bi-arrow-up-circle-fill" /> Gérer mon abonnement
          </Link>
        </div>

        {/* Card 3 — Historique des retraits */}
        <div className="pd-info-card">
          <div className="pd-info-card-header">
            <div className="pd-info-icon-wrap" style={{ background: '#f0fdf4' }}>
              <i className="bi bi-cash-stack" style={{ fontSize: '1.2rem', color: '#22c55e' }} />
            </div>
            <div>
              <div className="pd-info-card-title">Historique des retraits</div>
              <div className="pd-info-card-sub">
                {retraitHistory.length} retrait{retraitHistory.length !== 1 ? 's' : ''} enregistré{retraitHistory.length !== 1 ? 's' : ''}
              </div>
            </div>
          </div>

          <div className="pd-info-badge" style={{ background: '#f0fdf4', color: '#065f46' }}>
            <i className="bi bi-wallet2" /> Solde : {(stats.solde || 0).toLocaleString()} F
          </div>

          <button
            onClick={onRetraitHistoryClick}
            className="pd-info-action-btn"
            style={{ background: 'var(--text-dark, #0f172a)' }}
          >
            <i className="bi bi-clock-history" /> Voir l'historique
          </button>
        </div>

      </div>
    </div>
  );
}
