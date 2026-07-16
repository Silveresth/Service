import { useState, useEffect, useCallback } from 'react';
import api from '../api/axios';

/**
 * Custom hook to manage Service Detail state and API interactions.
 *
 * @param {string|number} id   - The service ID
 * @param {object|null}   user - The authenticated user object
 * @returns {object} State and handler functions for the service detail page
 */
export default function useServiceDetail(id, user) {
  const [service, setService] = useState(null);
  const [evaluations, setEvaluations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showEval, setShowEval] = useState(false);
  const [eligibleId, setEligibleId] = useState(null);

  const fetchData = useCallback(() => {
    setLoading(true);
    Promise.all([
      api.get(`/services/${id}/`),
      api.get(`/evaluations/?service=${id}`).catch(() => ({ data: [] })),
      user ? api.get('/reservations/').catch(() => ({ data: [] })) : Promise.resolve({ data: [] })
    ])
      .then(([sRes, eRes, rRes]) => {
        setService(sRes.data);
        const evals = eRes.data?.results ?? eRes.data ?? [];
        setEvaluations(Array.isArray(evals) ? evals : []);
        const reservations = Array.isArray(rRes.data) ? rRes.data : (rRes.data?.results ?? []);
        const eligible = reservations.find(r =>
          (r.service?.id === parseInt(id) || r.service === parseInt(id)) &&
          ['confirmee', 'terminee'].includes(r.statut) && !r.evaluation
        );
        setEligibleId(eligible?.id || null);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [id, user]);

  useEffect(() => {
    if (id) {
      fetchData();
    }
  }, [id, fetchData]);

  const avgNote = evaluations.length
    ? (evaluations.reduce((acc, ev) => acc + ev.note, 0) / evaluations.length).toFixed(1)
    : null;

  const noteDist = [5, 4, 3, 2, 1].map(n => ({
    n,
    count: evaluations.filter(e => e.note === n).length,
    pct: evaluations.length ? Math.round((evaluations.filter(e => e.note === n).length / evaluations.length) * 100) : 0
  }));

  const gradients = [
    'linear-gradient(135deg, #0f172a 0%, var(--primary-color) 100%)',
    'linear-gradient(135deg, var(--text-dark) 0%, #4f46e5 100%)',
    'linear-gradient(135deg, #0f172a 0%, #10b981 100%)',
    'linear-gradient(135deg, #1e1b4b 0%, #db2777 100%)',
    'linear-gradient(135deg, #180828 0%, #7c3aed 100%)',
  ];
  const gradIdx = service?.id ? (service.id % gradients.length) : 0;

  return {
    service,
    evaluations,
    loading,
    showEval,
    setShowEval,
    eligibleId,
    avgNote,
    noteDist,
    gradients,
    gradIdx,
    fetchData,
  };
}
