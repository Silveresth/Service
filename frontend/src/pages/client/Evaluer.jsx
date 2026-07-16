import { useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import { getCachedItems, queuePendingAction } from '../../utils/offlineDb';
import '../../styles/evaluer.css';
import { LABELS, NOTE_COLORS, NOTE_BGS } from './evaluer.constants';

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

  useEffect(() => {
    api.get(`/reservations/${id}/`).then(res => {
      if (res.data.evaluation) { navigate('/mes-reservations'); return; }
      setReservation(res.data);
    }).catch(async err => {
      console.warn('[Offline] Failed to fetch reservation, searching cache:', err);
      const cached = await getCachedItems('reservations');
      const found = cached.find(r => String(r.id) === String(id));
      if (found) {
        setReservation(found);
      }
    }).finally(() => setLoading(false));

    // Charger le brouillon local s'il existe
    const loadDraft = async () => {
      const { getAvisDraft } = await import('../../utils/offlineDb');
      const draft = await getAvisDraft(id);
      if (draft) {
        setNote(draft.note || 0);
        setCommentaire(draft.contenu || '');
      }
    };
    loadDraft();
  }, [id, navigate]);

  // Sauvegarder automatiquement le brouillon en local
  useEffect(() => {
    if (note > 0 || commentaire.trim()) {
      const saveDraft = async () => {
        const { saveAvisDraft } = await import('../../utils/offlineDb');
        await saveAvisDraft(id, note, commentaire);
      };
      // Debounce simple
      const timer = setTimeout(saveDraft, 500);
      return () => clearTimeout(timer);
    }
  }, [id, note, commentaire]);

  const handleSubmit = async e => {
    e.preventDefault();
    if (note === 0)              { setError('Veuillez sélectionner une note.'); return; }
    if (!commentaire.trim())     { setError('Veuillez écrire un commentaire.'); return; }
    setSubmitting(true); setError('');
    try {
      await api.post(`/reservations/${id}/evaluer/`, { note, commentaire });
      // Supprimer le brouillon local
      const { deleteAvisDraft } = await import('../../utils/offlineDb');
      await deleteAvisDraft(id);
      setDone(true);
    } catch (err) {
      if (!navigator.onLine || !err.response) {
        // Queue the creation of the evaluation
        await queuePendingAction('create_evaluation', `/reservations/${id}/evaluer/`, { note, commentaire });
        setDone(true);
        alert("Mode hors-ligne : Votre avis a été enregistré localement et sera synchronisé automatiquement dès que vous aurez du réseau.");
      } else {
        const msg = err.response?.data?.error || err.response?.data?.detail || 'Erreur lors de la soumission.';
        setError(typeof msg === 'string' ? msg : 'Erreur lors de la soumission.');
      }
    } finally { setSubmitting(false); }
  };

  const displayNote = hovered || note;
  const noteColor   = displayNote ? NOTE_COLORS[displayNote] : '#cbd5e1';
  const noteBg      = displayNote ? NOTE_BGS[displayNote]    : 'var(--bg-tertiary)';
  const noteBorder  = displayNote ? NOTE_COLORS[displayNote] + '30' : 'var(--border-light)';

  if (loading) return (
    <>
      <div style={{ minHeight: '70vh', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 14 }}>
        <div style={{ width: 44, height: 44, border: '4px solid var(--primary-light)', borderTopColor: 'var(--primary-color)', borderRadius: '50%', animation: 'ev-spin .8s linear infinite' }}></div>
      </div>
    </>
  );

  if (!reservation) return (
    <>
      <div className="ev-page">
        <div className="ev-hero"></div>
        <div className="ev-content">
          <div className="ev-card" style={{ padding: 32, textAlign: 'center', color: '#ef4444' }}>
            <i className="bi bi-exclamation-triangle-fill" style={{ fontSize: '2rem', display: 'block', marginBottom: 10 }}></i>
            Réservation introuvable.
          </div>
        </div>
      </div>
    </>
  );

  if (done) return (
    <>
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
            <Link to="/services" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '12px 24px', background: 'linear-gradient(135deg,var(--primary-color),var(--primary-dark))', color: 'white', borderRadius: 12, textDecoration: 'none', fontWeight: 800 }}>
              <i className="bi bi-search"></i> Découvrir d'autres services
            </Link>
            <Link to="/mes-reservations" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '12px 24px', background: 'white', color: 'var(--text-muted)', borderRadius: 12, textDecoration: 'none', fontWeight: 700, border: '1.5px solid var(--border-light)' }}>
              <i className="bi bi-arrow-left"></i> Mes réservations
            </Link>
          </div>
        </div>
      </div>
    </>
  );

  return (
    <>
      <div className="ev-page">

        {/* Hero */}
        <div className="ev-hero">
          <div className="ev-hero-deco" style={{ width: 260, height: 260, top: -80, right: -60 }}></div>
          <div className="ev-hero-deco" style={{ width: 160, height: 160, bottom: -40, left: '25%' }}></div>
          <div className="ev-hero-icon"><i className="bi bi-star-fill" style={{ color: '#fbbf24' }}></i></div>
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
                <span className="ev-stars-label">Quelle note donnez-vous ? <span style={{ color: '#ef4444' }}>*</span></span>
                <div className="ev-stars-row" style={{ background: noteBg, borderColor: noteBorder }}>
                  {[1, 2, 3, 4, 5].map(s => (
                    <button key={s} type="button" className="ev-star-btn"
                      onClick={() => setNote(s)}
                      onMouseEnter={() => setHovered(s)}
                      onMouseLeave={() => setHovered(0)}>
                      <i className={`bi bi-star${s <= displayNote ? '-fill' : ''}`}
                        style={{
                          color: s <= displayNote ? noteColor : 'var(--border-light)',
                          filter: s <= displayNote ? `drop-shadow(0 2px 4px ${noteColor}60)` : 'none',
                        }}></i>
                    </button>
                  ))}
                </div>
                <div className="ev-note-label" style={{ color: noteColor || '#94a3b8' }}>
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

              {error && (
                <div className="ev-error">
                  <i className="bi bi-exclamation-triangle-fill"></i> {error}
                </div>
              )}

              {/* Actions */}
              <div className="ev-actions">
                <button type="submit" className="ev-btn-submit" disabled={submitting || !note || !commentaire.trim()}
                  style={{
                    background: note ? `linear-gradient(135deg, ${NOTE_COLORS[note]}, ${NOTE_COLORS[note]}cc)` : 'var(--border-light)',
                    color: note ? 'white' : '#94a3b8',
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