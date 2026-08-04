import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import MobileHeader from '../components/MobileHeader';
import MobileBottomNav from '../components/MobileBottomNav';
import api from '../api/axios';

export default function EvaluerMobile() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const reservationId = searchParams.get('id') || searchParams.get('reservation');

  const [reservation, setReservation] = useState(null);
  const [loadingRes, setLoadingRes] = useState(true);
  const [resError, setResError] = useState('');

  const [rating, setRating] = useState(5);
  const [hoveredStar, setHoveredStar] = useState(null);
  const [commentaire, setCommentaire] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [success, setSuccess] = useState(false);
  const [pointsGagnes, setPointsGagnes] = useState(null);

  /* ── Charger la réservation ─────────────────────────── */
  useEffect(() => {
    if (!reservationId) {
      setResError('Aucune réservation sélectionnée.');
      setLoadingRes(false);
      return;
    }
    api.get(`/reservations/${reservationId}/`)
      .then(res => setReservation(res.data))
      .catch(() => setResError('Impossible de charger la réservation.'))
      .finally(() => setLoadingRes(false));
  }, [reservationId]);

  /* ── Soumission de l'évaluation ─────────────────────── */
  const handleSubmit = async () => {
    setSubmitError('');
    setSubmitting(true);
    try {
      const res = await api.post(`/reservations/${reservationId}/evaluer/`, {
        note: rating,
        commentaire: commentaire.trim()
      });
      setPointsGagnes(res.data?.points_gagnes ?? null);
      setSuccess(true);
    } catch (err) {
      const msg = err.response?.data?.error || 'Erreur lors de la soumission.';
      setSubmitError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const displayStar = hoveredStar !== null ? hoveredStar : rating;

  /* ── Écran succès ───────────────────────────────────── */
  if (success) {
    return (
      <>
        <MobileHeader title="Évaluation envoyée" showBack={false} />
        <main className="mb-page" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '70vh', textAlign: 'center' }}>
          <div style={{
            width: 88, height: 88, borderRadius: 28,
            background: 'linear-gradient(135deg, rgba(16,185,129,0.15), rgba(245,158,11,0.15))',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '2.8rem', marginBottom: 20, boxShadow: '0 12px 30px rgba(16,185,129,0.2)'
          }}>
            🌟
          </div>
          <h2 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.5rem', fontWeight: 800, color: 'var(--mb-text-main)', margin: '0 0 10px' }}>
            Merci pour votre avis !
          </h2>
          <p style={{ color: 'var(--mb-text-muted)', fontSize: '0.9rem', lineHeight: 1.5, marginBottom: 20, maxWidth: 280 }}>
            Votre évaluation {rating}/5 aide la communauté Service Market Togo à trouver les meilleurs artisans.
          </p>
          {pointsGagnes !== null && (
            <div style={{
              background: 'rgba(99,102,241,0.12)',
              border: '1px solid rgba(99,102,241,0.25)',
              borderRadius: 14, padding: '12px 20px',
              color: '#818cf8', fontWeight: 700, fontSize: '0.9rem', marginBottom: 24
            }}>
              🎁 +{pointsGagnes} points fidélité gagnés !
            </div>
          )}
          <button
            className="mb-btn mb-btn-primary mb-btn-pill"
            onClick={() => navigate('/reservations')}
          >
            <i className="bi bi-arrow-left" /> Mes réservations
          </button>
        </main>
        <MobileBottomNav />
      </>
    );
  }

  /* ── Chargement / Erreur réservation ────────────────── */
  if (loadingRes) {
    return (
      <>
        <MobileHeader title="Évaluer la prestation" showBack={true} />
        <main className="mb-page" style={{ textAlign: 'center', paddingTop: 60 }}>
          <div className="mb-spinner" />
          <p style={{ color: 'var(--mb-text-sub)', marginTop: 16 }}>Chargement de la réservation...</p>
        </main>
        <MobileBottomNav />
      </>
    );
  }

  if (resError || !reservation) {
    return (
      <>
        <MobileHeader title="Évaluer la prestation" showBack={true} />
        <main className="mb-page" style={{ textAlign: 'center', paddingTop: 60 }}>
          <div style={{ fontSize: '3rem', marginBottom: 16 }}>⚠️</div>
          <p style={{ color: '#fca5a5', marginBottom: 20 }}>{resError || 'Réservation introuvable.'}</p>
          <button className="mb-btn mb-btn-secondary" onClick={() => navigate('/reservations')}>
            <i className="bi bi-arrow-left" /> Retour
          </button>
        </main>
        <MobileBottomNav />
      </>
    );
  }

  /* ── Déjà évaluée ───────────────────────────────────── */
  if (reservation.evaluation) {
    return (
      <>
        <MobileHeader title="Évaluation" showBack={true} />
        <main className="mb-page" style={{ textAlign: 'center', paddingTop: 60 }}>
          <div style={{ fontSize: '3rem', marginBottom: 16 }}>✅</div>
          <h3 style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--mb-text-main)', marginBottom: 8 }}>Déjà évaluée</h3>
          <p style={{ color: 'var(--mb-text-muted)', marginBottom: 24 }}>Vous avez déjà soumis un avis pour cette réservation.</p>
          <button className="mb-btn mb-btn-secondary" onClick={() => navigate('/reservations')}>
            <i className="bi bi-arrow-left" /> Mes réservations
          </button>
        </main>
        <MobileBottomNav />
      </>
    );
  }

  /* ── Statut non évaluable ───────────────────────────── */
  const isEvaluable = ['confirmee', 'terminee'].includes(reservation.statut);
  if (!isEvaluable) {
    return (
      <>
        <MobileHeader title="Évaluation impossible" showBack={true} />
        <main className="mb-page" style={{ textAlign: 'center', paddingTop: 60 }}>
          <div style={{ fontSize: '3rem', marginBottom: 16 }}>🔒</div>
          <h3 style={{ fontFamily: 'Outfit, sans-serif', color: 'var(--mb-text-main)', marginBottom: 8 }}>Non disponible</h3>
          <p style={{ color: 'var(--mb-text-muted)', marginBottom: 24 }}>
            L'évaluation n'est disponible que pour les réservations confirmées ou terminées.
          </p>
          <button className="mb-btn mb-btn-secondary" onClick={() => navigate('/reservations')}>
            <i className="bi bi-arrow-left" /> Retour
          </button>
        </main>
        <MobileBottomNav />
      </>
    );
  }

  const STAR_LABELS = { 1: 'Très décevant', 2: 'Décevant', 3: 'Correct', 4: 'Bien', 5: 'Excellent !' };

  /* ── Formulaire principal ───────────────────────────── */
  return (
    <>
      <MobileHeader title="Évaluer la prestation" showBack={true} />

      <main className="mb-page" style={{ paddingBottom: 90 }}>

        {/* Service info card */}
        <div className="mb-card" style={{ background: 'var(--mb-card)', padding: '16px 18px', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{
            width: 52, height: 52, borderRadius: 16,
            background: 'linear-gradient(135deg, rgba(245,158,11,0.2), rgba(251,191,36,0.1))',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '1.5rem', flexShrink: 0
          }}>
            🛠️
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: '1rem', color: 'var(--mb-text-main)', marginBottom: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {reservation.service_nom || reservation.service?.titre || 'Service'}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--mb-text-sub)' }}>
              Réservation #{reservation.id} ·{' '}
              {reservation.prestataire_nom || reservation.prestataire?.user?.first_name || 'Prestataire'}
            </div>
          </div>
        </div>

        {/* Rating card */}
        <div className="mb-card" style={{ background: 'var(--mb-card)', padding: 24, textAlign: 'center', marginBottom: 16 }}>
          <h2 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.25rem', fontWeight: 800, color: 'var(--mb-text-main)', margin: '0 0 6px' }}>
            Quelle est votre note ?
          </h2>
          <p style={{ color: 'var(--mb-text-muted)', fontSize: '0.85rem', margin: '0 0 24px' }}>
            Évaluez la qualité de la prestation
          </p>

          {/* Stars */}
          <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginBottom: 10 }}>
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                onMouseEnter={() => setHoveredStar(star)}
                onMouseLeave={() => setHoveredStar(null)}
                onTouchStart={() => setHoveredStar(star)}
                onTouchEnd={() => { setRating(star); setHoveredStar(null); }}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer', padding: 4,
                  fontSize: '2.4rem',
                  color: star <= displayStar ? '#f59e0b' : '#1e293b',
                  transform: star <= displayStar ? 'scale(1.15)' : 'scale(1)',
                  transition: 'color 0.15s, transform 0.15s',
                  filter: star <= displayStar ? 'drop-shadow(0 0 6px rgba(245,158,11,0.5))' : 'none'
                }}
              >
                ★
              </button>
            ))}
          </div>

          <div style={{
            fontFamily: 'Outfit, sans-serif', fontWeight: 700, fontSize: '1rem',
            color: displayStar >= 4 ? '#10b981' : displayStar === 3 ? '#f59e0b' : '#ef4444',
            marginBottom: 24, minHeight: 24, transition: 'color 0.2s'
          }}>
            {STAR_LABELS[displayStar]}
          </div>

          {/* Comment */}
          <div style={{ textAlign: 'left', marginBottom: 20 }}>
            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--mb-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
              Votre commentaire <span style={{ fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}>(optionnel)</span>
            </label>
            <textarea
              rows={4}
              placeholder="Ponctualité, qualité du travail, courtoisie, rapport qualité-prix..."
              value={commentaire}
              onChange={(e) => setCommentaire(e.target.value)}
              style={{
                width: '100%', padding: '14px',
                background: 'var(--mb-bg)',
                border: '1.5px solid var(--mb-input-border)',
                borderRadius: 14, color: 'var(--mb-text-main)',
                fontSize: '0.9rem', outline: 'none', resize: 'none',
                transition: 'border-color 0.2s', lineHeight: 1.5,
                boxSizing: 'border-box'
              }}
              onFocus={e => e.target.style.borderColor = 'rgba(2,132,199,0.4)'}
              onBlur={e => e.target.style.borderColor = '#1e293b'}
            />
            <div style={{ fontSize: '0.75rem', color: '#475569', textAlign: 'right', marginTop: 4 }}>
              {commentaire.length}/500
            </div>
          </div>

          {submitError && (
            <div style={{
              background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)',
              borderRadius: 12, padding: '12px 14px', color: '#fca5a5',
              fontSize: '0.85rem', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8
            }}>
              <i className="bi bi-exclamation-circle-fill" style={{ color: '#ef4444' }} />
              {submitError}
            </div>
          )}

          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="mb-btn mb-btn-primary mb-btn-pill"
            style={{ width: '100%', background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)', boxShadow: '0 10px 25px rgba(245,158,11,0.25)' }}
          >
            {submitting
              ? <><span className="login-spinner" style={{ marginRight: 8 }} /> Envoi en cours...</>
              : <><i className="bi bi-send-fill" /> Soumettre mon avis ({rating}/5)</>
            }
          </button>
        </div>

        {/* Info fidélité */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10,
          background: 'rgba(99,102,241,0.06)', border: '1px solid rgba(99,102,241,0.15)',
          borderRadius: 14, padding: '12px 16px'
        }}>
          <span style={{ fontSize: '1.3rem' }}>🎁</span>
          <p style={{ color: 'var(--mb-text-muted)', fontSize: '0.8rem', margin: 0, lineHeight: 1.4 }}>
            Chaque évaluation soumise vous rapporte des <strong style={{ color: '#818cf8' }}>points fidélité</strong> utilisables pour des avantages exclusifs.
          </p>
        </div>

      </main>

      <MobileBottomNav />
    </>
  );
}

