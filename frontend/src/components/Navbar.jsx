import { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Capacitor } from '@capacitor/core';
import api from '../api/axios';
import '../styles/navbar.css';


export default function Navbar() {
  const { user, logout } = useAuth();


  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const dropdownRef = useRef(null);
  const notifRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setMenuOpen(false);
    setDropdownOpen(false);
    setNotifOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setDropdownOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
    };
    document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, []);

  useEffect(() => {
    if (!user) return;
    api.get('/notifications/').then(r => {
      setNotifications(r.data || []);
      setUnreadCount((r.data || []).filter(n => !n.lue).length);
    }).catch(() => {});

    const token = localStorage.getItem('token');
    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
    let base = process.env.REACT_APP_BACKEND_WS;
    if (!base) {
      const apiUrl = process.env.REACT_APP_API_URL;
      if (apiUrl) {
        base = apiUrl.replace(/^http/, 'ws').replace(/\/$/, '');
      } else {
        base = window.location.host.includes('localhost:')
          ? `${protocol}://localhost:8000`
          : `wss://apk-back.onrender.com`;
      }
    }
    const wsUrl = `${base}/ws/notifications/?token=${token}`;

    let socket = null;
    let reconnectTimeout = null;
    let attempt = 0;
    let isClosedVal = false;

    const connect = () => {
      if (isClosedVal) return;
      if (socket) {
        // Détacher les handlers de l'ancien socket AVANT de le fermer :
        // sinon son onclose se déclenche quand même (de façon asynchrone)
        // et reprogramme une reconnexion en plus de la nouvelle connexion
        // qu'on est en train d'ouvrir juste en dessous, ce qui crée une
        // boucle de reconnexions qui s'accumulent au lieu de se remplacer.
        socket.onopen = null;
        socket.onmessage = null;
        socket.onclose = null;
        socket.onerror = null;
        try { socket.close(); } catch (_) {}
      }

      socket = new WebSocket(wsUrl);

      socket.onopen = () => {
        attempt = 0;
      };

      socket.onmessage = (e) => {
        try {
          const data = JSON.parse(e.data);
          if (data.type === 'notification') {
            const newNotif = { id: Date.now(), message: data.message, type: data.notif_type, lue: false, created_at: data.created_at || new Date().toISOString() };
            setNotifications(prev => [newNotif, ...prev]);
            setUnreadCount(prev => prev + 1);
            
            // Dispatch custom event to notify other pages of real-time update
            window.dispatchEvent(new CustomEvent('app_notification', { detail: data }));
            
            if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
              new Notification('Service Market', { body: data.message });
            }
          } else if (data.type === 'reservation_status_update') {
            // Diffuser en temps réel à tous les composants (dashboards, listes de réservations…)
            window.dispatchEvent(new CustomEvent('reservation_status_update', {
              detail: { reservation_id: data.reservation_id, statut: data.statut }
            }));
          }
        } catch (err) {
          console.error('[WS] Error processing message:', err);
        }
      };

      socket.onclose = () => {
        if (!isClosedVal) {
          scheduleReconnect();
        }
      };

      socket.onerror = () => {
        // Let onclose handle reconnect
      };
    };

    const scheduleReconnect = () => {
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      const delay = Math.min(1000 * Math.pow(1.5, attempt), 16000) + Math.random() * 500;
      attempt++;
      reconnectTimeout = setTimeout(() => {
        connect();
      }, delay);
    };

    connect();

    const forceReconnect = () => {
      attempt = 0;
      connect();
    };

    window.addEventListener('online', forceReconnect);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        forceReconnect();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    let nativeListener = null;
    const setupNativeListener = async () => {
      if (Capacitor.isNativePlatform()) {
        try {
          const { App } = await import('@capacitor/app');
          nativeListener = await App.addListener('appStateChange', (state) => {
            if (state.isActive) {
              forceReconnect();
            }
          });
        } catch (e) {
          console.warn('[WS] Failed to add native listener:', e);
        }
      }
    };
    setupNativeListener();

    return () => {
      isClosedVal = true;
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      window.removeEventListener('online', forceReconnect);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (socket) {
        socket.close();
      }
      if (nativeListener) {
        nativeListener.remove();
      }
    };
  }, [user]);

  const handleLogout = () => { logout(); navigate('/'); };

  const isActive = (path) => location.pathname === path ? 'active' : '';

  const markAsRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/`, { lue: true });
      setNotifications(notifications.map(n => n.id === id ? { ...n, lue: true } : n));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (e) {}
  };

  const markAllAsRead = async () => {
    try {
      await api.post('/notifications/lire_tout/');
      setNotifications(notifications.map(n => ({ ...n, lue: true })));
      setUnreadCount(0);
    } catch (e) {}
  };

  const deleteAllNotifications = async () => {
    try {
      await api.post('/notifications/supprimer_tout/');
      setNotifications([]);
      setUnreadCount(0);
    } catch (e) {}
  };

  const getRoleLabel = () => {
    if (!user) return '';
    if (user.is_staff) return 'Administrateur';
    if (user.type_compte === 'prestataire') return 'Prestataire';
    return 'Client';
  };

  const NAV_LINKS = [
    { to: '/', icon: 'bi-house-door', label: 'Accueil' },
    { to: '/services', icon: 'bi-grid-3x3-gap', label: 'Services' },
    { to: '/prestataires', icon: 'bi-people', label: 'Prestataires' },
    { to: '/ateliers', icon: 'bi-geo-alt', label: 'Ateliers' },
  ];

  return (
    <>

      <nav className="nb-root">
        <div className="nb-bar">
          <div className="nb-inner">
            {/* Logo */}
            <Link to="/" className="nb-logo">
              <img src="/SM.jpg" alt="SM" className="nb-logo-img" />
              <span className="nb-logo-text">Services <span>Market</span></span>
            </Link>

            {/* Desktop nav links */}
            <ul className="nb-links">
              {NAV_LINKS.map(link => (
                <li key={link.to}>
                  <Link to={link.to} className={`nb-link ${isActive(link.to)}`}>
                    <i className={link.icon} />
                    <span>{link.label}</span>
                  </Link>
                </li>
              ))}
            </ul>

            {/* Right actions */}
            <div className="nb-actions">




              {/* Bell */}

              {user && (
                <div style={{ position: 'relative' }} ref={notifRef}>
                  <button
                    className="nb-bell-btn"
                    onClick={() => setNotifOpen(!notifOpen)}
                    aria-label="Notifications"
                  >
                    <i className="bi bi-bell" />
                    {unreadCount > 0 && (
                      unreadCount > 9
                        ? <span className="nb-notif-count">9+</span>
                        : <span className="nb-notif-count">{unreadCount}</span>
                    )}
                    {unreadCount > 0 && unreadCount <= 9 && (
                      <span className="nb-notif-dot" style={{ display: 'none' }} />
                    )}
                  </button>

                  {notifOpen && (
                    <div className="nb-notif-panel">
                      <div className="nb-notif-head">
                        <span className="nb-notif-head-title">Notifications</span>
                        {unreadCount > 0 && (
                          <span className="nb-notif-badge-count">{unreadCount} non lues</span>
                        )}
                      </div>
                      <div className="nb-notif-list">
                        {notifications.length === 0 ? (
                          <div className="nb-notif-empty">
                            <i className="bi bi-bell-slash" />
                            Aucune notification
                          </div>
                        ) : notifications.map(n => (
                          <div
                            key={n.id}
                            className={`nb-notif-item ${n.lue ? 'read' : 'unread'}`}
                            onClick={() => markAsRead(n.id)}
                          >
                            <div className="nb-notif-dot-read" />
                            <div>
                              <div className="nb-notif-msg">{n.message}</div>
                              <div className="nb-notif-date">
                                {new Date(n.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                      {notifications.length > 0 && (
                        <div className="nb-notif-footer">
                          <button onClick={markAllAsRead} className="nb-notif-action-btn">
                            Tout lire
                          </button>
                          <button onClick={deleteAllNotifications} className="nb-notif-action-btn delete">
                            Tout supprimer
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* User menu */}
              {user ? (
                <div style={{ position: 'relative' }} ref={dropdownRef}>
                  <button
                    className="nb-user-btn"
                    onClick={() => setDropdownOpen(!dropdownOpen)}
                  >
                    <div className="nb-avatar">{user.username?.[0]?.toUpperCase()}</div>
                    <span className="nb-username">{user.username}</span>
                    <i className={`bi bi-chevron-down nb-chevron ${dropdownOpen ? 'open' : ''}`} />
                  </button>

                  {dropdownOpen && (
                    <div className="nb-user-panel">
                      <div className="nb-user-panel-head">
                        <div className="nb-user-panel-avatar">{user.username?.[0]?.toUpperCase()}</div>
                        <div>
                          <div className="nb-user-panel-name">{user.username}</div>
                          <div className="nb-user-panel-role">{getRoleLabel()}</div>
                        </div>
                      </div>

                      <ul className="nb-panel-links">
                        <li>
                          <Link className="nb-panel-link" to="/mon-compte">
                            <i className="bi bi-person-gear" /> Mon profil
                          </Link>
                        </li>

                        {user.type_compte === 'client' && (
                          <li>
                            <Link className="nb-panel-link" to="/mes-reservations">
                              <i className="bi bi-calendar-check" /> Mes réservations
                            </Link>
                          </li>
                        )}

                        {user.type_compte === 'prestataire' && (
                          <li>
                            <Link className="nb-panel-link" to="/prestataire-dashboard">
                              <i className="bi bi-speedometer2" /> Tableau de bord Pro
                            </Link>
                          </li>
                        )}
                        {user.is_staff && (
                          <li>
                            <Link className="nb-panel-link" to="/admin-dashboard">
                              <i className="bi bi-shield-check" /> Administration
                            </Link>
                          </li>
                        )}
                        <li><div className="nb-panel-divider" /></li>
                        <li>
                          <button className="nb-panel-link danger" onClick={handleLogout}>
                            <i className="bi bi-box-arrow-right" /> Déconnexion
                          </button>
                        </li>
                      </ul>
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <Link to="/login" className="nb-auth-login">
                    <i className="bi bi-box-arrow-in-right" /> <span className="nb-auth-text">Connexion</span>
                  </Link>
                  <Link to="/register" className="nb-auth-register">
                    <i className="bi bi-person-plus" /> <span className="nb-auth-text">S'inscrire</span>
                  </Link>
                </div>
              )}

              {/* Hamburger */}
              <button
                className="nb-hamburger"
                onClick={() => setMenuOpen(!menuOpen)}
                aria-label="Menu"
              >
                <i className={`bi bi-${menuOpen ? 'x-lg' : 'list'}`} />
              </button>
            </div>
          </div>
        </div>

        {/* Mobile drawer */}
        {menuOpen && (
          <>
            <div className="nb-drawer-overlay" onClick={() => setMenuOpen(false)} style={{ display: 'block' }} />
            <div className="nb-drawer">
              <ul className="nb-drawer-links">
                {NAV_LINKS.map((link, i) => (
                  <li key={link.to}>
                    <Link
                      to={link.to}
                      className={`nb-drawer-link ${isActive(link.to)}`}
                      style={{ animationDelay: `${i * 0.04}s` }}
                    >
                      <i className={link.icon} />
                      {link.label}
                    </Link>
                  </li>
                ))}

              </ul>

              {user && (
                <>
                  <div className="nb-drawer-divider" />
                  <ul className="nb-drawer-links" style={{ marginBottom: 0 }}>
                    <li>
                      <Link to="/mon-compte" className="nb-drawer-link" style={{ animationDelay: '0.16s' }}>
                        <i className="bi bi-person-gear" /> Mon profil
                      </Link>
                    </li>

                    {user.type_compte === 'client' && (
                      <li>
                        <Link to="/mes-reservations" className="nb-drawer-link" style={{ animationDelay: '0.2s' }}>
                          <i className="bi bi-calendar-check" /> Mes réservations
                        </Link>
                      </li>
                    )}

                    {user.type_compte === 'prestataire' && (
                      <li>
                        <Link to="/prestataire-dashboard" className="nb-drawer-link" style={{ animationDelay: '0.24s' }}>
                          <i className="bi bi-speedometer2" /> Tableau de bord Pro
                        </Link>
                      </li>
                    )}
                    <li>
                      <button
                        className="nb-drawer-link"
                        onClick={handleLogout}
                        style={{ background: 'none', border: 'none', width: '100%', textAlign: 'left', cursor: 'pointer', color: '#fca5a5', animationDelay: '0.32s', fontFamily: 'inherit', fontWeight: 600, fontSize: '0.95rem' }}
                      >
                        <i className="bi bi-box-arrow-right" /> Déconnexion
                      </button>
                    </li>
                  </ul>
                </>
              )}

              {!user && (
                <>
                  <div className="nb-drawer-divider" />
                  <div className="nb-drawer-auth">
                    <Link to="/login" className="nb-auth-login" style={{ flex: 1, justifyContent: 'center' }}>
                      <i className="bi bi-box-arrow-in-right" /> Connexion
                    </Link>
                    <Link to="/register" className="nb-auth-register" style={{ flex: 1, justifyContent: 'center' }}>
                      <i className="bi bi-person-plus" /> S'inscrire
                    </Link>
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </nav>

    </>
  );
}
