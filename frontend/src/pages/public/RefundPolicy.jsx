import React, { useState } from 'react';
import { Link } from 'react-router-dom';

export default function RefundPolicy() {
  const [reservationRef, setReservationRef] = useState('');
  const [reason, setReason] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (reservationRef && reason) {
      setSubmitted(true);
    }
  };

  return (
    <div style={{ background: 'var(--bg-tertiary)', minHeight: '100vh', padding: '100px 0 60px' }}>
      <div className="container" style={{ maxWidth: '800px' }}>
        <Link 
          to="/" 
          style={{ 
            display: 'inline-flex', 
            alignItems: 'center', 
            gap: 8, 
            color: 'var(--text-muted)', 
            textDecoration: 'none', 
            fontSize: '0.9rem', 
            fontWeight: 600, 
            marginBottom: 24,
            padding: '8px 16px',
            background: 'var(--bg-secondary)',
            borderRadius: 'var(--r-md)',
            border: '1px solid var(--border-light)'
          }}
        >
          <i className="bi bi-arrow-left" /> Retour à l'accueil
        </Link>

        <div style={{ background: 'var(--bg-secondary)', borderRadius: 'var(--r-xl)', border: '1px solid var(--border-light)', padding: 'clamp(24px, 6vw, 48px)', boxShadow: '0 10px 30px rgba(0,0,0,0.02)' }}>
          <div style={{ borderBottom: '2px solid var(--line)', paddingBottom: 28, marginBottom: 28 }}>
            <span style={{ color: 'var(--accent)', fontSize: '0.85rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Garantie & Médiation</span>
            <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, color: 'var(--text-dark)', fontSize: 'clamp(1.8rem, 4vw, 2.4rem)', margin: '8px 0 0' }}>
              Politique de Remboursement et Réclamation
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', margin: '8px 0 0' }}>
              Procédure de réclamation et conditions de remboursement au Togo
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 24, color: 'var(--text-dark)', lineHeight: 1.8, fontSize: '0.96rem' }}>
            <section>
              <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, color: 'var(--text-dark)', fontSize: '1.25rem', marginBottom: 12 }}>
                1. Conditions d'éligibilité au remboursement
              </h2>
              <ul style={{ paddingLeft: 20 }}>
                <li><strong>Annulation anticipée :</strong> Tout acompte est remboursable intégralement si l'annulation intervient au moins 2 heures avant l'heure prévue du rendez-vous.</li>
                <li><strong>Absence de l'artisan :</strong> Si le prestataire ne se présente pas sur le lieu d'intervention sans justification valide, les sommes bloquées sont restituées sous 24h ouvrées.</li>
                <li><strong>Prestation non conforme ou incomplète :</strong> Vous disposez de 48 heures après la fin annoncée des travaux pour suspendre le paiement et ouvrir une demande d'arbitrage.</li>
              </ul>
            </section>

            <section style={{ borderTop: '1px solid var(--line)', paddingTop: 24 }}>
              <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, color: 'var(--text-dark)', fontSize: '1.25rem', marginBottom: 16 }}>
                Formulaire de Réclamation ou Remboursement
              </h2>

              {submitted ? (
                <div style={{ background: 'var(--success-soft)', border: '1px solid var(--success)', borderRadius: 'var(--r-lg)', padding: 20, display: 'flex', alignItems: 'center', gap: 16 }}>
                  <i className="bi bi-check-circle-fill" style={{ fontSize: '1.8rem', color: 'var(--success)' }} />
                  <div>
                    <h4 style={{ margin: 0, color: 'var(--success-ink)', fontWeight: 700 }}>Demande enregistrée avec succès</h4>
                    <p style={{ margin: '4px 0 0', color: 'var(--success-ink)', fontSize: '0.9rem' }}>
                      Notre service d'arbitrage à Lomé a reçu votre dossier pour la réservation <strong>#{reservationRef}</strong>. Un responsable examinera les faits sous 24h ouvrées.
                    </p>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div>
                    <label style={{ display: 'block', fontWeight: 600, fontSize: '0.9rem', marginBottom: 6, color: 'var(--text-dark)' }}>
                      Numéro ou Référence de Réservation *
                    </label>
                    <input 
                      type="text" 
                      required
                      placeholder="Ex: #RES-4821" 
                      value={reservationRef}
                      onChange={(e) => setReservationRef(e.target.value)}
                      style={{ width: '100%', padding: '12px 16px', borderRadius: 'var(--r-md)', border: '1px solid var(--line-strong)', fontSize: '0.95rem' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontWeight: 600, fontSize: '0.9rem', marginBottom: 6, color: 'var(--text-dark)' }}>
                      Motif détaillé de la réclamation *
                    </label>
                    <textarea 
                      required
                      rows={4}
                      placeholder="Décrivez précisément la situation rencontrée..."
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      style={{ width: '100%', padding: '12px 16px', borderRadius: 'var(--r-md)', border: '1px solid var(--line-strong)', fontSize: '0.95rem' }}
                    />
                  </div>

                  <button 
                    type="submit"
                    style={{
                      background: 'var(--accent)',
                      color: 'var(--on-accent)',
                      border: 'none',
                      borderRadius: 'var(--r-md)',
                      padding: '14px 24px',
                      fontWeight: 700,
                      fontSize: '1rem',
                      cursor: 'pointer',
                      transition: 'background 0.2s',
                      marginTop: 8
                    }}
                  >
                    Transmettre ma réclamation
                  </button>
                </form>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
