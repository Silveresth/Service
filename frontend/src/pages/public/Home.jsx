import { useState } from 'react';
import '../../styles/services.css';
import '../../styles/home.css';
import { useLanguage } from '../../context/LanguageContext';
import useHome from '../../hooks/useHome';
import HeroSection from './components/HeroSection';
import ProServicesSlider from './components/ProServicesSlider';
import PopularServices from './components/PopularServices';
import HowItWorks from './components/HowItWorks';
import TestimonialsCarousel from './components/TestimonialsCarousel';
import FaqSection from './components/FaqSection';
import CtaPrestataire from './components/CtaPrestataire';

export default function Home() {
  const { t } = useLanguage();
  const {
    loading,
    testimonials,
    activeTestimonial,
    setActiveTestimonial,
    proServices,
    recommendedServices,
  } = useHome();

  const [openFaq, setOpenFaq] = useState(null);

  const toggleFaq = (index) => {
    setOpenFaq(openFaq === index ? null : index);
  };

  return (
    <>
      {/* ── HERO SECTION ── */}
      <HeroSection t={t} />

      {/* ── SECTION PRO & PRESTIGE SERVICES ── */}
      <ProServicesSlider proServices={proServices} t={t} />

      {/* ── SERVICES POPULAIRES ── */}
      <PopularServices recommendedServices={recommendedServices} loading={loading} />

      {/* ── COMMENT ÇA MARCHE ── */}
      <HowItWorks />

      {/* ── TEMOIGNAGES CLIENTS ── */}
      <TestimonialsCarousel
        testimonials={testimonials}
        activeTestimonial={activeTestimonial}
        setActiveTestimonial={setActiveTestimonial}
      />

      {/* ── FAQ ACCORDEON INTERACTIVE ── */}
      <FaqSection openFaq={openFaq} toggleFaq={toggleFaq} />

      {/* ── CTA PRESTATAIRE BANNER ── */}
      <CtaPrestataire />
    </>
  );
}
