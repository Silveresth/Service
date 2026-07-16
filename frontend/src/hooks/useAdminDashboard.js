/**
 * useAdminDashboard.js
 * Custom hook encapsulating all business logic for the Admin Dashboard page.
 * Extracts API calls, state management and computed data from AdminDashboard.jsx.
 */
import { useState, useEffect } from 'react';
import api from '../api/axios';
import { generateAdminReport } from '../pages/admin/adminReportGenerator';
import { MOIS } from '../pages/admin/admindashboard.constants';

/**
 * @returns {object} All state and handlers needed by AdminDashboard
 */
export default function useAdminDashboard() {
  const [stats, setStats]     = useState({
    services: [],
    comptes: [],
    total_comptes: 0,
    total_services: 0,
    total_reservations: 0,
    total_prestataires: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfMsg, setPdfMsg]         = useState('');
  const [mois, setMois]       = useState(new Date().getMonth() + 1);
  const [annee, setAnnee]     = useState(new Date().getFullYear());

  const [retraits, setRetraits]   = useState([]);
  const [kycList, setKycList]     = useState([]);
  const [litigeList, setLitigeList] = useState([]);
  const [broadcastLoading, setBroadcastLoading] = useState(false);

  // ─── Fetch helpers ────────────────────────────────────────────────────────

  /**
   * Fetches main dashboard statistics, KYC list and active litigation list.
   */
  const fetchStats = () => {
    setLoading(true);
    api.get('/admin/stats/')
      .then(r => { setStats(r.data); setError(null); })
      .catch(() => setError('Impossible de récupérer les statistiques.'))
      .finally(() => setLoading(false));
    api.get('/admin/all_kyc/').then(r => setKycList(r.data || [])).catch(() => {});
    api.get('/admin/all_litiges/').then(r => setLitigeList(r.data || [])).catch(() => {});
  };

  /**
   * Fetches withdrawal (retrait) list.
   */
  const fetchRetraits = () => {
    api.get('/retraits/').then(r => setRetraits(r.data || [])).catch(() => {});
  };

  /**
   * Sends a broadcast notification to all users about a new app update.
   */
  const handleBroadcastUpdate = async () => {
    if (!window.confirm("Voulez-vous vraiment notifier tous les utilisateurs d'une mise à jour de l'application ?")) return;
    setBroadcastLoading(true);
    try {
      await api.post('/auth/broadcast_update/', {
        version: 'Nouvelle version',
        message: "Une nouvelle mise à jour de l'application est disponible. Veuillez la télécharger pour profiter des dernières fonctionnalités et corrections.",
        download_link: '/download/service_market.apk',
      });
      alert('Notification de mise à jour envoyée à tous les utilisateurs connectés.');
    } catch (err) {
      console.error(err);
      alert("Erreur lors de l'envoi de la notification.");
    } finally {
      setBroadcastLoading(false);
    }
  };

  /**
   * Triggers PDF report generation and download.
   */
  const downloadPDF = () => {
    generateAdminReport({ stats, mois, annee, retraits, kycList, litigeList, setPdfLoading, setPdfMsg });
  };

  /**
   * Returns the correct URL for the Django admin panel.
   * @returns {string}
   */
  const getAdminUrl = () => {
    const apiUrl = process.env.REACT_APP_API_URL;
    if (apiUrl) {
      return `${apiUrl.replace(/\/$/, '')}/admin/login/?next=/admin/`;
    }
    if (process.env.NODE_ENV === 'production') {
      return 'https://apk-back.onrender.com/admin/login/?next=/admin/';
    }
    return `http://${window.location.hostname}:8000/admin/login/?next=/admin/`;
  };

  // ─── Computed chart data ───────────────────────────────────────────────────

  /**
   * Builds the revenue area chart data from monthly stats.
   */
  const revenueData = (stats.revenue_monthly || Array(6).fill(0)).map((v, i) => ({
    month: MOIS[i],
    revenue: Number(v) || 0,
  }));

  /**
   * Builds the pie chart data from top services.
   */
  const buildPieData = (colors) =>
    (stats.top_services || []).slice(0, 5).map((s, i) => ({
      name: (s.nom || `Service ${i + 1}`).substring(0, 16),
      value: Number(s.revenue ?? s.prix ?? 0) || (i + 1) * 1000,
      fill: colors[i],
    }));

  /**
   * Builds the bar chart data from global platform stats.
   */
  const barData = [
    { name: 'Comptes',      value: stats.total_comptes || 0 },
    { name: 'Services',     value: stats.total_services || 0 },
    { name: 'Réservations', value: stats.total_reservations || 0 },
    { name: 'Prestataires', value: stats.total_prestataires || 0 },
  ];

  // ─── Effects ───────────────────────────────────────────────────────────────

  useEffect(() => {
    fetchStats();
    fetchRetraits();

    const refreshAll = () => {
      api.get('/admin/stats/').then(r => setStats(r.data)).catch(() => {});
      api.get('/retraits/').then(r => setRetraits(r.data || [])).catch(() => {});
      api.get('/admin/all_kyc/').then(r => setKycList(r.data || [])).catch(() => {});
      api.get('/admin/all_litiges/').then(r => setLitigeList(r.data || [])).catch(() => {});
    };

    const handleNotif = () => refreshAll();
    window.addEventListener('app_notification', handleNotif);
    return () => window.removeEventListener('app_notification', handleNotif);
  }, []);

  return {
    // State
    stats,
    loading,
    error,
    pdfLoading,
    pdfMsg,
    mois,
    setMois,
    annee,
    setAnnee,
    retraits,
    kycList,
    litigeList,
    broadcastLoading,
    // Handlers
    fetchStats,
    handleBroadcastUpdate,
    downloadPDF,
    getAdminUrl,
    // Computed
    revenueData,
    buildPieData,
    barData,
  };
}
