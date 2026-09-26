import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';

const STYLE = `
@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Outfit:wght@600;700;800&display=swap');

.sub-container {
  font-family: 'Plus Jakarta Sans', sans-serif;
  background: #f8fafc;
  min-height: 100vh;
  padding: 40px 0 80px;
}

.sub-header {
  margin-bottom: 36px;
  text-align: center;
}

.sub-header h2 {
  font-family: 'Outfit', sans-serif;
  font-weight: 800;
  font-size: 2.2rem;
  color: #0c2340;
  margin: 0 0 10px;
}

.sub-header p {
  color: #64748b;
  font-size: 1rem;
  max-width: 500px;
  margin: 0 auto;
}

/* CURRENT PLAN BANNER */
.sub-current-card {
  background: white;
  border-radius: 24px;
  border: 1.5px solid #e2e8f0;
  padding: 30px;
  max-width: 800px;
  margin: 0 auto 40px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 24px;
  box-shadow: 0 10px 30px rgba(12, 35, 64, 0.03);
}

.sub-current-info {
  display: flex;
  align-items: center;
  gap: 20px;
}

.sub-current-icon {
  width: 64px;
  height: 64px;
  border-radius: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 2rem;
}

.sub-current-title {
  font-size: 0.8rem;
  font-weight: 700;
  color: #94a3b8;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  margin: 0 0 4px;
}

.sub-current-plan-name {
  font-family: 'Outfit', sans-serif;
  font-weight: 800;
  font-size: 1.6rem;
  color: #0c2340;
  margin: 0 0 6px;
  display: flex;
  align-items: center;
  gap: 10px;
}

.sub-current-expiry {
  color: #64748b;
  font-size: 0.85rem;
  margin: 0;
  font-weight: 500;
}

.sub-current-balance {
  text-align: right;
}

@media (max-width: 768px) {
  .sub-current-card { flex-direction: column; align-items: stretch; text-align: center; }
  .sub-current-info { flex-direction: column; }
  .sub-current-balance { text-align: center; border-top: 1.5px solid #f1f5f9; padding-top: 20px; }
}

.sub-balance-lbl {
  font-size: 0.8rem;
  color: #94a3b8;
  font-weight: 700;
  text-transform: uppercase;
  margin-bottom: 4px;
}

.sub-balance-val {
  font-family: 'Outfit', sans-serif;
  font-weight: 800;
  font-size: 1.5rem;
  color: #0d9488;
}

/* CARDS GRID */
.sub-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 28px;
  max-width: 1000px;
  margin: 0 auto;
}

.sub-card {
  background: white;
  border-radius: 28px;
  border: 1.5px solid #e2e8f0;
  padding: 36px 30px;
  display: flex;
  flex-direction: column;
  position: relative;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.02);
  transition: all 0.25s cubic-bezier(0.25, 0.8, 0.25, 1);
}

.sub-card:hover {
  transform: translateY(-6px);
  box-shadow: 0 20px 40px rgba(12, 35, 64, 0.06);
}

.sub-card.pro {
  border-color: #bbf7d0;
  box-shadow: 0 10px 30px rgba(34, 197, 94, 0.03);
}
.sub-card.pro:hover {
  border-color: #22c55e;
  box-shadow: 0 20px 40px rgba(34, 197, 94, 0.08);
}

.sub-card.prestige {
  border-color: #fde68a;
  box-shadow: 0 10px 30px rgba(217, 119, 6, 0.03);
}
.sub-card.prestige:hover {
  border-color: #fbbf24;
  box-shadow: 0 20px 40px rgba(217, 119, 6, 0.09);
}

/* Active plan highlights */
.sub-card.sub-card-active {
  border: 2.5px solid #0284c7 !important;
  box-shadow: 0 0 0 4px rgba(2,132,199,0.1), 0 20px 40px rgba(2,132,199,0.12) !important;
  transform: translateY(-6px);
  padding-top: 44px;
}
.sub-card.sub-card-active.sub-card-active-pro {
  border-color: #16a34a !important;
  box-shadow: 0 0 0 4px rgba(22,163,74,0.1), 0 20px 40px rgba(22,163,74,0.12) !important;
}
.sub-card.sub-card-active.sub-card-active-prestige {
  border-color: #d97706 !important;
  box-shadow: 0 0 0 4px rgba(217,119,6,0.1), 0 20px 40px rgba(217,119,6,0.12) !important;
}

.sub-badge-pop {
  position: absolute;
  top: 18px;
  right: 18px;
  background: #fef3c7;
  color: #d97706;
  font-size: 0.68rem;
  font-weight: 800;
  padding: 4px 10px;
  border-radius: 20px;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.sub-card-title {
  font-family: 'Outfit', sans-serif;
  font-weight: 800;
  font-size: 1.4rem;
  color: #0c2340;
  margin: 0 0 14px;
}

.sub-card-price {
  font-family: 'Outfit', sans-serif;
  font-weight: 900;
  font-size: 2.2rem;
  color: #0c2340;
  margin: 0 0 24px;
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.sub-card-price span {
  font-size: 0.9rem;
  font-weight: 700;
  color: #64748b;
}

.sub-features-list {
  list-style: none;
  padding: 0;
  margin: 0 0 32px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  flex-grow: 1;
}

.sub-feature-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  font-size: 0.88rem;
  color: #475569;
  line-height: 1.4;
}

.sub-feature-item i {
  color: #10b981;
  font-size: 1.1rem;
}

.sub-btn-buy {
  width: 100%;
  padding: 14px 20px;
  border-radius: 14px;
  border: none;
  font-weight: 800;
  font-size: 0.92rem;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.sub-btn-buy-gratuit {
  background: #f1f5f9;
  color: #64748b;
}
.sub-btn-buy-gratuit:hover {
  background: #e2e8f0;
  color: #0c2340;
}

.sub-btn-buy-pro {
  background: linear-gradient(135deg, #22c55e, #15803d);
  color: white;
  box-shadow: 0 6px 16px rgba(34, 197, 94, 0.25);
}
.sub-btn-buy-pro:hover {
  transform: translateY(-2px);
  box-shadow: 0 10px 20px rgba(34, 197, 94, 0.35);
}

.sub-btn-buy-prestige {
  background: linear-gradient(135deg, #fbbf24, #d97706);
  color: white;
  box-shadow: 0 6px 16px rgba(217, 119, 6, 0.25);
}
.sub-btn-buy-prestige:hover {
  transform: translateY(-2px);
  box-shadow: 0 10px 20px rgba(217, 119, 6, 0.35);
}

.sub-btn-active {
  background: #f0fdf4 !important;
  color: #16a34a !important;
  border: 1.5px solid #bbf7d0 !important;
  box-shadow: none !important;
  cursor: default !important;
  font-weight: 800;
}

/* TRANSACTION MODAL */
.sub-modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(12, 35, 64, 0.4);
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  z-index: 999;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 20px;
  overflow-y: auto;
}

.sub-modal-box {
  background: white;
  border-radius: 24px;
  width: 100%;
  max-width: 460px;
  max-height: calc(100vh - 40px);
  box-shadow: 0 25px 50px -12px rgba(12, 35, 64, 0.25);
  border: 1px solid rgba(255,255,255,0.8);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  margin: auto 0;
  animation: slideUp 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.sub-modal-header {
  padding: 20px 24px;
  border-bottom: 1.5px solid #f1f5f9;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-shrink: 0;
}

.sub-modal-header h5 {
  font-family: 'Outfit', sans-serif;
  font-weight: 800;
  font-size: 1.15rem;
  color: #0c2340;
  margin: 0;
}

.sub-modal-close {
  background: #f1f5f9;
  border: none;
  border-radius: 50%;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: #64748b;
  font-size: 1.1rem;
}

.sub-modal-body {
  padding: 24px;
  overflow-y: auto;
}

.sub-receipt-item {
  display: flex;
  justify-content: space-between;
  padding: 10px 0;
  border-bottom: 1px dashed #e2e8f0;
  font-size: 0.88rem;
  color: #475569;
}

.sub-receipt-total {
  display: flex;
  justify-content: space-between;
  padding: 14px 0 0;
  font-weight: 800;
  color: #0c2340;
  font-size: 1rem;
}

.sub-modal-alert {
  padding: 12px 16px;
  border-radius: 12px;
  font-size: 0.8rem;
  font-weight: 700;
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 18px;
}

.sub-modal-footer {
  padding: 16px 24px;
  background: #f8fafc;
  border-top: 1.5px solid #f1f5f9;
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  flex-shrink: 0;
}

.sub-btn-modal-cancel {
  padding: 10px 18px;
  border-radius: 10px;
  border: 1.5px solid #cbd5e1;
  background: white;
  color: #475569;
  font-weight: 700;
  font-size: 0.84rem;
  cursor: pointer;
}

.sub-btn-modal-confirm {
  padding: 10px 18px;
  border-radius: 10px;
  border: none;
  background: #0284c7;
  color: white;
  font-weight: 700;
  font-size: 0.84rem;
  cursor: pointer;
}

.sub-toast {
  position: fixed;
  bottom: 24px;
  right: 24px;
  background: #0c2340;
  color: white;
  padding: 12px 24px;
  border-radius: 12px;
  box-shadow: 0 10px 25px rgba(0,0,0,0.15);
  font-weight: 700;
  font-size: 0.85rem;
  z-index: 1000;
  display: flex;
  align-items: center;
  gap: 8px;
  animation: slideUp 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275) both;
}

@keyframes slideUp {
  from { transform: translateY(20px); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}
`;

