import React, { createContext, useContext, useState, useCallback } from 'react';

const NotificationContext = createContext();

export function useNotification() {
  return useContext(NotificationContext);
}

const TITRES = { success: 'C\'est fait', error: 'Une erreur est survenue', warning: 'Attention', info: 'Information' };
const ICONES = {
  success: 'bi-check-circle-fill',
  error: 'bi-exclamation-triangle-fill',
  warning: 'bi-exclamation-circle-fill',
  info: 'bi-info-circle-fill',
  confirm: 'bi-question-circle-fill',
};

/**
 * Tous les messages passent par une fenêtre (pop-up) à valider : pas de messages
 * flash qui disparaissent seuls. Les fenêtres sont mises en file : un message
 * émis pendant qu'un autre est affiché s'ouvre à sa fermeture.
 */
export function NotificationProvider({ children }) {
  const [file, setFile] = useState([]);

  const ouvrir = useCallback((fenetre) => new Promise((resolve) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const fermer = (valeur) => {
      setFile(prev => prev.filter(f => f.id !== id));
      resolve(valeur);
    };
    setFile(prev => [...prev, { ...fenetre, id, fermer }]);
  }), []);

  // Message d'information, de succès ou d'erreur (type : success | error | warning | info)
  const showMessage = useCallback((message, type = 'info', title) =>
    ouvrir({ kind: 'message', type, title: title || TITRES[type] || TITRES.info, message }), [ouvrir]);

  // Demande de confirmation : résout true (Confirmer) ou false (Annuler)
  const showConfirm = useCallback((message, title = 'Confirmation', { confirmLabel = 'Confirmer', danger = false } = {}) =>
    ouvrir({ kind: 'confirm', type: danger ? 'error' : 'confirm', title, message, confirmLabel, danger }), [ouvrir]);

  const courante = file[0];

  return (
    <NotificationContext.Provider value={{ showMessage, showConfirm }}>
      {children}

      {courante && (
        <div
          className="custom-popup-overlay"
          onClick={() => courante.fermer(courante.kind === 'confirm' ? false : undefined)}
        >
          <div
            className="custom-popup-box"
            role={courante.kind === 'confirm' ? 'alertdialog' : 'dialog'}
            aria-modal="true"
            aria-labelledby={`popup-${courante.id}`}
            onClick={e => e.stopPropagation()}
          >
            <div className="custom-popup-header">
              <h3 className="custom-popup-title" id={`popup-${courante.id}`}>
                <span className={`custom-popup-icon-wrap popup-icon-${courante.type}`}>
                  <i className={`bi ${ICONES[courante.type] || ICONES.info}`} />
                </span>
                {courante.title}
              </h3>
              <button
                className="custom-popup-close-btn"
                aria-label="Fermer"
                onClick={() => courante.fermer(courante.kind === 'confirm' ? false : undefined)}
              >
                <i className="bi bi-x-lg" />
              </button>
            </div>
            <div className="custom-popup-body">
              <p className="custom-popup-message">{courante.message}</p>
            </div>
            <div className="custom-popup-footer">
              {courante.kind === 'confirm' ? (
                <>
                  <button className="custom-popup-btn btn-cancel" onClick={() => courante.fermer(false)}>
                    Annuler
                  </button>
                  <button
                    className={`custom-popup-btn ${courante.danger ? 'btn-danger' : 'btn-confirm'}`}
                    onClick={() => courante.fermer(true)}
                    autoFocus
                  >
                    {courante.confirmLabel}
                  </button>
                </>
              ) : (
                <button className="custom-popup-btn btn-ok" onClick={() => courante.fermer()} autoFocus>
                  OK
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </NotificationContext.Provider>
  );
}
