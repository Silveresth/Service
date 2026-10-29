import { useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import api from '../../api/axios';

const LABELS     = ['', 'Très mauvais ', 'Mauvais ', 'Correct ', 'Bien ', 'Excellent '];
const NOTE_COLORS = ['', '#9c2f22', '#b45a1e', '#a8841a', '#4c7a3a', '#b5761b'];
const NOTE_BGS    = ['', 'var(--danger-soft)', 'var(--warning-soft)', '#fefce8', 'var(--success-soft)', 'var(--warning-soft)'];

const EV_STYLES = `
  /* IMPORTANT: garder la police globale (ne pas importer Syne ici)
     sinon certaines pages ne respectent pas la police globale */

  .ev-page {

    background: var(--accent-soft); min-height: 100vh;
    display: flex; flex-direction: column; align-items: center;
    padding: 0 0 60px;
  }

  /* Hero band */
  .ev-hero {
    width: 100%;
    background: var(--inverse);
    padding: 32px 24px 56px; text-align: center; color: var(--on-accent);
    position: relative; overflow: hidden;
  }
  .ev-hero::after {
    content: ''; position: absolute; bottom: -2px; left: 0; right: 0;
    height: 36px; background: var(--accent-soft);
    clip-path: ellipse(55% 100% at 50% 100%);
  }
  .ev-hero-deco {
    position: absolute; border-radius: 50%;
    border: 1px solid rgba(255,255,255,0.06); pointer-events: none;
  }
  .ev-hero-icon {
    width: 80px; height: 80px; border-radius: 50%;
    background: rgba(255,255,255,0.12); border: 2px solid rgba(255,255,255,0.2);
    display: flex; align-items: center; justify-content: center;
    font-size: 2.2rem; margin: 0 auto 18px;
    animation: ev-float 3s ease-in-out infinite;
    position: relative; z-index: 1;
  }
  @keyframes ev-float { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-6px)} }
  .ev-hero-title {
    font-weight: 800;
    font-size: 1.7rem; margin: 0 0 6px; position: relative; z-index: 1;
  }
  .ev-hero-sub { font-size: 0.88rem; opacity: 0.75; margin: 0; position: relative; z-index: 1; }

  /* Content wrapper */
  .ev-content { width: 100%; max-width: 580px; padding: 0 20px; margin-top: -28px; position: relative; z-index: 2; }

  /* Card */
  .ev-card {
    background: var(--surface); border-radius: var(--r-xl);
    border: 1.5px solid var(--accent-line);
    box-shadow: var(--shadow-md);
    overflow: hidden; margin-bottom: 14px;
    animation: ev-in .35s ease;
  }
  @keyframes ev-in { from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:translateY(0)} }

  /* Service info */
  .ev-service {
    display: flex; align-items: center; gap: 16px; padding: 18px 22px;
    border-bottom: 1px solid var(--line);
  }
  .ev-service-icon {
    width: 54px; height: 54px; border-radius: var(--r-lg); flex-shrink: 0;
    background: var(--accent-soft);
    display: flex; align-items: center; justify-content: center;
    font-size: 1.4rem; color: var(--accent);
  }
  .ev-service-name { font-weight: 800; color: var(--ink); font-size: 0.95rem; margin-bottom: 3px; font-family: inherit; }
  .ev-service-meta { font-size: 0.78rem; color: var(--ink-3); display: flex; gap: 12px; }

  /* Star section */
  .ev-stars-section { padding: 24px 22px 20px; }
  .ev-stars-label { font-weight: 800; font-size: 0.92rem; color: var(--ink); margin-bottom: 16px; display: block; }
  .ev-stars-row {
    display: flex; justify-content: center; gap: 10px;
    padding: 18px 12px; border-radius: var(--r-lg);
    transition: background .3s, border-color .3s;
    border: 2px solid;
  }
  .ev-star-btn {
    background: none; border: none; cursor: pointer; padding: 4px;
    transition: transform .15s; display: flex; align-items: center;
  }
  .ev-star-btn:hover { transform: scale(1.15); }
  .ev-star-btn i { font-size: clamp(2rem,8vw,2.8rem); transition: color .15s, filter .2s; }
  .ev-note-label {
    text-align: center; font-weight: 800; font-size: 1rem;
    margin-top: 12px; min-height: 24px; transition: color .2s;
  }

  /* Comment */
  .ev-comment-section { padding: 0 22px 22px; }
  .ev-comment-label { font-weight: 800; font-size: 0.92rem; color: var(--ink); margin-bottom: 10px; display: flex; align-items: center; justify-content: space-between; }
  .ev-comment-req { font-size: 0.72rem; color: var(--danger); font-weight: 700; }
  .ev-textarea {
    width: 100%; border: 1.5px solid var(--line); border-radius: var(--r-md);
    padding: 12px 14px; font-size: 0.9rem; color: var(--ink);
    background: var(--surface-2); outline: none; resize: vertical; font-family: inherit;
    transition: border-color .2s, box-shadow .2s;
  }
  .ev-textarea:focus { border-color: var(--accent); box-shadow: 0 0 0 4px rgba(var(--accent-rgb),0.10); background: var(--surface); }
  .ev-char-count { font-size: 0.72rem; color: var(--ink-3); text-align: right; margin-top: 5px; }

  /* Error */
  .ev-error {
    margin: 0 22px 16px; background: var(--danger-soft); border: 1px solid rgba(var(--danger-rgb), .3);
    border-radius: var(--r-md); padding: 11px 15px; color: var(--danger);
    font-size: 0.85rem; display: flex; gap: 8px; align-items: center;
    animation: ev-shake .35s ease;
  }
  @keyframes ev-shake { 0%,100%{transform:translateX(0)} 25%{transform:translateX(-4px)} 75%{transform:translateX(4px)} }

  /* Actions */
  .ev-actions { padding: 0 22px 22px; display: flex; flex-direction: column; gap: 10px; }
  .ev-btn-submit {
    width: 100%; padding: 14px; border-radius: var(--r-lg); border: none;
    font-weight: 800; font-size: 0.95rem; font-family: inherit;
    display: flex; align-items: center; justify-content: center; gap: 8px;
    cursor: pointer; transition: all .2s;
    box-shadow: var(--shadow-md);
  }
  .ev-btn-submit:disabled { opacity: 0.5; cursor: not-allowed; box-shadow: none; }
  .ev-btn-cancel {
    display: flex; align-items: center; justify-content: center; gap: 8px;
    padding: 12px; border-radius: var(--r-md); border: 1.5px solid var(--line);
    background: var(--surface); color: var(--ink-3); font-weight: 700; font-size: 0.88rem;
    text-decoration: none; transition: all .2s;
  }
  .ev-btn-cancel:hover { border-color: var(--line-strong); color: var(--ink-2); }

  /* Success */
  .ev-success {
    text-align: center; padding: 40px 24px; width: 100%; max-width: 480px;
    animation: ev-in .4s ease;
  }
  .ev-success-icon {
    width: 88px; height: 88px; border-radius: 50%;
    background: var(--success); color: var(--on-inverse);
    display: flex; align-items: center; justify-content: center;
    font-size: 2.5rem; margin: 40px auto 20px;
    box-shadow: var(--shadow-md);
    animation: ev-pop .4s cubic-bezier(0.34,1.56,0.64,1);
  }
  @keyframes ev-pop { from{transform:scale(0.5);opacity:0} to{transform:scale(1);opacity:1} }

  /* Spinner */
  .ev-spinner { width: 17px; height: 17px; border: 2px solid rgba(255,255,255,0.4); border-top-color: white; border-radius: 50%; animation: ev-spin .7s linear infinite; display: inline-block; }
  @keyframes ev-spin { to { transform: rotate(360deg); } }

  @media(max-width:480px) {
    .ev-hero { padding: 24px 20px 48px; }
    .ev-stars-section, .ev-comment-section, .ev-actions { padding-left: 16px; padding-right: 16px; }
    .ev-error { margin-left: 16px; margin-right: 16px; }
  }
`;

export default function Evaluer() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [reservation, setReservation] = useState(null);
  const [loading, setLoading]         = useState(true);
  const [submitting, setSubmitting]   = useState(false);
  const [note, setNote]               = useState(0);
  const [hovered, setHovered]         = useState(0);
  const [commentaire, setCommentaire] = useState('');
  const [error, setError]             = useState('');
  const [done, setDone]               = useState(false);

  const [montantPaye, setMontantPaye] = useState('');

  useEffect(() => {
    api.get(`/reservations/${id}/`).then(res => {
      if (res.data.evaluation) { navigate('/mes-reservations'); return; }
      setReservation(res.data);
      if (Number(res.data.montant) > 0) setMontantPaye(String(Math.round(Number(res.data.montant))));
    }).catch(console.error).finally(() => setLoading(false));
  }, [id, navigate]);

  // Paiement en espèces : le client confirme le montant réellement payé
  const especes = ['cash', 'especes', 'espèces', 'espece'].includes(String(reservation?.moyen_paiement || '').toLowerCase());

  const handleSubmit = async e => {
    e.preventDefault();
    if (note === 0)              { setError('Veuillez sélectionner une note.'); return; }
    if (!commentaire.trim())     { setError('Veuillez écrire un commentaire.'); return; }
    setSubmitting(true); setError('');
    try {
      await api.post(`/reservations/${id}/evaluer/`, {
        note,
        commentaire,
        ...(especes && montantPaye ? { montant_paye: montantPaye } : {}),
      });
      setDone(true);
    } catch (err) {
      const msg = err.response?.data?.error || err.response?.data?.detail || 'Erreur lors de la soumission.';
      setError(typeof msg === 'string' ? msg : 'Erreur lors de la soumission.');
    } finally { setSubmitting(false); }
  };

  const displayNote = hovered || note;
  const noteColor   = displayNote ? NOTE_COLORS[displayNote] : 'var(--ink-4)';
  const noteBg      = displayNote ? NOTE_BGS[displayNote]    : 'var(--surface-2)';
  const noteBorder  = displayNote ? NOTE_COLORS[displayNote] + '30' : 'var(--line)';

  if (loading) return (
    <>
      <style>{`@keyframes ev-spin{to{transform:rotate(360deg)}}`}</style>
      <div style={{ minHeight: '70vh', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 14 }}>
        <div style={{ width: 44, height: 44, border: '4px solid var(--accent-line)', borderTopColor: 'var(--accent)', borderRadius: '50%', animation: 'ev-spin .8s linear infinite' }}></div>
      </div>
    </>
  );

  if (!reservation) return (
    <>
      <style>{EV_STYLES}</style>
      <div className="ev-page">
        <div className="ev-hero"></div>
        <div className="ev-content">
          <div className="ev-card" style={{ padding: 32, textAlign: 'center', color: 'var(--danger)' }}>
            <i className="bi bi-exclamation-triangle-fill" style={{ fontSize: '2rem', display: 'block', marginBottom: 10 }}></i>
            Réservation introuvable.
          </div>
        </div>
      </div>
    </>
  );

  if (done) return (
    <>
      <style>{EV_STYLES}</style>
      <div className="ev-page">
        <div className="ev-hero">
          <div className="ev-hero-deco" style={{ width: 250, height: 250, top: -80, right: -60 }}></div>
        </div>
        <div className="ev-success">
          <div className="ev-success-icon"><i className="bi bi-check-lg"></i></div>
          <h2 style={{ fontWeight: 800, color: 'var(--text-dark)', marginBottom: 8 }}>Avis publié !</h2>
          <p style={{ color: 'var(--text-muted)', lineHeight: 1.7, marginBottom: 24 }}>
            Merci pour votre retour. Votre avis aide d'autres clients à choisir les meilleurs services.
          </p>
          <div style={{ display: 'flex', gap: 10, flexDirection: 'column' }}>
            <Link to="/services" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '12px 24px', background: 'var(--accent)', color: 'var(--on-inverse)', borderRadius: 'var(--r-md)', textDecoration: 'none', fontWeight: 800 }}>
              <i className="bi bi-search"></i> Découvrir d'autres services
            </Link>
            <Link to="/mes-reservations" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '12px 24px', background: 'var(--bg-secondary)', color: 'var(--text-muted)', borderRadius: 'var(--r-md)', textDecoration: 'none', fontWeight: 700, border: '1.5px solid var(--border-light)' }}>
              <i className="bi bi-arrow-left"></i> Mes réservations
            </Link>
          </div>
        </div>
      </div>
    </>
  );

  return (
    <>
      <style>{EV_STYLES}</style>
      <div className="ev-page">

        {/* Hero */}
        <div className="ev-hero">
          <div className="ev-hero-deco" style={{ width: 260, height: 260, top: -80, right: -60 }}></div>
          <div className="ev-hero-deco" style={{ width: 160, height: 160, bottom: -40, left: '25%' }}></div>
          <div className="ev-hero-icon"><i className="bi bi-star-fill" style={{ color: 'var(--warning)' }}></i></div>
          <h1 className="ev-hero-title">Évaluer ce service</h1>
          <p className="ev-hero-sub">Votre avis aide toute la communauté</p>
        </div>

        <div className="ev-content">
          <form onSubmit={handleSubmit}>

            {/* Service info */}
            <div className="ev-card">
              <div className="ev-service">
                <div className="ev-service-icon">
                  <i className={`bi ${reservation.service?.categorie?.icone || 'bi-briefcase'}`}></i>
                </div>
                <div>
                  <div className="ev-service-name">{reservation.service?.nom || 'Service'}</div>
                  <div className="ev-service-meta">
                    <span><i className="bi bi-calendar me-1"></i>{reservation.date_res ? new Date(reservation.date_res).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'}</span>
                    <span><i className="bi bi-currency-exchange me-1"></i>{Number(reservation.montant).toLocaleString()} Fcfa</span>
                  </div>
                </div>
              </div>

              {/* Stars */}
              <div className="ev-stars-section">
                <span className="ev-stars-label">Quelle note donnez-vous ? <span style={{ color: 'var(--danger)' }}>*</span></span>
                <div className="ev-stars-row" style={{ background: noteBg, borderColor: noteBorder }}>
                  {[1, 2, 3, 4, 5].map(s => (
                    <button key={s} type="button" className="ev-star-btn"
                      onClick={() => setNote(s)}
                      onMouseEnter={() => setHovered(s)}
                      onMouseLeave={() => setHovered(0)}>
                      <i className={`bi bi-star${s <= displayNote ? '-fill' : ''}`}
                        style={{
                          color: s <= displayNote ? noteColor : 'var(--on-inverse-2)',
                          filter: s <= displayNote ? `drop-shadow(0 2px 4px ${noteColor}60)` : 'none',
                        }}></i>
                    </button>
                  ))}
                </div>
                <div className="ev-note-label" style={{ color: noteColor || 'var(--ink-3)' }}>
                  {displayNote ? LABELS[displayNote] : 'Cliquez sur une étoile pour noter'}
                </div>
              </div>

              {/* Comment */}
              <div className="ev-comment-section">
                <div className="ev-comment-label">
                  Votre commentaire <span className="ev-comment-req">Obligatoire</span>
                </div>
                <textarea className="ev-textarea" rows={5} maxLength={500}
                  placeholder="Partagez votre expérience : ponctualité, qualité du travail, communication, résultat final…"
                  value={commentaire}
                  onChange={e => setCommentaire(e.target.value)} />
                <div className="ev-char-count">{commentaire.length}/500</div>
              </div>

              {especes && (
                <div style={{ marginTop: 16 }}>
                  <label htmlFor="ev-montant" className="ev-comment-label">Montant payé en espèces (FCFA)</label>
                  <p style={{ fontSize: '.8rem', color: 'var(--text-muted)', margin: '4px 0 8px' }}>
                    Confirmez le montant réellement remis à l'artisan. Cette information reste confidentielle.
                  </p>
                  <input id="ev-montant" className="ev-textarea" style={{ minHeight: 0, height: 46 }} inputMode="numeric"
                    value={montantPaye} onChange={e => setMontantPaye(e.target.value.replace(/\D/g, ''))} placeholder="Ex : 15000" />
                </div>
              )}

              {error && (
                <div className="ev-error">
                  <i className="bi bi-exclamation-triangle-fill"></i> {error}
                </div>
              )}

              {/* Actions */}
              <div className="ev-actions">
                <button type="submit" className="ev-btn-submit" disabled={submitting || !note || !commentaire.trim()}
                  style={{
                    background: note ? `linear-gradient(135deg, ${NOTE_COLORS[note]}, ${NOTE_COLORS[note]}cc)` : 'var(--surface-3)',
                    color: note ? 'white' : 'var(--ink-3)',
                  }}>
                  {submitting
                    ? <><span className="ev-spinner"></span> Envoi en cours…</>
                    : <><i className="bi bi-send-fill"></i> Publier mon avis</>
                  }
                </button>
                <Link to="/mes-reservations" className="ev-btn-cancel">
                  <i className="bi bi-arrow-left"></i> Annuler
                </Link>
              </div>
            </div>

          </form>
        </div>
      </div>
    </>
  );
}