import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import MobileHeader from '../components/MobileHeader';
import MobileBottomNav from '../components/MobileBottomNav';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';

export default function MonAbonnementClientMobile() {
  const navigate = useNavigate();
  const { user, updateUser } = useAuth();
  const [selectedPlan, setSelectedPlan] = useState('DRIVE'); // 'FREE' | 'DRIVE'
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState('');
  const [payPhone, setPayPhone] = useState('');
  const [payNetwork, setPayNetwork] = useState('flooz');
  const [payError, setPayError] = useState('');

  const clientAbonnement = user?.client_abonnement || { type_abonnement: 'gratuit', date_expiration_abonnement: null };
  const currentPlan = clientAbonnement.type_abonnement;
  const isDriveActive = currentPlan === 'drive';

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const handleSubscribe = async (planKey) => {
    setSubmitting(true);
    setPayError('');
    try {
      const payload = { plan: planKey };
      if (planKey === 'drive') {
        payload.phone_number = payPhone;
        payload.network = payNetwork;
      }
      const res = await api.post('/comptes/souscrire_abonnement_client/', payload);
      
      if (res.data?.status === 'pending') {
        showToast("Paiement initié ! Veuillez valider la transaction sur votre téléphone.");
        setTimeout(() => {
          navigate('/compte');
        }, 3000);
      } else {
        updateUser(res.data);
        showToast(
          planKey === 'gratuit'
            ? "Retour au plan Gratuit effectué."
            : "Félicitations ! Votre Pack Drive est maintenant activé pour 30 jours."
        );
        setTimeout(() => {
          navigate('/compte');
        }, 1500);
      }
    } catch (err) {
      setPayError(err.response?.data?.error || "Erreur de communication avec le serveur.");
      showToast(err.response?.data?.error || "Erreur de souscription.");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayMobileMoney = () => {
    if (selectedPlan === 'DRIVE') {
      if (!payPhone) {
        setPayError('Veuillez entrer votre numéro de téléphone.');
        return;
      }
      handleSubscribe('drive');
    } else {
      handleSubscribe('gratuit');
    }
  };

  return (
    <>
      <MobileHeader title="Mon Pack Drive Client" showBack={true} />

      {/* Toast Notification */}
      {toast && (
        <div style={{
          position: 'fixed', top: 80, left: '50%', transform: 'translateX(-50%)',
          background: '#10b981', color: '#fff', padding: '10px 20px', borderRadius: 14,
          fontWeight: 700, fontSize: '0.85rem', zIndex: 9999, boxShadow: '0 8px 30px rgba(0,0,0,0.3)',
          animation: 'slideDown 0.3s ease', whiteSpace: 'nowrap'
        }}>
          {toast}
        </div>
      )}

      <main className="mb-page" style={{ paddingBottom: 100 }}>
        {/* Status Banner */}
        <div style={{
          background: 'var(--mb-card)', borderRadius: 20, padding: 18,
          border: `1.5px solid ${isDriveActive ? '#0284c7' : '#94a3b8'}30`, marginBottom: 20
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Formule Actuelle
              </div>
              <div style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.3rem', fontWeight: 800, color: 'var(--mb-text-main)', display: 'flex', alignItems: 'center', gap: 8 }}>
                {isDriveActive ? 'Pack Drive' : 'Plan Gratuit'}
                <span style={{
                  background: isDriveActive ? 'rgba(2, 132, 199, 0.15)' : 'rgba(148, 163, 184, 0.15)',
                  color: isDriveActive ? '#38bdf8' : '#94a3b8',
                  padding: '2px 10px', borderRadius: 10, fontSize: '0.7rem', fontWeight: 800
                }}>
                  {isDriveActive ? 'ACTIVE' : 'STANDARD'}
                </span>
              </div>
              {isDriveActive && clientAbonnement.date_expiration_abonnement && (
                <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.78rem', marginTop: 4 }}>
                  Expire le {new Date(clientAbonnement.date_expiration_abonnement).toLocaleDateString('fr-FR')}
                </div>
              )}
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ color: 'var(--mb-text-muted)', fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase' }}>Réservations</div>
              <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: '1.15rem', color: isDriveActive ? '#38bdf8' : '#f59e0b' }}>
                {isDriveActive ? '10 / jour' : '2 / jour'}
              </div>
            </div>
          </div>
        </div>

        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <span style={{
            background: 'rgba(2, 132, 199, 0.15)', color: '#38bdf8',
            padding: '4px 12px', borderRadius: 50, fontSize: '0.78rem',
            fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em'
          }}>
            Vitesse Supérieure Client
          </span>
          <h1 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.5rem', fontWeight: 800, color: 'var(--mb-text-main)', margin: '8px 0 4px' }}>
            Activez votre Pack Drive
          </h1>
          <p style={{ color: 'var(--mb-text-muted)', fontSize: '0.88rem', margin: 0 }}>
            Trouvez les meilleurs prestataires et réservez sans limites.
          </p>
        </div>

        {/* Plans Container */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 24 }}>
          
          {/* Pack Drive */}
          <div
            onClick={() => setSelectedPlan('DRIVE')}
            style={{
              background: selectedPlan === 'DRIVE' ? 'linear-gradient(135deg, #17253b 0%, #0c2340 100%)' : 'var(--mb-card)',
              border: `2px solid ${selectedPlan === 'DRIVE' ? '#38bdf8' : 'rgba(255,255,255,0.08)'}`,
              borderRadius: 22, padding: 20, cursor: 'pointer', position: 'relative'
            }}
          >
            {selectedPlan === 'DRIVE' && (
              <span style={{ position: 'absolute', top: -12, right: 20, background: '#0284c7', color: '#fff', fontWeight: 800, fontSize: '0.72rem', padding: '4px 10px', borderRadius: 50 }}>
                RECOMMANDE
              </span>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div>
                <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.3rem', fontWeight: 800, color: 'var(--mb-text-main)', margin: 0 }}>
                  Pack DRIVE
                </h3>
                <div style={{ color: '#38bdf8', fontWeight: 800, fontSize: '1.2rem', marginTop: 4 }}>
                  1 500 FCFA <span style={{ fontSize: '0.8rem', color: 'var(--mb-text-muted)', fontWeight: 400 }}>/ mois</span>
                </div>
              </div>
              <div style={{
                width: 28, height: 28, borderRadius: '50%',
                background: selectedPlan === 'DRIVE' ? '#38bdf8' : 'transparent',
                border: selectedPlan === 'DRIVE' ? 'none' : '2px solid rgba(255,255,255,0.2)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff'
              }}>
                {selectedPlan === 'DRIVE' && <i className="bi bi-check-lg" />}
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.85rem', color: 'var(--mb-text-muted)', marginTop: 12 }}>
              <div><i className="bi bi-check2-circle" style={{ color: '#38bdf8', marginRight: 6 }} /> Jusqu'à 10 réservations de services par jour</div>
              <div><i className="bi bi-check2-circle" style={{ color: '#38bdf8', marginRight: 6 }} /> Support client prioritaire 24/7</div>
              <div><i className="bi bi-check2-circle" style={{ color: '#38bdf8', marginRight: 6 }} /> Alertes de disponibilité des artisans favoris</div>
              <div><i className="bi bi-check2-circle" style={{ color: '#38bdf8', marginRight: 6 }} /> Sans engagement, résiliation en 1 clic</div>
            </div>
          </div>

          {/* Plan Gratuit */}
          <div
            onClick={() => setSelectedPlan('FREE')}
            style={{
              background: 'var(--mb-card)',
              border: `2px solid ${selectedPlan === 'FREE' ? '#38bdf8' : 'rgba(255,255,255,0.08)'}`,
              borderRadius: 22, padding: 20, cursor: 'pointer'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div>
                <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.2rem', fontWeight: 800, color: 'var(--mb-text-main)', margin: 0 }}>
                  Plan Gratuit
                </h3>
                <div style={{ color: 'var(--mb-text-muted)', fontWeight: 700, fontSize: '1rem', marginTop: 4 }}>
                  Gratuit
                </div>
              </div>
              <div style={{
                width: 28, height: 28, borderRadius: '50%',
                background: selectedPlan === 'FREE' ? '#38bdf8' : 'transparent',
                border: selectedPlan === 'FREE' ? 'none' : '2px solid rgba(255,255,255,0.2)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff'
              }}>
                {selectedPlan === 'FREE' && <i className="bi bi-check-lg" />}
              </div>
            </div>
            <div style={{ fontSize: '0.85rem', color: 'var(--mb-text-muted)' }}>
              Limite stricte de 2 réservations de services par jour.
            </div>
          </div>
        </div>

        {/* Action Button Section */}
        {selectedPlan === 'FREE' ? (
          <button
            type="button"
            onClick={() => handleSubscribe('gratuit')}
            disabled={submitting || !isDriveActive}
            style={{
              width: '100%', padding: 14, borderRadius: 14, border: 'none',
              background: !isDriveActive ? 'var(--mb-surface)' : 'var(--mb-card-hover)',
              color: !isDriveActive ? '#64748b' : '#0c2340',
              fontWeight: 800, fontSize: '0.92rem', cursor: isDriveActive ? 'pointer' : 'not-allowed',
              marginBottom: 16
            }}
          >
            {!isDriveActive ? '? Plan actuel' : 'Repasser en Gratuit'}
          </button>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ background: 'var(--mb-card)', borderRadius: 20, padding: 18, border: '1px solid var(--mb-border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <h4 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1rem', fontWeight: 700, color: 'var(--mb-text-main)', margin: 0 }}>
                  Payer via Mobile Money
                </h4>
                <span style={{ fontWeight: 800, color: '#38bdf8' }}>
                  1 500 FCFA
                </span>
              </div>

              {/* Phone input */}
              <input
                type="tel"
                value={payPhone}
                onChange={(e) => setPayPhone(e.target.value)}
                placeholder="Numéro Mobile Money (ex: 90123456)"
                style={{
                  width: '100%', padding: '12px 14px', background: 'var(--mb-bg)',
                  border: '1px solid var(--mb-border)', borderRadius: 14,
                  color: 'var(--mb-text-main)', fontSize: '0.92rem', outline: 'none', marginBottom: 12,
                  boxSizing: 'border-box'
                }}
              />

              {/* Network select */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, marginBottom: 12 }}>
                <button
                  type="button"
                  onClick={() => setPayNetwork('tmoney')}
                  style={{
                    padding: '10px', borderRadius: 12, border: payNetwork === 'tmoney' ? '2px solid #facc15' : '1px solid rgba(255,255,255,0.08)',
                    background: payNetwork === 'tmoney' ? 'rgba(250,204,21,0.15)' : 'var(--mb-surface)',
                    color: payNetwork === 'tmoney' ? '#facc15' : '#94a3b8',
                    fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer'
                  }}
                >
                  T-Money
                </button>
                <button
                  type="button"
                  onClick={() => setPayNetwork('flooz')}
                  style={{
                    padding: '10px', borderRadius: 12, border: payNetwork === 'flooz' ? '2px solid #0284c7' : '1px solid rgba(255,255,255,0.08)',
                    background: payNetwork === 'flooz' ? 'rgba(2,132,199,0.15)' : 'var(--mb-surface)',
                    color: payNetwork === 'flooz' ? '#38bdf8' : '#94a3b8',
                    fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer'
                  }}
                >
                  Flooz
                </button>
              </div>

              {payError && (
                <div style={{ color: '#ef4444', fontSize: '0.82rem', fontWeight: 600, marginBottom: 10 }}>
                  {payError}
                </div>
              )}

              <button
                type="button"
                onClick={handlePayMobileMoney}
                disabled={submitting || !payPhone}
                style={{
                  width: '100%', padding: 14, borderRadius: 14, border: 'none',
                  background: !payPhone ? 'var(--mb-surface)' : 'linear-gradient(135deg, #0284c7, #0369a1)',
                  color: !payPhone ? '#64748b' : '#fff',
                  fontWeight: 800, fontSize: '0.92rem', cursor: payPhone ? 'pointer' : 'not-allowed',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8
                }}
              >
                {submitting ? <i className="bi bi-hourglass-split" /> : <i className="bi bi-send-fill" />}
                Payer & Activer
              </button>
            </div>
          </div>
        )}
      </main>

      <MobileBottomNav />
    </>
  );
}

