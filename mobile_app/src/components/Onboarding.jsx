import React, { useState } from 'react';

const ONBOARDING_SLIDES = [
  {
    svg: (
      <svg width="240" height="240" viewBox="0 0 200 200" fill="none" style={{ filter: 'drop-shadow(0px 10px 20px rgba(56, 189, 248, 0.2))' }}>
        <defs>
          <linearGradient id="grad1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#4f46e5" />
          </linearGradient>
        </defs>
        <circle cx="100" cy="100" r="70" fill="url(#grad1)" fillOpacity="0.08" />
        <circle cx="100" cy="100" r="50" stroke="url(#grad1)" strokeWidth="1.5" strokeDasharray="6 4" />
        <circle cx="90" cy="90" r="32" stroke="#38bdf8" strokeWidth="4" fill="#1e293b" />
        <path d="M115 115 L150 150" stroke="#38bdf8" strokeWidth="5.5" strokeLinecap="round" />
        {/* Gear represent artisan */}
        <path d="M90 73 L90 67 M90 113 L90 107 M73 90 L67 90 M113 90 L107 90 M78 78 L74 74 M102 102 L106 106 M78 102 L74 106 M102 78 L106 74" stroke="#4f46e5" strokeWidth="3" strokeLinecap="round" />
        <circle cx="90" cy="90" r="12" fill="#38bdf8" />
      </svg>
    ),
    icon: 'bi-search',
    title: 'Trouvez un artisan de confiance',
    description: 'Recherchez parmi des centaines de professionnels vérifiés au Togo (plombiers, électriciens, mécaniciens, maçons...).',
  },
  {
    svg: (
      <svg width="240" height="240" viewBox="0 0 200 200" fill="none" style={{ filter: 'drop-shadow(0px 10px 20px rgba(79, 70, 229, 0.2))' }}>
        <defs>
          <linearGradient id="grad2" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#818cf8" />
            <stop offset="100%" stopColor="#ec4899" />
          </linearGradient>
        </defs>
        <rect x="35" y="45" width="90" height="60" rx="14" fill="#1e293b" stroke="url(#grad2)" strokeWidth="2" />
        <path d="M45 60 H115 M45 75 H95 M45 90 H75" stroke="#f8fafc" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
        
        <rect x="75" y="95" width="90" height="60" rx="14" fill="#818cf8" />
        <path d="M85 110 H155 M85 125 H145 M85 140 H115" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
        
        {/* Small dots for active chat */}
        <circle cx="100" cy="125" r="3" fill="#ffffff" />
        <circle cx="110" cy="125" r="3" fill="#ffffff" />
        <circle cx="120" cy="125" r="3" fill="#ffffff" />
      </svg>
    ),
    icon: 'bi-chat-dots-fill',
    title: 'Discutez et négociez en direct',
    description: 'Échangez des messages avec les artisans pour préciser vos besoins et obtenir un devis personnalisé.',
  },
  {
    svg: (
      <svg width="240" height="240" viewBox="0 0 200 200" fill="none" style={{ filter: 'drop-shadow(0px 10px 20px rgba(16, 185, 129, 0.2))' }}>
        <defs>
          <linearGradient id="grad3" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#34d399" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>
        </defs>
        <circle cx="100" cy="100" r="75" fill="#1e293b" stroke="url(#grad3)" strokeWidth="2" />
        {/* Shield */}
        <path d="M100 50 C125 50 135 60 135 60 C135 95 120 125 100 135 C80 125 65 95 65 60 C65 60 75 50 100 50 Z" fill="url(#grad3)" />
        {/* Checkmark */}
        <path d="M85 92 L96 103 L118 78" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        {/* Safe lock symbols */}
        <rect x="75" y="145" width="50" height="12" rx="4" fill="#34d399" fillOpacity="0.4" />
      </svg>
    ),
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
      background: 'var(--mb-bg)',
      color: 'var(--mb-text-main)',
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
        {slide.svg ? (
          <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#111827' }}>
            {slide.svg}
          </div>
        ) : (
          <img
            src={slide.image}
            alt={slide.title}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        )}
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
        background: 'var(--mb-card)',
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
          color: 'var(--mb-text-main)',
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
            background: 'var(--mb-card)',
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
