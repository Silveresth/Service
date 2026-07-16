import { useState, useEffect, useMemo } from 'react';
import api from '../api/axios';
import { TESTIMONIALS } from '../pages/public/home.constants';
import { getInitials } from '../utils/formatters';

/**
 * Custom hook managing the Home page logic, including service recommendations,
 * provider ratings/evaluations and testimonial rotation.
 *
 * @returns {object} States and handlers for public Home page
 */
export default function useHome() {
  const [allServices, setAllServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [testimonials, setTestimonials] = useState(TESTIMONIALS);
  const [activeTestimonial, setActiveTestimonial] = useState(0);

  const proServices = useMemo(() => {
    return allServices.filter(s =>
      s.prestataire &&
      (s.prestataire.type_abonnement === 'pro' || s.prestataire.type_abonnement === 'prestige')
    );
  }, [allServices]);

  const recommendedServices = useMemo(() => {
    const pro = allServices.filter(s =>
      s.prestataire &&
      (s.prestataire.type_abonnement === 'pro' || s.prestataire.type_abonnement === 'prestige')
    );
    const standard = allServices.filter(s =>
      !s.prestataire ||
      (s.prestataire.type_abonnement !== 'pro' && s.prestataire.type_abonnement !== 'prestige')
    );
    return [...pro, ...standard].slice(0, 6);
  }, [allServices]);

  useEffect(() => {
    if (testimonials.length <= 1) return;
    const timer = setInterval(() => {
      setActiveTestimonial(prev => (prev + 1) % testimonials.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [testimonials.length]);

  useEffect(() => {
    api.get('/services/')
      .then(r => {
        setAllServices(r.data);
      })
      .catch(console.error)
      .finally(() => setLoading(false));

    api.get('/evaluations/')
      .then(r => {
        if (r.data && r.data.length > 0) {
          const mapped = r.data.map(evalItem => ({
            name: evalItem.client || 'Client anonyme',
            role: evalItem.service_nom ? `Client (${evalItem.service_nom})` : 'Client',
            text: evalItem.commentaire || 'Aucun commentaire laissé.',
            rating: evalItem.note || 5,
            avatar: getInitials(evalItem.client || 'Client anonyme')
          }));

          if (mapped.length < 3) {
            const combined = [...mapped, ...TESTIMONIALS.slice(mapped.length)];
            setTestimonials(combined);
          } else {
            setTestimonials(mapped.slice(0, 6));
          }
        }
      })
      .catch(console.error);
  }, []);

  return {
    allServices,
    loading,
    testimonials,
    activeTestimonial,
    setActiveTestimonial,
    proServices,
    recommendedServices,
  };
}
