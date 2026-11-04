import React, { createContext, useContext, useState, useCallback } from 'react';
import { View, Text, Modal, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from './ThemeContext';
import { tr } from '../i18n';

const NotificationContext = createContext();

export function useNotification() {
  return useContext(NotificationContext);
}

export function NotificationProvider({ children }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [toasts, setToasts] = useState([]);
  const [popup, setPopup] = useState(null); // { type: 'alert'|'confirm', title, message, resolve, reject }

  const showToast = useCallback((message, type = 'success', duration = 3500) => {
    const id = Date.now() + Math.random().toString(36).substr(2, 6);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  }, []);

  const showAlert = useCallback((message, title = 'Information') => {
    return new Promise((resolve) => {
      setPopup({
        type: 'alert',
        title,
        message,
        resolve: () => {
          setPopup(null);
          resolve();
        },
      });
    });
  }, []);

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
        },
      });
    });
  }, []);

  const getToastIcon = (type) => {
    switch (type) {
      case 'success':
        return <Ionicons name="checkmark-circle" size={28} color="#059669" />;
      case 'error':
        return <Ionicons name="alert-circle" size={28} color="#ef4444" />;
      case 'warning':
        return <Ionicons name="warning" size={28} color="#f59e0b" />;
      case 'info':
      default:
        return <Ionicons name="information-circle" size={28} color="#0ea5e9" />;
    }
  };

  return (
    <NotificationContext.Provider value={{ showToast, showAlert, showConfirm }}>
      {children}

      {/* Floating Toasts */}
      <View style={[styles.toastContainer, { top: insets.top + 10 }]} pointerEvents="box-none">
        {toasts.map((toast) => (
          <View
            key={toast.id}
            style={[
              styles.toast,
              { backgroundColor: theme.card, borderColor: BORDURE_TOAST[toast.type] || BORDURE_TOAST.success },
            ]}
          >
            {getToastIcon(toast.type)}
            <Text style={[styles.toastText, { color: theme.textMain }]}>{toast.message}</Text>
          </View>
        ))}
      </View>

      {/* Popup Modal (Alert / Confirm) */}
      {popup && (
        <Modal transparent animationType="fade" visible={!!popup}>
          <View style={styles.modalOverlay}>
            <View style={[styles.popupBox, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <View style={styles.popupHeader}>
                <Ionicons
                  name={popup.type === 'confirm' ? 'help-circle' : 'information-circle'}
                  size={34}
                  color={theme.primary}
                />
                <Text style={[styles.popupTitle, { color: theme.textMain }]}>{tr(popup.title)}</Text>
              </View>
              <Text style={[styles.popupMessage, { color: theme.textMain }]}>{popup.message}</Text>
              <View style={styles.popupActions}>
                {popup.type === 'confirm' ? (
                  <>
                    <TouchableOpacity
                      style={[styles.btn, styles.btnCancel, { borderColor: theme.border }]}
                      onPress={popup.onCancel}
                    >
                      <Text style={[styles.btnText, { color: theme.textMuted }]}>{tr('Annuler')}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.btn, styles.btnConfirm, { backgroundColor: theme.primary }]}
                      onPress={popup.onConfirm}
                    >
                      <Text style={[styles.btnText, styles.blanc]}>{tr('Confirmer')}</Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <TouchableOpacity
                    style={[styles.btn, styles.btnConfirm, styles.pleineLargeur, { backgroundColor: theme.primary }]}
                    onPress={popup.resolve}
                  >
                    <Text style={[styles.btnText, styles.blanc]}>{tr('OK')}</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </View>
        </Modal>
      )}
    </NotificationContext.Provider>
  );
}

const styles = StyleSheet.create({
  blanc: { color: '#ffffff' },
  pleineLargeur: { width: '100%' },
  toastContainer: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 9999,
    gap: 8,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  toastText: {
    fontSize: 17,
    fontWeight: '600',
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  popupBox: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 10,
  },
  popupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  popupTitle: {
    fontSize: 22,
    fontWeight: '900',
    flex: 1,
  },
  popupMessage: {
    fontSize: 18,
    lineHeight: 26,
    marginBottom: 22,
  },
  popupActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  btn: {
    flex: 1,
    minHeight: 58,
    paddingHorizontal: 18,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnCancel: {
    borderWidth: 2,
  },
  btnConfirm: {},
  btnText: {
    fontSize: 19,
    fontWeight: '800',
  },
});

// Bordure du message selon son type
const BORDURE_TOAST = { error: '#ef4444', warning: '#f59e0b', info: '#0ea5e9', success: '#059669' };
