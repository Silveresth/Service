/**
 * AdminLitigeDetailModal.jsx
 * Modal component displaying the full details of a litige (dispute)
 * for an admin. Extracted from AdminAllLitiges.jsx.
 */
import '../../../styles/admin.css';

/**
 * @param {object}   litige           - The litige object to display
 * @param {boolean}  loadingChat      - Whether chat messages are loading
 * @param {Array}    chatMessages     - The chat messages array
 * @param {Function} onClose          - Callback to close the modal
 * @param {Function} onArbitrate      - Callback to open arbitration for this litige
 * @param {Function} formatDate       - Date formatting function
 */
export default function AdminLitigeDetailModal({
  litige,
  loadingChat,
  chatMessages,
  onClose,
  onArbitrate,
  formatDate,
}) {
  if (!litige) return null;

  return (
    <div className="modal-overlay al-modal-overlay" onClick={onClose}>
      <div
        className="modal-box al-modal-box"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="modal-header-custom al-modal-header al-modal-header--danger">
          <h3 className="al-modal-title">
            <i className="bi bi-shield-exclamation me-2" />
            Detail du litige — Reservation #{litige.id}
          </h3>
          <button onClick={onClose} className="al-modal-close-btn">×</button>
        </div>

        {/* Body */}
        <div className="modal-body-custom al-modal-body">
          <div className="al-detail-grid">
            {[
              { icon: 'bi-tools',            label: 'Service',           value: litige.service_nom },
              { icon: 'bi-cash-coin',        label: 'Montant Escrow',    value: `${parseFloat(litige.montant).toLocaleString('fr-FR')} FCFA`, hl: true },
              { icon: 'bi-person-badge',     label: 'Client',            value: `${litige.client_nom} — ${litige.client_telephone}` },
              { icon: 'bi-person-gear',      label: 'Artisan',           value: `${litige.prestataire_nom} — ${litige.prestataire_telephone}` },
              { icon: 'bi-calendar-event',   label: 'Date reservation',  value: formatDate(litige.date_res) },
              { icon: 'bi-calendar-x',       label: 'Date du litige',    value: formatDate(litige.date_litige) },
              { icon: 'bi-person-exclamation', label: 'Declare par',     value: litige.litige_auteur === 'client' ? 'Client' : 'Artisan' },
              { icon: 'bi-tag',              label: 'Motif',             value: litige.litige_motif || '—' },
            ].map((b, i) => (
              <div key={i} className="al-detail-block">
                <div className="al-detail-label">
                  <i className={`bi ${b.icon} me-1`} />{b.label}
                </div>
                <div className={`al-detail-value${b.hl ? ' al-detail-value--danger' : ''}`}>
                  {b.value || '—'}
                </div>
              </div>
            ))}
          </div>

          {litige.litige_description && (
            <div className="al-description-block">
              <div className="al-description-label">
                <i className="bi bi-chat-text me-2" />Description :
              </div>
              <p className="al-description-text">{litige.litige_description}</p>
            </div>
          )}

          {litige.litige_description && (
            <div className="al-description-block">
              <div className="al-description-label">
                <i className="bi bi-chat-text me-2" />Description :
              </div>
              <p className="al-description-text">{litige.litige_description}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="modal-footer-custom al-modal-footer">
          <button
            className="btn-primary-custom al-btn-arbitrate"
            onClick={() => { onClose(); onArbitrate(litige); }}
          >
            <i className="bi bi-hammer me-2" />Arbitrer ce litige
          </button>
          <button className="btn-secondary-custom" onClick={onClose}>Fermer</button>
        </div>
      </div>
    </div>
  );
}

