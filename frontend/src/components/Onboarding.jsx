import React, { useState } from 'react';

const ONBOARDING_CSS = `
@keyframes ob-fade-in {
  from { opacity: 0; transform: translateY(12px); }
  to   { opacity: 1; transform: translateY(0); }
}
@keyframes ob-slide-in {
  0% { transform: translateX(45px); opacity: 0; }
  100% { transform: translateX(0); opacity: 1; }
}
@keyframes ob-pulse-glow {
  0%, 100% { box-shadow: 0 0 0 0 rgba(56, 189, 248, 0.4); }
  50% { box-shadow: 0 0 0 12px rgba(56, 189, 248, 0); }
}
.ob-slide {
  animation: ob-slide-in 0.45s cubic-bezier(0.22, 1, 0.36, 1) both;
  width: 100%;
}
.ob-indicator {
  width: 8px; height: 8px; border-radius: 50%;
  background: rgba(255, 255, 255, 0.25);
  transition: all 0.3s ease;
}
.ob-indicator.active {
  width: 24px;
  border-radius: 4px;
  background: #38bdf8;
}
.ob-role-btn {
  background: rgba(255,255,255,0.05);
  border: 1.5px solid rgba(255,255,255,0.1);
  border-radius: 20px;
  padding: 20px;
  color: white;
  font-family: inherit;
  font-size: 1rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.25s cubic-bezier(0.22, 1, 0.36, 1);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  flex: 1;
}
.ob-role-btn:hover, .ob-role-btn.active {
  background: rgba(56, 189, 248, 0.1);
  border-color: #38bdf8;
  transform: translateY(-2px);
  box-shadow: 0 8px 24px rgba(56, 189, 248, 0.15);
}
.ob-scenario-step {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  text-align: left;
  background: rgba(255,255,255,0.03);
  border: 1px solid rgba(255,255,255,0.06);
  padding: 14px 16px;
  border-radius: 16px;
  width: 100%;
  box-sizing: border-box;
}
.ob-step-num {
  background: #38bdf8;
  color: #030712;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 0.8rem;
  flex-shrink: 0;
}
`;

