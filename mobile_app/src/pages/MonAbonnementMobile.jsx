import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import MobileHeader from '../components/MobileHeader';
import MobileBottomNav from '../components/MobileBottomNav';
import api from '../api/axios';

export default function MonAbonnementMobile() {
  const navigate = useNavigate();
  const [selectedPlan, setSelectedPlan] = useState('PRO');
  const [submitting, setSubmitting] = useState(false);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');
  const [payPhone, setPayPhone] = useState('');
  const [payNetwork, setPayNetwork] = useState('flooz');
  const [payError, setPayError] = useState('');

  const planKey = { PRO: 'pro', PRESTIGE: 'prestige', FREE: 'gratuit' };

  useEffect(() => {
    api.get('/prestataires/stats/')
      .then(r => setProfile(r.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 4000); };

  const isReactivationGratuite = (plan) => {
    if (!profile || plan === 'gratuit') return false;
    const exp = profile.abonnements_payes?.[plan];
    if (!exp) return false;
    return new Date(exp) > new Date();
  };

  const handleActivate = async (plan) => {
    const key = planKey[plan] || plan;
    setSubmitting(true);
    setPayError('');
    try {
      if (key === 'gratuit' || isReactivationGratuite(key)) {
        await api.post('/prestataires/souscrire_abonnement/', { plan: key });
        const refreshed = await api.get('/prestataires/stats/');
        setProfile(refreshed.data);
        showToast(
          key === 'gratuit'
            ? "Repassé sur la formule Gratuite."
            : `Abonnement ${key.toUpperCase()} réactivé sans frais !`
        );
      } else {
        // Pay via solde
        await api.post('/prestataires/souscrire_abonnement/', { plan: key });
        const refreshed = await api.get('/prestataires/stats/');
        setProfile(refreshed.data);
        showToast(`Abonnement ${key.toUpperCase()} activé avec succès !`);
      }
    } catch (err) {
      setPayError(err.response?.data?.error || "Erreur de communication avec le serveur.");
      showToast(err.response?.data?.error || "Erreur.");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayMobileMoney = async () => {
    const key = planKey[selectedPlan];
    if (!payPhone) { setPayError('Entrez votre numéro de téléphone.'); return; }
    setSubmitting(true);
    setPayError('');
    try {
      const res = await api.post('/paiement/abonnement/initier/', {
        plan: key,
        phone_number: payPhone,
        network: payNetwork,
      });
      if (res.data.already_paid || res.data.type_abonnement) {
        const refreshed = await api.get('/prestataires/stats/');
        setProfile(refreshed.data);
        showToast(res.data.message || `Abonnement ${key.toUpperCase()} activé !`);
      } else {
        showToast("Paiement Mobile Money initié. Validez la demande sur votre téléphone.");
      }
    } catch (err) {
      setPayError(err.response?.data?.error || "Erreur de paiement.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return (
    <>
      <MobileHeader title="Abonnement" showBack={true} />
      <main className="mb-page" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <i className="bi bi-hourglass-split" style={{ fontSize: '2.5rem', color: '#10b981', animation: 'spin 1.5s linear infinite' }} />
      </main>
      <MobileBottomNav />
    </>
  );

  const isPro = profile?.type_abonnement === 'pro';
  const isPrestige = profile?.type_abonnement === 'prestige';
  const currentLabel = isPrestige ? 'Prestige' : isPro ? 'Pro' : 'Standard';
  const currentColor = isPrestige ? '#fbbf24' : isPro ? '#10b981' : '#94a3b8';

  return (
    <>
      <MobileHeader title="Abonnement Service Market Partner" showBack={true} />

      {/* Toast */}
      {toast && (
        <div style={{
          position: 'fixed', top: 80, left: '50%', transform: 'translateX(-50%)',
          background: '#10b981', color: '#fff', padding: '10px 20px', borderRadius: 14,
          fontWeight: 700, fontSize: '0.85rem', zIndex: 9999, boxShadow: '0 8px 30px rgba(0,0,0,0.3)',
          animation: 'slideDown 0.3s ease'
        }}>
          {toast}
        </div>
      )}

      <main className="mb-page">
        {/* Current Plan Banner */}
        <div style={{
          background: '#172133', borderRadius: 20, padding: 18,
          border: `1.5px solid ${currentColor}30`, marginBottom: 20
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ color: '#94a3b8', fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Plan actuel
              </div>
              <div style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.3rem', fontWeight: 800, color: '#f8fafc', display: 'flex', alignItems: 'center', gap: 8 }}>
                {currentLabel}
                <span style={{ background: `${currentColor}20`, color: currentColor, padding: '2px 10px', borderRadius: 10, fontSize: '0.7rem', fontWeight: 800 }}>
                  {currentLabel.toUpperCase()}
                </span>
              </div>
              {profile?.date_expiration_abonnement && (
                <div style={{ color: '#94a3b8', fontSize: '0.78rem', marginTop: 4 }}>
                  Expire le {new Date(profile.date_expiration_abonnement).toLocaleDateString('fr-FR')}
                </div>
              )}
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ color: '#94a3b8', fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase' }}>Solde</div>
              <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: '1.2rem', color: '#10b981' }}>
                {(profile?.solde || 0).toLocaleString('fr-FR')} FCFA
              </div>
            </div>
          </div>
        </div>

        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <span style={{
            background: 'rgba(245,158,11,0.15)', color: '#f59e0b',
            padding: '4px 12px', borderRadius: 50, fontSize: '0.78rem',
            fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em'
          }}>
            Passez à la vitesse supérieure
          </span>
          <h1 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.5rem', fontWeight: 800, color: '#f8fafc', margin: '8px 0 4px' }}>
            Boostez votre visibilité Togo
          </h1>
          <p style={{ color: '#94a3b8', fontSize: '0.88rem', margin: 0 }}>
            Recevez 5x plus de demandes clients et un badge vérifié.
          </p>
        </div>

        {/* Plans */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 24 }}>

          {/* Plan Pro */}
          <div
            onClick={() => setSelectedPlan('PRO')}
            style={{
              background: selectedPlan === 'PRO' ? 'linear-gradient(135deg, #17253b 0%, #064e3b 100%)' : '#172133',
              border: `2px solid ${selectedPlan === 'PRO' ? '#10b981' : 'rgba(255,255,255,0.08)'}`,
              borderRadius: 22, padding: 20, cursor: 'pointer', position: 'relative'
            }}
          >
            {selectedPlan === 'PRO' && (
              <span style={{ position: 'absolute', top: -12, right: 20, background: '#10b981', color: '#fff', fontWeight: 800, fontSize: '0.72rem', padding: '4px 10px', borderRadius: 50 }}>
                POPULAIRE
              </span>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div>
                <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.3rem', fontWeight: 800, color: '#f8fafc', margin: 0 }}>
                  Partner PRO
                </h3>
                <div style={{ color: '#10b981', fontWeight: 800, fontSize: '1.2rem', marginTop: 4 }}>
                  5 000 FCFA <span style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: 400 }}>/ mois</span>
                </div>
              </div>
              <div style={{
                width: 28, height: 28, borderRadius: '50%',
                background: selectedPlan === 'PRO' ? '#10b981' : 'transparent',
                border: selectedPlan === 'PRO' ? 'none' : '2px solid rgba(255,255,255,0.2)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff'
              }}>
                {selectedPlan === 'PRO' && <i className="bi bi-check-lg" />}
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.85rem', color: '#cbd5e1', marginTop: 12 }}>
              <div>✓ Jusqu'à 10 services actifs</div>
              <div>✓ 10 réservations reçues par jour</div>
              <div>✓ Positionnement prioritaire en tête de recherche</div>
              <div>✓ Badge Pro vert vérifié</div>
              <div>✓ Alertes Push instantanées</div>
            </div>
            {isReactivationGratuite('pro') && (
              <div style={{ marginTop: 10, background: 'rgba(16,185,129,0.12)', color: '#10b981', padding: '6px 12px', borderRadius: 10, fontSize: '0.78rem', fontWeight: 700 }}>
                ⟳ Réactivation gratuite disponible
              </div>
            )}
          </div>

          {/* Plan Prestige */}
          <div
            onClick={() => setSelectedPlan('PRESTIGE')}
            style={{
              background: selectedPlan === 'PRESTIGE' ? 'linear-gradient(135deg, #2a1600 0%, #78350f 100%)' : '#172133',
              border: `2px solid ${selectedPlan === 'PRESTIGE' ? '#fbbf24' : 'rgba(255,255,255,0.08)'}`,
              borderRadius: 22, padding: 20, cursor: 'pointer', position: 'relative'
            }}
          >
            {selectedPlan === 'PRESTIGE' && (
              <span style={{ position: 'absolute', top: -12, right: 20, background: '#a855f7', color: '#fff', fontWeight: 800, fontSize: '0.72rem', padding: '4px 10px', borderRadius: 50 }}>
                PREMIUM
              </span>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div>
                <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.3rem', fontWeight: 800, color: '#f8fafc', margin: 0 }}>
                  Partner Prestige
                </h3>
                <div style={{ color: '#fbbf24', fontWeight: 800, fontSize: '1.2rem', marginTop: 4 }}>
                  15 000 FCFA <span style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: 400 }}>/ mois</span>
                </div>
              </div>
              <div style={{
                width: 28, height: 28, borderRadius: '50%',
                background: selectedPlan === 'PRESTIGE' ? '#fbbf24' : 'transparent',
                border: selectedPlan === 'PRESTIGE' ? 'none' : '2px solid rgba(255,255,255,0.2)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#000'
              }}>
                {selectedPlan === 'PRESTIGE' && <i className="bi bi-check-lg" />}
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.85rem', color: '#cbd5e1', marginTop: 12 }}>
              <div>✓ Tout le plan Pro inclus</div>
              <div>✓ Services illimités</div>
              <div>✓ Réservations illimitées par jour</div>
              <div>✓ Badge Prestige doré exclusif</div>
              <div>✓ Support VIP prioritaire 24/7</div>
              <div>✓ Accès aux grandes entreprises et appels d'offres</div>
            </div>
            {isReactivationGratuite('prestige') && (
              <div style={{ marginTop: 10, background: 'rgba(251,191,36,0.12)', color: '#fbbf24', padding: '6px 12px', borderRadius: 10, fontSize: '0.78rem', fontWeight: 700 }}>
                ⟳ Réactivation gratuite disponible
              </div>
            )}
          </div>

          {/* Plan Gratuit */}
          <div
            onClick={() => setSelectedPlan('FREE')}
            style={{
              background: '#172133',
              border: `2px solid ${selectedPlan === 'FREE' ? '#10b981' : 'rgba(255,255,255,0.08)'}`,
              borderRadius: 22, padding: 20, cursor: 'pointer'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div>
                <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.2rem', fontWeight: 800, color: '#f8fafc', margin: 0 }}>
                  Formule Standard
                </h3>
                <div style={{ color: '#94a3b8', fontWeight: 700, fontSize: '1rem', marginTop: 4 }}>
                  Gratuit
                </div>
              </div>
              <div style={{
                width: 28, height: 28, borderRadius: '50%',
                background: selectedPlan === 'FREE' ? '#10b981' : 'transparent',
                border: selectedPlan === 'FREE' ? 'none' : '2px solid rgba(255,255,255,0.2)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff'
              }}>
                {selectedPlan === 'FREE' && <i className="bi bi-check-lg" />}
              </div>
            </div>
            <div style={{ fontSize: '0.85rem', color: '#94a3b8' }}>
              Jusqu'à 3 services actifs et 3 réservations reçues par jour.
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        {selectedPlan === 'FREE' ? (
          <button
            type="button"
            onClick={() => handleActivate('FREE')}
            disabled={submitting || profile?.type_abonnement === 'gratuit'}
            style={{
              width: '100%', padding: 14, borderRadius: 14, border: 'none',
              background: profile?.type_abonnement === 'gratuit' ? '#1e2b40' : '#f1f5f9',
              color: profile?.type_abonnement === 'gratuit' ? '#64748b' : '#0c2340',
              fontWeight: 800, fontSize: '0.92rem', cursor: 'pointer', marginBottom: 16
            }}
          >
            {profile?.type_abonnement === 'gratuit' ? '✓ Plan actuel' : 'Repasser en Gratuit'}
          </button>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 24 }}>
            {/* Bouton Activer via solde */}
            {(isReactivationGratuite(planKey[selectedPlan]) || (profile?.solde >= (selectedPlan === 'PRESTIGE' ? 15000 : 5000))) && (
              <button
                type="button"
                onClick={() => handleActivate(selectedPlan)}
                disabled={submitting}
                style={{
                  width: '100%', padding: 14, borderRadius: 14, border: 'none',
                  background: isReactivationGratuite(planKey[selectedPlan])
                    ? 'linear-gradient(135deg, #10b981, #059669)'
                    : 'linear-gradient(135deg, #3b82f6, #2563eb)',
                  color: '#fff', fontWeight: 800, fontSize: '0.92rem', cursor: 'pointer'
                }}
              >
                {submitting ? <i className="bi bi-hourglass-split" /> : null}
                {isReactivationGratuite(planKey[selectedPlan])
                  ? ' ⟳ Réactiver sans frais'
                  : ` Activer via solde (${selectedPlan === 'PRESTIGE' ? '15 000' : '5 000'} FCFA)`
                }
              </button>
            )}

            {/* Mobile Money section */}
            <div style={{ background: '#172133', borderRadius: 20, padding: 18, border: '1px solid rgba(255,255,255,0.08)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <h4 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1rem', fontWeight: 700, color: '#f8fafc', margin: 0 }}>
                  Payer via Mobile Money
                </h4>
                <span style={{ fontWeight: 800, color: selectedPlan === 'PRESTIGE' ? '#fbbf24' : '#10b981' }}>
                  {selectedPlan === 'PRESTIGE' ? '15 000 FCFA' : '5 000 FCFA'}
                </span>
              </div>

              {/* Phone input */}
              <input
                type="tel"
                value={payPhone}
                onChange={(e) => setPayPhone(e.target.value)}
                placeholder="Numéro de téléphone (ex: 90123456)"
                style={{
                  width: '100%', padding: '12px 14px', background: '#1e2b40',
                  border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14,
                  color: '#f8fafc', fontSize: '0.92rem', outline: 'none', marginBottom: 12,
                  boxSizing: 'border-box'
                }}
              />

              {/* Network selector */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, marginBottom: 12 }}>
                <button
                  type="button"
                  onClick={() => setPayNetwork('tmoney')}
                  style={{
                    padding: '10px', borderRadius: 12, border: payNetwork === 'tmoney' ? '2px solid #facc15' : '1px solid rgba(255,255,255,0.08)',
                    background: payNetwork === 'tmoney' ? 'rgba(250,204,21,0.15)' : '#1e2b40',
                    color: payNetwork === 'tmoney' ? '#facc15' : '#94a3b8',
                    fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer'
                  }}
                >
                  <i className="bi bi-phone-fill" style={{ marginRight: 6 }} />T-Money
                </button>
                <button
                  type="button"
                  onClick={() => setPayNetwork('flooz')}
                  style={{
                    padding: '10px', borderRadius: 12, border: payNetwork === 'flooz' ? '2px solid #0284c7' : '1px solid rgba(255,255,255,0.08)',
                    background: payNetwork === 'flooz' ? 'rgba(2,132,199,0.15)' : '#1e2b40',
                    color: payNetwork === 'flooz' ? '#38bdf8' : '#94a3b8',
                    fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer'
                  }}
                >
                  <i className="bi bi-phone-fill" style={{ marginRight: 6 }} />Flooz
                </button>
              </div>

              {payError && (
                <div style={{ color: '#ef4444', fontSize: '0.82rem', fontWeight: 600, marginBottom: 10, padding: '8px 12px', background: 'rgba(239,68,68,0.1)', borderRadius: 10 }}>
                  {payError}
                </div>
              )}

              <button
                type="button"
                onClick={handlePayMobileMoney}
                disabled={submitting || !payPhone}
                style={{
                  width: '100%', padding: 14, borderRadius: 14, border: 'none',
                  background: !payPhone ? '#1e2b40' : (selectedPlan === 'PRESTIGE' ? 'linear-gradient(135deg, #f59e0b, #d97706)' : 'linear-gradient(135deg, #10b981, #059669)'),
                  color: !payPhone ? '#64748b' : '#fff',
                  fontWeight: 800, fontSize: '0.92rem', cursor: payPhone ? 'pointer' : 'not-allowed',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8
                }}
              >
                {submitting ? <i className="bi bi-hourglass-split" /> : <i className="bi bi-send-fill" />}
                Payer maintenant
              </button>
            </div>
          </div>
        )}
      </main>

      <MobileBottomNav />
    </>
  );
}
