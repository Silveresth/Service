import { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import { useTheme } from '../context/ThemeContext';

const NAV_LINKS = [
  { to: '/', icon: 'bi-house-door', label: 'Accueil' },
  { to: '/services', icon: 'bi-grid-3x3-gap', label: 'Services' },
  { to: '/prestataires', icon: 'bi-people', label: 'Prestataires' },
  { to: '/ateliers', icon: 'bi-geo-alt', label: 'Ateliers' },
];

function PalettePicker() {
  const { palette, setPalette, palettes } = useTheme();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const current = palettes.find(p => p.id === palette) || palettes[0];

  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, []);

  return (
    <div className="nb-pop-anchor" ref={ref}>
      <button
        className="nb-icon-btn nb-palette-btn"
        onClick={() => setOpen(o => !o)}
        aria-label="Choisir le thème"
        aria-expanded={open}
        title={`Thème : ${current.label}`}
      >
        <span className="nb-swatch" aria-hidden="true">
          {current.swatch.map(c => <span key={c} style={{ background: c }} />)}
        </span>
      </button>

      {open && (
        <div className="nb-panel nb-palette-panel" role="menu">
          <div className="nb-panel-title">Apparence</div>
          {palettes.map(p => (
            <button
              key={p.id}
              role="menuitemradio"
              aria-checked={p.id === palette}
              className={`nb-palette-row ${p.id === palette ? 'is-current' : ''}`}
              onClick={() => { setPalette(p.id); setOpen(false); }}
            >
              <span className="nb-swatch nb-swatch-lg" aria-hidden="true">
                {p.swatch.map(c => <span key={c} style={{ background: c }} />)}
              </span>
              <span className="nb-palette-text">
                <strong>{p.label}</strong>
                <small>{p.hint}</small>
              </span>
              {p.id === palette && <i className="bi bi-check2" aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Navbar() {
  const { user, logout } = useAuth();

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [scrolled, setScrolled] = useState(false);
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
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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
    // Ticket de 60 s à usage unique : le jeton de connexion n'apparaît jamais dans l'URL
    let ws = null;
    let ferme = false;
    api.get('/comptes/ticket-ws/').then(({ data: t }) => {
      if (ferme) return;
      ws = new WebSocket(`${base}/ws/notifications/?ticket=${encodeURIComponent(t.ticket)}`);
      ws.onmessage = surMessage;
    }).catch(() => {});

    const surMessage = (e) => {
      const data = JSON.parse(e.data);
      if (data.type === 'notification') {
        const newNotif = { id: Date.now(), message: data.message, type: data.notif_type, lue: false, created_at: data.created_at || new Date().toISOString() };
        setNotifications(prev => [newNotif, ...prev]);
        setUnreadCount(prev => prev + 1);

        // Prévient les autres pages d'une mise à jour en temps réel
        window.dispatchEvent(new CustomEvent('app_notification', { detail: data }));

        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          new Notification('Service Market', { body: data.message });
        }
      }
    };
    return () => { ferme = true; if (ws) ws.close(); };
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

  const accountLinks = user ? [
    { to: '/mon-compte', icon: 'bi-person-gear', label: 'Mon profil', show: true },
    { to: '/mes-reservations', icon: 'bi-calendar-check', label: 'Mes réservations', show: user.type_compte === 'client' },
    { to: '/prestataire-dashboard', icon: 'bi-speedometer2', label: 'Tableau de bord Pro', show: user.type_compte === 'prestataire' },
    { to: '/prestataire-reservations', icon: 'bi-calendar-check', label: 'Mes demandes', show: user.type_compte === 'prestataire' },
    { to: '/admin-dashboard', icon: 'bi-shield-check', label: 'Administration', show: !!user.is_staff },
  ].filter(l => l.show) : [];

  return (
    <nav className={`nb-root ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="nb-bar">
        <div className="nb-inner">
          {/* Retour (utile dans l'application mobile) */}
          {location.pathname !== '/' && (
            <button onClick={() => window.history.back()} className="nb-icon-btn nb-back-btn" title="Retour" aria-label="Retour">
              <i className="bi bi-arrow-left" />
            </button>
          )}

          <Link to="/" className="nb-logo" aria-label="Service Market, accueil">
            <img src="/SM.jpg" alt="" className="nb-logo-img" />
            <span className="nb-logo-text">Service<em>Market</em></span>
          </Link>

          <ul className="nb-links">
            {NAV_LINKS.map(link => (
              <li key={link.to}>
                <Link to={link.to} className={`nb-link ${isActive(link.to)}`}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>

          <div className="nb-actions">
            <PalettePicker />

            <a
              href="/download/service_market.apk"
              download="service_market.apk"
              className="nb-icon-btn nb-download-btn"
              title="Télécharger l'application mobile (APK)"
              aria-label="Télécharger l'application mobile"
            >
              <i className="bi bi-phone" />
            </a>

            {user && (
              <div className="nb-pop-anchor" ref={notifRef}>
                <button
                  className="nb-icon-btn"
                  onClick={() => setNotifOpen(!notifOpen)}
                  aria-label="Notifications"
                  aria-expanded={notifOpen}
                >
                  <i className="bi bi-bell" />
                  {unreadCount > 0 && (
                    <span className="nb-notif-count">{unreadCount > 9 ? '9+' : unreadCount}</span>
                  )}
                </button>

                {notifOpen && (
                  <div className="nb-panel nb-notif-panel">
                    <div className="nb-notif-head">
                      <span className="nb-panel-title" style={{ padding: 0 }}>Notifications</span>
                      {unreadCount > 0 && (
                        <span className="nb-notif-badge-count">{unreadCount} non lue{unreadCount > 1 ? 's' : ''}</span>
                      )}
                    </div>
                    <div className="nb-notif-list">
                      {notifications.length === 0 ? (
                        <div className="nb-notif-empty">
                          <i className="bi bi-bell-slash" />
                          Rien de nouveau pour l'instant.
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
                        <button onClick={markAllAsRead} className="nb-notif-action-btn">Tout marquer comme lu</button>
                        <button onClick={deleteAllNotifications} className="nb-notif-action-btn delete">Tout supprimer</button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {user ? (
              <div className="nb-pop-anchor" ref={dropdownRef}>
                <button
                  className="nb-user-btn"
                  onClick={() => setDropdownOpen(!dropdownOpen)}
                  aria-expanded={dropdownOpen}
                >
                  <span className="nb-avatar">{user.username?.[0]?.toUpperCase()}</span>
                  <span className="nb-username">{user.username}</span>
                  <i className={`bi bi-chevron-down nb-chevron ${dropdownOpen ? 'open' : ''}`} />
                </button>

                {dropdownOpen && (
                  <div className="nb-panel nb-user-panel">
                    <div className="nb-user-panel-head">
                      <span className="nb-avatar nb-avatar-lg">{user.username?.[0]?.toUpperCase()}</span>
                      <div style={{ minWidth: 0 }}>
                        <div className="nb-user-panel-name">{user.username}</div>
                        <div className="nb-user-panel-role">{getRoleLabel()}</div>
                      </div>
                    </div>
                    <ul className="nb-panel-links">
                      {accountLinks.map(l => (
                        <li key={l.to}>
                          <Link className="nb-panel-link" to={l.to}>
                            <i className={`bi ${l.icon}`} /> {l.label}
                          </Link>
                        </li>
                      ))}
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
              <div className="nb-auth">
                <Link to="/login" className="nb-auth-login">
                  <i className="bi bi-box-arrow-in-right" /> <span className="nb-auth-text">Connexion</span>
                </Link>
                <Link to="/register" className="nb-auth-register">
                  <i className="bi bi-person-plus" /> <span className="nb-auth-text">Créer un compte</span>
                </Link>
              </div>
            )}

            <button
              className="nb-icon-btn nb-hamburger"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label="Menu"
              aria-expanded={menuOpen}
            >
              <i className={`bi bi-${menuOpen ? 'x-lg' : 'list'}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Tiroir mobile */}
      {menuOpen && (
        <>
          <div className="nb-drawer-overlay" onClick={() => setMenuOpen(false)} />
          <div className="nb-drawer">
            <ul className="nb-drawer-links">
              {NAV_LINKS.map((link, i) => (
                <li key={link.to}>
                  <Link to={link.to} className={`nb-drawer-link ${isActive(link.to)}`} style={{ animationDelay: `${i * 0.03}s` }}>
                    <i className={`bi ${link.icon}`} /> {link.label}
                  </Link>
                </li>
              ))}
              <li>
                <a href="/download/service_market.apk" download="service_market.apk" className="nb-drawer-link is-accent">
                  <i className="bi bi-phone" /> Télécharger l'application mobile
                </a>
              </li>
            </ul>

            {user && (
              <>
                <div className="nb-drawer-divider" />
                <ul className="nb-drawer-links">
                  {accountLinks.map(l => (
                    <li key={l.to}>
                      <Link to={l.to} className="nb-drawer-link">
                        <i className={`bi ${l.icon}`} /> {l.label}
                      </Link>
                    </li>
                  ))}
                  <li>
                    <button className="nb-drawer-link danger" onClick={handleLogout}>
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
                  <Link to="/login" className="nb-auth-login"><i className="bi bi-box-arrow-in-right" /> Connexion</Link>
                  <Link to="/register" className="nb-auth-register"><i className="bi bi-person-plus" /> Créer un compte</Link>
                </div>
              </>
            )}
          </div>
        </>
      )}
    </nav>
  );
}