export default function MonAbonnement() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [buyModal, setBuyModal] = useState(null); // 'pro' or 'prestige' or 'gratuit'
  const [toastMessage, setToastMessage] = useState('');
  const [payMode, setPayMode] = useState('solde'); // 'solde' ou 'mobile_money'
  const [payPhone, setPayPhone] = useState('');
  const [payNetwork, setPayNetwork] = useState('flooz');
  const [payError, setPayError] = useState('');
  const [rechargeModal, setRechargeModal] = useState(false);
  const [rechargeMontant, setRechargeMontant] = useState('');
  const [rechargePhone, setRechargePhone] = useState('');
  const [rechargeNetwork, setRechargeNetwork] = useState('flooz');
  const [rechargeError, setRechargeError] = useState('');
  const navigate = useNavigate();

  const handleRecharge = async () => {
    if (!rechargeMontant || parseInt(rechargeMontant) <= 0) {
      setRechargeError('Entrez un montant valide supérieur à 0.');
      return;
    }
    if (!rechargePhone) {
      setRechargeError('Entrez votre numéro de téléphone.');
      return;
    }
    setSubmitting(true);
    setRechargeError('');
    try {
      const res = await api.post('/paiement/recharge/initier/', {
        montant: rechargeMontant,
        phone_number: rechargePhone,
        network: rechargeNetwork
      });
      if (res.data.simulation) {
        const refreshed = await api.get('/prestataires/stats/');
        setProfile(refreshed.data);
        setRechargeModal(false);
        triggerToast(`Votre compte a été rechargé de ${parseInt(rechargeMontant).toLocaleString()} FCFA avec succès !`);
      } else {
        setRechargeModal(false);
        triggerToast("Recharge initiée. Veuillez valider le paiement sur votre téléphone.");
      }
    } catch (err) {
      setRechargeError(err.response?.data?.error || "Erreur de communication avec le serveur.");
    } finally {
      setSubmitting(false);
    }
  };

  const triggerToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3000);
  };

  useEffect(() => {
    api.get('/prestataires/stats/')
      .then(r => setProfile(r.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  // Un plan payant déjà réglé et dont les 30 jours ne sont pas terminés peut
  // être réactivé gratuitement, même si l'abonnement affiché est repassé sur
  // Gratuit entre-temps. Chaque plan (pro/prestige) est vérifié
  // indépendamment : payer Prestige ne fait plus perdre un Pro déjà payé.
  const isReactivationGratuite = (plan) => {
    if (!profile || plan === 'gratuit') return false;
    const exp = profile.abonnements_payes?.[plan];
    if (!exp) return false;
    return new Date(exp) > new Date();
  };

  const openBuyModal = (plan) => {
    setPayMode('solde');
    setPayPhone('');
    setPayNetwork('flooz');
    setPayError('');
    setBuyModal(plan);
  };

  const handleToggleActivate = async (plan) => {
    setSubmitting(true);
    try {
      await api.post('/prestataires/souscrire_abonnement/', { plan });
      const refreshed = await api.get('/prestataires/stats/');
      setProfile(refreshed.data);
      triggerToast(
        plan === 'gratuit'
          ? "Abonnement désactivé. Vous êtes repassé sur la formule Gratuite."
          : `Abonnement ${plan.toUpperCase()} réactivé sans frais !`
      );
    } catch (err) {
      triggerToast(err.response?.data?.error || "Erreur de communication avec le serveur.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubscribe = async (plan) => {
    setSubmitting(true);
    setPayError('');
    try {
      await api.post('/prestataires/souscrire_abonnement/', { plan });
      const refreshed = await api.get('/prestataires/stats/');
      setProfile(refreshed.data);
      setBuyModal(null);
      triggerToast(`Abonnement ${plan.toUpperCase()} activé avec succès !`);
    } catch (err) {
      setPayError(err.response?.data?.error || "Erreur de communication avec le serveur.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubscribeMobileMoney = async (plan) => {
    if (!payPhone) { setPayError('Entrez votre numéro de téléphone.'); return; }
    setSubmitting(true);
    setPayError('');
    try {
      const res = await api.post('/paiement/abonnement/initier/', {
        plan,
        phone_number: payPhone,
        network: payNetwork,
      });
      // En mode simulation (ou réactivation gratuite détectée côté serveur),
      // la réponse contient directement le nouvel état de l'abonnement.
      if (res.data.type_abonnement) {
        const refreshed = await api.get('/prestataires/stats/');
        setProfile(refreshed.data);
        setBuyModal(null);
        triggerToast(res.data.message || `Abonnement ${plan.toUpperCase()} activé avec succès !`);
      } else {
        // Mode production : le paiement est en attente de confirmation Paygate
        setBuyModal(null);
        triggerToast("Paiement Mobile Money initié. Validez la demande reçue sur votre téléphone.");
      }
    } catch (err) {
      setPayError(err.response?.data?.error || "Erreur de communication avec le serveur.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: 'var(--bg-tertiary)' }}>
        <i className="bi bi-hourglass-split" style={{ fontSize: '3rem', color: '#0284c7', animation: 'spinRing 1.5s linear infinite' }} />
      </div>
    );
  }

  const isPro = profile.type_abonnement === 'pro';
  const isPrestige = profile.type_abonnement === 'prestige';
  const isGratuit = !isPro && !isPrestige;

  const currentPlanLabel = isPrestige ? 'Prestige' : isPro ? 'Pro' : 'Gratuit';
  const currentPlanColor = isPrestige ? '#d97706' : isPro ? '#16a34a' : '#64748b';
  const currentPlanBg = isPrestige ? '#fef3c7' : isPro ? '#f0fdf4' : '#f1f5f9';

  return (
    <>
      <style>{STYLE}</style>
      <div className="sub-container">
        <div className="container">
          
          <button 
            onClick={() => navigate('/dashboard')} 
            style={{ 
              background: 'none', border: 'none', color: 'var(--text-muted)', fontWeight: 700, 
              fontSize: '0.9rem', cursor: 'pointer', display: 'flex', alignItems: 'center', 
              gap: 8, marginBottom: 24, padding: 0 
            }}
          >
            <i className="bi bi-arrow-left" /> Retour au Dashboard
          </button>

          {/* HEADER */}
          <div className="sub-header">
            <h2>Abonnements Professionnels</h2>
            <p>Mettez en valeur vos services, réduisez vos commissions et augmentez vos limites.</p>
          </div>

          {/* CURRENT PLAN BANNER */}
          <div className="sub-current-card">
            <div className="sub-current-info">
              <div className="sub-current-icon" style={{ background: currentPlanBg, color: currentPlanColor }}>
                <i className={`bi ${isPrestige ? 'bi-gem' : isPro ? 'bi-patch-check-fill' : 'bi-award'}`} />
              </div>
              <div>
                <div className="sub-current-title">Votre forfait actuel</div>
                <h3 className="sub-current-plan-name">
                  {currentPlanLabel}
                  {isPrestige && <i className="bi bi-star-fill" style={{ color: '#fbbf24', fontSize: '1.1rem' }} />}
                  {isPro && <i className="bi bi-patch-check-fill" style={{ color: '#22c55e', fontSize: '1.1rem' }} />}
                </h3>
                {profile.date_expiration_abonnement && (
                  <p className="sub-current-expiry">
                    Expire le : <strong>{new Date(profile.date_expiration_abonnement).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</strong>
                  </p>
                )}
              </div>
            </div>
            <div className="sub-current-balance" style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'flex-start' }}>
              <div>
                <div className="sub-balance-lbl">Votre solde disponible</div>
                <div className="sub-balance-val">
                  {profile.solde.toLocaleString()} <span style={{ fontSize: '0.8rem', fontWeight: 800 }}>FCFA</span>
                </div>
              </div>
              <button 
                onClick={() => {
                  setRechargeMontant('');
                  setRechargePhone('');
                  setRechargeNetwork('flooz');
                  setRechargeError('');
                  setRechargeModal(true);
                }}
                style={{
                  background: 'linear-gradient(135deg, #0284c7, #0369a1)',
                  color: 'white',
                  border: 'none',
                  padding: '8px 16px',
                  borderRadius: 10,
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  transition: 'transform 0.2s',
                  fontFamily: 'Outfit, sans-serif'
                }}
                onMouseOver={e => e.currentTarget.style.transform = 'scale(1.05)'}
                onMouseOut={e => e.currentTarget.style.transform = 'none'}
              >
                <i className="bi bi-wallet2" /> Recharger le solde
              </button>
            </div>
          </div>

          {/* PLAN CARDS GRID */}
          <div className="sub-grid">
            
            {/* GRATUIT */}
            <div className={`sub-card${isGratuit ? ' sub-card-active' : ''}`}>
              {isGratuit && (
                <div style={{ position: 'absolute', top: -12, left: '50%', transform: 'translateX(-50%)', background: 'linear-gradient(135deg, #0284c7, #0369a1)', color: 'white', padding: '4px 16px', borderRadius: 20, fontSize: '0.7rem', fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase', whiteSpace: 'nowrap', boxShadow: '0 4px 12px rgba(2,132,199,0.4)', zIndex: 2 }}>
                  <i className="bi bi-check-circle-fill" style={{ marginRight: 4 }} />Votre plan actuel
                </div>
              )}
              <h4 className="sub-card-title">Gratuit</h4>
              <div className="sub-card-price">
                0 <span>FCFA / mois</span>
              </div>

              <ul className="sub-features-list">
                <li className="sub-feature-item">
                  <i className="bi bi-check-circle-fill" />
                  <span>Jusqu'à <strong>3 services</strong> actifs</span>
                </li>
                <li className="sub-feature-item">
                  <i className="bi bi-check-circle-fill" />
                  <span><strong>15%</strong> de commission par vente</span>
                </li>
                <li className="sub-feature-item">
                  <i className="bi bi-check-circle-fill" />
                  <span>Affichage carte standard</span>
                </li>
                <li className="sub-feature-item" style={{ opacity: 0.5 }}>
                  <i className="bi bi-x-circle" style={{ color: '#94a3b8' }} />
                  <span>Pas de mise en avant homepage</span>
                </li>
              </ul>

              <button
                className={`sub-btn-buy ${isGratuit ? 'sub-btn-active' : 'sub-btn-buy-gratuit'}`}
                disabled={isGratuit || submitting}
                onClick={() => handleToggleActivate('gratuit')}
              >
                {isGratuit ? '✓ Actif' : 'Activer Gratuit'}
              </button>
            </div>

            {/* PRO */}
            <div className={`sub-card pro${isPro ? ' sub-card-active sub-card-active-pro' : ''}`}>
              {isPro && (
                <div style={{ position: 'absolute', top: -12, left: '50%', transform: 'translateX(-50%)', background: 'linear-gradient(135deg, #16a34a, #15803d)', color: 'white', padding: '4px 16px', borderRadius: 20, fontSize: '0.7rem', fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase', whiteSpace: 'nowrap', boxShadow: '0 4px 12px rgba(22,163,74,0.4)', zIndex: 2 }}>
                  <i className="bi bi-check-circle-fill" style={{ marginRight: 4 }} />Votre plan actuel
                </div>
              )}
              <span className="sub-badge-pop" style={{ background: '#f0fdf4', color: '#16a34a' }}>Populaire</span>
              <h4 className="sub-card-title" style={{ color: '#15803d' }}>Professionnel</h4>
              <div className="sub-card-price">
                5 000 <span>FCFA / mois</span>
              </div>

              <ul className="sub-features-list">
                <li className="sub-feature-item">
                  <i className="bi bi-check-circle-fill" style={{ color: '#22c55e' }} />
                  <span>Jusqu'à <strong>10 services</strong> actifs</span>
                </li>
                <li className="sub-feature-item">
                  <i className="bi bi-check-circle-fill" style={{ color: '#22c55e' }} />
                  <span>Commission réduite à <strong>3%</strong></span>
                </li>
                <li className="sub-feature-item">
                  <i className="bi bi-check-circle-fill" style={{ color: '#22c55e' }} />
                  <span><strong>10 réservations</strong> reçues par jour</span>
                </li>
                <li className="sub-feature-item">
                  <i className="bi bi-check-circle-fill" style={{ color: '#22c55e' }} />
                  <span>Positionnement <strong>prioritaire</strong> en tête de recherche</span>
                </li>
                <li className="sub-feature-item">
                  <i className="bi bi-check-circle-fill" style={{ color: '#22c55e' }} />
                  <span>Badge Pro vert <strong>PRO</strong> vérifié</span>
                </li>
                <li className="sub-feature-item">
                  <i className="bi bi-check-circle-fill" style={{ color: '#22c55e' }} />
                  <span>Alertes Push instantanées</span>
                </li>
              </ul>

              {isPro ? (
                <button className="sub-btn-buy sub-btn-buy-gratuit" disabled={submitting} onClick={() => handleToggleActivate('gratuit')}>
                  Désactiver
                </button>
              ) : isReactivationGratuite('pro') ? (
                <button className="sub-btn-buy sub-btn-buy-pro" disabled={submitting} onClick={() => handleToggleActivate('pro')}>
                  Activer (déjà payé)
                </button>
              ) : (
                <button className="sub-btn-buy sub-btn-buy-pro" onClick={() => openBuyModal('pro')}>
                  S'abonner Pro
                </button>
              )}
            </div>

            {/* PRESTIGE */}
            <div className={`sub-card prestige${isPrestige ? ' sub-card-active sub-card-active-prestige' : ''}`}>
              {isPrestige && (
                <div style={{ position: 'absolute', top: -12, left: '50%', transform: 'translateX(-50%)', background: 'linear-gradient(135deg, #d97706, #b45309)', color: 'white', padding: '4px 16px', borderRadius: 20, fontSize: '0.7rem', fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase', whiteSpace: 'nowrap', boxShadow: '0 4px 12px rgba(217,119,6,0.4)', zIndex: 2 }}>
                  <i className="bi bi-check-circle-fill" style={{ marginRight: 4 }} />Votre plan actuel
                </div>
              )}
              <span className="sub-badge-pop">Prestige</span>
              <h4 className="sub-card-title" style={{ color: '#b45309' }}>Prestige</h4>
              <div className="sub-card-price">
                15 000 <span>FCFA / mois</span>
              </div>

              <ul className="sub-features-list">
                <li className="sub-feature-item">
                  <i className="bi bi-check-circle-fill" style={{ color: '#fbbf24' }} />
                  <span>Tout le plan Pro inclus</span>
                </li>
                <li className="sub-feature-item">
                  <i className="bi bi-check-circle-fill" style={{ color: '#fbbf24' }} />
                  <span><strong>0% de commission</strong> (100% de gains)</span>
                </li>
                <li className="sub-feature-item">
                  <i className="bi bi-check-circle-fill" style={{ color: '#fbbf24' }} />
                  <span>Services <strong>illimités</strong></span>
                </li>
                <li className="sub-feature-item">
                  <i className="bi bi-check-circle-fill" style={{ color: '#fbbf24' }} />
                  <span>Réservations illimitées par jour</span>
                </li>
                <li className="sub-feature-item">
                  <i className="bi bi-check-circle-fill" style={{ color: '#fbbf24' }} />
                  <span>Badge Prestige doré exclusif</span>
                </li>
                <li className="sub-feature-item">
                  <i className="bi bi-check-circle-fill" style={{ color: '#fbbf24' }} />
                  <span>Support VIP prioritaire 24/7</span>
                </li>
                <li className="sub-feature-item">
                  <i className="bi bi-check-circle-fill" style={{ color: '#fbbf24' }} />
                  <span>Accès aux grandes entreprises et appels d'offres</span>
                </li>
              </ul>

              {isPrestige ? (
                <button className="sub-btn-buy sub-btn-buy-gratuit" disabled={submitting} onClick={() => handleToggleActivate('gratuit')}>
                  Désactiver
                </button>
              ) : isReactivationGratuite('prestige') ? (
                <button className="sub-btn-buy sub-btn-buy-prestige" disabled={submitting} onClick={() => handleToggleActivate('prestige')}>
                  Activer (déjà payé)
                </button>
              ) : (
                <button className="sub-btn-buy sub-btn-buy-prestige" onClick={() => openBuyModal('prestige')}>
                  S'abonner Prestige
                </button>
              )}
            </div>

          </div>

        </div>
      </div>

      {/* TOAST MESSAGE */}
      {toastMessage && (
        <div className="sub-toast">
          <i className="bi bi-check-circle-fill" style={{ color: '#22c55e' }} />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* TRANSACTION MODAL */}
      {buyModal && (() => {
        const cost = buyModal === 'pro' ? 5000 : buyModal === 'prestige' ? 15000 : 0;
        const dejaPayeGratuit = isReactivationGratuite(buyModal);
        const soldeSuffisant = profile.solde >= cost;

        return (
        <div className="sub-modal-overlay" onClick={() => setBuyModal(null)}>
          <div className="sub-modal-box" onClick={e => e.stopPropagation()}>
            
            <div className="sub-modal-header">
              <h5>Confirmer la transaction</h5>
              <button className="sub-modal-close" onClick={() => setBuyModal(null)}>×</button>
            </div>

            <div className="sub-modal-body">
              <p>
                Vous êtes sur le point de souscrire à la formule d'abonnement <strong>{buyModal.toUpperCase()}</strong> pour 30 jours.
              </p>

              {dejaPayeGratuit ? (
                <div className="sub-modal-alert" style={{ background: '#f0fdf4', border: '1.5px solid #bbf7d0', color: '#16a34a' }}>
                  <i className="bi bi-check-circle-fill" />
                  <span>
                    Vous avez déjà payé cet abonnement, valide jusqu'au{' '}
                    <strong>{new Date(profile.abonnements_payes?.[buyModal]).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</strong>.
                    Vous pouvez le réactiver gratuitement.
                  </span>
                </div>
              ) : (
                <>
                  <div style={{ background: 'var(--bg-tertiary)', padding: 18, borderRadius: 16, border: '1.5px solid var(--border-light)' }}>
                    <div className="sub-receipt-item">
                      <span>Abonnement 30 jours</span>
                      <span>{cost.toLocaleString()} FCFA</span>
                    </div>
                    <div className="sub-receipt-total">
                      <span>Montant total à payer</span>
                      <span>{cost.toLocaleString()} FCFA</span>
                    </div>
                  </div>

                  {buyModal !== 'gratuit' && (
                    <>
                      {/* Choix du mode de paiement */}
                      <div style={{ marginTop: 18 }}>
                        <label style={{ display: 'block', fontWeight: 700, fontSize: '0.78rem', color: '#374151', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '.04em' }}>
                          Mode de paiement
                        </label>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                          <button
                            onClick={() => setPayMode('solde')}
                            style={{ padding: '10px', borderRadius: 10, border: `1.5px solid ${payMode === 'solde' ? '#0284c7' : '#e2e8f0'}`, background: payMode === 'solde' ? '#e0f2fe' : '#f8fafc', color: payMode === 'solde' ? '#0284c7' : '#475569', fontWeight: payMode === 'solde' ? 700 : 500, fontSize: '0.85rem', cursor: 'pointer' }}
                          >
                            Solde disponible
                          </button>
                          <button
                            onClick={() => setPayMode('mobile_money')}
                            style={{ padding: '10px', borderRadius: 10, border: `1.5px solid ${payMode === 'mobile_money' ? '#0284c7' : '#e2e8f0'}`, background: payMode === 'mobile_money' ? '#e0f2fe' : '#f8fafc', color: payMode === 'mobile_money' ? '#0284c7' : '#475569', fontWeight: payMode === 'mobile_money' ? 700 : 500, fontSize: '0.85rem', cursor: 'pointer' }}
                          >
                            Mobile Money
                          </button>
                        </div>
                      </div>

                      {payMode === 'solde' ? (
                        <div className="sub-modal-alert" style={{
                          background: soldeSuffisant ? '#f0fdf4' : '#fff5f5',
                          border: `1.5px solid ${soldeSuffisant ? '#bbf7d0' : '#fca5a5'}`,
                          color: soldeSuffisant ? '#16a34a' : '#dc2626'
                        }}>
                          <i className={soldeSuffisant ? 'bi bi-check-circle-fill' : 'bi-exclamation-triangle-fill'} />
                          <span>
                            {soldeSuffisant
                              ? "Solde suffisant. Le montant sera déduit de votre solde disponible."
                              : "Solde insuffisant pour payer depuis votre solde. Utilisez plutôt le Mobile Money ci-dessus."}
                          </span>
                        </div>
                      ) : (
                        <div style={{ marginTop: 14 }}>
                          <label style={{ display: 'block', fontWeight: 700, fontSize: '0.78rem', color: '#374151', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '.04em' }}>
                            Réseau
                          </label>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 14 }}>
                            {[{ val: 'flooz', label: 'Flooz' }, { val: 'tmoney', label: 'T-Money' }].map(m => (
                              <button key={m.val} onClick={() => setPayNetwork(m.val)}
                                style={{ padding: '10px', borderRadius: 10, border: `1.5px solid ${payNetwork === m.val ? '#0284c7' : '#e2e8f0'}`, background: payNetwork === m.val ? '#e0f2fe' : '#f8fafc', color: payNetwork === m.val ? '#0284c7' : '#475569', fontWeight: payNetwork === m.val ? 700 : 500, fontSize: '0.85rem', cursor: 'pointer' }}>
                                {m.label}
                              </button>
                            ))}
                          </div>

                          <label style={{ display: 'block', fontWeight: 700, fontSize: '0.78rem', color: '#374151', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '.04em' }}>
                            Numéro de téléphone
                          </label>
                          <div style={{ display: 'flex', alignItems: 'center', background: 'var(--bg-secondary)', border: '1.5px solid var(--border-light)', borderRadius: 10, overflow: 'hidden' }}>
                            <span style={{ padding: '0 12px', color: '#94a3b8', fontSize: '0.88rem', borderRight: '1px solid #e2e8f0', lineHeight: '46px' }}>+228</span>
                            <input type="tel" placeholder="90 12 34 56" value={payPhone} onChange={e => setPayPhone(e.target.value)}
                              style={{ flex: 1, padding: '12px 12px', border: 'none', outline: 'none', fontSize: '0.92rem', color: 'var(--text-dark)' }} />
                          </div>
                          <p style={{ margin: '10px 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                            Idéal si votre solde est insuffisant ou nul : le paiement se fait directement depuis votre compte Mobile Money.
                          </p>
                        </div>
                      )}
                    </>
                  )}
                </>
              )}

              {payError && (
                <div style={{ color: '#dc2626', fontSize: '.82rem', fontWeight: 600, marginTop: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <i className="bi bi-exclamation-circle" />{payError}
                </div>
              )}
            </div>

            <div className="sub-modal-footer">
              <button className="sub-btn-modal-cancel" onClick={() => setBuyModal(null)} disabled={submitting}>
                Annuler
              </button>
              <button 
                className="sub-btn-modal-confirm" 
                onClick={() => {
                  if (buyModal !== 'gratuit' && !dejaPayeGratuit && payMode === 'mobile_money') {
                    handleSubscribeMobileMoney(buyModal);
                  } else {
                    handleSubscribe(buyModal);
                  }
                }}
                disabled={
                  submitting ||
                  (buyModal !== 'gratuit' && !dejaPayeGratuit && payMode === 'solde' && !soldeSuffisant) ||
                  (buyModal !== 'gratuit' && !dejaPayeGratuit && payMode === 'mobile_money' && !payPhone)
                }
                style={{
                  background: buyModal === 'gratuit' ? '#64748b' : buyModal === 'pro' ? '#16a34a' : '#d97706',
                  opacity: (
                    submitting ||
                    (buyModal !== 'gratuit' && !dejaPayeGratuit && payMode === 'solde' && !soldeSuffisant) ||
                    (buyModal !== 'gratuit' && !dejaPayeGratuit && payMode === 'mobile_money' && !payPhone)
                  ) ? 0.5 : 1
                }}
              >
                {submitting ? 'Traitement...' : dejaPayeGratuit ? 'Réactiver gratuitement' : 'Confirmer'}
              </button>
            </div>

          </div>
        </div>
        );
      })()}

      {/* RECHARGE SOLDE MODAL */}
      {rechargeModal && (
        <div className="sub-modal-overlay" onClick={() => setRechargeModal(false)}>
          <div className="sub-modal-box" onClick={e => e.stopPropagation()}>
            
            <div className="sub-modal-header">
              <h5>Recharger votre solde</h5>
              <button className="sub-modal-close" onClick={() => setRechargeModal(false)}>×</button>
            </div>

            <div className="sub-modal-body">
              <p>
                Ajoutez des fonds sur votre portefeuille virtuel pour payer vos abonnements ou rembourser vos commissions en espèces.
              </p>

              <div style={{ marginTop: 14 }}>
                <label style={{ display: 'block', fontWeight: 700, fontSize: '0.78rem', color: '#374151', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '.04em' }}>
                  Montant à recharger (FCFA)
                </label>
                <input 
                  type="number" 
                  placeholder="Ex: 5000" 
                  value={rechargeMontant} 
                  onChange={e => setRechargeMontant(e.target.value)}
                  style={{ width: '100%', padding: '12px', borderRadius: 10, border: '1.5px solid var(--border-light)', fontSize: '0.92rem', outline: 'none', color: 'var(--text-dark)', boxSizing: 'border-box' }} 
                />
              </div>

              <div style={{ marginTop: 18 }}>
                <label style={{ display: 'block', fontWeight: 700, fontSize: '0.78rem', color: '#374151', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '.04em' }}>
                  Réseau Mobile Money
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 14 }}>
                  {[{ val: 'flooz', label: 'Flooz' }, { val: 'tmoney', label: 'Mix By Yas' }].map(m => (
                    <button key={m.val} onClick={() => setRechargeNetwork(m.val)}
                      style={{ padding: '10px', borderRadius: 10, border: `1.5px solid ${rechargeNetwork === m.val ? '#0284c7' : '#e2e8f0'}`, background: rechargeNetwork === m.val ? '#e0f2fe' : '#f8fafc', color: rechargeNetwork === m.val ? '#0284c7' : '#475569', fontWeight: rechargeNetwork === m.val ? 700 : 500, fontSize: '0.85rem', cursor: 'pointer' }}>
                      {m.label}
                    </button>
                  ))}
                </div>

                <label style={{ display: 'block', fontWeight: 700, fontSize: '0.78rem', color: '#374151', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '.04em' }}>
                  Numéro de téléphone
                </label>
                <div style={{ display: 'flex', alignItems: 'center', background: 'var(--bg-secondary)', border: '1.5px solid var(--border-light)', borderRadius: 10, overflow: 'hidden' }}>
                  <span style={{ padding: '0 12px', color: '#94a3b8', fontSize: '0.88rem', borderRight: '1px solid #e2e8f0', lineHeight: '46px' }}>+228</span>
                  <input type="tel" placeholder="90 12 34 56" value={rechargePhone} onChange={e => setRechargePhone(e.target.value)}
                    style={{ flex: 1, padding: '12px 12px', border: 'none', outline: 'none', fontSize: '0.92rem', color: 'var(--text-dark)' }} />
                </div>
              </div>

              {rechargeError && (
                <div style={{ color: '#dc2626', fontSize: '.82rem', fontWeight: 600, marginTop: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <i className="bi bi-exclamation-circle" />{rechargeError}
                </div>
              )}
            </div>

            <div className="sub-modal-footer">
              <button className="sub-btn-modal-cancel" onClick={() => setRechargeModal(false)} disabled={submitting}>
                Annuler
              </button>
              <button 
                className="sub-btn-modal-confirm" 
                onClick={handleRecharge}
                disabled={submitting || !rechargeMontant || !rechargePhone}
                style={{
                  background: 'linear-gradient(135deg, #0284c7, #0369a1)',
                  opacity: (submitting || !rechargeMontant || !rechargePhone) ? 0.5 : 1
                }}
              >
                {submitting ? 'Traitement...' : 'Recharger'}
              </button>
            </div>

          </div>
        </div>
      )}
    </>
  );
}
