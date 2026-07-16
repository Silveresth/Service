import { FAQS } from '../home.constants';

/**
 * FAQ interactive accordion section.
 *
 * @param {object} props
 * @param {number|null} props.openFaq - Index of currently open FAQ item
 * @param {Function} props.toggleFaq - Callback function when clicking a question
 */
export default function FaqSection({ openFaq, toggleFaq }) {
  return (
    <section className="home-sec-white" style={{ padding: 'clamp(60px, 8vw, 90px) 0', background: '#fff' }}>
      <div className="container" style={{ maxWidth: 760 }}>
        <div style={{ textAlign: 'center', marginBottom: 44 }}>
          <span style={{ color: '#059669', fontSize: '0.9rem', fontWeight: 700, display: 'block', marginBottom: 8 }}>Questions fréquentes</span>
          <h2 style={{ fontWeight: 800, fontSize: 'clamp(1.75rem, 4vw, 2.25rem)', color: 'var(--text-dark)', margin: 0, fontFamily: "'Plus Jakarta Sans', sans-serif", letterSpacing: '-0.015em', textWrap: 'balance' }}>Foire aux Questions</h2>
          <p style={{ color: 'var(--text-muted)', marginTop: 8, fontSize: '0.95rem', textWrap: 'pretty' }}>Tout ce que vous devez savoir pour démarrer</p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {FAQS.map((faq, idx) => (
            <div key={idx} className="faq-item" onClick={() => toggleFaq(idx)}>
              <div className="faq-question">
                <span>{faq.q}</span>
                <i className={`bi bi-chevron-down faq-icon ${openFaq === idx ? 'open' : ''}`} />
              </div>
              <div className={`faq-answer ${openFaq === idx ? 'open' : ''}`}>
                {faq.a}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
