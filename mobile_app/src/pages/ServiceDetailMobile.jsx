import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import MobileHeader from '../components/MobileHeader';
import MobileBottomNav from '../components/MobileBottomNav';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import LeafletGPSInterne from '../components/LeafletGPSInterne';

export default function ServiceDetailMobile() {
  const navigate = useNavigate();
  const { id } = useParams();
  const { user } = useAuth();
  const [service, setService] = useState(null);
  const [evaluations, setEvaluations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [liked, setLiked] = useState(false);
  const [activeTab, setActiveTab] = useState('description'); // 'description' | 'prestataire' | 'avis'
  const [atelier, setAtelier] = useState(null);
  const [gpsAtelier, setGpsAtelier] = useState(null);

  // Signalement (reporting)
  const [showReport, setShowReport] = useState(false);
  const [reportMotif, setReportMotif] = useState('Tarif abusif');
  const [reportJustification, setReportJustification] = useState('');
  const [reportLoading, setReportLoading] = useState(false);
  const [reportSuccess, setReportSuccess] = useState(false);
  const [reportError, setReportError] = useState('');

  const handleSendReport = async () => {
    if (!reportJustification.trim()) {
      setReportError('Veuillez fournir une justification.');
      return;
    }
    setReportError('');
    setReportLoading(true);
    try {
      await api.post('/signalements/', {
        prestataire: service.prestataire.id,
        motif: reportMotif,
        justification: reportJustification.trim()
      });
      setReportSuccess(true);
      setReportJustification('');
      setTimeout(() => {
        setShowReport(false);
        setReportSuccess(false);
      }, 2000);
    } catch (err) {
      setReportError(err.response?.data?.error || 'Erreur lors de l’envoi du signalement.');
    } finally {
      setReportLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.get(`/services/${id}/`),
      api.get(`/evaluations/?service=${id}`).catch(() => ({ data: [] }))
    ])
      .then(([sRes, eRes]) => {
        setService(sRes.data);
        setEvaluations(eRes.data?.results || eRes.data || []);
      })
      .catch(err => console.error("Erreur de chargement du service:", err))
      .finally(() => setLoading(false));
  }, [id]);

  // Load favorites to see if this provider is favorited
  useEffect(() => {
    if (!user || !service?.prestataire?.id) return;
    api.get('/favoris/')
      .then(res => {
        const list = res.data || [];
        const isFavorited = list.some(f => f.prestataire === service.prestataire.id);
        setLiked(isFavorited);
      })
      .catch(err => console.error("Erreur chargement favoris:", err));
  }, [service, user]);

  const toggleFavorite = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    try {
      const res = await api.post('/favoris/toggle/', { prestataire: service.prestataire.id });
      if (res.data?.status === 'added') {
        setLiked(true);
      } else {
        setLiked(false);
      }
    } catch (err) {
      console.error("Erreur lors de la modification des favoris:", err);
    }
  };

  useEffect(() => {
    if (!service?.prestataire?.id) return;
    api.get('/ateliers/')
      .then(res => {
        const list = res.data || [];
        const match = list.find(a => a.est_actif && a.prestataire?.id === service.prestataire.id);
        if (match) setAtelier(match);
      })
      .catch(err => console.error("Erreur de chargement de l'atelier:", err));
  }, [service]);

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 16, background: 'var(--mb-bg)', color: 'var(--mb-text-main)' }}>
        <div style={{ width: 40, height: 40, borderRadius: '50%', border: '4px solid #1e293b', borderTopColor: '#38bdf8', animation: 'mbSpin .8s linear infinite' }} />
        <span style={{ fontSize: '0.9rem', color: 'var(--mb-text-muted)' }}>Chargement du service...</span>
        <style>{`
          @keyframes mbSpin { to { transform: rotate(360deg); } }
        `}</style>
      </div>
    );
  }

  if (!service) {
    return (
      <>
        <MobileHeader title="Détail" showBack={true} />
        <main className="mb-page" style={{ textAlign: 'center', padding: '40px 20px' }}>
          <div style={{ fontSize: '3rem', marginBottom: 12 }}>⚠️</div>
          <h3 style={{ color: 'var(--mb-text-main)', marginBottom: 8 }}>Service introuvable</h3>
          <button onClick={() => navigate('/services')} className="mb-btn mb-btn-primary">Retour aux services</button>
        </main>
      </>
    );
  }

  const avgNote = evaluations.length
    ? (evaluations.reduce((acc, curr) => acc + curr.note, 0) / evaluations.length).toFixed(1)
    : null;

  return (
    <>
      <MobileHeader
        title={service.nom}
        showBack={true}
      rightAction={
        <button
          onClick={toggleFavorite}
          style={{
            background: liked ? 'rgba(239,68,68,0.15)' : 'var(--mb-card)',
            border: `1px solid ${liked ? 'rgba(239,68,68,0.3)' : 'var(--mb-border)'}`,
            color: liked ? '#ef4444' : '#94a3b8',
            width: 40, height: 40,
            borderRadius: 12,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer'
          }}
        >
          <i className={`bi ${liked ? 'bi-heart-fill' : 'bi-heart'}`} style={{ fontSize: '1rem' }} />
        </button>
      }
      />

      <main className="mb-page" style={{ paddingBottom: 120 }}>
        {/* Service Hero Card */}
        <div style={{
          background: 'var(--mb-surface)',
          border: '1px solid var(--mb-border)',
          borderRadius: 24,
          height: 180,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 16,
          position: 'relative',
          overflow: 'hidden'
        }}>
          {service.image_url ? (
            <img src={service.image_url} alt={service.nom} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            <i className={`bi ${service.categorie?.icone || 'bi-briefcase'}`} style={{ fontSize: '3.5rem', color: '#0284c7', opacity: 0.4 }} />
          )}
          <span style={{
            position: 'absolute',
            top: 12, left: 12,
            background: service.disponibilite ? 'rgba(16,185,129,0.9)' : 'rgba(239,68,68,0.9)',
            backdropFilter: 'blur(4px)',
            color: '#fff',
            padding: '4px 10px',
            borderRadius: 8,
            fontWeight: 800,
            fontSize: '0.7rem'
          }}>
            {service.disponibilite ? '✓ Disponible' : '✗ Indisponible'}
          </span>
          {avgNote && (
            <div style={{
              position: 'absolute',
              top: 12, right: 12,
              background: 'rgba(12, 35, 64, 0.85)',
              backdropFilter: 'blur(4px)',
              color: '#f59e0b',
              padding: '4px 10px',
              borderRadius: 8,
              fontWeight: 800,
              fontSize: '0.72rem',
              display: 'flex', alignItems: 'center', gap: 4
            }}>
              <i className="bi bi-star-fill" /> {avgNote} ({evaluations.length})
            </div>
          )}
        </div>

        {/* Title, Category & Price */}
        <div style={{ marginBottom: 20 }}>
          <div style={{ color: '#38bdf8', fontSize: '0.78rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 4 }}>
            {service.categorie?.nom || 'Général'}
          </div>
          <h1 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.35rem', fontWeight: 800, color: 'var(--mb-text-main)', margin: '0 0 8px', lineHeight: 1.25 }}>
            {service.nom}
          </h1>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {service.prestataire?.photo_url ? (
                <img src={service.prestataire.photo_url} alt="" style={{ width: 28, height: 28, borderRadius: '50%', objectFit: 'cover', border: '2px solid rgba(56,189,248,0.3)' }} />
              ) : (
                <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'rgba(56,189,248,0.15)', color: '#38bdf8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.75rem' }}>
                  {(service.prestataire_nom || 'P')[0].toUpperCase()}
                </div>
              )}
              <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.82rem' }}>
                Par <span style={{ color: 'var(--mb-text-main)', fontWeight: 700 }}>{service.prestataire_nom || service.prestataire?.user?.first_name || 'Artisan certifié'}</span>
              </div>
            </div>
            <div style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.25rem', fontWeight: 800, color: '#38bdf8' }}>
              {service.tarif ? `${parseFloat(service.tarif).toLocaleString('fr-FR')} F` : 'Sur devis'}
            </div>
          </div>
        </div>

        {/* Tabs switcher */}
        <div style={{
          display: 'flex',
          borderBottom: '1px solid rgba(255,255,255,0.06)',
          marginBottom: 16
        }}>
          {['description', 'prestataire', 'portfolio', 'avis'].map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                flex: 1,
                padding: '12px 0',
                background: 'none',
                border: 'none',
                borderBottom: activeTab === tab ? '2px solid #38bdf8' : 'none',
                color: activeTab === tab ? '#38bdf8' : '#64748b',
                fontWeight: 700,
                fontSize: '0.88rem',
                cursor: 'pointer',
                textTransform: 'capitalize'
              }}
            >
              {tab === 'avis' ? `Avis (${evaluations.length})` : tab}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        {activeTab === 'description' && (
          <div className="mb-card" style={{ background: 'var(--mb-card)', lineHeight: 1.6, fontSize: '0.9rem', color: 'var(--mb-text-muted)' }}>
            <p style={{ margin: 0 }}>
              {service.description || 'Aucune description détaillée n’est renseignée pour ce service.'}
            </p>
          </div>
        )}

        {activeTab === 'prestataire' && (
          <div className="mb-card" style={{ background: 'var(--mb-card)', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{
                width: 46, height: 46, borderRadius: 14,
                background: 'rgba(56, 189, 248, 0.15)',
                color: '#38bdf8',
                display: 'flex', alignItems: 'center', justifyOrigin: 'center', justifyContent: 'center',
                fontWeight: 800, fontSize: '1.1rem'
              }}>
                {(service.prestataire_nom || 'P')[0].toUpperCase()}
              </div>
              <div>
                <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: 'var(--mb-text-main)' }}>
                  {service.prestataire_nom || 'Prestataire certifié'}
                </h4>
                <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: 'var(--mb-text-muted)' }}>
                  Membre vérifié Service Market Togo
                </p>
              </div>
            </div>
            {/* Moyens de paiement acceptés */}
            <div style={{
              marginTop: 2,
              background: 'rgba(56,189,248,0.06)',
              border: '1px solid rgba(56,189,248,0.15)',
              borderRadius: 14,
              padding: '12px 14px',
            }}>
              <div style={{ color: 'var(--mb-text-sub)', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }}>
                <i className="bi bi-credit-card-fill" style={{ marginRight: 5, color: '#38bdf8' }} />Modes de paiement acceptés
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {service.prestataire?.numero_flooz ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ width: 34, height: 34, borderRadius: 10, background: 'rgba(251,191,36,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <i className="bi bi-phone-fill" style={{ color: '#fbbf24', fontSize: '0.9rem' }} />
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, color: '#fbbf24', fontSize: '0.82rem' }}>Flooz (*155#)</div>
                      <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.75rem' }}>{service.prestataire.numero_flooz}</div>
                    </div>
                  </div>
                ) : null}
                {service.prestataire?.numero_mix ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ width: 34, height: 34, borderRadius: 10, background: 'rgba(56,189,248,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <i className="bi bi-phone-fill" style={{ color: '#38bdf8', fontSize: '0.9rem' }} />
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, color: '#38bdf8', fontSize: '0.82rem' }}>Mix by Yas (*145#)</div>
                      <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.75rem' }}>{service.prestataire.numero_mix}</div>
                    </div>
                  </div>
                ) : null}
                {!service.prestataire?.numero_flooz && !service.prestataire?.numero_mix && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ width: 34, height: 34, borderRadius: 10, background: 'rgba(16,185,129,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <i className="bi bi-cash-stack" style={{ color: '#10b981', fontSize: '0.9rem' }} />
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, color: '#10b981', fontSize: '0.82rem' }}>Espèces / Mobile Money</div>
                      <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.75rem' }}>Modalité à convenir avec le prestataire</div>
                    </div>
                  </div>
                )}
              </div>
            </div>
            {service.prestataire?.type_abonnement && (
              <div style={{
                background: service.prestataire.type_abonnement === 'prestige' ? 'rgba(251,191,36,0.1)' : 'rgba(34,197,94,0.1)',
                border: `1px solid ${service.prestataire.type_abonnement === 'prestige' ? 'rgba(251,191,36,0.2)' : 'rgba(34,197,94,0.2)'}`,
                color: service.prestataire.type_abonnement === 'prestige' ? '#fbbf24' : '#34d399',
                padding: '6px 12px',
                borderRadius: 10,
                fontSize: '0.78rem',
                fontWeight: 700,
                alignSelf: 'flex-start'
              }}>
                Badge {service.prestataire.type_abonnement.toUpperCase()}
              </div>
            )}

            {/* Atelier Info & GPS Button */}
            {atelier && (
              <div style={{
                marginTop: 16,
                background: 'linear-gradient(135deg, rgba(16,185,129,0.06) 0%, rgba(2,132,199,0.04) 100%)',
                border: '1px solid rgba(16,185,129,0.2)',
                borderRadius: 18,
                padding: 16,
                display: 'flex',
                flexDirection: 'column',
                gap: 12
              }}>
                {/* Atelier Header */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{
                    width: 44, height: 44, borderRadius: 14,
                    background: 'rgba(16,185,129,0.15)',
                    color: '#10b981',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: '1.3rem', flexShrink: 0
                  }}>
                    <i className="bi bi-shop-window" />
                  </div>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '0.92rem', color: 'var(--mb-text-main)' }}>
                      {atelier.nom}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#10b981', fontWeight: 700, marginTop: 1 }}>
                      Atelier certifié
                    </div>
                  </div>
                  {atelier.est_actif && (
                    <div style={{
                      marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 4,
                      background: 'rgba(16,185,129,0.12)', borderRadius: 20, padding: '3px 8px'
                    }}>
                      <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#10b981' }} />
                      <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#10b981' }}>Ouvert</span>
                    </div>
                  )}
                </div>

                {/* Atelier Address */}
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                  <i className="bi bi-geo-alt-fill" style={{ color: '#10b981', marginTop: 2, flexShrink: 0 }} />
                  <div>
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--mb-text-sub)', marginBottom: 2 }}>Adresse</div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--mb-text-muted)', lineHeight: 1.4 }}>{atelier.adresse}</div>
                  </div>
                </div>

                {/* Atelier Description */}
                {atelier.description && (
                  <div style={{
                    background: 'var(--mb-bg)', borderRadius: 12, padding: '10px 12px',
                    border: '1px solid var(--mb-border)'
                  }}>
                    <div style={{ fontSize: '0.72rem', color: 'var(--mb-text-sub)', fontWeight: 700, marginBottom: 4 }}>Description</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--mb-text-muted)', lineHeight: 1.45, fontStyle: 'italic' }}>« {atelier.description} »</div>
                  </div>
                )}

                {/* Action Buttons */}
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    onClick={() => setGpsAtelier(atelier)}
                    style={{
                      flex: 1, padding: '10px 14px', borderRadius: 12,
                      background: 'linear-gradient(135deg, #0284c7, #0369a1)',
                      color: '#fff', border: 'none', fontWeight: 700, fontSize: '0.8rem',
                      cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6
                    }}
                  >
                    <i className="bi bi-compass-fill" /> GPS
                  </button>
                  {atelier.telephone && (
                    <a
                      href={`tel:${atelier.telephone}`}
                      style={{
                        flex: 1, padding: '10px 14px', borderRadius: 12,
                        background: 'var(--mb-surface)', color: 'var(--mb-text-main)',
                        border: '1px solid var(--mb-border)', fontWeight: 700, fontSize: '0.8rem',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                        textDecoration: 'none'
                      }}
                    >
                      <i className="bi bi-telephone-fill" /> Appeler
                    </a>
                  )}
                  {atelier.telephone && (
                    <a
                      href={`https://wa.me/228${atelier.telephone}`}
                      target="_blank" rel="noreferrer"
                      style={{
                        width: 44, height: 44, borderRadius: 12,
                        background: '#25D366', color: '#fff',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: '1.1rem', textDecoration: 'none', flexShrink: 0
                      }}
                    >
                      <i className="bi bi-whatsapp" />
                    </a>
                  )}
                </div>
              </div>
            )}
            {/* Report provider button */}
            <div style={{ marginTop: 16, borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: 14 }}>
              <button
                onClick={() => {
                  if (!user) {
                    navigate('/login');
                  } else {
                    setShowReport(true);
                  }
                }}
                style={{
                  background: 'rgba(239, 68, 68, 0.1)',
                  border: '1.5px solid rgba(239, 68, 68, 0.2)',
                  color: '#fca5a5',
                  padding: '10px 14px',
                  borderRadius: 12,
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8
                }}
              >
                <i className="bi bi-flag-fill" /> Signaler ce prestataire
              </button>
            </div>
          </div>
        )}

        {activeTab === 'portfolio' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {!service.prestataire?.portfolio || service.prestataire.portfolio.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '30px 10px', color: 'var(--mb-text-sub)', fontSize: '0.85rem' }}>
                Aucune réalisation n'a été ajoutée par ce prestataire pour le moment.
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
                {service.prestataire.portfolio.map(item => (
                  <div key={item.id} style={{ background: 'var(--mb-card)', borderRadius: 16, overflow: 'hidden', border: '1px solid var(--mb-border)' }}>
                    <div style={{ aspectRatio: '4/3', width: '100%', overflow: 'hidden' }}>
                      <img src={item.image_url} alt={item.description || ''} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    </div>
                    {item.description && (
                      <div style={{ padding: '8px 10px', fontSize: '0.78rem', color: 'var(--mb-text-muted)', lineHeight: 1.3 }}>
                        {item.description}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'avis' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {evaluations.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '30px 10px', color: 'var(--mb-text-sub)', fontSize: '0.85rem' }}>
                Aucun avis n'a été publié pour le moment.
              </div>
            ) : (
              evaluations.map(e => (
                <div key={e.id} className="mb-card" style={{ background: 'var(--mb-card)', padding: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <span style={{ fontWeight: 800, fontSize: '0.85rem', color: 'var(--mb-text-main)' }}>{e.client || 'Client anonyme'}</span>
                    <span style={{ color: '#f59e0b', fontSize: '0.8rem', fontWeight: 700 }}>
                      {'★'.repeat(e.note)}{'☆'.repeat(5 - e.note)}
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--mb-text-muted)', lineHeight: 1.4 }}>
                    {e.commentaire || 'Aucun commentaire.'}
                  </p>
                </div>
              ))
            )}
          </div>
        )}
      </main>

      {/* Booking and Contact Footer */}
      <div style={{
        position: 'fixed',
        bottom: 0, left: 0, right: 0,
        background: 'rgba(13, 21, 39, 0.96)',
        backdropFilter: 'blur(16px)',
        borderTop: '1px solid rgba(255,255,255,0.06)',
        padding: '12px 20px calc(12px + env(safe-area-inset-bottom, 0px))',
        display: 'flex',
        gap: 12,
        zIndex: 990
      }}>
        <button
          onClick={() => navigate(`/chat?recipient=${service.prestataire?.id}`)}
          style={{
            flex: 1,
            padding: '14px',
            borderRadius: 14,
            background: 'var(--mb-card)',
            border: '1.5px solid rgba(2, 132, 199, 0.25)',
            color: '#38bdf8',
            fontWeight: 700,
            fontSize: '0.9rem',
            cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8
          }}
        >
          <i className="bi bi-chat-dots-fill" /> Discuter
        </button>
        <button
          onClick={() => navigate(`/booking-wizard?service=${service.id}`)}
          className="mb-btn mb-btn-primary"
          style={{
            flex: 2,
            padding: '14px',
            borderRadius: 14,
            background: 'linear-gradient(135deg, #0284c7 0%, #4f46e5 100%)',
            boxShadow: '0 8px 20px rgba(2, 132, 199, 0.3)'
          }}
        >
          <i className="bi bi-calendar-check" /> Réserver
        </button>
      </div>

      {gpsAtelier && (
        <LeafletGPSInterne
          atelier={gpsAtelier}
          onClose={() => setGpsAtelier(null)}
        />
      )}

      {/* ── Modale : Signaler le prestataire ─────────────────── */}
      {showReport && (
        <div
          onClick={() => setShowReport(false)}
          style={{
            position: 'fixed', inset: 0, zIndex: 9999,
            background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)',
            display: 'flex', alignItems: 'flex-end', justifyContent: 'center'
          }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              background: 'var(--mb-sheet-bg)',
              border: '1px solid var(--mb-border)',
              borderRadius: '24px 24px 0 0',
              padding: '28px 24px 40px',
              width: '100%', maxWidth: 480,
              maxHeight: '90vh', overflowY: 'auto'
            }}
          >
            {/* Drag handle */}
            <div style={{ width: 40, height: 4, borderRadius: 2, background: 'var(--mb-border)', margin: '0 auto 20px' }} />

            {reportSuccess ? (
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '3rem', marginBottom: 16 }}>✅</div>
                <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.3rem', fontWeight: 800, color: 'var(--mb-text-main)', margin: '0 0 10px' }}>
                  Signalement envoyé
                </h3>
                <p style={{ color: 'var(--mb-text-muted)', fontSize: '0.88rem', lineHeight: 1.5 }}>
                  Merci de nous aider à maintenir la qualité sur Service Market Togo. Nous analyserons ce prestataire sous 24h.
                </p>
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20 }}>
                  <div style={{
                    width: 48, height: 48, borderRadius: 16,
                    background: 'rgba(239,68,68,0.12)', color: '#ef4444',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: '1.4rem', flexShrink: 0
                  }}>
                    <i className="bi bi-flag-fill" />
                  </div>
                  <div>
                    <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.1rem', fontWeight: 800, color: 'var(--mb-text-main)', margin: 0 }}>
                      Signaler ce prestataire
                    </h3>
                    <p style={{ color: 'var(--mb-text-sub)', fontSize: '0.8rem', margin: '2px 0 0' }}>
                      Signaler un comportement suspect ou une fraude
                    </p>
                  </div>
                </div>

                <div style={{ marginBottom: 16 }}>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--mb-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
                    Motif du signalement
                  </label>
                  <select
                    value={reportMotif}
                    onChange={e => setReportMotif(e.target.value)}
                    style={{
                      width: '100%', padding: '14px 16px',
                      background: 'var(--mb-bg)', border: '1.5px solid var(--mb-input-border)',
                      borderRadius: 14, color: 'var(--mb-text-main)',
                      fontSize: '0.95rem', outline: 'none'
                    }}
                  >
                    <option value="Tarif abusif">Tarif abusif ou injustifié</option>
                    <option value="Comportement inapproprié">Comportement inapproprié / Impolitesse</option>
                    <option value="Retard excessif">Retard excessif / Non présentation</option>
                    <option value="Prestation non conforme">Prestation non conforme à la description</option>
                    <option value="Fraude ou arnaque">Fraude ou tentative d'arnaque</option>
                    <option value="Autre">Autre motif</option>
                  </select>
                </div>

                <div style={{ marginBottom: 16 }}>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--mb-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
                    Justification détaillée
                  </label>
                  <textarea
                    rows={4}
                    placeholder="Veuillez décrire la situation en détail..."
                    value={reportJustification}
                    onChange={e => setReportJustification(e.target.value)}
                    style={{
                      width: '100%', padding: '14px',
                      background: 'var(--mb-bg)', border: '1.5px solid var(--mb-input-border)',
                      borderRadius: 14, color: 'var(--mb-text-main)',
                      fontSize: '0.9rem', outline: 'none', resize: 'none',
                      lineHeight: 1.5, boxSizing: 'border-box'
                    }}
                  />
                </div>

                {reportError && (
                  <div style={{
                    background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)',
                    borderRadius: 12, padding: '10px 14px', color: '#fca5a5',
                    fontSize: '0.83rem', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8
                  }}>
                    <i className="bi bi-exclamation-circle-fill" style={{ color: '#ef4444' }} />
                    {reportError}
                  </div>
                )}

                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    className="mb-btn mb-btn-secondary"
                    style={{ flex: 1 }}
                    onClick={() => setShowReport(false)}
                  >
                    Annuler
                  </button>
                  <button
                    className="mb-btn mb-btn-primary"
                    style={{ flex: 2, background: 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)', border: 'none' }}
                    onClick={handleSendReport}
                    disabled={reportLoading}
                  >
                    {reportLoading
                      ? <><span className="login-spinner" style={{ marginRight: 8 }} /> Envoi...</>
                      : <><i className="bi bi-flag-fill" /> Envoyer le signalement</>
                    }
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

