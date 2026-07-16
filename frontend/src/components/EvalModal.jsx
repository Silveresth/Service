import { useState } from 'react';
import api from '../api/axios';
import StarRating from './StarRating';

/**
 * Modal to submit service evaluations.
 *
 * @param {object}   props
 * @param {number}   props.reservationId - Reservation being evaluated
 * @param {Function} props.onClose       - Close callback
 * @param {Function} props.onSubmitted   - Success callback
 */
export default function EvalModal({ reservationId, onClose, onSubmitted }) {
  const [note, setNote] = useState(0);
  const [comm, setComm] = useState('');
  const [sub, setSub] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    if (!note) {
      setErr('Veuillez sélectionner une note.');
      return;
    }
    setSub(true);
    setErr('');
    try {
      await api.post(`/reservations/${reservationId}/evaluer/`, { note, commentaire: comm });
      onSubmitted();
      onClose();
    } catch (e) {
      setErr(e.response?.data?.error || "Une erreur est survenue lors de l'envoi.");
    } finally {
      setSub(false);
    }
  };

  const labels = ['', 'Très déçu 😞', 'Déçu 😕', 'Moyen 😐', 'Satisfait 😊', 'Excellent ! 🌟'];

  return (
    <div className="sd-modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="sd-modal-box">
        {/* Header */}
        <div className="sd-modal-header">
          <div className="sd-eval-modal-header">
            <div className="sd-eval-modal-icon-box">
              <i className="bi bi-star-fill" />
            </div>
            <h4 className="sd-eval-modal-title">Laisser un avis</h4>
          </div>
          <button onClick={onClose} className="sd-modal-close-btn">✕</button>
        </div>

        {/* Rating selection */}
        <div className="sd-eval-modal-rating-section">
          <p className="sd-eval-modal-rating-label">Quelle note donnez-vous à ce service ?</p>
          <div className="sd-eval-modal-stars-container">
            <StarRating value={note} onChange={setNote} size="2.4rem" />
          </div>
          {note > 0 && <div className="sd-eval-modal-rating-text">{labels[note]}</div>}
        </div>

        {/* Comment */}
        <div className="sd-eval-modal-field">
          <label className="sd-eval-modal-field-label">Votre commentaire</label>
          <textarea
            value={comm}
            onChange={e => setComm(e.target.value)}
            rows={4}
            placeholder="Partagez votre expérience sur la qualité, la ponctualité ou l'accueil du prestataire..."
            className="sd-eval-modal-textarea"
          />
        </div>

        {/* Error message */}
        {err && (
          <div className="sd-eval-modal-error">
            <i className="bi bi-exclamation-triangle-fill" />
            <span>{err}</span>
          </div>
        )}

        {/* Actions */}
        <div className="sd-eval-modal-actions">
          <button onClick={onClose} className="sd-eval-modal-btn-cancel">
            Annuler
          </button>
          <button
            onClick={submit}
            disabled={sub || !note}
            className="sd-eval-modal-btn-submit"
          >
            {sub ? (
              <>
                <span className="rf-spinner" style={{ width: 16, height: 16 }}></span>
                Envoi...
              </>
            ) : (
              <>
                <i className="bi bi-send" />
                Publier
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
