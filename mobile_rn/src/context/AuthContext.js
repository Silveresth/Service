import React, { createContext, useCallback, useContext, useState, useEffect, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api, { oublierJeton, definirCompteCache } from '../api/axios';
import { lireJetonStocke, ecrireJetonStocke, effacerJetonsStockes, JETON, JETON_RAFRAICHISSEMENT } from '../services/jetons';
import { emit, etatTempsReel } from '../utils/events';
import { AppState } from 'react-native';
import { registerForPushNotifications, unregisterPushNotifications } from '../services/pushNotifications';
import { signOutGoogle } from '../services/googleAuth';
import { setMonitoringUser } from '../services/monitoring';
import { viderPourDeconnexion } from '../services/fileAttente';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUserEtat] = useState(null);
  // Le cache hors ligne des lectures suit toujours le compte connecté (aucune donnée d'un autre compte)
  const setUser = useCallback((u) => setUserEtat((prec) => {
    const suivant = typeof u === 'function' ? u(prec) : u;
    definirCompteCache(suivant?.id);
    return suivant;
  }), []);
  const [loading, setLoading] = useState(true);
  const [authChecked, setAuthChecked] = useState(false);
  const socketRef = useRef(null);
  const pingIntervalRef = useRef(null);
  // Badge de la cloche : nombre réel de notifications non lues, rattaché au compte
  // (après une déconnexion ou un changement de compte, il vaut 0 de lui-même)
  const [nonLus, setNonLus] = useState({ compte: null, n: 0 });
  const unreadCount = user?.id && nonLus.compte === user.id ? nonLus.n : 0;

  const refreshUnread = () => {
    const compte = user?.id;
    return api
      .get('/notifications/non_lues/')
      .then((res) => setNonLus({ compte, n: Number(res.data?.count) || 0 }))
      .catch(() => {});
  };

  /** Mise à jour locale du compteur (lecture, suppression) : badge à jour sans requête. */
  const ajusterNonLus = (fn) =>
    setNonLus((p) => ({ compte: user?.id, n: Math.max(0, fn(p.compte === user?.id ? p.n : 0)) }));

  // Récupérer le profil utilisateur depuis le backend
  const fetchProfile = async () => {
    try {
      const res = await api.get('/auth/me/');
      setUser(res.data);
      await AsyncStorage.setItem('sm_cached_user', JSON.stringify(res.data));
      return res.data;
    } catch (err) {
      console.error('[AuthContext] Failed to fetch profile:', err);
      if (err.response && (err.response.status === 401 || err.response.status === 403)) {
        await effacerJetonsStockes();
        oublierJeton();
        await AsyncStorage.removeItem('sm_cached_user');
        setUser(null);
      }
    } finally {
      setLoading(false);
      setAuthChecked(true);
    }
  };

  // Initialisation au lancement de l'application
  useEffect(() => {
    async function initAuth() {
      try {
        const cached = await AsyncStorage.getItem('sm_cached_user');
        const token = await lireJetonStocke();
        if (cached) {
          try {
            setUser(JSON.parse(cached));
          } catch {}
          setLoading(false);
          setAuthChecked(true);
          if (token) {
            fetchProfile(); // mise à jour en arrière-plan
          }
        } else if (token) {
          await fetchProfile();
        } else {
          setLoading(false);
          setAuthChecked(true);
        }
      } catch {
        setLoading(false);
        setAuthChecked(true);
      }
    }
    initAuth();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- au lancement de l'application uniquement

  // Gestion des WebSockets pour les notifications en temps réel
  useEffect(() => {
    let reconnectTimeout = null;
    let actif = true; // faux après démontage / changement de compte
    let dejaConnecte = false;
    let enConnexion = false; // une seule tentative à la fois (minuteur + retour au premier plan)
    const replanifier = () => {
      clearTimeout(reconnectTimeout);
      if (actif) reconnectTimeout = setTimeout(setupWs, 5000);
    };

    const setupWs = async () => {
      if (enConnexion) return;
      const ouvert = socketRef.current?.readyState;
      if (ouvert === WebSocket.OPEN || ouvert === WebSocket.CONNECTING) return;
      enConnexion = true;
      try {
        await connecter();
      } finally {
        enConnexion = false;
      }
    };

    const connecter = async () => {
      const token = await lireJetonStocke();
      if (!actif || !user || !token) return;

      try {
        const base = api.defaults.baseURL || 'https://apk-back.onrender.com/api/';
        const wsProtocol = base.startsWith('https') ? 'wss:' : 'ws:';
        const wsHost = base.replace('https://', '').replace('http://', '').replace('/api/', '');
        // Ticket de 60 s à usage unique : le jeton de connexion n'apparaît jamais dans l'URL
        const { data } = await api.get('/comptes/ticket-ws/');
        const wsUrl = `${wsProtocol}//${wsHost}/ws/notifications/?ticket=${encodeURIComponent(data.ticket)}`;

        // Ne jamais journaliser wsUrl : elle contient le jeton d'accès
        if (!actif) return;
        const socket = new WebSocket(wsUrl);
        socketRef.current = socket;

        socket.onopen = () => {
          etatTempsReel.connecte = true;
          // Après une coupure, les écrans se resynchronisent (événements manqués pendant la coupure)
          if (dejaConnecte) emit('ws_message', { type: 'ws_reconnecte' });
          dejaConnecte = true;
          if (pingIntervalRef.current) clearInterval(pingIntervalRef.current);
          pingIntervalRef.current = setInterval(() => {
            if (socket.readyState === WebSocket.OPEN) {
              socket.send(JSON.stringify({ type: 'ping' }));
            }
          }, 25000);
        };

        socket.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data?.type === 'notification') {
              setNonLus((p) => ({ compte: user?.id, n: (p.compte === user?.id ? p.n : 0) + 1 }));
            }
            emit('ws_message', data);
          } catch {}
        };

        socket.onclose = () => {
          etatTempsReel.connecte = false;
          if (pingIntervalRef.current) clearInterval(pingIntervalRef.current);
          replanifier();
        };

        // En cas d'erreur, l'app continue avec le rafraîchissement REST
        socket.onerror = () => {};
      } catch {
        // Ticket impossible (serveur qui démarre, pas de réseau) : nouvel essai, sinon plus de temps réel
        replanifier();
      }
    };

    // Retour au premier plan : reconnexion immédiate si la connexion est tombée
    const abonnementEtat = AppState.addEventListener('change', (etat) => {
      if (etat === 'active' && user) setupWs();
    });

    if (user) {
      setupWs();
    }
    setMonitoringUser(user?.id);
    if (user?.id) {
      // Jeton FCM enregistré pour ce compte (notifications push Firebase)
      registerForPushNotifications();
      refreshUnread();
    }

    return () => {
      actif = false;
      abonnementEtat.remove();
      etatTempsReel.connecte = false;
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      if (pingIntervalRef.current) clearInterval(pingIntervalRef.current);
      if (socketRef.current) {
        socketRef.current.onclose = null; // pas de reconnexion auto après démontage
        socketRef.current.close();
        socketRef.current = null;
      }
    };
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps -- connexion temps réel refaite seulement au changement de compte

  const login = async (data) => {
    setLoading(false);
    setAuthChecked(true);
    if (data.access) {
      await ecrireJetonStocke(JETON, data.access);
      oublierJeton();
      if (data.refresh) {
        await ecrireJetonStocke(JETON_RAFRAICHISSEMENT, data.refresh);
      }
      setUser(data.user);
      await AsyncStorage.setItem('sm_cached_user', JSON.stringify(data.user));
    } else {
      setUser(data);
      await AsyncStorage.setItem('sm_cached_user', JSON.stringify(data));
    }
  };

  const logout = async () => {
    // Avant d'effacer le jeton d'accès : désinscrire l'appareil des push
    await unregisterPushNotifications();
    await signOutGoogle();
    try {
      await effacerJetonsStockes();
      oublierJeton();
      await AsyncStorage.removeItem('sm_cached_user');
      await AsyncStorage.removeItem('sm_skipped_login');
      // Envois hors connexion de ce compte : jamais rejoués avec un autre compte
      await viderPourDeconnexion();
      // Données mises en cache pour ce compte (réservations…) : effacées
      const cles = await AsyncStorage.getAllKeys();
      // …y compris le cache hors ligne des lectures (propre au compte)
      await AsyncStorage.multiRemove(cles.filter((c) => c.startsWith('sm_cached_reservations') || c.startsWith('sm_cache_')));
      if (socketRef.current) {
        socketRef.current.close();
      }
    } catch {}
    setUser(null);
    setLoading(false);
    setAuthChecked(true);
  };

  const updateUser = (data) => {
    setUser((prev) => {
      const updated = prev ? { ...prev, ...data } : data;
      AsyncStorage.setItem('sm_cached_user', JSON.stringify(updated)).catch(() => {});
      return updated;
    });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        loading,
        authChecked,
        login,
        logout,
        fetchProfile,
        updateUser,
        unreadCount,
        refreshUnread,
        ajusterNonLus,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
