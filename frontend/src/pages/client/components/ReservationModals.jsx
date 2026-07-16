import { useState, useRef, useEffect } from 'react';
import api from '../../../api/axios';

/* Hook utilitaire : retourne une ref qui est true tant que le composant est monté */
function useMountedRef() {
  const ref = useRef(true);
  useEffect(() => { ref.current = true; return () => { ref.current = false; }; }, []);
  return ref;
}

/* ─── MODAL PAIEMENT ─── */
export function PayModal({ reservation, onClose, setReservations, showToast }) {
  const isMounted = useMountedRef();
  const [payPhone, setPayPhone] = useState('');
  const [payMethode, setPayMethode] = useState('moov');
  const [paySubmitting, setPaySubmitting] = useState(false);
  const [payError, setPayError] = useState('');

  const handlePay = async () => {
    if (!payPhone) {
      setPayError('Entrez votre numéro.');
      return;
    }
    setPaySubmitting(true);
    setPayError('');
    try {
      const isFrais = reservation.statut === 'en_attente_frais';
      await api.post('/paiement/initier/', {
        reservation_id: reservation.id,
        phone_number: payPhone,
        network: payMethode,
        montant: isFrais ? 500 : reservation.montant
      });
      setReservations(prev =>
        prev.map(r => r.id === reservation.id ? { ...r, statut: isFrais ? 'en_attente' : 'confirmee' } : r)
      );
      showToast(isFrais ? 'Frais de mise en relation payés !' : 'Paiement confirmé ! 🎉');
      onClose();
    } catch (e) {
      if (isMounted.current) setPayError(e.response?.data?.error || 'Erreur de paiement.');
    } finally {
      if (isMounted.current) setPaySubmitting(false);
    }
  };

  const isFrais = reservation.statut === 'en_attente_frais';

  return (
    <div onClick={e => e.target === e.currentTarget && onClose()} className="mr-modal-overlay">
      <div className="mr-modal-box">
        {/* Header */}
        <div className="mr-modal-header">
          <div className="mr-modal-title-container">
            <div className="mr-modal-icon" style={{ background: 'var(--primary-light)' }}>
              <i className="bi bi-credit-card-fill" style={{ color: 'var(--primary-color)', fontSize: '1.2rem' }} />
            </div>
            <div>
              <h4 className="mr-modal-title">
                {isFrais ? 'Frais de mise en relation' : 'Paiement Mobile'}
              </h4>
              <p className="mr-modal-subtitle">
                {isFrais ? 'Frais fixes de service (non remboursables)' : 'Paiement sécurisé PayGate'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="mr-modal-close">✕</button>
        </div>

        {/* Résumé */}
        <div className="mr-modal-summary">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="mr-modal-summary-text">
              {isFrais ? 'Frais de mise en relation' : reservation.service?.nom}
            </span>
            <span className="mr-modal-summary-price">
              {isFrais ? '500' : Number(reservation.montant).toLocaleString()} Fcfa
            </span>
          </div>
        </div>

        {/* Méthode */}
        <div className="mr-modal-field">
          <label className="mr-modal-label">Méthode de paiement</label>
          <div className="mr-modal-grid2">
            {[
              { val: 'moov', label: 'Flooz' },
              { val: 'flooz', label: 'Mix By Yas' }
            ].map(m => (
              <button
                key={m.val}
                type="button"
                onClick={() => setPayMethode(m.val)}
                className="mr-btn"
                style={{
                  padding: '10px',
                  borderRadius: 10,
                  border: `1.5px solid ${payMethode === m.val ? 'var(--primary-color)' : 'var(--border-light)'}`,
                  background: payMethode === m.val ? 'var(--primary-light)' : 'var(--bg-primary, var(--bg-tertiary))',
                  color: payMethode === m.val ? 'var(--primary-color)' : 'var(--text-muted, #475569)',
                  fontWeight: payMethode === m.val ? 700 : 500,
                  fontSize: '0.85rem',
                  cursor: 'pointer'
                }}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Numéro */}
        <div style={{ marginBottom: payError ? 8 : 18 }}>
          <label className="mr-modal-label">Numéro de téléphone</label>
          <div className="mr-modal-input-wrap">
            <span className="mr-modal-input-prefix">+228</span>
            <input
              type="tel"
              placeholder="90 12 34 56"
              value={payPhone}
              onChange={e => setPayPhone(e.target.value)}
              className="mr-modal-input"
            />
          </div>
        </div>

        {payError && (
          <div style={{ color: '#dc2626', fontSize: '.8rem', fontWeight: 600, marginBottom: 14, textAlign: 'center' }}>
            ⚠️ {payError}
          </div>
        )}

        <div className="mr-modal-footer">
          <button
            type="button"
            onClick={handlePay}
            disabled={paySubmitting}
            className="mr-modal-btn-confirm"
          >
            {paySubmitting ? <span className="mr-spinner-ring" /> : <i className="bi bi-check-circle-fill" />}
            {paySubmitting ? ' Traitement…' : ' Confirmer'}
          </button>
          <button onClick={onClose} className="mr-modal-btn-cancel">
            Annuler
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── MODAL FIXATION DE PRIX ─── */
export function PriceModal({ reservation, onClose, setReservations, showToast }) {
  const isMounted = useMountedRef();
  const [finalPriceInput, setFinalPriceInput] = useState(Number(reservation.montant).toString());
  const [priceSubmitting, setPriceSubmitting] = useState(false);
  const [priceError, setPriceError] = useState('');

  const handleFixerPrix = async () => {
    if (!finalPriceInput || Number(finalPriceInput) <= 0) {
      setPriceError('Entrez un montant valide.');
      return;
    }
    setPriceSubmitting(true);
    setPriceError('');
    try {
      await api.post(`/reservations/${reservation.id}/fixer_prix/`, { montant: Number(finalPriceInput) });
      setReservations(prev =>
        prev.map(r =>
          r.id === reservation.id
            ? { ...r, statut: 'en_attente_paiement', montant: Number(finalPriceInput), prix_fixe: true }
            : r
        )
      );
      showToast('Prix fixé et envoyé au client !');
      onClose();
    } catch (e) {
      if (isMounted.current) setPriceError(e.response?.data?.error || 'Erreur lors de la fixation du prix.');
    } finally {
      if (isMounted.current) setPriceSubmitting(false);
    }
  };

  return (
    <div onClick={e => e.target === e.currentTarget && onClose()} className="mr-modal-overlay">
      <div className="mr-modal-box">
        {/* Header */}
        <div className="mr-modal-header">
          <div className="mr-modal-title-container">
            <div className="mr-modal-icon" style={{ background: 'var(--primary-light)' }}>
              <i className="bi bi-tag-fill" style={{ color: 'var(--primary-color)', fontSize: '1.2rem' }} />
            </div>
            <div>
              <h4 className="mr-modal-title">Fixer le Prix Final</h4>
              <p className="mr-modal-subtitle">Définir le prix du travail à effectuer</p>
            </div>
          </div>
          <button onClick={onClose} className="mr-modal-close">✕</button>
        </div>

        {/* Avertissement */}
        <div style={{ background: '#fffbeb', border: '1px solid #fef3c7', borderRadius: 12, padding: '12px 14px', fontSize: '0.82rem', color: '#b45309', marginBottom: 18, lineHeight: 1.5 }}>
          <i className="bi bi-exclamation-triangle-fill me-1" />
          <strong>Attention :</strong> Vous ne pouvez fixer le prix de cette intervention <strong>qu'une seule fois</strong>. Assurez-vous d'avoir bien discuté des détails avec le client dans le chat.
        </div>

        {/* Service concerné */}
        <div className="mr-modal-summary" style={{ background: 'var(--bg-tertiary)', border: '1px solid var(--border-light)', padding: '12px 16px', marginBottom: 18 }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', marginBottom: 2 }}>Service réservé</div>
          <div style={{ fontWeight: 800, color: 'var(--text-dark)', fontSize: '0.92rem' }}>{reservation.service?.nom}</div>
        </div>

        {/* Input */}
        <div style={{ marginBottom: priceError ? 8 : 18 }}>
          <label className="mr-modal-label">Prix final (FCFA)</label>
          <div className="mr-modal-input-wrap">
            <input
              type="number"
              min="1"
              placeholder="Ex: 15000"
              value={finalPriceInput}
              onChange={e => setFinalPriceInput(e.target.value)}
              className="mr-modal-input"
              style={{ fontWeight: 'bold' }}
            />
            <span style={{ padding: '0 12px', color: 'var(--text-muted)', fontSize: '0.85rem', fontWeight: 700, borderLeft: '1px solid var(--border-light)' }}>FCFA</span>
          </div>
        </div>

        {priceError && (
          <div style={{ color: '#dc2626', fontSize: '.8rem', fontWeight: 600, marginBottom: 14, textAlign: 'center' }}>
            ⚠️ {priceError}
          </div>
        )}

        <div className="mr-modal-footer">
          <button
            type="button"
            onClick={handleFixerPrix}
            disabled={priceSubmitting || !finalPriceInput}
            className="mr-modal-btn-confirm"
          >
            {priceSubmitting ? <span className="mr-spinner-ring" /> : <i className="bi bi-check-circle-fill" />}
            {priceSubmitting ? ' Envoi…' : ' Envoyer le prix final'}
          </button>
          <button onClick={onClose} className="mr-modal-btn-cancel">
            Annuler
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── MODAL REPLANIFICATION / PROPOSITION CRÉNEAU ─── */
export function RescheduleModal({ reservation, onClose, setReservations, showToast }) {
  const isMounted = useMountedRef();
  const [newDateTimeInput, setNewDateTimeInput] = useState('');
  const [rescheduleSubmitting, setRescheduleSubmitting] = useState(false);
  const [rescheduleError, setRescheduleError] = useState('');

  const handleProposerCreneau = async () => {
    if (!newDateTimeInput) {
      setRescheduleError('Veuillez entrer une date et heure.');
      return;
    }
    setRescheduleSubmitting(true);
    setRescheduleError('');
    try {
      await api.post(`/reservations/${reservation.id}/proposer_creneau/`, { date_debut: newDateTimeInput });
      setReservations(prev =>
        prev.map(r => r.id === reservation.id ? { ...r, date_debut: newDateTimeInput } : r)
      );
      showToast('Nouveau créneau proposé !');
      onClose();
    } catch (e) {
      if (isMounted.current) setRescheduleError(e.response?.data?.error || 'Erreur lors de la proposition du créneau.');
    } finally {
      if (isMounted.current) setRescheduleSubmitting(false);
    }
  };

  return (
    <div onClick={e => e.target === e.currentTarget && onClose()} className="mr-modal-overlay">
      <div className="mr-modal-box">
        {/* Header */}
        <div className="mr-modal-header">
          <div className="mr-modal-title-container">
            <div className="mr-modal-icon" style={{ background: '#f5f3ff' }}>
              <i className="bi bi-calendar-event" style={{ color: '#7c3aed', fontSize: '1.2rem' }} />
            </div>
            <div>
              <h4 className="mr-modal-title">Proposer un Créneau</h4>
              <p className="mr-modal-subtitle">Replanifier la date et l'heure d'intervention</p>
            </div>
          </div>
          <button onClick={onClose} className="mr-modal-close">✕</button>
        </div>

        {/* Service concerné */}
        <div className="mr-modal-summary" style={{ background: 'var(--bg-tertiary)', border: '1px solid var(--border-light)', padding: '12px 16px', marginBottom: 18 }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', marginBottom: 2 }}>Service réservé</div>
          <div style={{ fontWeight: 800, color: 'var(--text-dark)', fontSize: '0.92rem' }}>{reservation.service?.nom}</div>
        </div>

        {/* Input */}
        <div style={{ marginBottom: rescheduleError ? 8 : 18 }}>
          <label className="mr-modal-label">Nouveau rendez-vous</label>
          <div className="mr-modal-input-wrap">
            <input
              type="datetime-local"
              value={newDateTimeInput}
              onChange={e => setNewDateTimeInput(e.target.value)}
              className="mr-modal-input"
            />
          </div>
        </div>

        {rescheduleError && (
          <div style={{ color: '#dc2626', fontSize: '.8rem', fontWeight: 600, marginBottom: 14, textAlign: 'center' }}>
            ⚠️ {rescheduleError}
          </div>
        )}

        <div className="mr-modal-footer">
          <button
            type="button"
            onClick={handleProposerCreneau}
            disabled={rescheduleSubmitting || !newDateTimeInput}
            className="mr-modal-btn-confirm"
            style={{ background: 'linear-gradient(135deg,#7c3aed,var(--primary-color))' }}
          >
            {rescheduleSubmitting ? <span className="mr-spinner-ring" /> : <i className="bi bi-check-circle-fill" />}
            {rescheduleSubmitting ? ' Envoi…' : ' Envoyer la proposition'}
          </button>
          <button onClick={onClose} className="mr-modal-btn-cancel">
            Annuler
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── MODAL CONFIRMATION (ANNULER OU TERMINER) ─── */
export function ConfirmModal({ confirmInfo, onClose, setReservations, showToast }) {
  const isMounted = useMountedRef();
  const [confirmSubmitting, setConfirmSubmitting] = useState(false);

  const submitConfirmAction = async () => {
    setConfirmSubmitting(true);
    try {
      const id = confirmInfo.id;
      const isAnnuler = confirmInfo.action === 'annuler';
      const nextStatut = isAnnuler ? 'annulee' : 'terminee';
      await api.patch(`/reservations/${id}/`, { statut: nextStatut });
      setReservations(prev =>
        prev.map(r => r.id === id ? { ...r, statut: nextStatut } : r)
      );
      showToast(isAnnuler ? 'Réservation annulée.' : 'Service marqué comme terminé !');
      onClose();
    } catch {
      showToast('Une erreur est survenue.', 'error');
    } finally {
      if (isMounted.current) setConfirmSubmitting(false);
    }
  };

  const isAnnuler = confirmInfo.action === 'annuler';

  return (
    <div onClick={e => e.target === e.currentTarget && onClose()} className="mr-modal-overlay">
      <div className="mr-modal-box" style={{ maxWidth: 400 }}>
        {/* Header */}
        <div className="mr-modal-header">
          <div className="mr-modal-title-container">
            <div className="mr-modal-icon" style={{ background: isAnnuler ? '#fee2e2' : '#d1fae5' }}>
              <i
                className={`bi bi-${isAnnuler ? 'x-circle-fill' : 'flag-fill'}`}
                style={{ color: isAnnuler ? '#dc2626' : '#065f46', fontSize: '1.2rem' }}
              />
            </div>
            <div>
              <h4 className="mr-modal-title">
                {isAnnuler ? 'Annuler la réservation' : 'Marquer comme terminé'}
              </h4>
              <p className="mr-modal-subtitle">
                {isAnnuler ? 'Confirmation de l\'annulation' : 'Fin de la prestation'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="mr-modal-close">✕</button>
        </div>

        {/* Message */}
        <p style={{ color: 'var(--text-dark, #374151)', fontSize: '0.9rem', lineHeight: 1.5, marginBottom: 24, margin: '0 0 24px' }}>
          {isAnnuler
            ? 'Êtes-vous sûr de vouloir annuler cette réservation ? Cette action est irréversible.'
            : 'Êtes-vous sûr de vouloir marquer cette prestation comme terminée ? Cette action débloquera les fonds pour le prestataire et est définitive.'
          }
        </p>

        <div className="mr-modal-footer">
          <button
            type="button"
            onClick={submitConfirmAction}
            disabled={confirmSubmitting}
            className="mr-modal-btn-confirm"
            style={{
              background: isAnnuler ? 'linear-gradient(135deg,#b91c1c,#ef4444)' : 'linear-gradient(135deg,#065f46,#10b981)'
            }}
          >
            {confirmSubmitting ? 'Traitement…' : 'Confirmer'}
          </button>
          <button onClick={onClose} className="mr-modal-btn-cancel">
            Annuler
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── MODAL DÉCLARATION LITIGE ─── */
export function LitigeModal({ reservation, onClose, setReservations, showToast }) {
  const isMounted = useMountedRef();
  const [litigeMotif, setLitigeMotif] = useState('');
  const [litigeDesc, setLitigeDesc] = useState('');
  const [litigeSubmitting, setLitigeSubmitting] = useState(false);

  const handleDeclarerLitige = async () => {
    if (!litigeMotif.trim()) {
      showToast('Le motif est obligatoire.', 'error');
      return;
    }
    setLitigeSubmitting(true);
    try {
      await api.post(`/reservations/${reservation.id}/declarer-litige/`, {
        motif: litigeMotif,
        description: litigeDesc
      });
      setReservations(prev =>
        prev.map(r => r.id === reservation.id ? { ...r, statut: 'en_litige' } : r)
      );
      showToast("Litige déclaré. L'administrateur va prendre en charge votre dossier.", 'success');
      onClose();
    } catch (e) {
      showToast(e.response?.data?.error || 'Erreur lors de la déclaration.', 'error');
    } finally {
      if (isMounted.current) setLitigeSubmitting(false);
    }
  };

  return (
    <div onClick={e => e.target === e.currentTarget && onClose()} className="mr-modal-overlay">
      <div className="mr-modal-box" style={{ maxWidth: 480, border: '2px solid #fde68a' }}>
        {/* Header */}
        <div className="mr-modal-header">
          <h3 className="mr-modal-title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ width: 36, height: 36, borderRadius: 10, background: '#fef3c7', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <i className="bi bi-exclamation-triangle-fill" style={{ color: '#d97706', fontSize: '1.1rem' }} />
            </span>
            Déclarer un litige
          </h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer', color: 'var(--text-muted)' }}>✕</button>
        </div>

        {/* Avertissement */}
        <div style={{ background: '#fef9f0', border: '1px solid #fde68a', borderRadius: 12, padding: 12, marginBottom: 20, fontSize: '0.82rem', color: '#92400e', lineHeight: 1.5 }}>
          <i className="bi bi-info-circle-fill me-2"></i>
          En cas de litige, les fonds sont bloqués jusqu'à résolution par l'administrateur. Soyez précis dans votre description pour accélérer le traitement.
        </div>

        {/* Motif */}
        <div style={{ marginBottom: 14 }}>
          <label style={{ fontWeight: 700, fontSize: '0.82rem', display: 'block', marginBottom: 6 }}>Motif du litige *</label>
          <select
            value={litigeMotif}
            onChange={e => setLitigeMotif(e.target.value)}
            style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1.5px solid var(--border-light)', background: 'var(--bg-primary,#fff)', color: 'var(--text-dark,#0f172a)', fontSize: '0.85rem', outline: 'none' }}
          >
            <option value="">-- Sélectionner le motif --</option>
            <option value="artisan_absent">L'artisan ne s'est pas présenté</option>
            <option value="travail_defectueux">Travail de mauvaise qualité</option>
            <option value="montant_excessif">Montant excessif non convenu</option>
            <option value="service_incomplet">Service complet / non terminé</option>
            <option value="autre">Autre (préciser ci-dessous)</option>
          </select>
        </div>

        {/* Description */}
        <div style={{ marginBottom: 20 }}>
          <label style={{ fontWeight: 700, fontSize: '0.82rem', display: 'block', marginBottom: 6 }}>Description détaillée</label>
          <textarea
            value={litigeDesc}
            onChange={e => setLitigeDesc(e.target.value)}
            placeholder="Décrivez précisément le problème rencontré..."
            rows={4}
            style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1.5px solid var(--border-light)', background: 'var(--bg-primary,#fff)', color: 'var(--text-dark,#0f172a)', fontSize: '0.85rem', outline: 'none', resize: 'vertical', boxSizing: 'border-box' }}
          />
        </div>

        <div className="mr-modal-footer">
          <button onClick={onClose} className="mr-modal-btn-cancel" style={{ flex: 1 }}>
            Annuler
          </button>
          <button
            onClick={handleDeclarerLitige}
            disabled={litigeSubmitting || !litigeMotif}
            className="mr-modal-btn-confirm"
            style={{
              flex: 1,
              background: litigeSubmitting || !litigeMotif ? 'var(--border-light)' : '#d97706',
              cursor: litigeSubmitting || !litigeMotif ? 'not-allowed' : 'pointer'
            }}
          >
            {litigeSubmitting ? <span className="spinner-border spinner-border-sm" /> : <i className="bi bi-send-fill" />}
            {litigeSubmitting ? ' Envoi...' : ' Soumettre'}
          </button>
        </div>
      </div>
    </div>
  );
}
