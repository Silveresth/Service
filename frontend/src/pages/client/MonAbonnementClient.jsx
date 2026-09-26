import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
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
  font-size: 2.2rem;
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

.sub-current-limits {
  text-align: right;
}

.sub-limits-lbl {
  font-size: 0.8rem;
  font-weight: 700;
  color: #94a3b8;
  text-transform: uppercase;
  margin-bottom: 4px;
}

.sub-limits-val {
  font-family: 'Outfit', sans-serif;
  font-weight: 800;
  font-size: 1.4rem;
}

/* PLAN CARDS GRID */
.sub-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 30px;
  max-width: 800px;
  margin: 0 auto;
  align-items: stretch;
}

.sub-card {
  background: white;
  border-radius: 24px;
  border: 1.5px solid #e2e8f0;
  padding: 36px;
  position: relative;
  display: flex;
  flex-direction: column;
  box-shadow: 0 10px 30px rgba(12, 35, 64, 0.02);
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.sub-card:hover {
  box-shadow: 0 20px 35px rgba(12, 35, 64, 0.06);
  transform: translateY(-4px);
}

.sub-card-active {
  border-color: #0284c7;
}

.sub-card-active-drive {
  border-color: #38bdf8;
  background: linear-gradient(180deg, #ffffff 0%, #f0f9ff 100%);
}

.sub-badge-pop {
  position: absolute;
  top: 16px;
  right: 20px;
  padding: 4px 12px;
  border-radius: 50px;
  font-size: 0.72rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.sub-card-title {
  font-family: 'Outfit', sans-serif;
  font-weight: 800;
  font-size: 1.4rem;
  color: #0c2340;
  margin: 0 0 12px;
}

.sub-card-price {
  font-family: 'Outfit', sans-serif;
  font-weight: 800;
  font-size: 2.2rem;
  color: #0284c7;
  margin-bottom: 24px;
}

.sub-card-price span {
  font-size: 1rem;
  font-weight: 500;
  color: #64748b;
}

.sub-features-list {
  list-style: none;
  padding: 0;
  margin: 0 0 32px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.sub-feature-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  font-size: 0.9rem;
  color: #475569;
  text-align: left;
}

.sub-feature-item i {
  color: #0284c7;
  font-size: 1rem;
}

.sub-btn-buy {
  width: 100%;
  padding: 13px;
  border-radius: 12px;
  font-family: 'Plus Jakarta Sans', sans-serif;
  font-weight: 800;
  font-size: 0.9rem;
  cursor: pointer;
  border: none;
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  margin-top: auto;
}

.sub-btn-buy-gratuit {
  background: #f1f5f9;
  color: #475569;
}

.sub-btn-buy-gratuit:hover {
  background: #cbd5e1;
}

.sub-btn-buy-drive {
  background: linear-gradient(135deg, #0284c7, #0369a1);
  color: white;
  box-shadow: 0 4px 14px rgba(2, 132, 199, 0.3);
}

.sub-btn-buy-drive:hover {
  background: linear-gradient(135deg, #0369a1, #0c4a6e);
  transform: translateY(-1px);
}

.sub-btn-active {
  background: #e0f2fe;
  color: #0369a1;
  cursor: default;
}

/* MODAL MOBILE MONEY */
.sub-modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(12, 35, 64, 0.5);
  backdrop-filter: blur(4px);
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  animation: modalFadeIn 0.2s ease;
}

.sub-modal-box {
  background: white;
  border-radius: 20px;
  padding: 30px;
  max-width: 440px;
  width: 100%;
  box-shadow: 0 20px 50px rgba(12, 35, 64, 0.15);
  animation: modalScaleIn 0.25s cubic-bezier(0.175, 0.885, 0.32, 1.275);
}

.sub-modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.sub-modal-title {
  font-family: 'Outfit', sans-serif;
  font-weight: 800;
  font-size: 1.2rem;
  color: #0c2340;
  margin: 0;
}

.sub-modal-close {
  background: #f1f5f9;
  border: none;
  border-radius: 50%;
  width: 32px;
  height: 32px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #64748b;
}

.sub-modal-field {
  margin-bottom: 16px;
  text-align: left;
}

.sub-modal-label {
  display: block;
  font-weight: 700;
  font-size: 0.8rem;
  color: #475569;
  margin-bottom: 6px;
  text-transform: uppercase;
}

.sub-modal-input {
  width: 100%;
  padding: 12px;
  border-radius: 12px;
  border: 1.5px solid #cbd5e1;
  font-family: inherit;
  font-size: 0.95rem;
  outline: none;
  background: #f8fafc;
}

.sub-modal-input:focus {
  border-color: #0284c7;
  background: white;
}

.sub-net-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.sub-net-btn {
  padding: 12px;
  border-radius: 12px;
  border: 1.5px solid #cbd5e1;
  background: white;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s;
}

.sub-net-btn.active-tmoney {
  border-color: #facc15;
  background: rgba(250, 204, 21, 0.1);
  color: #a16207;
}

.sub-net-btn.active-flooz {
  border-color: #0284c7;
  background: rgba(2, 132, 199, 0.1);
  color: #0369a1;
}

.sub-btn-pay {
  width: 100%;
  padding: 14px;
  border-radius: 12px;
  border: none;
  background: linear-gradient(135deg, #0284c7, #0369a1);
  color: white;
  font-weight: 800;
  font-size: 0.95rem;
  cursor: pointer;
  margin-top: 10px;
}

.sub-btn-pay:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.sub-toast {
  position: fixed;
  bottom: 30px;
  right: 30px;
  background: #10b981;
  color: white;
  padding: 12px 24px;
  border-radius: 12px;
  box-shadow: 0 10px 25px rgba(0,0,0,0.15);
  font-weight: 700;
  font-size: 0.85rem;
  z-index: 10000;
  display: flex;
  align-items: center;
  gap: 8px;
  animation: slideUp 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275) both;
}

@keyframes slideUp {
  from { transform: translateY(20px); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}

@keyframes modalFadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes modalScaleIn {
  from { transform: scale(0.9); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}

@media (max-width: 768px) {
  .sub-grid { grid-template-columns: 1fr; }
  .sub-current-card { flex-direction: column; align-items: stretch; text-align: center; }
  .sub-current-info { flex-direction: column; }
  .sub-current-limits { text-align: center; }
}
`;

export default function MonAbonnementClient() {
  const navigate = useNavigate();
  const { user, updateUser } = useAuth();
  const [selectedPlan, setSelectedPlan] = useState(null); // 'drive' or 'gratuit'
  const [submitting, setSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [payPhone, setPayPhone] = useState('');
  const [payNetwork, setPayNetwork] = useState('flooz');
  const [payError, setPayError] = useState('');

  const clientAbonnement = user?.client_abonnement || { type_abonnement: 'gratuit', date_expiration_abonnement: null };
  const currentPlan = clientAbonnement.type_abonnement || 'gratuit';
  const isDriveActive = currentPlan === 'drive';

  const triggerToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 4000);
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
        // Paiement Mobile Money à valider sur le téléphone : rien n'est encore activé
        triggerToast('Paiement initié : validez la transaction sur votre téléphone.');
        setSelectedPlan(null);
        return;
      }
      updateUser(res.data);
      triggerToast(
        planKey === 'gratuit'
          ? "Retour au plan Gratuit effectué."
          : "Félicitations ! Votre Pack Drive est maintenant activé pour 30 jours."
      );
      setSelectedPlan(null);
      setTimeout(() => {
        navigate('/mon-compte');
      }, 1500);
    } catch (err) {
      setPayError(err.response?.data?.error || "Erreur lors de l'activation.");
      triggerToast(err.response?.data?.error || "Erreur de souscription.");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayMobileMoney = () => {
    if (selectedPlan === 'drive') {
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
    <div className="sub-container">
      <style>{STYLE}</style>

      {/* TOAST */}
      {toastMessage && (
        <div className="sub-toast">
          <i className="bi bi-patch-check-fill" />
          <span>{toastMessage}</span>
        </div>
      )}

      <div style={{ maxWidth: '1000px', margin: '0 auto', padding: '0 20px' }}>
        
        {/* HEADER */}
        <div className="sub-header">
          <h2>Mon Pack Drive Client</h2>
          <p>Profitez de réservations quotidiennes illimitées pour trouver les meilleurs prestataires.</p>
        </div>

        {/* CURRENT PLAN BANNER */}
        <div className="sub-current-card">
          <div className="sub-current-info">
            <div className="sub-current-icon" style={{ background: isDriveActive ? '#e0f2fe' : '#f1f5f9', color: isDriveActive ? '#0284c7' : '#64748b' }}>
              <i className={`bi ${isDriveActive ? 'bi-lightning-fill' : 'bi-person-fill'}`} />
            </div>
            <div style={{ textAlign: 'left' }}>
              <div className="sub-current-title">Votre formule actuelle</div>
              <h3 className="sub-current-plan-name">
                {isDriveActive ? 'Pack Drive Client' : 'Plan Standard Gratuit'}
                {isDriveActive && <i className="bi bi-patch-check-fill" style={{ color: '#0284c7', fontSize: '1.2rem' }} />}
              </h3>
              {isDriveActive && clientAbonnement.date_expiration_abonnement && (
                <p className="sub-current-expiry">
                  Expire le : <strong>{new Date(clientAbonnement.date_expiration_abonnement).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</strong>
                </p>
              )}
            </div>
          </div>
          <div className="sub-current-limits">
            <div className="sub-limits-lbl">Limite de réservations</div>
            <div className="sub-limits-val" style={{ color: isDriveActive ? '#0284c7' : '#f59e0b' }}>
              {isDriveActive ? '10 / jour' : '2 / jour'}
            </div>
          </div>
        </div>

        {/* GRID OF PLANS */}
        <div className="sub-grid">
          
          {/* GRATUIT */}
          <div className={`sub-card ${!isDriveActive ? 'sub-card-active' : ''}`}>
            {!isDriveActive && (
              <span className="sub-badge-pop" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-muted)' }}>
                Actuel
              </span>
            )}
            <h4 className="sub-card-title">Plan Gratuit</h4>
            <div className="sub-card-price">
              0 <span>FCFA / mois</span>
            </div>
            
            <ul className="sub-features-list">
              <li className="sub-feature-item">
                <i className="bi bi-check-circle-fill" />
                <span>Limite stricte de <strong>2 réservations</strong> par jour</span>
              </li>
              <li className="sub-feature-item">
                <i className="bi bi-check-circle-fill" />
                <span>Messagerie instantanée avec les artisans</span>
              </li>
              <li className="sub-feature-item">
                <i className="bi bi-check-circle-fill" />
                <span>Recherche et filtres standards</span>
              </li>
            </ul>

            <button
              className={`sub-btn-buy ${!isDriveActive ? 'sub-btn-active' : 'sub-btn-buy-gratuit'}`}
              disabled={!isDriveActive || submitting}
              onClick={() => handleSubscribe('gratuit')}
            >
              {!isDriveActive ? '✓ Plan actuel' : 'Repasser en Gratuit'}
            </button>
          </div>

          {/* DRIVE */}
          <div className={`sub-card ${isDriveActive ? 'sub-card-active sub-card-active-drive' : ''}`}>
            <span className="sub-badge-pop" style={{ background: '#e0f2fe', color: '#0284c7' }}>
              Recommandé
            </span>
            <h4 className="sub-card-title">Pack DRIVE</h4>
            <div className="sub-card-price">
              1 500 <span>FCFA / mois</span>
            </div>
            
            <ul className="sub-features-list">
              <li className="sub-feature-item">
                <i className="bi bi-lightning-fill" style={{ color: '#0284c7' }} />
                <span>Jusqu'à <strong>10 réservations</strong> par jour</span>
              </li>
              <li className="sub-feature-item">
                <i className="bi bi-lightning-fill" style={{ color: '#0284c7' }} />
                <span>Positionnement prioritaire sur les demandes d'intervention</span>
              </li>
              <li className="sub-feature-item">
                <i className="bi bi-lightning-fill" style={{ color: '#0284c7' }} />
                <span>Support client prioritaire VIP</span>
              </li>
              <li className="sub-feature-item">
                <i className="bi bi-lightning-fill" style={{ color: '#0284c7' }} />
                <span>Sans engagement, résiliation en 1 clic</span>
              </li>
            </ul>

            <button
              className={`sub-btn-buy ${isDriveActive ? 'sub-btn-active' : 'sub-btn-buy-drive'}`}
              disabled={isDriveActive || submitting}
              onClick={() => setSelectedPlan('drive')}
            >
              {isDriveActive ? '✓ Activé' : 'Activer Pack Drive'}
            </button>
          </div>

        </div>

      </div>

      {/* MODAL PAIEMENT MOBILE MONEY */}
      {selectedPlan === 'drive' && (
        <div className="sub-modal-overlay" onClick={e => e.target === e.currentTarget && setSelectedPlan(null)}>
          <div className="sub-modal-box">
            <div className="sub-modal-header">
              <h3 className="sub-modal-title">Souscrire au Pack Drive</h3>
              <button className="sub-modal-close" onClick={() => setSelectedPlan(null)}>
                <i className="bi bi-x-lg" />
              </button>
            </div>

            <div style={{ background: '#f0f9ff', padding: '12px 16px', borderRadius: 12, marginBottom: 18, color: '#0369a1', fontSize: '0.88rem', fontWeight: 600 }}>
              Montant de la transaction : <strong>1 500 FCFA</strong>
            </div>

            <div className="sub-modal-field">
              <label className="sub-modal-label">Numéro de téléphone Togo</label>
              <input
                type="tel"
                className="sub-modal-input"
                placeholder="Ex: 90123456"
                value={payPhone}
                onChange={e => setPayPhone(e.target.value)}
              />
            </div>

            <div className="sub-modal-field">
              <label className="sub-modal-label">Réseau mobile</label>
              <div className="sub-net-grid">
                <button
                  type="button"
                  className={`sub-net-btn ${payNetwork === 'tmoney' ? 'active-tmoney' : ''}`}
                  onClick={() => setPayNetwork('tmoney')}
                >
                  T-Money
                </button>
                <button
                  type="button"
                  className={`sub-net-btn ${payNetwork === 'flooz' ? 'active-flooz' : ''}`}
                  onClick={() => setPayNetwork('flooz')}
                >
                  Flooz
                </button>
              </div>
            </div>

            {payError && (
              <div style={{ color: '#ef4444', fontSize: '0.82rem', fontWeight: 600, marginBottom: 12 }}>
                {payError}
              </div>
            )}

            <button
              className="sub-btn-pay"
              onClick={handlePayMobileMoney}
              disabled={submitting || !payPhone}
            >
              {submitting ? 'Souscription en cours...' : 'Confirmer le paiement'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
