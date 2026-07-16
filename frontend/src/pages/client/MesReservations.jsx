import { useEffect, useState, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import { cacheItems, getCachedItems } from '../../utils/offlineDb';
import { useAuth } from '../../context/AuthContext';
import LeafletGPSInterne from '../../components/LeafletGPSInterne';
import '../../styles/mes-reservations.css';
import { STATUT, TABS } from './mesreservations.constants';
import { FavoriCard, ReservationCard } from './components/ReservationCard';
import {
  PayModal,
  PriceModal,
  RescheduleModal,
  ConfirmModal,
  LitigeModal
} from './components/ReservationModals';

export default function MesReservations() {
  const { user } = useAuth();
  const [reservations,  setReservations]  = useState([]);
  const [favoris,       setFavoris]       = useState([]);
  const [loading,       setLoading]       = useState(true);
  const [activeTab,     setActiveTab]     = useState('toutes');
  const [expanded,      setExpanded]      = useState(null);
  const [refreshing,    setRefreshing]    = useState(false);
  const pollingRef = useRef(null);

  // Modals state
  const [payModal,      setPayModal]      = useState(null);
  const [priceModal,    setPriceModal]    = useState(null);
  const [rescheduleModal, setRescheduleModal] = useState(null);
  const [confirmModal,  setConfirmModal]  = useState(null); // { id, action }
  const [litigeModal,   setLitigeModal]   = useState(null);

  const [toast,         setToast]         = useState(null);
  const [gpsReservation, setGpsReservation] = useState(null);

  const fetchReservations = useCallback(async () => {
    try {
      const r = await api.get('/reservations/');
      setReservations(r.data);
      await cacheItems('reservations', r.data);
    } catch (err) {
      console.warn('[Offline] Failed to fetch reservations, loading cached:', err);
      const cached = await getCachedItems('reservations');
      setReservations(cached);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const r = await api.get('/reservations/');
      setReservations(r.data);
    } catch (e) {}
    finally { setRefreshing(false); }
  }, []);

  useEffect(() => {
    fetchReservations();

    if (user && user.type_compte === 'client') {
      api.get('/favoris/')
          .then(r => setFavoris(r.data || []))
          .catch(console.error);
    }

    const handleNotif = (e) => {
      const data = e.detail;
      if (data && (data.notif_type === 'reservation' || data.notif_type === 'chat' || data.notif_type === 'systeme')) {
        fetchReservations();
      }
    };

    const handleSyncComplete = (e) => {
      if (e.detail?.type === 'reservation') {
        fetchReservations();
      }
    };

    // Mise à jour en temps réel du statut sans rechargement complet
    const handleStatusUpdate = (e) => {
      const { reservation_id, statut } = e.detail || {};
      if (reservation_id && statut) {
        setReservations(prev =>
          prev.map(r => Number(r.id) === Number(reservation_id) ? { ...r, statut } : r)
        );
        // Rechargement complet après 500ms pour synchroniser tous les champs
        setTimeout(fetchReservations, 500);
      }
    };

    window.addEventListener('app_notification', handleNotif);
    window.addEventListener('offline_sync_completed', handleSyncComplete);
    window.addEventListener('reservation_status_update', handleStatusUpdate);

    // Refresh immédiat au retour sur l'onglet / l'app mobile
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchReservations();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    // ── Polling de fallback toutes les 10s si WebSocket indisponible ──
    pollingRef.current = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchReservations();
      }
    }, 10000);

    return () => {
      window.removeEventListener('app_notification', handleNotif);
      window.removeEventListener('offline_sync_completed', handleSyncComplete);
      window.removeEventListener('reservation_status_update', handleStatusUpdate);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, [user, fetchReservations]);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const filtered = activeTab === 'toutes' ? reservations : reservations.filter(r => r.statut === activeTab);
  const counts = Object.fromEntries(
    TABS.map(t => [
      t.key,
      t.key === 'toutes'
        ? reservations.length
        : t.key === 'favoris'
        ? favoris.length
        : reservations.filter(r => r.statut === t.key).length
    ])
  );

  if (loading) {
    return (
      <div className="mr-loader-container">
        <div className="mr-loader-spin" />
        <p className="mr-loader-text">Chargement des réservations…</p>
      </div>
    );
  }

  return (
    <>
      <div className="mr-page">
        {/* Hero */}
        <div className="mr-hero">
          <div className="container">
            <div className="mr-hero-inner" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                <div className="mr-hero-icon">
                  <i className="bi bi-calendar-check-fill" />
                </div>
                <div>
                  <h1 className="mr-hero-title">Mes Réservations</h1>
                  <p className="mr-hero-sub">
                    {reservations.length} réservation{reservations.length > 1 ? 's' : ''} au total
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleRefresh}
                disabled={refreshing}
                style={{
                  background: 'rgba(255, 255, 255, 0.12)',
                  border: 'none',
                  borderRadius: '50%',
                  width: 42,
                  height: 42,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white',
                  cursor: refreshing ? 'not-allowed' : 'pointer',
                  fontSize: '1.25rem',
                  transition: 'all 0.2s',
                  boxShadow: '0 4px 10px rgba(0,0,0,0.15)',
                  opacity: refreshing ? 0.6 : 1
                }}
                title="Actualiser"
              >
                <i className={`bi bi-arrow-clockwise${refreshing ? ' spin-icon' : ''}`} />
              </button>
            </div>
          </div>
        </div>

        {/* Tabs flottants */}
        <div className="mr-tabs-wrapper">
          <div className="mr-tabs-container">
            <div className="mr-tabs-scroll">
              {TABS.map(t => (
                <button
                  key={t.key}
                  type="button"
                  className="mr-tab"
                  onClick={() => setActiveTab(t.key)}
                  style={{
                    flexShrink: 0,
                    padding: '8px 14px',
                    borderRadius: 50,
                    background: activeTab === t.key ? 'var(--primary-color)' : 'var(--bg-card)',
                    border: '1.5px solid',
                    borderColor: activeTab === t.key ? 'var(--primary-color)' : 'var(--border-light)',
                    color: activeTab === t.key ? '#fff' : 'var(--text-muted)',
                    fontSize: '.78rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    whiteSpace: 'nowrap',
                    boxShadow: '0 2px 10px rgba(2,132,199,.1)'
                  }}
                >
                  <i className={`bi bi-${t.icon}`} />
                  {t.label}
                  <span
                    style={{
                      background: activeTab === t.key ? 'rgba(255,255,255,.2)' : 'var(--primary-light)',
                      color: activeTab === t.key ? '#fff' : 'var(--primary-color)',
                      borderRadius: 50,
                      padding: '1px 7px',
                      fontSize: '.7rem',
                      fontWeight: 700
                    }}
                  >
                    {counts[t.key]}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Liste */}
        <div className="mr-list-container">
          {activeTab === 'favoris' ? (
            favoris.length === 0 ? (
              <div className="mr-empty-container">
                <div className="mr-empty-icon-wrap" style={{ background: '#fee2e2' }}>
                  <i className="bi bi-heart-fill" style={{ fontSize: '2.2rem', color: '#f43f5e' }} />
                </div>
                <h4 className="mr-empty-title">Aucun favori</h4>
                <p className="mr-empty-text">Vous n'avez pas encore de prestataires favoris.</p>
                <Link to="/prestataires" className="mr-empty-btn">
                  <i className="bi bi-people" /> Voir les prestataires
                </Link>
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
                  gap: 20,
                  animation: 'fadeUp .4s ease'
                }}
              >
                {favoris.map(fav => (
                  <FavoriCard
                    key={fav.id}
                    fav={fav}
                    setFavoris={setFavoris}
                    showToast={showToast}
                  />
                ))}
              </div>
            )
          ) : filtered.length === 0 ? (
            <div className="mr-empty-container">
              <div className="mr-empty-icon-wrap" style={{ background: 'var(--primary-light)' }}>
                <i className="bi bi-calendar-x" style={{ fontSize: '2.2rem', color: 'var(--primary-color)' }} />
              </div>
              <h4 className="mr-empty-title">Aucune réservation</h4>
              <p className="mr-empty-text">
                {activeTab !== 'toutes'
                  ? `Aucune réservation "${STATUT[activeTab]?.label?.toLowerCase()}"`
                  : "Vous n'avez pas encore de réservation."}
              </p>
              <Link to="/services" className="mr-empty-btn">
                <i className="bi bi-search" /> Voir les services
              </Link>
            </div>
          ) : (
            filtered.map((r, idx) => (
              <ReservationCard
                key={r.id}
                r={r}
                idx={idx}
                isOpen={expanded === r.id}
                onToggleExpand={() => setExpanded(expanded === r.id ? null : r.id)}
                user={user}
                setPayModal={setPayModal}
                setPriceModal={setPriceModal}
                setConfirmModal={setConfirmModal}
                setLitigeModal={setLitigeModal}
                setRescheduleModal={setRescheduleModal}
                setGpsReservation={setGpsReservation}
                setReservations={setReservations}
                showToast={showToast}
              />
            ))
          )}
        </div>
      </div>

      {/* Modals */}
      {payModal && (
        <PayModal
          reservation={payModal}
          onClose={() => setPayModal(null)}
          setReservations={setReservations}
          showToast={showToast}
        />
      )}

      {priceModal && (
        <PriceModal
          reservation={priceModal}
          onClose={() => setPriceModal(null)}
          setReservations={setReservations}
          showToast={showToast}
        />
      )}

      {rescheduleModal && (
        <RescheduleModal
          reservation={rescheduleModal}
          onClose={() => setRescheduleModal(null)}
          setReservations={setReservations}
          showToast={showToast}
        />
      )}

      {confirmModal && (
        <ConfirmModal
          confirmInfo={confirmModal}
          onClose={() => setConfirmModal(null)}
          setReservations={setReservations}
          showToast={showToast}
        />
      )}

      {litigeModal && (
        <LitigeModal
          reservation={litigeModal}
          onClose={() => setLitigeModal(null)}
          setReservations={setReservations}
          showToast={showToast}
        />
      )}

      {/* Toast */}
      {toast && (
        <div className="mr-toast" style={{ position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)', background: toast.type === 'error' ? '#dc2626' : 'var(--text-dark)', color: '#fff', borderRadius: 14, padding: '12px 24px', fontWeight: 600, fontSize: '.88rem', zIndex: 10000, boxShadow: '0 8px 28px rgba(0,0,0,.25)', animation: 'toastIn .3s ease', whiteSpace: 'nowrap' }}>
          {toast.type === 'success' ? '✅ ' : '❌ '}{toast.msg}
        </div>
      )}

      {/* GPS Interne */}
      {gpsReservation && (
        <LeafletGPSInterne
          atelier={gpsReservation}
          onClose={() => setGpsReservation(null)}
        />
      )}
    </>
  );
}