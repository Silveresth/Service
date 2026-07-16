import { STEPS } from '../home.constants';

/**
 * Static description explaining the platform flow in 3 steps.
 */
export default function HowItWorks() {
  return (
    <section className="how-it-works-section home-sec-white" style={{ padding: 'clamp(60px, 8vw, 90px) 0', background: '#fff' }}>
      <div className="container">
        <div style={{ textAlign: 'center', marginBottom: 48 }}>
          <span style={{ color: '#7c3aed', fontSize: '0.9rem', fontWeight: 700, display: 'block', marginBottom: 8 }}>Simplicité</span>
          <h2 style={{ fontWeight: 800, fontSize: 'clamp(1.75rem, 4vw, 2.25rem)', color: 'var(--text-dark)', margin: 0, fontFamily: "'Plus Jakarta Sans', sans-serif", letterSpacing: '-0.015em', textWrap: 'balance' }}>Comment fonctionne Service Market ?</h2>
          <p style={{ color: 'var(--text-muted)', marginTop: 8, fontSize: '0.95rem', textWrap: 'pretty' }}>Une mise en relation rapide et sécurisée en 3 étapes</p>
        </div>
        
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 32 }}>
          {STEPS.map((step, i) => (
            <div key={step.title} className="how-step-card" style={{ textAlign: 'center', padding: '24px 16px', animation: `fadeUp .5s ease ${i * 0.12}s both` }}>
              <div style={{ position: 'relative', display: 'inline-block', marginBottom: 24 }}>
                <div className="how-step-icon" style={{ width: 84, height: 84, borderRadius: '50%', background: step.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto', boxShadow: `0 8px 24px ${step.color}08` }}>
                  <i className={`bi bi-${step.icon}`} style={{ fontSize: '2.1rem', color: step.color }} />
                </div>
                <div className="how-step-num" style={{ position: 'absolute', top: -4, right: -4, width: 26, height: 26, borderRadius: '50%', background: step.color, color: '#fff', fontWeight: 800, fontSize: '0.72rem', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 4px 12px rgba(2, 132, 199, 0.2)` }}>
                  {step.n}
                </div>
              </div>
              <h4 className="how-step-title" style={{ fontWeight: 700, color: 'var(--text-dark)', marginBottom: 10, fontSize: '1.15rem', letterSpacing: '-0.01em' }}>{step.title}</h4>
              <p className="how-step-desc" style={{ color: 'var(--text-muted)', lineHeight: 1.7, fontSize: '0.9rem', margin: 0, textWrap: 'pretty' }}>{step.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
