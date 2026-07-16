import { useState, useEffect } from 'react';
import api from '../api/axios';

/**
 * Custom hook to manage Admin litigation list and dispute resolution states.
 *
 * @returns {object} States and handlers for litigation control
 */
export default function useAdminLitiges() {
  const [litiges, setLitiges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [arbitrageModal, setArbitrageModal] = useState(null);
  const [decision, setDecision] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [detailModal, setDetailModal] = useState(null);

  const loadLitiges = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/admin/all_litiges/');
      setLitiges(res.data || []);
    } catch (err) {
      setError(err.response?.data?.detail || 'Erreur lors du chargement des litiges');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLitiges();
  }, []);

  const handleResoudre = async (type) => {
    if (!decision.trim()) {
      alert('Veuillez rediger une decision d arbitrage avant de valider.');
      return;
    }
    setSubmitting(true);
    const endpoint =
      type === 'rembourser'
        ? `/admin/${arbitrageModal.id}/resoudre-litige-rembourser/`
        : `/admin/${arbitrageModal.id}/resoudre-litige-liberer/`;
    try {
      await api.post(endpoint, { decision });
      alert(
        type === 'rembourser'
          ? 'Litige resolu : le client sera rembourse.'
          : 'Litige resolu : les fonds sont liberes au prestataire.'
      );
      setArbitrageModal(null);
      setDecision('');
      loadLitiges();
    } catch (err) {
      alert(err.response?.data?.error || 'Erreur lors de la resolution du litige.');
    } finally {
      setSubmitting(false);
    }
  };

  return {
    litiges,
    loading,
    error,
    arbitrageModal,
    setArbitrageModal,
    decision,
    setDecision,
    submitting,
    detailModal,
    setDetailModal,
    loadLitiges,
    handleResoudre,
  };
}
