import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import MobileHeader from '../components/MobileHeader';
import MobileBottomNav from '../components/MobileBottomNav';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';

const CAT_COLORS = ['#10b981', '#0284c7', '#a855f7', '#f59e0b', '#ec4899', '#3b82f6'];

export default function HomeMobile() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [services, setServices] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  // Rafraîchissement silencieux (bouton "Actualiser") : on ne touche PAS à
  // `loading` ici, pour ne jamais réafficher les skeletons/loader — l'utilisateur
  // ne doit rien voir de différent pendant que les données se mettent à jour.
  const [refreshing, setRefreshing] = useState(false);

  // Fidélité points (clients only)
  const [fidelitePoints, setFidelitePoints] = useState(null);
  const isClient = user && !(user.type_compte === 'prestataire' || user.is_prestataire);

  const sortedServices = React.useMemo(() => {
    return [...services].sort((a, b) => {
      const planA = a.prestataire?.type_abonnement || 'standard';
      const planB = b.prestataire?.type_abonnement || 'standard';
      const rank = { prestige: 3, pro: 2, standard: 1, gratuit: 1 };
      return (rank[planB] || 1) - (rank[planA] || 1);
    });
  }, [services]);

  // Slider State
  const [currentSlide, setCurrentSlide] = useState(0);
  // Category grid pagination (6 per page = 3 columns × 2 rows)
  const [catPage, setCatPage] = useState(0);
  const CAT_PER_PAGE = 6;
  const slides = [
    {
      title: "Des artisans qualifiés à votre service",
      subtitle: "Plomberie, Électricité, Maçonnerie & plus",
      btnText: "Découvrir nos services",
      onClick: () => navigate('/services'),
      gradient: "linear-gradient(135deg, #0b1329 0%, #1e2b40 100%)",
      icon: "🛠️"
    },
    {
      title: "Besoin d'un dépannage en urgence ?",
      subtitle: "Trouvez un prestataire disponible immédiatement à Lomé",
      btnText: "Lancer Smart Match",
      onClick: () => navigate('/smart-match'),
      gradient: "linear-gradient(135deg, #0284c7 0%, #0c2340 100%)",
      icon: "⚡"
    },
    {
      title: "Votre avis compte pour la communauté",
      subtitle: "Évaluez vos prestations et aidez les autres clients",
      btnText: "Mes Réservations",
      onClick: () => navigate('/reservations'),
      gradient: "linear-gradient(135deg, #7c3aed 0%, #1e1b4b 100%)",
      icon: "⭐️"
    }
  ];

  // fetchHomeData(silent) : silent=true -> utilisé par le bouton "Actualiser",
  // ne déclenche AUCUN état de chargement visible (pas de skeleton, pas de spinner).
  // Les données sont simplement remplacées une fois arrivées, sans que
  // l'utilisateur ne remarque quoi que ce soit à l'écran.
  const fetchHomeData = React.useCallback((silent = false) => {
    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    return Promise.all([
      api.get('/services/'),
      api.get('/categories/')
    ])
      .then(([sRes, cRes]) => {
        setServices(sRes.data || []);
        setCategories(cRes.data || []);
      })
      .catch(err => console.error("Erreur de chargement home:", err))
      .finally(() => {
        if (silent) {
          setRefreshing(false);
        } else {
          setLoading(false);
        }
      });
  }, []);

  useEffect(() => {
    fetchHomeData(false);
  }, []);

  // Fetch fidélité points for clients
  useEffect(() => {
    if (!isClient) return;
    api.get('/fidelite/mes-points/')
      .then(res => setFidelitePoints(res.data))
      .catch(() => {});
  }, [isClient]);

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentSlide(prev => (prev + 1) % slides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [slides.length]);

  return (
    <>
      <MobileHeader onRefresh={() => fetchHomeData(true)} />

      <main className="mb-page" style={{ paddingBottom: 90 }}>


        {/* Dynamic Image Slider Banner */}
        <div style={{
          position: 'relative',
          height: 140,
          borderRadius: 20,
          overflow: 'hidden',
          marginBottom: 18,
          boxShadow: '0 8px 24px rgba(0,0,0,0.25)',
          border: '1.5px solid rgba(255,255,255,0.06)'
        }}>
          {slides.map((slide, index) => (
            <div
              key={index}
              style={{
                position: 'absolute',
                inset: 0,
                background: slide.gradient,
                padding: '18px 20px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                opacity: currentSlide === index ? 1 : 0,
                transform: `scale(${currentSlide === index ? 1 : 0.96})`,
                transition: 'opacity 0.6s ease, transform 0.6s ease',
                pointerEvents: currentSlide === index ? 'auto' : 'none',
                zIndex: currentSlide === index ? 2 : 1
              }}
            >
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <span style={{ fontSize: '2rem' }}>{slide.icon}</span>
                <div style={{ minWidth: 0 }}>
                  <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.05rem', fontWeight: 800, color: '#ffffff', margin: '0 0 3px', lineHeight: 1.25 }}>
                    {slide.title}
                  </h3>
                  <p style={{ color: '#94a3b8', fontSize: '0.78rem', margin: 0, lineHeight: 1.35, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {slide.subtitle}
                  </p>
                </div>
              </div>
              <button
                onClick={slide.onClick}
                style={{
                  background: 'rgba(255,255,255,0.12)',
                  border: '1px solid rgba(255,255,255,0.15)',
                  borderRadius: 10,
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '0.75rem',
                  padding: '6px 12px',
                  width: 'fit-content',
                  cursor: 'pointer',
                  transition: 'background 0.2s'
                }}
              >
                {slide.btnText} <i className="bi bi-arrow-right" />
              </button>
            </div>
          ))}

          {/* Dots Indicator */}
          <div style={{ position: 'absolute', bottom: 10, right: 16, display: 'flex', gap: 6, zIndex: 10 }}>
            {slides.map((_, idx) => (
              <div
                key={idx}
                onClick={() => setCurrentSlide(idx)}
                style={{
                  width: currentSlide === idx ? 16 : 6,
                  height: 6,
                  borderRadius: 3,
                  background: currentSlide === idx ? '#10b981' : 'rgba(255,255,255,0.3)',
                  transition: 'all 0.3s ease',
                  cursor: 'pointer'
                }}
              />
            ))}
          </div>
        </div>

        {/* Fidélité Points Mini-Badge (clients uniquement) */}
        {isClient && fidelitePoints !== null && (
          <div
            onClick={() => navigate('/mon-compte')}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: 'linear-gradient(135deg, rgba(99,102,241,0.12) 0%, rgba(16,185,129,0.08) 100%)',
              border: '1px solid rgba(99,102,241,0.22)',
              borderRadius: 16,
              padding: '10px 16px',
              marginBottom: 14,
              cursor: 'pointer',
              transition: 'opacity 0.2s'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: '1.4rem' }}>
                {fidelitePoints.points >= 10 ? '💎' : fidelitePoints.points >= 5 ? '🏆' : '⭐'}
              </span>
              <div>
                <div style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Points Fidélité
                </div>
                <div style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1rem', fontWeight: 800, color: '#ffffff', lineHeight: 1.2 }}>
                  {fidelitePoints.points}
                  <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#94a3b8', marginLeft: 4 }}>pts</span>
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{
                background: fidelitePoints.points >= 10 ? 'rgba(99,102,241,0.2)' : fidelitePoints.points >= 5 ? 'rgba(245,158,11,0.15)' : 'rgba(180,83,9,0.15)',
                color: fidelitePoints.points >= 10 ? '#818cf8' : fidelitePoints.points >= 5 ? '#fbbf24' : '#d97706',
                padding: '3px 9px',
                borderRadius: 8,
                fontSize: '0.7rem',
                fontWeight: 700
              }}>
                {fidelitePoints.points >= 10 ? 'Platine' : fidelitePoints.points >= 5 ? 'Or' : 'Bronze'}
              </span>
              <i className="bi bi-chevron-right" style={{ color: '#64748b', fontSize: '0.75rem' }} />
            </div>
          </div>
        )}

        {/* Banner Smart Match (matching Web NLP matching) */}
        <div
          onClick={() => navigate('/smart-match')}
          className="mb-card mb-card-green-glow"
          style={{
            background: 'linear-gradient(135deg, #0c2340 0%, #030712 100%)',
            border: '1px solid rgba(2, 132, 199, 0.2)',
            cursor: 'pointer',
            position: 'relative',
            overflow: 'hidden'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <span style={{
                background: 'rgba(56, 189, 248, 0.15)',
                color: '#38bdf8',
                padding: '4px 10px',
                borderRadius: 8,
                fontSize: '0.72rem',
                fontWeight: 800,
                textTransform: 'uppercase',
                letterSpacing: '0.05em'
              }}>
                Match Intelligent NLP
              </span>
              <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.2rem', fontWeight: 800, color: '#ffffff', margin: '8px 0 4px' }}>
                Recherche Vocale & Express
              </h3>
              <p style={{ color: '#94a3b8', fontSize: '0.82rem', margin: 0, lineHeight: 1.35 }}>
                Décrivez votre problème en 1 phrase, notre IA localise l'artisan idéal.
              </p>
            </div>
            <div style={{
              width: 48,
              height: 48,
              borderRadius: 16,
              background: 'linear-gradient(135deg, #0284c7, #4f46e5)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.4rem',
              flexShrink: 0,
              boxShadow: '0 6px 18px rgba(2, 132, 199, 0.3)'
            }}>
              <i className="bi bi-mic-fill" />
            </div>
          </div>
        </div>

        {/* Banner Carte des Ateliers */}
        <div
          onClick={() => navigate('/ateliers')}
          className="mb-card"
          style={{
            background: 'linear-gradient(135deg, #1e1b4b 0%, #0c0a0f 100%)',
            border: '1px solid rgba(168, 85, 247, 0.2)',
            cursor: 'pointer',
            position: 'relative',
            overflow: 'hidden',
            marginTop: 12
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <span style={{
                background: 'rgba(168, 85, 247, 0.15)',
                color: '#c084fc',
                padding: '4px 10px',
                borderRadius: 8,
                fontSize: '0.72rem',
                fontWeight: 800,
                textTransform: 'uppercase',
                letterSpacing: '0.05em'
              }}>
                Géolocalisation d'artisans
              </span>
              <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.2rem', fontWeight: 800, color: '#ffffff', margin: '8px 0 4px' }}>
                Carte des Ateliers
              </h3>
              <p style={{ color: '#94a3b8', fontSize: '0.82rem', margin: 0, lineHeight: 1.35 }}>
                Localisez visuellement les ateliers et salons des artisans à Lomé et à proximité.
              </p>
            </div>
            <div style={{
              width: 48,
              height: 48,
              borderRadius: 16,
              background: 'linear-gradient(135deg, #7c3aed, #db2777)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.4rem',
              flexShrink: 0,
              boxShadow: '0 6px 18px rgba(124, 58, 237, 0.3)'
            }}>
              <i className="bi bi-map" />
            </div>
          </div>
        </div>

        {/* Secteurs / Categories Section */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '14px 0 12px' }}>
          <h2 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.15rem', fontWeight: 800, color: '#f8fafc' }}>
            Secteurs de services
          </h2>
          <button
            onClick={() => navigate('/secteurs')}
            style={{ background: 'none', border: 'none', color: '#38bdf8', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer' }}
          >
            Voir tout
          </button>
        </div>

        {/* Categories Paginated Grid (3×2) */}
        {loading ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 20 }}>
            {[1,2,3,4,5,6].map(i => (
              <div key={i} style={{ background: '#172133', borderRadius: 16, height: 76, opacity: 0.5 }} />
            ))}
          </div>
        ) : (() => {
          const totalPages = Math.ceil(categories.length / CAT_PER_PAGE);
          const pageCategories = categories.slice(catPage * CAT_PER_PAGE, (catPage + 1) * CAT_PER_PAGE);
          return (
            <div style={{ marginBottom: 20 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
                {pageCategories.map((cat, idx) => {
                  const color = CAT_COLORS[(catPage * CAT_PER_PAGE + idx) % CAT_COLORS.length];
                  return (
                    <div
                      key={cat.id}
                      onClick={() => navigate(`/services?cat=${cat.id}`)}
                      style={{
                        background: '#172133',
                        border: `1px solid ${color}22`,
                        borderRadius: 16,
                        padding: '12px 8px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 7,
                        cursor: 'pointer',
                        transition: 'transform 0.15s, box-shadow 0.15s',
                        textAlign: 'center'
                      }}
                    >
                      <div style={{
                        width: 34,
                        height: 34,
                        borderRadius: 10,
                        background: `${color}18`,
                        color: color,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '1.1rem'
                      }}>
                        <i className={`bi ${cat.icone || 'bi-briefcase'}`} />
                      </div>
                      <span style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 700, fontSize: '0.72rem', color: '#f8fafc', lineHeight: 1.2 }}>
                        {cat.nom}
                      </span>
                    </div>
                  );
                })}
              </div>
              {/* Page dots */}
              {totalPages > 1 && (
                <div style={{ display: 'flex', justifyContent: 'center', gap: 7, marginTop: 14 }}>
                  {Array.from({ length: totalPages }).map((_, i) => (
                    <button
                      key={i}
                      onClick={() => setCatPage(i)}
                      style={{
                        width: catPage === i ? 20 : 7,
                        height: 7,
                        borderRadius: 4,
                        background: catPage === i ? '#10b981' : 'rgba(255,255,255,0.2)',
                        border: 'none',
                        cursor: 'pointer',
                        padding: 0,
                        transition: 'all 0.3s ease'
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })()}

        {/* Recommended Services Section */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '14px 0 12px' }}>
          <h2 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.15rem', fontWeight: 800, color: '#f8fafc' }}>
            Sélection de prestataires
          </h2>
          <button
            onClick={() => navigate('/services')}
            style={{ background: 'none', border: 'none', color: '#38bdf8', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer' }}
          >
            Explorer
          </button>
        </div>

        {/* Services List Vertical cards */}
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[1, 2].map(i => (
              <div key={i} style={{ background: '#172133', borderRadius: 16, height: 100, opacity: 0.5 }} />
            ))}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {sortedServices.slice(0, 5).map((svc) => {
              const isPres = svc.prestataire?.type_abonnement === 'prestige';
              const isPro = svc.prestataire?.type_abonnement === 'pro';
              const isPremium = isPres || isPro;
              return (
                <div
                  key={svc.id}
                  onClick={() => navigate(`/services/${svc.id}`)}
                  style={{
                    background: isPremium ? 'linear-gradient(145deg, #1e293b, #172133)' : '#172133',
                    border: isPres ? '1px solid #fbbf24' : (isPro ? '1px solid #22c55e' : '1px solid rgba(255,255,255,0.06)'),
                    boxShadow: isPres ? '0 4px 15px rgba(251, 191, 36, 0.15)' : (isPro ? '0 4px 15px rgba(34, 197, 94, 0.1)' : 'none'),
                    borderRadius: 18,
                    padding: 14,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    cursor: 'pointer'
                  }}
                >
                  {/* Image Placeholder */}
                  <div style={{
                    width: 50,
                    height: 50,
                    borderRadius: 14,
                    background: 'linear-gradient(135deg, #0f172a, #0284c7)',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '1.3rem',
                    flexShrink: 0
                  }}>
                    <i className={`bi ${svc.categorie?.icone || 'bi-briefcase'}`} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <h4 style={{ margin: '0 0 4px', fontSize: '0.92rem', fontWeight: 800, color: '#f8fafc', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {svc.nom}
                    </h4>
                    <div style={{ color: '#94a3b8', fontSize: '0.74rem', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span>{svc.prestataire_nom || svc.prestataire?.user?.first_name || 'Artisan certifié'}</span>
                      {isPres && (
                        <span style={{ background: 'rgba(251,191,36,0.15)', color: '#fbbf24', padding: '1px 5px', borderRadius: 4, fontSize: '0.6rem', fontWeight: 800 }}>
                          <i className="bi bi-gem" style={{ marginRight: 2 }} />Prestige
                        </span>
                      )}
                      {isPro && (
                        <span style={{ background: 'rgba(34,197,94,0.15)', color: '#22c55e', padding: '1px 5px', borderRadius: 4, fontSize: '0.6rem', fontWeight: 800 }}>
                          <i className="bi bi-patch-check-fill" style={{ marginRight: 2 }} />Pro
                        </span>
                      )}
                      {svc.note_avg && (
                        <span style={{ color: '#f59e0b', display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                          <i className="bi bi-star-fill" style={{ fontSize: '0.68rem' }} /> {parseFloat(svc.note_avg).toFixed(1)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <span style={{ fontWeight: 800, color: '#38bdf8', fontSize: '0.9rem' }}>
                      {svc.tarif ? `${parseFloat(svc.tarif).toLocaleString('fr-FR')} F` : 'Sur devis'}
                    </span>
                    <i className="bi bi-chevron-right" style={{ color: '#475569', fontSize: '0.85rem', display: 'block', marginTop: 4 }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      <MobileBottomNav />


    </>
  );
}
