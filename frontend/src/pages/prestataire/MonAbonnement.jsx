import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import '../../styles/mon-abonnement.css';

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
  const navigate = useNavigate();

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
        <i className="bi bi-hourglass-split" style={{ fontSize: '3rem', color: 'var(--primary-color)', animation: 'spinRing 1.5s linear infinite' }} />
      </div>
    );
  }

  const isPro = profile.type_abonnement === 'pro';
  const isPrestige = profile.type_abonnement === 'prestige';
  const isGratuit = !isPro && !isPrestige;

  const currentPlanLabel = isPrestige ? 'Prestige' : isPro ? 'Pro' : 'Gratuit';
  const currentPlanColor = isPrestige ? '#d97706' : isPro ? '#16a34a' : 'var(--text-muted)';
  const currentPlanBg = isPrestige ? '#fef3c7' : isPro ? '#f0fdf4' : 'var(--bg-primary)';

  return (
    <>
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
            <div className="sub-current-balance">
              <div className="sub-balance-lbl">Votre solde disponible</div>
              <div className="sub-balance-val">
                {profile.solde.toLocaleString()} <span style={{ fontSize: '0.8rem', fontWeight: 800 }}>FCFA</span>
              </div>
            </div>
          </div>

          {/* PLAN CARDS GRID */}
          <div className="sub-grid">
            
            {/* GRATUIT */}
            <div className="sub-card">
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
                  <span><strong>10%</strong> de commission par vente</span>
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
            <div className="sub-card pro">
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
                  <span><strong>3%</strong> de commission seulement</span>
                </li>
                <li className="sub-feature-item">
                  <i className="bi bi-check-circle-fill" style={{ color: '#22c55e' }} />
                  <span>Badge vert <strong>PRO</strong> ou <strong>Particulier</strong></span>
                </li>
                <li className="sub-feature-item">
                  <i className="bi bi-check-circle-fill" style={{ color: '#22c55e' }} />
                  <span>Mise en avant sur la <strong>homepage</strong></span>
                </li>
                <li className="sub-feature-item">
                  <i className="bi bi-check-circle-fill" style={{ color: '#22c55e' }} />
                  <span style={{ fontSize: '0.82rem', color: '#16a34a', fontWeight: 600 }}>Affichage public et carte garanti sans diplôme requis</span>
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
            <div className="sub-card prestige">
              <span className="sub-badge-pop">Prestige</span>
              <h4 className="sub-card-title" style={{ color: '#b45309' }}>Prestige</h4>
              <div className="sub-card-price">
                10 000 <span>FCFA / mois</span>
              </div>

              <ul className="sub-features-list">
                <li className="sub-feature-item">
                  <i className="bi bi-check-circle-fill" style={{ color: '#fbbf24' }} />
                  <span>Services <strong>illimités</strong></span>
                </li>
                <li className="sub-feature-item">
                  <i className="bi bi-check-circle-fill" style={{ color: '#fbbf24' }} />
                  <span><strong>0% de commission</strong> (100% pour vous)</span>
                </li>
                <li className="sub-feature-item">
                  <i className="bi bi-check-circle-fill" style={{ color: '#fbbf24' }} />
                  <span>Badge doré <strong>PRESTIGE</strong> ou <strong>Particulier</strong></span>
                </li>
                <li className="sub-feature-item">
                  <i className="bi bi-check-circle-fill" style={{ color: '#fbbf24' }} />
                  <span>Mise en avant <strong>prioritaire</strong> max</span>
                </li>
                <li className="sub-feature-item">
                  <i className="bi bi-check-circle-fill" style={{ color: '#fbbf24' }} />
                  <span style={{ fontSize: '0.82rem', color: '#d97706', fontWeight: 600 }}>Affichage public et carte garanti sans diplôme requis</span>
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
        const cost = buyModal === 'pro' ? 5000 : buyModal === 'prestige' ? 10000 : 0;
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
                            style={{ padding: '10px', borderRadius: 10, border: `1.5px solid ${payMode === 'solde' ? 'var(--primary-color)' : 'var(--border-light)'}`, background: payMode === 'solde' ? 'var(--primary-light)' : 'var(--bg-tertiary)', color: payMode === 'solde' ? 'var(--primary-color)' : 'var(--text-muted, #475569)', fontWeight: payMode === 'solde' ? 700 : 500, fontSize: '0.85rem', cursor: 'pointer' }}
                          >
                            Solde disponible
                          </button>
                          <button
                            onClick={() => setPayMode('mobile_money')}
                            style={{ padding: '10px', borderRadius: 10, border: `1.5px solid ${payMode === 'mobile_money' ? 'var(--primary-color)' : 'var(--border-light)'}`, background: payMode === 'mobile_money' ? 'var(--primary-light)' : 'var(--bg-tertiary)', color: payMode === 'mobile_money' ? 'var(--primary-color)' : 'var(--text-muted, #475569)', fontWeight: payMode === 'mobile_money' ? 700 : 500, fontSize: '0.85rem', cursor: 'pointer' }}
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
                            {[{ val: 'flooz', label: 'Flooz' }, { val: 'tmoney', label: 'Mix By Yas' }].map(m => (
                              <button key={m.val} onClick={() => setPayNetwork(m.val)}
                                style={{ padding: '10px', borderRadius: 10, border: `1.5px solid ${payNetwork === m.val ? 'var(--primary-color)' : 'var(--border-light)'}`, background: payNetwork === m.val ? 'var(--primary-light)' : 'var(--bg-tertiary)', color: payNetwork === m.val ? 'var(--primary-color)' : 'var(--text-muted, #475569)', fontWeight: payNetwork === m.val ? 700 : 500, fontSize: '0.85rem', cursor: 'pointer' }}>
                                {m.label}
                              </button>
                            ))}
                          </div>

                          <label style={{ display: 'block', fontWeight: 700, fontSize: '0.78rem', color: '#374151', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '.04em' }}>
                            Numéro de téléphone
                          </label>
                          <div style={{ display: 'flex', alignItems: 'center', background: '#fff', border: '1.5px solid var(--border-light)', borderRadius: 10, overflow: 'hidden' }}>
                            <span style={{ padding: '0 12px', color: '#94a3b8', fontSize: '0.88rem', borderRight: '1px solid var(--border-light)', lineHeight: '46px' }}>+228</span>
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
                  background: buyModal === 'gratuit' ? 'var(--text-muted)' : buyModal === 'pro' ? '#16a34a' : '#d97706',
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
    </>
  );
}
