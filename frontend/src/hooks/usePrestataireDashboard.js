import { useEffect, useState } from 'react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

export default function usePrestataireDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [reservations, setRes] = useState([]);
  const [retraitHistory, setRetraitHistory] = useState([]);
  const [portfolioItems, setPortfolioItems] = useState([]);
  const [kycVerif, setKycVerif] = useState(null); // null | 'non_verifie' | 'en_cours' | 'verifie' | 'rejete'
  const [showKycModal, setShowKycModal] = useState(false);
  const [showPortfolioModal, setShowPortfolioModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(t);
  }, []);

  const fetchDashboardData = () => {
    Promise.all([
      api.get('/prestataires/stats/'),
      api.get('/reservations/').catch(() => ({ data: [] })),
      api.get('/retraits/').catch(() => ({ data: [] })),
    ]).then(([s, r, rt]) => {
      setStats(s.data);
      setRes((r.data || []).slice(0, 6));
      setRetraitHistory(rt.data || []);
      setPortfolioItems(s.data.portfolio || []);
      setKycVerif(s.data.statut_verification || 'non_verifie');
    }).catch(console.error).finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchDashboardData();

    const handleNotif = (e) => {
      const data = e.detail;
      if (data && (data.notif_type === 'reservation' || data.notif_type === 'retrait' || data.notif_type === 'chat' || data.notif_type === 'systeme')) {
        fetchDashboardData();
      }
    };

    window.addEventListener('app_notification', handleNotif);
    return () => {
      window.removeEventListener('app_notification', handleNotif);
    };
  }, []);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const confirmerRes = async (id) => {
    try {
      await api.patch(`/reservations/${id}/`, { statut: 'en_attente_paiement' });
      setRes(prev => prev.map(r => r.id === id ? { ...r, statut: 'en_attente_paiement' } : r));
      showToast('Réservation confirmée !');
    } catch {
      showToast('Erreur de confirmation.');
    }
  };

  const handleStatutChange = async (nextStatut) => {
    try {
      await api.post('/prestataires/modifier_statut/', { statut_activite: nextStatut });
      setStats(p => ({ ...p, statut_activite: nextStatut }));
      showToast('Statut de disponibilité mis à jour !');
    } catch {
      showToast('Erreur lors de la mise à jour du statut.');
    }
  };

  return {
    user,
    stats,
    setStats,
    reservations,
    setRes,
    retraitHistory,
    setRetraitHistory,
    portfolioItems,
    setPortfolioItems,
    kycVerif,
    setKycVerif,
    showKycModal,
    setShowKycModal,
    showPortfolioModal,
    setShowPortfolioModal,
    loading,
    toast,
    setToast,
    now,
    showToast,
    confirmerRes,
    handleStatutChange,
    fetchDashboardData
  };
}
