import React from 'react';
import { Link } from 'react-router-dom';

export default function TermsConditions() {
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
            <span style={{ color: 'var(--accent)', fontSize: '0.85rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Conditions Générales</span>
            <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, color: 'var(--text-dark)', fontSize: 'clamp(1.8rem, 4vw, 2.4rem)', margin: '8px 0 0' }}>
              Conditions Générales d'Utilisation (CGU)
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', margin: '8px 0 0' }}>
              Applicables aux clients et prestataires en République Togolaise
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 24, color: 'var(--text-dark)', lineHeight: 1.8, fontSize: '0.96rem' }}>
            <p>
              Bienvenue sur <strong>Service Market</strong>. En accédant ou en utilisant nos services au Togo, vous acceptez d'être lié par les présentes Conditions Générales d'Utilisation.
            </p>

            <section>
              <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, color: 'var(--text-dark)', fontSize: '1.25rem', marginBottom: 12 }}>
                1. Rôle et statut de la plateforme
              </h2>
              <p>
                Service Market agit exclusivement en qualité d'intermédiaire technique mettant en relation des clients avec des artisans et prestataires de services indépendants établis au Togo (Lomé et régions). La relation contractuelle de réalisation des prestations s'établit directement entre le client et le prestataire retenu.
              </p>
            </section>

            <section>
              <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, color: 'var(--text-dark)', fontSize: '1.25rem', marginBottom: 12 }}>
                2. Vérification des profils et KYC
              </h2>
              <p>
                Les prestataires souhaitant obtenir le badge "Vérifié" doivent soumettre une pièce d'identité officielle et justifier de leur qualification professionnelle. Service Market effectue des contrôles de conformité mais ne saurait être tenu pour responsable de déclarations frauduleuses non détectables lors des vérifications.
              </p>
            </section>

            <section>
              <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, color: 'var(--text-dark)', fontSize: '1.25rem', marginBottom: 12 }}>
                3. Sécurisation des paiements (Escrow)
              </h2>
              <p>
                Afin de garantir la confiance mutuelle, les paiements d'acompte ou de prestations transitent par notre compte paiement protégé sécurisé. Les fonds ne sont libérés en faveur de l'artisan qu'après validation de l'achèvement des travaux par le client ou arbitrage du support en cas de litige.
              </p>
            </section>

            <section>
              <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, color: 'var(--text-dark)', fontSize: '1.25rem', marginBottom: 12 }}>
                4. Obligations des utilisateurs
              </h2>
              <p>
                Il est strictement interdit d'utiliser la plateforme pour diffuser des contenus illicites, harceler, frauder ou tenter de contourner les mécanismes de protection de Service Market. Tout manquement entraînera la suspension immédiate du compte.
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
