/**
 * AdminLitigeArbitrageModal.jsx
 * Modal component for admin arbitration of a litige (dispute).
 * Extracted from AdminAllLitiges.jsx.
 */
import '../../../styles/admin.css';

/**
 * @param {object}   litige           - The litige being arbitrated
 * @param {string}   decision         - The arbitration decision text
 * @param {boolean}  submitting       - Whether arbitration is being submitted
 * @param {boolean}  loadingChat      - Whether chat messages are loading
 * @param {Array}    chatMessages     - The chat messages array
 * @param {Function} onClose          - Callback to close the modal
 * @param {Function} onDecisionChange - Callback when decision text changes
 * @param {Function} onResoudre       - Callback to submit resolution (type: 'rembourser' | 'liberer')
 * @param {Function} formatDate       - Date formatting function (unused, kept for extensibility)
 */
export default function AdminLitigeArbitrageModal({
  litige,
  decision,
  submitting,
  loadingChat,
  chatMessages,
  onClose,
  onDecisionChange,
  onResoudre,
}) {
  if (!litige) return null;

  return (
    <div className="modal-overlay al-modal-overlay al-modal-overlay--dark" onClick={onClose}>
      <div
        className="modal-box al-modal-box"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="modal-header-custom al-modal-header al-modal-header--dark">
          <h3 className="al-modal-title">
            <i className="bi bi-hammer me-2" />
            Arbitrer — Reservation #{litige.id}
          </h3>
          <button onClick={onClose} className="al-modal-close-btn">×</button>
        </div>

        {/* Body */}
        <div className="modal-body-custom al-arb-body">
          {/* Summary box */}
          <div className="al-arb-summary">
            <div className="al-arb-summary-title">
              <i className="bi bi-exclamation-triangle-fill me-2" />Resume du litige
            </div>
            <div className="al-arb-summary-grid">
              <div><strong>Service :</strong> {litige.service_nom}</div>
              <div><strong>Escrow :</strong> <span className="al-arb-escrow">{parseFloat(litige.montant).toLocaleString('fr-FR')} FCFA</span></div>
              <div><strong>Client :</strong> {litige.client_nom}</div>
              <div><strong>Artisan :</strong> {litige.prestataire_nom}</div>
              <div><strong>Motif :</strong> {litige.litige_motif || '—'}</div>
              <div><strong>Declare par :</strong> {litige.litige_auteur === 'client' ? 'Client' : 'Artisan'}</div>
            </div>
            {litige.litige_description && (
              <p className="al-arb-summary-desc">{litige.litige_description}</p>
            )}
          </div>

          {/* Decision textarea */}
          <div className="al-arb-decision">
            <label className="al-arb-decision-label">
              <i className="bi bi-pencil-square me-2" />
              Decision d arbitrage (envoyee aux deux parties) :
            </label>
            <textarea
              className="al-arb-textarea"
              rows="4"
              value={decision}
              onChange={e => onDecisionChange(e.target.value)}
              placeholder="Ex: Apres examen, le prestataire ne s est pas presente. Remboursement accorde au client."
            />
          </div>

          {/* Resolution buttons */}
          <div className="al-arb-actions">
            <div className="al-arb-action-card al-arb-action-card--client">
              <i className="bi bi-person-check-fill al-arb-action-icon" />
              <div className="al-arb-action-title">En faveur du Client</div>
              <div className="al-arb-action-desc">Annulation — fonds bloques pour remboursement.</div>
              <button
                className="btn-primary-custom btn-sm-custom al-arb-btn-full"
                onClick={() => onResoudre('rembourser')}
                disabled={submitting}
              >
                <i className="bi bi-arrow-return-left me-2" />
                {submitting ? 'Traitement...' : 'Rembourser le client'}
              </button>
            </div>

            <div className="al-arb-action-card al-arb-action-card--artisan">
              <i className="bi bi-person-gear al-arb-action-icon" />
              <div className="al-arb-action-title">En faveur de l Artisan</div>
              <div className="al-arb-action-desc">Termine — fonds liberes sur le solde artisan.</div>
              <button
                className="btn-primary-custom btn-sm-custom al-arb-btn-full al-arb-btn--green"
                onClick={() => onResoudre('liberer')}
                disabled={submitting}
              >
                <i className="bi bi-unlock-fill me-2" />
                {submitting ? 'Traitement...' : 'Liberer les fonds'}
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="modal-footer-custom al-modal-footer">
          <button
            className="btn-outline-primary-custom"
            onClick={onClose}
            disabled={submitting}
          >
            Annuler
          </button>
        </div>
      </div>
    </div>
  );
}