export default function Onboarding({ onFinish, initialRole = '' }) {
  // Si initialRole est fourni (ex: depuis l'inscription), on saute l'étape de choix du rôle.
  // Steps sans initialRole : 0=Welcome, 1=ChoixRôle, 2=Scénario1, 3=Scénario2
  // Steps avec initialRole  : 0=Welcome, 1=Scénario1, 2=Scénario2
  const hasPresetRole = !!initialRole;
  const [step, setStep] = useState(0);
  const [role, setRole] = useState(initialRole); // 'client' ou 'prestataire'

  // Nombre total d'étapes selon si le rôle est déjà connu
  const totalSteps = hasPresetRole ? 3 : 4;

  const handleNext = () => {
    if (!hasPresetRole) {
      // Flux normal à 4 étapes
      if (step === 0) {
        setStep(1);
      } else if (step === 1) {
        if (!role) {
          alert("Veuillez choisir un profil pour continuer.");
          return;
        }
        setStep(2);
      } else if (step === 2) {
        setStep(3);
      } else {
        onFinish();
      }
    } else {
      // Flux raccourci à 3 étapes (rôle déjà connu)
      if (step < totalSteps - 1) {
        setStep(s => s + 1);
      } else {
        onFinish();
      }
    }
  };

  const handlePrev = () => {
    if (step > 0) {
      setStep(step - 1);
    }
  };

  // Détermine si on est à la dernière étape
  const isLastStep = step === totalSteps - 1;

  return (
    <>
      <style>{ONBOARDING_CSS}</style>
      <div style={{
        position: 'fixed', inset: 0, zIndex: 99999,
        background: '#030712',
        color: '#fff',
        display: 'flex', flexDirection: 'column',
        fontFamily: "'Plus Jakarta Sans', sans-serif",
        padding: '24px 20px',
        justifyContent: 'space-between',
        overflow: 'hidden'
      }}>
        {/* Header / Skip */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', height: '40px' }}>
          {!isLastStep && (
            <button
              onClick={onFinish}
              style={{
                background: 'rgba(255,255,255,0.06)',
                border: 'none',
                padding: '8px 16px',
                borderRadius: '16px',
                color: 'rgba(255,255,255,0.7)',
                fontSize: '0.8rem',
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.2s'
              }}
            >
              Passer
            </button>
          )}
        </div>

        {/* Dynamic slides rendering */}
        <div key={step} className="ob-slide" style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          padding: '0 10px',
          maxWidth: '420px',
          margin: '0 auto',
          width: '100%',
          boxSizing: 'border-box'
        }}>

          {/* STEP 0: Welcome Screen */}
          {step === 0 && (
            <>
              <div style={{
                position: 'relative', width: '170px', height: '170px', borderRadius: '50%',
                background: `radial-gradient(circle, #0ea5e925 0%, transparent 70%)`,
                display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '36px'
              }}>
                <div style={{ fontSize: '4.8rem', lineHeight: 1 }}>
                  {hasPresetRole ? (role === 'prestataire' ? '💼' : '👤') : '🚀'}
                </div>
                <div style={{ position: 'absolute', inset: '-10px', border: `2px solid #0ea5e920`, borderRadius: '50%', animation: 'ob-pulse-glow 2s infinite ease-in-out' }} />
              </div>
              <h2 style={{ fontSize: '1.6rem', fontWeight: 800, margin: '0 0 16px', background: 'linear-gradient(135deg, #ffffff 0%, #cbd5e1 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                {hasPresetRole
                  ? `Bienvenue, ${role === 'prestataire' ? 'Artisan' : 'Client'} ! 🎉`
                  : 'Bienvenue sur Service Market'}
              </h2>
              <p style={{ fontSize: '0.92rem', lineHeight: 1.6, color: '#94a3b8', margin: 0, fontWeight: 500 }}>
                {hasPresetRole
                  ? `Votre compte ${role === 'prestataire' ? 'prestataire' : 'client'} a été créé avec succès. Découvrez en 2 étapes comment tirer le meilleur de Service Market.`
                  : 'La plateforme moderne et sécurisée de mise en relation entre clients et artisans de confiance au Togo.'}
              </p>
            </>
          )}

          {/* STEP 1 (sans rôle pré-défini) : Choix du profil */}
          {!hasPresetRole && step === 1 && (
            <>
              <h2 style={{ fontSize: '1.4rem', fontWeight: 800, margin: '0 0 10px', color: 'white' }}>
                Quel est votre profil ?
              </h2>
              <p style={{ fontSize: '0.85rem', color: '#94a3b8', margin: '0 0 32px' }}>
                Personnalisez votre tutoriel d'utilisation selon vos besoins.
              </p>
              <div style={{ display: 'flex', gap: '16px', width: '100%' }}>
                <button
                  onClick={() => setRole('client')}
                  className={`ob-role-btn ${role === 'client' ? 'active' : ''}`}
                >
                  <span style={{ fontSize: '3rem' }}>👤</span>
                  <div>
                    <div style={{ color: 'white', fontWeight: 800 }}>Je suis Client</div>
                    <div style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 400, marginTop: 4 }}>Je recherche des services</div>
                  </div>
                </button>

                <button
                  onClick={() => setRole('prestataire')}
                  className={`ob-role-btn ${role === 'prestataire' ? 'active' : ''}`}
                >
                  <span style={{ fontSize: '3rem' }}>💼</span>
                  <div>
                    <div style={{ color: 'white', fontWeight: 800 }}>Je suis Artisan</div>
                    <div style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 400, marginTop: 4 }}>Je propose mes services</div>
                  </div>
                </button>
              </div>
            </>
          )}

          {/* STEP 2 (ou 1 si rôle connu) : Scénario 1 */}
          {((!hasPresetRole && step === 2) || (hasPresetRole && step === 1)) && (
            role === 'client' ? (
              // Client Scenario 1
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20, width: '100%' }}>
                <div style={{ fontSize: '3.5rem' }}>🔍</div>
                <h3 style={{ fontSize: '1.3rem', fontWeight: 800, margin: 0 }}>Scénario : Réserver un Artisan</h3>
                <p style={{ fontSize: '0.86rem', color: '#94a3b8', margin: '0 0 8px' }}>Comment trouver le prestataire idéal en quelques secondes :</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%' }}>
                  <div className="ob-scenario-step">
                    <span className="ob-step-num">1</span>
                    <div style={{ fontSize: '0.84rem' }}>Recherchez par mot-clé (ex: "Plombier") ou lancez le <strong>Smart Match IA</strong>.</div>
                  </div>
                  <div className="ob-scenario-step">
                    <span className="ob-step-num">2</span>
                    <div style={{ fontSize: '0.84rem' }}>Comparez les tarifs, l'expérience, la distance, et les avis certifiés.</div>
                  </div>
                  <div className="ob-scenario-step">
                    <span className="ob-step-num">3</span>
                    <div style={{ fontSize: '0.84rem' }}>Choisissez un créneau horaire libre sur le calendrier et validez.</div>
                  </div>
                </div>
              </div>
            ) : (
              // Provider Scenario 1
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20, width: '100%' }}>
                <div style={{ fontSize: '3.5rem' }}>📈</div>
                <h3 style={{ fontSize: '1.3rem', fontWeight: 800, margin: 0 }}>Scénario : Démarrer son Activité</h3>
                <p style={{ fontSize: '0.86rem', color: '#94a3b8', margin: '0 0 8px' }}>Mettez en avant votre savoir-faire et attirez les clients :</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%' }}>
                  <div className="ob-scenario-step">
                    <span className="ob-step-num">1</span>
                    <div style={{ fontSize: '0.84rem' }}>Créez vos fiches de services avec vos spécialités (ex: Maçonnerie).</div>
                  </div>
                  <div className="ob-scenario-step">
                    <span className="ob-step-num">2</span>
                    <div style={{ fontSize: '0.84rem' }}>Définissez vos tarifs (par heure ou forfaitaires) et vos zones de déplacement.</div>
                  </div>
                  <div className="ob-scenario-step">
                    <span className="ob-step-num">3</span>
                    <div style={{ fontSize: '0.84rem' }}>Recevez instantanément des notifications push pour chaque demande de réservation.</div>
                  </div>
                </div>
              </div>
            )
          )}

          {/* STEP 3 (ou 2 si rôle connu) : Scénario 2 */}
          {((!hasPresetRole && step === 3) || (hasPresetRole && step === 2)) && (
            role === 'client' ? (
              // Client Scenario 2
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20, width: '100%' }}>
                <div style={{ fontSize: '3.5rem' }}>🎙️</div>
                <h3 style={{ fontSize: '1.3rem', fontWeight: 800, margin: 0 }}>Scénario : Échange &amp; Sécurisation</h3>
                <p style={{ fontSize: '0.86rem', color: '#94a3b8', margin: '0 0 8px' }}>Restez serein tout au long de la prestation :</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%' }}>
                  <div className="ob-scenario-step">
                    <span className="ob-step-num">1</span>
                    <div style={{ fontSize: '0.84rem' }}>Envoyez des <strong>notes vocales</strong> ou photos dans le chat pour détailler votre problème.</div>
                  </div>
                  <div className="ob-scenario-step">
                    <span className="ob-step-num">2</span>
                    <div style={{ fontSize: '0.84rem' }}>Vos fonds sont gardés en escrow (séquestre) jusqu'à ce que vous validiez la fin des travaux.</div>
                  </div>
                  <div className="ob-scenario-step">
                    <span className="ob-step-num">3</span>
                    <div style={{ fontSize: '0.84rem' }}>Laissez une note et un avis pour valoriser le travail de l'artisan.</div>
                  </div>
                </div>
              </div>
            ) : (
              // Provider Scenario 2
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20, width: '100%' }}>
                <div style={{ fontSize: '3.5rem' }}>💸</div>
                <h3 style={{ fontSize: '1.3rem', fontWeight: 800, margin: 0 }}>Scénario : Communication &amp; Paiement</h3>
                <p style={{ fontSize: '0.86rem', color: '#94a3b8', margin: '0 0 8px' }}>Travaillez sereinement et recevez vos gains :</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%' }}>
                  <div className="ob-scenario-step">
                    <span className="ob-step-num">1</span>
                    <div style={{ fontSize: '0.84rem' }}>Échangez des photos de l'avancement des travaux dans la messagerie.</div>
                  </div>
                  <div className="ob-scenario-step">
                    <span className="ob-step-num">2</span>
                    <div style={{ fontSize: '0.84rem' }}>Une fois le travail validé par le client, votre argent est crédité sur votre portefeuille virtuel.</div>
                  </div>
                  <div className="ob-scenario-step">
                    <span className="ob-step-num">3</span>
                    <div style={{ fontSize: '0.84rem' }}>Retirez vos gains directement vers votre compte <strong>Flooz</strong> ou <strong>T-Money / Moov Money</strong> en 1 clic !</div>
                  </div>
                </div>
              </div>
            )
          )}

        </div>

        {/* Footer / Controls */}
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '24px',
          paddingBottom: '20px'
        }}>
          {/* Indicators */}
          <div style={{ display: 'flex', gap: '8px' }}>
            {Array.from({ length: totalSteps }).map((_, i) => (
              <div
                key={i}
                className={`ob-indicator ${i === step ? 'active' : ''}`}
              />
            ))}
          </div>

          {/* Navigation Buttons */}
          <div style={{
            display: 'flex',
            width: '100%',
            maxWidth: '380px',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px'
          }}>
            {step > 0 ? (
              <button
                onClick={handlePrev}
                style={{
                  flex: 1,
                  padding: '16px',
                  borderRadius: '16px',
                  border: '1.5px solid rgba(255,255,255,0.1)',
                  background: 'transparent',
                  color: '#fff',
                  fontWeight: 700,
                  fontSize: '0.9rem',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px'
                }}
              >
                <i className="bi bi-chevron-left" /> Retour
              </button>
            ) : (
              <div style={{ flex: 1 }} />
            )}

            <button
              onClick={handleNext}
              style={{
                flex: 2,
                padding: '16px',
                borderRadius: '16px',
                border: 'none',
                background: isLastStep
                  ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)'
                  : 'linear-gradient(135deg, #38bdf8 0%, #0284c7 100%)',
                color: '#fff',
                fontWeight: 800,
                fontSize: '0.92rem',
                cursor: 'pointer',
                transition: 'all 0.2s',
                boxShadow: '0 8px 24px rgba(2,132,199,0.25)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px'
              }}
            >
              {isLastStep ? (
                <>C'est parti ! <i className="bi bi-check2" /></>
              ) : (
                <>Suivant <i className="bi bi-chevron-right" /></>
              )}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
