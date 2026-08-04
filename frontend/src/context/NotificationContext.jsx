import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const NotificationContext = createContext();

export function useNotification() {
  return useContext(NotificationContext);
}

export function NotificationProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [popup, setPopup] = useState(null); // { type: 'alert'|'confirm', title, message, onConfirm, onCancel, resolve }

  // Function to show a toast message
  const showToast = useCallback((message, type = 'success', duration = 4000) => {
    const id = Date.now() + Math.random().toString(36).substr(2, 9);
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, duration);
  }, []);

  // Function to show a custom alert popup
  const showAlert = useCallback((message, title = 'Notification') => {
    return new Promise((resolve) => {
      setPopup({
        type: 'alert',
        title,
        message,
        resolve: () => {
          setPopup(null);
          resolve();
        }
      });
    });
  }, []);

  // Function to show a custom confirm popup
  const showConfirm = useCallback((message, title = 'Confirmation') => {
    return new Promise((resolve) => {
      setPopup({
        type: 'confirm',
        title,
        message,
        onConfirm: () => {
          setPopup(null);
          resolve(true);
        },
        onCancel: () => {
          setPopup(null);
          resolve(false);
        }
      });
    });
  }, []);

  // Override window.alert and window.confirm to use our premium system!
  useEffect(() => {
    window.alert = (message) => {
      // Since window.alert is synchronous and returns nothing, we just trigger it and it doesn't block JS execution
      showAlert(message);
    };

    // Note: window.confirm cannot be fully made async if callers rely on synchronous blocking return.
    // However, we will override it to log a warning, and manually update the 6 window.confirm calls in the codebase.
    const originalConfirm = window.confirm;
    window.confirm = (message) => {
      console.warn('window.confirm is deprecated. Use showConfirm() from useNotification() instead.');
      return originalConfirm(message);
    };

    return () => {
      // Optional cleanup if needed
    };
  }, [showAlert]);

  return (
    <NotificationContext.Provider value={{ showToast, showAlert, showConfirm }}>
      {children}
      
      {/* ─── TOASTS CONTAINER ─── */}
      <div className="custom-toast-container">
        {toasts.map(toast => (
          <div key={toast.id} className={`custom-toast custom-toast-${toast.type}`}>
            <span className="custom-toast-icon">
              {toast.type === 'success' && <i className="bi bi-check-circle-fill"></i>}
              {toast.type === 'error' && <i className="bi bi-exclamation-triangle-fill"></i>}
              {toast.type === 'warning' && <i className="bi bi-exclamation-circle-fill"></i>}
              {toast.type === 'info' && <i className="bi bi-info-circle-fill"></i>}
            </span>
            <span className="custom-toast-message">{toast.message}</span>
            <button 
              className="custom-toast-close"
              onClick={() => setToasts(prev => prev.filter(t => t.id !== toast.id))}
            >
              ×
            </button>
          </div>
        ))}
      </div>

      {/* ─── POPUP DIALOG ─── */}
      {popup && (
        <div className="custom-popup-overlay" onClick={popup.type === 'alert' ? popup.resolve : popup.onCancel}>
          <div className="custom-popup-box" onClick={e => e.stopPropagation()}>
            <div className="custom-popup-header">
              <h3 className="custom-popup-title">
                <span className={`custom-popup-icon-wrap popup-icon-${popup.type === 'confirm' ? 'confirm' : 'alert'}`}>
                  {popup.type === 'confirm' ? (
                    <i className="bi bi-question-circle-fill"></i>
                  ) : (
                    <i className="bi bi-info-circle-fill"></i>
                  )}
                </span>
                {popup.title}
              </h3>
              <button 
                className="custom-popup-close-btn"
                onClick={popup.type === 'alert' ? popup.resolve : popup.onCancel}
              >
                ×
              </button>
            </div>
            <div className="custom-popup-body">
              <p className="custom-popup-message">{popup.message}</p>
            </div>
            <div className="custom-popup-footer">
              {popup.type === 'confirm' ? (
                <>
                  <button className="custom-popup-btn btn-cancel" onClick={popup.onCancel}>
                    Annuler
                  </button>
                  <button className="custom-popup-btn btn-confirm" onClick={popup.onConfirm}>
                    Confirmer
                  </button>
                </>
              ) : (
                <button className="custom-popup-btn btn-ok" onClick={popup.resolve}>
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
