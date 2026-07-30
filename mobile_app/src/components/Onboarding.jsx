import React, { useState } from 'react';

const ONBOARDING_SLIDES = [
  {
    image: 'https://images.unsplash.com/photo-1581092921461-eab62e97a780?auto=format&fit=crop&w=800&q=80',
    icon: 'bi-search',
    title: 'Trouvez un artisan de confiance',
    description: 'Recherchez parmi des centaines de professionnels vérifiés au Togo (plombiers, électriciens, mécaniciens, maçons...).',
  },
  {
    image: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=800&q=80',
    icon: 'bi-chat-dots-fill',
    title: 'Discutez et négociez en direct',
    description: 'Échangez des messages avec les artisans pour préciser vos besoins et obtenir un devis personnalisé.',
  },
  {
    image: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=800&q=80',
    icon: 'bi-shield-fill-check',
    title: 'Prestations 100% sécurisées',
    description: 'Payez en toute sécurité via T-Money ou Flooz. Laissez une évaluation pour récompenser le travail bien fait.',
  }
];

export default function Onboarding({ onFinish }) {
  const [current, setCurrent] = useState(0);

  const handleNext = () => {
    if (current < ONBOARDING_SLIDES.length - 1) {
      setCurrent(current + 1);
    } else {
      onFinish();
    }
  };

  const handlePrev = () => {
    if (current > 0) {
      setCurrent(current - 1);
    }
  };

  const slide = ONBOARDING_SLIDES[current];

  return (
    <div style={{
      minHeight: '100vh',
      background: '#0d1527',
      color: '#f8fafc',
      display: 'flex',
      flexDirection: 'column',
      padding: '24px 20px 32px',
      position: 'relative'
    }}>
      {/* Top Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div style={{
          background: 'rgba(2, 132, 199, 0.15)',
          padding: '6px 14px',
          borderRadius: 14,
          fontSize: '0.85rem',
          fontWeight: 800,
          color: '#38bdf8',
          border: '1.5px solid rgba(2, 132, 199, 0.25)'
        }}>
          Service Market
        </div>
        <button
          onClick={onFinish}
          style={{
            background: 'rgba(255,255,255,0.04)',
            border: '1px solid rgba(255,255,255,0.08)',
            padding: '8px 18px',
            borderRadius: 50,
            fontSize: '0.88rem',
            fontWeight: 700,
            color: '#94a3b8',
            cursor: 'pointer'
          }}
        >
          Passer
        </button>
      </div>

      {/* Main Image Frame */}
      <div style={{
        position: 'relative',
        borderRadius: 28,
        overflow: 'hidden',
        height: '340px',
        marginBottom: 20,
        boxShadow: '0 12px 32px rgba(0,0,0,0.5)',
        border: '1px solid rgba(255,255,255,0.05)'
      }}>
        <img
          src={slide.image}
          alt={slide.title}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
        <div style={{
          position: 'absolute',
          bottom: 16,
          right: 16,
          width: 52,
          height: 52,
          borderRadius: 18,
          background: 'linear-gradient(135deg, #0284c7, #4f46e5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'white',
          fontSize: '1.4rem',
          boxShadow: '0 8px 20px rgba(2, 132, 199, 0.4)'
        }}>
          <i className={`bi ${slide.icon}`} />
        </div>
      </div>

      {/* White Bottom Info Card */}
      <div style={{
        background: '#172133',
        borderRadius: 28,
        padding: '24px 22px',
        marginBottom: 'auto',
        border: '1px solid rgba(255,255,255,0.05)',
        boxShadow: '0 10px 30px rgba(0,0,0,0.3)'
      }}>
        <h2 style={{
          fontFamily: 'Outfit, sans-serif',
          fontWeight: 800,
          fontSize: '1.35rem',
          lineHeight: 1.3,
          color: '#f8fafc',
          marginBottom: 12
        }}>
          {slide.title}
        </h2>
        <p style={{
          fontSize: '0.88rem',
          color: '#94a3b8',
          lineHeight: 1.5,
          margin: 0
        }}>
          {slide.description}
        </p>
      </div>

      {/* Navigation Footer */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 20
      }}>
        <button
          onClick={handlePrev}
          disabled={current === 0}
          style={{
            width: 48,
            height: 48,
            borderRadius: 16,
            background: '#172133',
            border: '1px solid rgba(255,255,255,0.08)',
            color: current === 0 ? '#475569' : '#f8fafc',
            fontSize: '1.2rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: current === 0 ? 'default' : 'pointer'
          }}
        >
          <i className="bi bi-arrow-left" />
        </button>

        {/* Progress Dots */}
        <div style={{ display: 'flex', gap: 6 }}>
          {ONBOARDING_SLIDES.map((_, idx) => (
            <div
              key={idx}
              style={{
                width: idx === current ? 10 : 8,
                height: 8,
                borderRadius: 4,
                background: idx === current ? '#38bdf8' : '#475569',
                transition: 'all 0.2s'
              }}
            />
          ))}
        </div>

        {/* Next Button */}
        <button
          onClick={handleNext}
          style={{
            padding: '14px 24px',
            borderRadius: 50,
            background: 'linear-gradient(135deg, #0284c7 0%, #4f46e5 100%)',
            border: 'none',
            color: 'white',
            fontFamily: 'Plus Jakarta Sans, sans-serif',
            fontWeight: 700,
            fontSize: '0.92rem',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            cursor: 'pointer',
            boxShadow: '0 6px 20px rgba(2,132,199,0.35)'
          }}
        >
          {current === ONBOARDING_SLIDES.length - 1 ? (
            <>Commencer <i className="bi bi-arrow-right" /></>
          ) : (
            <>Suivant <i className="bi bi-arrow-right" /></>
          )}
        </button>
      </div>
    </div>
  );
}
