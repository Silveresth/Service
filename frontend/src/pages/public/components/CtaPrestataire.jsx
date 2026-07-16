import { Link } from 'react-router-dom';

/**
 * CTA section encouraging artisans/providers to sign up on the platform.
 */
export default function CtaPrestataire() {
  return (
    <section style={{ 
      background: 'linear-gradient(135deg, var(--text-dark) 0%, var(--primary-color) 100%)', 
      padding: 'clamp(60px, 10vw, 100px) 0', 
      position: 'relative', 
      overflow: 'hidden' 
    }}>
      {/* Decorative background circle */}
      <div style={{ position: 'absolute', bottom: -100, right: -100, width: 400, height: 400, borderRadius: '50%', background: 'rgba(255,255,255,0.06)', pointerEvents: 'none' }} />
      
      <div className="container" style={{ textAlign: 'center', position: 'relative', zIndex: 1 }}>
        <div style={{ 
          display: 'inline-flex', 
          alignItems: 'center', 
          gap: 8, 
          background: 'rgba(255,255,255,0.12)', 
          border: '1px solid rgba(255,255,255,0.2)', 
          borderRadius: 50, 
          padding: '6px 16px', 
          marginBottom: 24 
        }}>
          <i className="bi bi-briefcase" style={{ color: '#7dd3fc', fontSize: '0.9rem' }} />
          <span style={{ color: '#fff', fontSize: '0.82rem', fontWeight: 700, letterSpacing: '0.02em' }}>Développez votre activité</span>
        </div>

        <h2 style={{ 
          color: '#fff', 
          fontWeight: 800, 
          fontSize: 'clamp(1.6rem, 4vw, 2.5rem)', 
          lineHeight: 1.25, 
          marginBottom: 16, 
          maxWidth: 700, 
          margin: '0 auto 16px',
          letterSpacing: '-0.02em',
          textWrap: 'balance'
        }}>
          Vous proposez des services au Togo ? Rejoignez l'aventure !
        </h2>
        
        <p style={{ 
          color: 'rgba(255,255,255,0.85)', 
          marginBottom: 40, 
          fontSize: '1.05rem', 
          maxWidth: 580, 
          margin: '0 auto 40px',
          lineHeight: 1.6,
          textWrap: 'pretty'
        }}>
          Inscrivez-vous gratuitement, trouvez de nouveaux clients à Lomé, Kara ou Kpalimé, et augmentez vos revenus simplement.
        </p>

        <Link to="/inscription-prestataire" className="hcta-link" style={{ 
          background: '#fff', 
          color: 'var(--text-dark)', 
          padding: '16px 36px', 
          borderRadius: 16, 
          fontWeight: 700, 
          textDecoration: 'none', 
          display: 'inline-flex', 
          alignItems: 'center', 
          gap: 10, 
          fontSize: '1rem', 
          boxShadow: '0 8px 24px rgba(12, 35, 64, 0.2)' 
        }}>
          <i className="bi bi-person-plus-fill" /> Créer mon profil prestataire
        </Link>
      </div>
    </section>
  );
}
