/**
 * Carousel showing testimonials from customers and providers.
 *
 * @param {object} props
 * @param {Array} props.testimonials         - List of testimonials
 * @param {number} props.activeTestimonial   - Index of active testimonial
 * @param {Function} props.setActiveTestimonial - Setter for index of active testimonial
 */
export default function TestimonialsCarousel({ testimonials, activeTestimonial, setActiveTestimonial }) {
  if (!testimonials || testimonials.length === 0) return null;

  return (
    <section className="home-sec-gray" style={{ padding: 'clamp(60px, 8vw, 90px) 0', background: 'var(--bg-tertiary)', borderTop: '1px solid var(--border-light)' }}>
      <div className="container">
        <div style={{ textAlign: 'center', marginBottom: 40 }}>
          <span style={{ color: '#db2777', fontSize: '0.9rem', fontWeight: 700, display: 'block', marginBottom: 8 }}>Témoignages</span>
          <h2 style={{ fontWeight: 800, fontSize: 'clamp(1.75rem, 4vw, 2.25rem)', color: 'var(--text-dark)', margin: 0, fontFamily: "'Plus Jakarta Sans', sans-serif", letterSpacing: '-0.015em', textWrap: 'balance' }}>Ce que disent nos utilisateurs</h2>
          <p style={{ color: 'var(--text-muted)', marginTop: 8, fontSize: '0.95rem', textWrap: 'pretty' }}>Découvrez l'avis des clients et artisans qui utilisent notre plateforme au Togo</p>
        </div>

        <div style={{ maxWidth: 680, margin: '0 auto', position: 'relative', padding: '0 44px' }}>
          {testimonials.length > 0 && (
            <div key={activeTestimonial} className="home-card-white" style={{ 
              background: '#fff', 
              borderRadius: 24, 
              padding: '36px 32px', 
              boxShadow: '0 8px 30px rgba(12, 35, 64, 0.04)',
              border: '1px solid var(--bg-primary)',
              display: 'flex',
              flexDirection: 'column',
              gap: 20,
              minHeight: 220,
              animation: 'fadeUp 0.4s ease both'
            }}>
              <div style={{ display: 'flex', gap: 3, justifyContent: 'center' }}>
                {[...Array(5)].map((_, starIdx) => (
                  <i key={starIdx} className="bi bi-star-fill" style={{ color: starIdx < testimonials[activeTestimonial]?.rating ? '#f59e0b' : '#cbd5e1', fontSize: '1.05rem' }} />
                ))}
              </div>
              
              <p style={{ color: 'var(--text-dark, #334155)', fontSize: '1.05rem', lineHeight: 1.7, flex: 1, margin: 0, fontStyle: 'italic', textAlign: 'center', textWrap: 'pretty' }}>
                "{testimonials[activeTestimonial]?.text}"
              </p>

              <div style={{ display: 'flex', alignItems: 'center', gap: 14, borderTop: '1px solid var(--bg-primary)', paddingTop: 18, justifyContent: 'center' }}>
                <div style={{ 
                  width: 46, 
                  height: 46, 
                  borderRadius: '50%', 
                  background: 'linear-gradient(135deg, var(--primary-color), var(--primary-dark))', 
                  color: '#fff', 
                  fontWeight: 700, 
                  fontSize: '0.92rem', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center',
                  boxShadow: '0 4px 10px rgba(2,132,199,0.2)'
                }}>
                  {testimonials[activeTestimonial]?.avatar}
                </div>
                <div style={{ textAlign: 'left' }}>
                  <h5 style={{ margin: 0, fontWeight: 700, color: 'var(--text-dark)', fontSize: '0.95rem' }}>{testimonials[activeTestimonial]?.name}</h5>
                  <span style={{ color: '#94a3b8', fontSize: '0.78rem', fontWeight: 600 }}>{testimonials[activeTestimonial]?.role}</span>
                </div>
              </div>
            </div>
          )}

          {/* Arrows */}
          <button 
            onClick={() => setActiveTestimonial(prev => (prev - 1 + testimonials.length) % testimonials.length)}
            style={{
              position: 'absolute', left: 0, top: '50%', transform: 'translateY(-50%)',
              width: 44, height: 44, borderRadius: '50%', background: '#fff', border: '1px solid var(--bg-primary)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
              boxShadow: '0 4px 10px rgba(0,0,0,0.05)', color: 'var(--text-muted)', fontSize: '1.1rem', transition: 'all 0.2s',
            }}
            onMouseOver={e => e.currentTarget.style.color = 'var(--primary-color)'}
            onMouseOut={e => e.currentTarget.style.color = 'var(--text-muted)'}
          >
            <i className="bi bi-chevron-left" />
          </button>
          <button 
            onClick={() => setActiveTestimonial(prev => (prev + 1) % testimonials.length)}
            style={{
              position: 'absolute', right: 0, top: '50%', transform: 'translateY(-50%)',
              width: 44, height: 44, borderRadius: '50%', background: '#fff', border: '1px solid var(--bg-primary)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
              boxShadow: '0 4px 10px rgba(0,0,0,0.05)', color: 'var(--text-muted)', fontSize: '1.1rem', transition: 'all 0.2s',
            }}
            onMouseOver={e => e.currentTarget.style.color = 'var(--primary-color)'}
            onMouseOut={e => e.currentTarget.style.color = 'var(--text-muted)'}
          >
            <i className="bi bi-chevron-right" />
          </button>

          {/* Dots */}
          <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 20 }}>
            {testimonials.map((_, dotIdx) => (
              <button
                key={dotIdx}
                onClick={() => setActiveTestimonial(dotIdx)}
                style={{
                  width: activeTestimonial === dotIdx ? 24 : 8,
                  height: 8,
                  borderRadius: 4,
                  background: activeTestimonial === dotIdx ? 'var(--primary-color)' : '#cbd5e1',
                  border: 'none',
                  padding: 0,
                  cursor: 'pointer',
                  transition: 'all 0.3s'
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
