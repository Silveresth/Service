import { useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../../api/axios';
import { STATUT, fmt } from '../mesreservations.constants';

/* Hook utilitaire : ref true tant que le composant est monté */
function useMountedRef() {
  const ref = useRef(true);
  useEffect(() => { ref.current = true; return () => { ref.current = false; }; }, []);
  return ref;
}

/* ─── FAVORI CARD ─── */
export function FavoriCard({ fav, setFavoris, showToast }) {
  const p = fav.prestataire_details;
  if (!p) return null;
  const name = `${p.user?.first_name || ''} ${p.user?.last_name || ''}`.trim() || p.user?.username || 'Artisan';

  const handleRemoveFavori = async () => {
    try {
      await api.post('/favoris/toggle/', { prestataire: p.id });
      setFavoris(prev => prev.filter(f => f.id !== fav.id));
      showToast('Favori retiré.');
    } catch {
      showToast('Erreur lors du retrait.', 'error');
    }
  };

  return (
    <div style={{ background: 'var(--bg-card)', borderRadius: 20, border: '1.5px solid var(--border-light)', padding: 20, boxShadow: '0 4px 18px rgba(2,132,199,.05)', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'linear-gradient(135deg, var(--text-dark) 0%, var(--primary-color) 100%)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '1.2rem', overflow: 'hidden', flexShrink: 0 }}>
          {p.photo_url ? <img src={p.photo_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : name[0]}
        </div>
        <div style={{ minWidth: 0 }}>
          <h5 style={{ margin: '0 0 2px', fontWeight: 800, color: 'var(--text-dark)', fontSize: '0.92rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {name}
          </h5>
          <span style={{ fontSize: '0.78rem', color: 'var(--primary-color)', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>
            {p.specialite || 'Prestataire'}
          </span>
        </div>
      </div>
      <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
        {p.ville ? `📍 ${p.ville}` : '—'}
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 'auto' }}>
        <Link to={`/prestataire/${p.id}`} style={{ flex: 1, padding: '8px 10px', fontSize: '0.78rem', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, textDecoration: 'none', background: 'var(--primary-color)', color: 'white', fontWeight: 700 }}>
          <i className="bi bi-person-fill" /> Profil
        </Link>
        <button
          type="button"
          onClick={handleRemoveFavori}
          style={{ padding: '8px 10px', borderRadius: 10, border: '1.5px solid #fca5a5', background: 'transparent', color: '#ef4444', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer' }}
        >
          Retirer
        </button>
      </div>
    </div>
  );
}

/* ─── RESERVATION CARD ─── */
export function ReservationCard({
  r,
  idx,
  isOpen,
  onToggleExpand,
  user,
  setPayModal,
  setPriceModal,
  setConfirmModal,
  setLitigeModal,
  setRescheduleModal,
  setGpsReservation,
  setReservations,
  showToast
}) {
  const s = STATUT[r.statut] || STATUT.en_attente;

  const handleConfirmerDemande = async () => {
    try {
      await api.post(`/reservations/${r.id}/confirmer/`);
      setReservations(prev =>
        prev.map(x => x.id === r.id ? { ...x, confirmation: true, statut: 'en_attente_paiement' } : x)
      );
      showToast('Demande acceptée ! Le chat et la localisation sont disponibles.');
    } catch (e) {
      showToast(e.response?.data?.error || 'Erreur lors de la confirmation.', 'error');
    }
  };

  const handleIntervenir = () => {
    if (r.latitude && r.longitude) {
      setGpsReservation({
        latitude: r.latitude,
        longitude: r.longitude,
        nom: `Intervention: ${r.service?.nom || 'Service'}`,
        adresse: r.lieu || "Lieu d'intervention",
        telephone: r.client?.user?.telephone || ''
      });
    } else {
      showToast("Cette réservation n'a pas de coordonnées GPS enregistrées.", "error");
    }
  };

  return (
    <div
      className="mr-card"
      style={{
        background: 'var(--bg-card)',
        borderRadius: 18,
        border: `1.5px solid ${isOpen ? 'var(--border-color)' : 'var(--border-light)'}`,
        boxShadow: '0 4px 18px rgba(2,132,199,.07)',
        overflow: 'hidden',
        animation: `fadeUp .4s ease ${idx * .05}s both`
      }}
    >
      {/* En-tête card */}
      <div onClick={onToggleExpand} className="mr-card-header">
        {/* Image service */}
        <div className="mr-card-img-wrapper">
          {r.service?.image_url ? (
            <img src={r.service.image_url} alt="" />
          ) : (
            <i className="bi bi-briefcase" style={{ fontSize: '1.5rem', color: '#7dd3fc' }} />
          )}
        </div>

        <div className="mr-card-info">
          <div className="mr-card-title">{r.service?.nom || 'Service'}</div>
          <div className="mr-card-meta">
            <span>
              <i className="bi bi-person me-1" />
              {r.service?.prestataire?.user?.username || '—'}
            </span>
            <span>
              <i className="bi bi-clock me-1" />
              {fmt(r.date_res || r.created_at)}
            </span>
          </div>
          <span className={`mr-card-badge mr-badge-${r.statut}`}>
            <i className={`bi bi-${s.icon}`} style={{ fontSize: '.7rem' }} />
            {s.label}
          </span>
        </div>

        <div className="mr-card-price-container">
          <div className="mr-card-price">
            {r.prix_fixe ? `${Number(r.montant).toLocaleString()} F` : 'À fixer'}
          </div>
          <i
            className="bi bi-chevron-down mr-card-chevron"
            style={{ transform: isOpen ? 'rotate(180deg)' : 'rotate(0)' }}
          />
        </div>
      </div>

      {/* Corps expandé */}
      {isOpen && (
        <div className="mr-card-body">
          <div className="mr-card-grid">
            {[
              { lbl: 'Date réservation', val: fmt(r.date_res || r.created_at) },
              { lbl: 'Date prestation', val: r.date_debut ? fmt(r.date_debut) : 'Non définie' },
              { lbl: 'Lieu', val: r.lieu || 'Non précisé' },
              { lbl: 'Notes', val: r.notes || 'Aucune note' }
            ].map((d, i) => (
              <div key={i} className="mr-card-box">
                <div className="mr-card-box-lbl">{d.lbl}</div>
                <div className="mr-card-box-val">{d.val}</div>
              </div>
            ))}
          </div>

          {r.statut === 'en_attente_paiement' && !r.prix_fixe && user?.type_compte === 'client' && (
            <div className="mr-alert-warn">
              <i className="bi bi-hourglass-split" style={{ fontSize: '1rem' }} />
              <span>
                <strong>En attente du prix final :</strong> Le prestataire doit fixer le prix final de la prestation
                avant que vous ne puissiez effectuer le paiement.
              </span>
            </div>
          )}

          {r.statut === 'confirmee' && user?.type_compte === 'client' && (
            <div className="mr-alert-trust">
              <i className="bi bi-shield-fill-check" style={{ fontSize: '1rem' }} />
              <span>
                <strong>Tiers de confiance :</strong> Votre paiement de {Number(r.montant).toLocaleString()} F est bloqué
                en séquestre. Le prestataire ne sera crédité que lorsque vous cliquerez sur le bouton{' '}
                <strong>"Terminé"</strong>.
              </span>
            </div>
          )}

          {r.statut === 'confirmee' && user?.type_compte === 'prestataire' && (
            <div className="mr-alert-warn">
              <i className="bi bi-lock-fill" style={{ fontSize: '1rem' }} />
              <span>
                <strong>Fonds en séquestre :</strong> Le paiement de {Number(r.montant).toLocaleString()} F est sécurisé
                par la plateforme. Il sera ajouté à votre solde dès que le client aura marqué la prestation comme{' '}
                <strong>"Terminée"</strong>.
              </span>
            </div>
          )}

          {/* Actions */}
          <div className="mr-card-actions">
            {/* Annuler */}
            {['en_attente', 'en_attente_paiement', 'confirmee', 'en_cours'].includes(r.statut) && (
              <button
                type="button"
                className="mr-btn-action mr-btn-danger"
                onClick={() => setConfirmModal({ id: r.id, action: 'annuler' })}
              >
                <i className="bi bi-x-circle" /> Annuler
              </button>
            )}

            {/* Confirmer la demande */}
            {r.statut === 'en_attente' && !r.confirmation && user?.type_compte === 'prestataire' && (
              <button
                type="button"
                className="mr-btn-action mr-btn-success"
                onClick={handleConfirmerDemande}
              >
                <i className="bi bi-check-circle-fill" /> Confirmer la demande
              </button>
            )}

            {/* Proposer un créneau */}
            {['en_attente', 'en_attente_paiement'].includes(r.statut) && user?.type_compte === 'prestataire' && (
              <button
                type="button"
                className="mr-btn-action mr-btn-reschedule"
                onClick={() => setRescheduleModal(r)}
              >
                <i className="bi bi-calendar-event" /> Proposer un créneau
              </button>
            )}

            {/* Chat */}
            {r.confirmation && r.statut !== 'annulee' && r.statut !== 'refusee' && (
              <Link
                to={`/chat/${r.id}`}
                className="mr-btn-action mr-btn-info"
              >
                <i className="bi bi-chat-dots-fill" /> Chat
              </Link>
            )}

            {/* Fixer le prix */}
            {r.confirmation && !r.prix_fixe && user?.type_compte === 'prestataire' && !['terminee', 'annulee', 'refusee'].includes(r.statut) && (
              <button
                type="button"
                className="mr-btn-action mr-btn-warn"
                onClick={() => setPriceModal(r)}
              >
                <i className="bi bi-tag-fill" /> Fixer le prix
              </button>
            )}

            {/* Payer maintenant */}
            {r.statut === 'en_attente_paiement' && r.prix_fixe && user?.type_compte === 'client' && r.moyen_paiement !== 'Cash' && r.moyen_paiement !== 'Espèces' && (
              <button
                type="button"
                className="mr-btn-action mr-btn-dark-grad"
                onClick={() => setPayModal(r)}
              >
                <i className="bi bi-credit-card-fill" /> Payer maintenant
              </button>
            )}

            {/* Démarrer (pour les demandes planifiées) */}
            {r.confirmation && r.type_demande !== 'urgente' && r.statut !== 'en_cours' && r.statut !== 'terminee' && r.statut !== 'annulee' && r.statut !== 'refusee' && (
              ((r.client_se_deplace && user?.type_compte === 'client') || (!r.client_se_deplace && user?.type_compte === 'prestataire')) && (
                <button
                  type="button"
                  className="mr-btn-action mr-btn-primary-grad"
                  onClick={async () => {
                    try {
                      await api.patch(`/reservations/${r.id}/`, { statut: 'en_cours' });
                      setReservations(prev => prev.map(x => x.id === r.id ? { ...x, statut: 'en_cours' } : x));
                      showToast('Prestation démarrée !');
                    } catch (e) {
                      showToast('Erreur lors du démarrage.', 'error');
                    }
                  }}
                >
                  <i className="bi bi-play-fill" /> Démarrer
                </button>
              )
            )}

            {/* Intervenir (lancement de la géolocalisation) */}
            {r.confirmation && !['terminee', 'annulee', 'refusee'].includes(r.statut) && (
              (r.type_demande === 'urgente' || r.statut === 'en_cours') && (
                ((r.client_se_deplace && user?.type_compte === 'client') || (!r.client_se_deplace && user?.type_compte === 'prestataire'))
              ) && (
                <button
                  type="button"
                  className="mr-btn-action mr-btn-primary-grad"
                  onClick={() => {
                    if (r.client_se_deplace) {
                      if (r.prestataire_latitude && r.prestataire_longitude) {
                        setGpsReservation({
                          latitude: r.prestataire_latitude,
                          longitude: r.prestataire_longitude,
                          nom: `Boutique/Atelier: ${r.service?.prestataire?.nom_atelier || r.service?.prestataire?.user?.username || 'Prestataire'}`,
                          adresse: r.prestataire_adresse || r.service?.prestataire?.adresse || "Atelier du prestataire",
                          telephone: r.service?.prestataire?.user?.telephone || ''
                        });
                      } else {
                        showToast("Le prestataire n'a pas configuré ses coordonnées de boutique.", "error");
                      }
                    } else {
                      if (r.latitude && r.longitude) {
                        setGpsReservation({
                          latitude: r.latitude,
                          longitude: r.longitude,
                          nom: `Client: ${r.client?.user?.username || 'Client'}`,
                          adresse: r.lieu || "Lieu d'intervention",
                          telephone: r.client?.user?.telephone || ''
                        });
                      } else {
                        showToast("Le client n'a pas enregistré de coordonnées GPS.", "error");
                      }
                    }
                  }}
                >
                  <i className="bi bi-compass-fill" /> Intervenir
                </button>
              )
            )}

            {/* Terminé */}
            {['confirmee', 'en_cours'].includes(r.statut) && (
              <button
                type="button"
                className="mr-btn-action mr-btn-success"
                onClick={() => setConfirmModal({ id: r.id, action: 'terminer' })}
              >
                <i className="bi bi-flag-fill" /> Terminé
              </button>
            )}

            {/* Évaluer */}
            {r.statut === 'terminee' && !r.evaluation_id && user?.type_compte === 'client' && (
              <Link
                to={`/evaluer/${r.id}`}
                className="mr-btn-action mr-btn-warn"
              >
                <i className="bi bi-star-fill" /> Évaluer
              </Link>
            )}

            {/* Déclarer un litige */}
            {['confirmee', 'en_cours'].includes(r.statut) && user?.type_compte === 'client' && (
              <button
                type="button"
                className="mr-btn-action mr-btn-litige"
                onClick={() => setLitigeModal(r)}
              >
                <i className="bi bi-exclamation-triangle" /> Déclarer un litige
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
