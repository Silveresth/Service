import '../../styles/reserver.css';
import React from 'react';
import { Link } from 'react-router-dom';
import { JOURS, MOIS, CRENEAUX, fmtDateFr, ETAPES } from './reserver.constants';
import { formatFCFAFull } from '../../utils/formatters';
import useReserver from '../../hooks/useReserver';
import ReserverMapPicker from './components/ReserverMapPicker';

function buildCalendar(year, month) {
  const first = new Date(year, month, 1);
  const days = [];
  const start = new Date(first);
  start.setDate(start.getDate() - first.getDay());
  for (let i = 0; i < 42; i++) {
    days.push(new Date(start));
    start.setDate(start.getDate() + 1);
  }
  return days;
}

export default function Reserver() {
  const {
    service,
    existantes,
    loading,
    etape,
    setEtape,
    calYear,
    setCalYear,
    calMonth,
    setCalMonth,
    selDate,
    setSelDate,
    selHeure,
    setSelHeure,
    lieu,
    setLieu,
    latitude,
    setLatitude,
    longitude,
    setLongitude,
    notes,
    setNotes,
    submitting,
    errorMsg,
    envoyer,
    navigate,
    today,
  } = useReserver();

  if (loading) return (
    <div className="rv-loading-container">
      <div className="rv-spinner"></div>
      <p className="rv-loading-text">Chargement de la réservation…</p>
    </div>
  );

  if (!service) return (
    <div className="container py-5">
      <div className="rv-error-box">
        <i className="bi bi-exclamation-triangle-fill" style={{ fontSize: '1.5rem' }}></i>
        <div>
          <h4 className="rv-error-box-title">Service Introuvable</h4>
          <p className="rv-error-box-desc">Ce service n'existe pas ou a été supprimé.</p>
        </div>
      </div>
    </div>
  );

  const prix = parseFloat(service.prix) || 0;
  const plan = service.prestataire?.type_abonnement || 'gratuit';
  let rate = 0.10;
  if (plan === 'pro') rate = 0.03;
  else if (plan === 'prestige') rate = 0.00;
  const ratePercent = Math.round(rate * 100);
  const frais = Math.round(prix * rate);
  const total = prix;

  const bloques = selDate
    ? existantes
      .filter(r =>
        r.date_debut?.startsWith(
          `${selDate.getFullYear()}-${String(selDate.getMonth() + 1).padStart(2, '0')}-${String(selDate.getDate()).padStart(2, '0')}`
        ) && ['en_attente', 'en_attente_paiement', 'confirmee'].includes(r.statut)
      )
      .map(r => r.date_debut?.split('T')[1]?.slice(0, 5))
    : [];

  const computeBlockedForSlot = (slotHHMM) => {
    if (!selDate) return false;
    const now = new Date();
    const isSameDay = selDate.toDateString() === now.toDateString();
    if (!isSameDay) return bloques.includes(slotHHMM);
    const [hh, mm] = slotHHMM.split(':').map(Number);
    const slotTime = new Date(selDate);
    slotTime.setHours(hh, mm, 0, 0);
    return bloques.includes(slotHHMM) || slotTime.getTime() <= now.getTime();
  };

  const isPast = d => {
    const t = new Date();
    t.setHours(0, 0, 0, 0);
    return d < t;
  };

  const etapeIdx = ETAPES.findIndex(e => e.key === etape);
  const days = buildCalendar(calYear, calMonth);
  const slotsMatin = CRENEAUX.filter(c => parseInt(c) < 12);
  const slotsApresMidi = CRENEAUX.filter(c => parseInt(c) >= 12);



  /* ── Étape succès ── */
  if (etape === 'succes') return (
    <div className="rv-success-container">
      <div className="rv-success-card">
        <div className="rv-success-icon-wrap">
          <i className="bi bi-check-circle-fill rv-success-icon" />
        </div>
        <h3 className="rv-success-title">Demande de réservation envoyée !</h3>
        <p className="rv-success-desc">
          Votre demande a bien été envoyée à <strong style={{ color: 'var(--text-dark)' }}>{service.prestataire?.user?.username}</strong>.
          Le prestataire a <strong style={{ color: 'var(--primary-color)' }}>24 heures</strong> pour valider ou rejeter la demande.
        </p>
        <div className="rv-success-card-inner">
          {[
            ['Service', service.nom],
            ['Date', fmtDateFr(selDate)],
            ['Heure', selHeure || 'Non précisée'],
            ["Lieu d'intervention", lieu || '-']
          ].map(([k, v]) => (
            <div key={k} className="rv-success-row">
              <span className="rv-success-key">{k}</span>
              <span className="rv-success-val">{v}</span>
            </div>
          ))}
        </div>
        <button onClick={() => navigate('/mes-reservations')} className="rv-success-btn">
          <i className="bi bi-calendar-check-fill" /> Accéder à mes réservations
        </button>
      </div>
    </div>
  );

  return (
    <div className="rv-page-container">
      <div className="container rv-container-inner">

        {/* Breadcrumb */}
        <div className="rv-breadcrumb">
          <Link to="/" className="rv-breadcrumb-link">Accueil</Link>
          <i className="bi bi-chevron-right" style={{ fontSize: '0.7rem' }} />
          <Link to="/services" className="rv-breadcrumb-link">Services</Link>
          <i className="bi bi-chevron-right" style={{ fontSize: '0.7rem' }} />
          <span className="rv-breadcrumb-current">Réservation</span>
        </div>

        <div className="rv-columns-layout">

          {/* ── FORMULAIRE PRINCIPAL ── */}
          <div className="rv-main-column">
            <div className="rv-main-card">

              {/* Header */}
              <div className="rv-card-header">
                <div className="rv-header-img-wrap">
                  {service.image_url
                    ? <img src={service.image_url} alt="" className="rv-header-img" />
                    : <i className="bi bi-briefcase-fill" style={{ fontSize: '1.6rem', color: '#fff' }} />
                  }
                </div>
                <div className="rv-header-title-wrap">
                  <h5 className="rv-header-title">{service.nom}</h5>
                  <p className="rv-header-sub">Par {service.prestataire?.user?.username}</p>
                </div>
                <div className="rv-header-price-wrap">
                  <div className="rv-header-price-val">{prix.toLocaleString()} F</div>
                  <div className="rv-header-price-cur">Fcfa</div>
                </div>
              </div>

              {/* Stepper */}
              <div className="rv-stepper-wrap">
                <div className="rv-stepper">
                  {ETAPES.map((e, i) => (
                    <div key={e.key} style={{ display: 'flex', alignItems: 'center' }}>
                      <div
                        className="rv-step-item"
                        style={{ cursor: i < etapeIdx ? 'pointer' : 'default' }}
                        onClick={() => i < etapeIdx && setEtape(e.key)}
                      >
                        <div
                          className="rv-step-circle"
                          style={{
                            background: i < etapeIdx ? '#10b981' : i === etapeIdx ? 'var(--primary-color)' : 'var(--bg-primary)',
                            color: i <= etapeIdx ? '#fff' : '#94a3b8',
                            boxShadow: i === etapeIdx ? '0 0 0 4px rgba(2,132,199,0.2)' : 'none',
                          }}
                        >
                          {i < etapeIdx
                            ? <i className="bi bi-check-lg" style={{ fontSize: '1.1rem' }} />
                            : <i className={`bi bi-${e.icon}`} />
                          }
                        </div>
                        <span
                          className="rv-step-label"
                          style={{ color: i <= etapeIdx ? 'var(--primary-color)' : '#94a3b8' }}
                        >
                          {e.label}
                        </span>
                      </div>
                      {i < ETAPES.length - 1 && (
                        <div
                          className="rv-step-line"
                          style={{ background: i < etapeIdx ? '#10b981' : 'var(--border-light)' }}
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="rv-step-body">

                {/* ── ÉTAPE 1 : CALENDRIER ── */}
                {etape === 'calendrier' && (
                  <div style={{ animation: 'fadeUp .4s cubic-bezier(0.22, 1, 0.36, 1)' }}>

                    {/* Navigation mois */}
                    <div className="rv-month-nav">
                      <button
                        className="rv-month-btn"
                        onClick={() => {
                          if (calMonth === 0) { setCalMonth(11); setCalYear(y => y - 1); }
                          else setCalMonth(m => m - 1);
                        }}
                        onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--primary-color)'}
                        onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border-light)'}
                      >
                        <i className="bi bi-chevron-left" style={{ fontSize: '0.9rem' }} />
                      </button>
                      <span className="rv-month-title">{MOIS[calMonth]} {calYear}</span>
                      <button
                        className="rv-month-btn"
                        onClick={() => {
                          if (calMonth === 11) { setCalMonth(0); setCalYear(y => y + 1); }
                          else setCalMonth(m => m + 1);
                        }}
                        onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--primary-color)'}
                        onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border-light)'}
                      >
                        <i className="bi bi-chevron-right" style={{ fontSize: '0.9rem' }} />
                      </button>
                    </div>

                    {/* Grille calendrier */}
                    <div className="rv-cal-grid">
                      {JOURS.map(j => (
                        <div key={j} className="rv-week-day">{j}</div>
                      ))}
                      {days.map((d, i) => {
                        const isToday = d.toDateString() === today.toDateString();
                        const isSel = selDate && d.toDateString() === selDate.toDateString();
                        const isOther = d.getMonth() !== calMonth;
                        const disabled = isPast(d);
                        return (
                          <button
                            key={i}
                            disabled={disabled}
                            onClick={() => { setSelDate(d); setSelHeure(''); }}
                            className="rv-day"
                            style={{
                              padding: '11px 4px',
                              borderRadius: 12,
                              border: '1.5px solid',
                              borderColor: isSel ? 'var(--primary-color)' : isToday ? 'var(--primary-color, #93c5fd)' : 'transparent',
                              textAlign: 'center',
                              fontSize: '0.88rem',
                              cursor: disabled ? 'not-allowed' : 'pointer',
                              fontWeight: isSel || isToday ? 800 : 500,
                              background: isSel ? 'var(--primary-color)' : isToday ? 'var(--primary-light)' : 'transparent',
                              color: disabled ? 'var(--text-muted, #cbd5e1)' : isSel ? '#fff' : isOther ? 'var(--text-muted, #94a3b8)' : 'var(--text-dark)',
                              opacity: isOther && !isSel ? 0.45 : 1,
                            }}
                          >
                            {d.getDate()}
                          </button>
                        );
                      })}
                    </div>

                    {/* Créneaux */}
                    {selDate && (
                      <div style={{ animation: 'fadeIn .3s ease' }}>
                        <p className="rv-slots-title">
                          <i className="bi bi-clock-fill me-1" /> Créneaux d'intervention — {fmtDateFr(selDate)}
                        </p>

                        {/* Matin */}
                        <div className="rv-slots-section">
                          <div className="rv-slots-section-title"><i className="bi bi-brightness-high me-1"></i> Matinée</div>
                          <div className="rv-slots-grid">
                            {slotsMatin.map(h => {
                              const blocked = computeBlockedForSlot(h);
                              const sel = selHeure === h;
                              return (
                                <button key={h} disabled={blocked} onClick={() => setSelHeure(h)} className="rv-slot"
                                  style={{
                                    padding: '11px 6px',
                                    borderRadius: 12,
                                    textAlign: 'center',
                                    border: '1.5px solid',
                                    borderColor: sel ? 'var(--primary-color)' : blocked ? 'var(--border-light, var(--bg-primary))' : 'var(--border-color, #cbd5e1)',
                                    background: blocked ? 'var(--bg-primary, var(--bg-tertiary))' : sel ? 'var(--primary-color)' : 'var(--bg-tertiary, #fff)',
                                    color: blocked ? 'var(--text-muted, #cbd5e1)' : sel ? '#fff' : 'var(--text-dark)',
                                    fontWeight: sel ? 800 : 600,
                                    fontSize: '0.88rem',
                                    cursor: blocked ? 'not-allowed' : 'pointer'
                                  }}
                                >
                                  {h}
                                  {blocked && <div className="rv-slot-blocked-text">Bloqué</div>}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Après-midi */}
                        <div className="rv-slots-section">
                          <div className="rv-slots-section-title"><i className="bi bi-moon-stars me-1"></i> Après-midi / Soirée</div>
                          <div className="rv-slots-grid">
                            {slotsApresMidi.map(h => {
                              const blocked = computeBlockedForSlot(h);
                              const sel = selHeure === h;
                              return (
                                <button key={h} disabled={blocked} onClick={() => setSelHeure(h)} className="rv-slot"
                                  style={{
                                    padding: '11px 6px',
                                    borderRadius: 12,
                                    textAlign: 'center',
                                    border: '1.5px solid',
                                    borderColor: sel ? 'var(--primary-color)' : blocked ? 'var(--border-light, var(--bg-primary))' : 'var(--border-color, #cbd5e1)',
                                    background: blocked ? 'var(--bg-primary, var(--bg-tertiary))' : sel ? 'var(--primary-color)' : 'var(--bg-tertiary, #fff)',
                                    color: blocked ? 'var(--text-muted, #cbd5e1)' : sel ? '#fff' : 'var(--text-dark)',
                                    fontWeight: sel ? 800 : 600,
                                    fontSize: '0.88rem',
                                    cursor: blocked ? 'not-allowed' : 'pointer'
                                  }}
                                >
                                  {h}
                                  {blocked && <div className="rv-slot-blocked-text">Bloqué</div>}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="rv-button-row-end">
                      <button
                        disabled={!selDate || !selHeure}
                        onClick={() => setEtape('details')}
                        className="rv-submit-btn"
                        style={{
                          flex: 'none',
                          padding: '13px 32px',
                          background: !selDate || !selHeure ? 'var(--border-light)' : 'linear-gradient(135deg,var(--text-dark),var(--primary-color))',
                          color: !selDate || !selHeure ? '#94a3b8' : '#fff',
                          cursor: !selDate || !selHeure ? 'not-allowed' : 'pointer',
                          boxShadow: !selDate || !selHeure ? 'none' : '0 4px 14px rgba(2,132,199,0.25)',
                          opacity: 1,
                        }}
                      >
                        Continuer <i className="bi bi-arrow-right" />
                      </button>
                    </div>
                  </div>
                )}

                {/* ── ÉTAPE 2 : DÉTAILS ── */}
                {etape === 'details' && (
                  <div style={{ animation: 'fadeUp .4s ease' }}>
                    {/* Résumé date */}
                    <div className="rv-trust-box">
                      <div className="rv-trust-icon-wrap">
                        <i className="bi bi-calendar-check-fill" style={{ color: '#059669', fontSize: '1.25rem' }} />
                      </div>
                      <div>
                        <div className="rv-trust-title">{fmtDateFr(selDate)}</div>
                        <div className="rv-trust-subtitle"><i className="bi bi-clock-fill me-1" />{selHeure}</div>
                      </div>
                    </div>

                    <div className="rv-form-container">
                      <div>
                        <label className="rv-form-label">
                          <i className="bi bi-geo-alt-fill me-1 text-primary" /> Lieu d'intervention *
                        </label>
                        <ReserverMapPicker
                          lieu={lieu}
                          setLieu={setLieu}
                          latitude={latitude}
                          setLatitude={setLatitude}
                          longitude={longitude}
                          setLongitude={setLongitude}
                        />
                      </div>

                      <div>
                        <label className="rv-form-label">
                          <i className="bi bi-chat-left-text-fill me-1 text-primary" /> Notes ou consignes spécifiques (optionnel)
                        </label>
                        <textarea
                          value={notes}
                          onChange={e => setNotes(e.target.value)}
                          rows={4}
                          placeholder="Détaillez votre besoin au prestataire (ex: matériel à ramener, pannes spécifiques, etc.)"
                          className="rv-textarea"
                          onFocus={e => { e.target.style.borderColor = 'var(--primary-color)'; e.target.style.background = 'var(--bg-card, #fff)'; }}
                          onBlur={e => { e.target.style.borderColor = 'var(--border-light, #cbd5e1)'; e.target.style.background = 'var(--bg-tertiary)'; }}
                        />
                      </div>

                      <div className="rv-warn-box">
                        <i className="bi bi-info-circle-fill" style={{ flexShrink: 0, marginTop: 2, fontSize: '1.05rem' }} />
                        <div className="rv-warn-content">
                          <strong>Validation sous 24h :</strong> Le prestataire étudiera votre demande et validera le créneau. Si le créneau ne lui convient pas, il pourra vous contacter pour l'ajuster.
                        </div>
                      </div>
                    </div>

                    <div className="rv-button-row-between">
                      <button
                        onClick={() => setEtape('calendrier')}
                        className="rv-submit-btn"
                        style={{ flex: 'none', padding: '13px 24px', background: 'var(--bg-card)', color: 'var(--text-muted)', border: '1.5px solid var(--border-light)', boxShadow: 'none' }}
                        onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--primary-color)'}
                        onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border-light)'}
                      >
                        <i className="bi bi-arrow-left" /> Retour
                      </button>
                      <button
                        disabled={!lieu.trim() || !latitude || !longitude}
                        onClick={() => setEtape('recap')}
                        className="rv-submit-btn"
                        style={{
                          flex: 'none',
                          padding: '13px 32px',
                          background: (!lieu.trim() || !latitude || !longitude) ? 'var(--border-light)' : 'linear-gradient(135deg,var(--text-dark),var(--primary-color))',
                          color: (!lieu.trim() || !latitude || !longitude) ? '#94a3b8' : '#fff',
                          cursor: (!lieu.trim() || !latitude || !longitude) ? 'not-allowed' : 'pointer',
                          boxShadow: (!lieu.trim() || !latitude || !longitude) ? 'none' : '0 4px 14px rgba(2,132,199,0.25)',
                          opacity: 1,
                        }}
                      >
                        Continuer <i className="bi bi-arrow-right" />
                      </button>
                    </div>
                  </div>
                )}

                {/* ── ÉTAPE 3 : RECAP ── */}
                {etape === 'recap' && (
                  <div style={{ animation: 'fadeUp .4s ease' }}>
                    <div className="rv-recap-inner">
                      {[
                        ['Service', service.nom],
                        ['Prestataire', service.prestataire?.user?.username],
                        ['Date choisie', fmtDateFr(selDate)],
                        ['Heure choisie', selHeure],
                        ['Lieu de prestation', lieu],
                        ['Notes complémentaires', notes || 'Aucune note spécifique'],
                      ].map(([k, v]) => (
                        <div key={k} className="rv-recap-row">
                          <span className="rv-recap-key">{k}</span>
                          <span className="rv-recap-val">{v}</span>
                        </div>
                      ))}
                      <div className="rv-recap-line" />
                      <div className="rv-recap-subrow">
                        <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>Montant du service</span>
                        <span style={{ fontWeight: 700, color: 'var(--text-dark)' }}>{formatFCFAFull(prix)}</span>
                      </div>
                      <div className="rv-recap-subrow-small">
                        <span style={{ color: '#94a3b8', fontWeight: 500 }}>Frais plateforme inclus ({ratePercent}%)</span>
                        <span style={{ color: '#94a3b8', fontWeight: 600 }}>({frais} FCFA)</span>
                      </div>
                      <div className="rv-recap-line" />
                      <div className="rv-recap-total">
                        <span style={{ color: 'var(--text-dark)', fontWeight: 800, fontSize: '0.95rem' }}>Total net</span>
                        <span className="rv-recap-total-val">{formatFCFAFull(total)}</span>
                      </div>
                    </div>

                    <div className="rv-steps-card">
                      <p className="rv-steps-title"><i className="bi bi-info-circle-fill me-1" /> Étapes de la commande :</p>
                      <div className="rv-steps-list">
                        {[
                          'Le prestataire reçoit la notification de commande.',
                          'Il valide la commande sous 24 heures.',
                          'Vous effectuez le paiement mobile (T-money ou Flooz) sécurisé.',
                          "Le chat s'active pour finaliser les détails opérationnels."
                        ].map((stepText, idx) => (
                          <div key={idx} className="rv-steps-item">
                            <span
                              className="rv-steps-badge"
                              style={{ background: 'var(--primary-color)', color: '#fff' }}
                            >
                              {idx + 1}
                            </span>
                            <span style={{ fontWeight: 600 }}>{stepText}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {errorMsg && (
                      <div className="rv-err-wrap">
                        <i className="bi bi-exclamation-triangle-fill" style={{ color: '#ef4444', flexShrink: 0 }} />
                        <span className="rv-err-text">{errorMsg}</span>
                      </div>
                    )}

                    <div className="rv-button-row-between">
                      <button
                        onClick={() => setEtape('details')}
                        className="rv-submit-btn"
                        style={{ flex: 'none', padding: '13px 20px', background: 'var(--bg-card)', color: 'var(--text-muted)', border: '1.5px solid var(--border-light)', boxShadow: 'none' }}
                        onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--primary-color)'}
                        onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border-light)'}
                      >
                        <i className="bi bi-arrow-left" /> Retour
                      </button>
                      <button
                        disabled={submitting}
                        onClick={envoyer}
                        className="rv-submit-btn"
                        style={{ opacity: submitting ? 0.75 : 1, cursor: submitting ? 'not-allowed' : 'pointer' }}
                      >
                        {submitting ? (
                          <>
                            <span className="rv-spinner-inline" />
                            Envoi en cours…
                          </>
                        ) : (
                          <>
                            <i className="bi bi-send-check-fill" /> Confirmer & Envoyer la demande
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ── SIDEBAR DESKTOP ── */}
          <div className="rv-sidebar-wrap rv-sidebar-custom">

            {/* Récapitulatif rapide */}
            <div className="rv-card" style={{ background: 'var(--bg-secondary, #fff)', borderRadius: 24, padding: '24px 22px', border: '1.5px solid var(--border-light, var(--primary-light))', boxShadow: '0 10px 30px rgba(2,132,199,0.04)', marginBottom: 20 }}>
              <h5 className="rv-sidebar-title">
                <i className="bi bi-receipt" style={{ color: 'var(--primary-color)' }} /> Récapitulatif
              </h5>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {[
                  ['Service', service.nom],
                  ...(selDate ? [['Date', fmtDateFr(selDate)]] : []),
                  ...(selHeure ? [['Heure', selHeure]] : []),
                  ...(lieu ? [['Lieu', lieu]] : []),
                ].map(([k, v]) => (
                  <div key={k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                    <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>{k}</span>
                    <span style={{ fontWeight: 700, color: 'var(--text-dark)', maxWidth: 140, textAlign: 'right', wordBreak: 'break-word', fontSize: '0.82rem' }}>{v}</span>
                  </div>
                ))}
              </div>
              <div style={{ height: 1.5, background: 'var(--border-light, var(--bg-primary))', margin: '14px 0' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 900 }}>
                <span style={{ fontSize: '0.88rem', color: 'var(--text-dark)' }}>Total</span>
                <span style={{ color: 'var(--primary-color)', fontSize: '1.1rem' }}>{total.toLocaleString()} F</span>
              </div>
            </div>

            {/* Garanties */}
            <div className="rv-card" style={{ background: 'var(--bg-secondary, #fff)', borderRadius: 24, padding: '24px 22px', border: '1.5px solid var(--border-light, var(--primary-light))', boxShadow: '0 10px 30px rgba(2,132,199,0.04)', marginBottom: 20 }}>
              <h6 className="rv-sidebar-section-title">
                <i className="bi bi-shield-check-fill text-success" style={{ fontSize: '1.1rem' }} /> Garanties & Sécurité
              </h6>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {[
                  ['shield-fill-check', 'Paiement Sécurisé', '#10b981', "Fonds protégés jusqu'à la fin du service."],
                  ['clock-history', 'Réponse sous 24h', 'var(--primary-color)', 'Annulation automatique si le prestataire tarde.'],
                  ['patch-check-fill', 'Prestataire Vérifié', '#8b5cf6', 'Profil contrôlé et évalué by nos soins.']
                ].map(([ic, lbl, col, desc]) => (
                  <div key={lbl} className="rv-sidebar-row">
                    <i className={`bi bi-${ic}`} style={{ color: col, fontSize: '1rem', marginTop: 2, flexShrink: 0 }} />
                    <div>
                      <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-dark)' }}>{lbl}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted, #94a3b8)', lineHeight: 1.3, marginTop: 2 }}>{desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Aide */}
            <div className="rv-help-card">
              <h6 className="rv-help-title"><i className="bi bi-question-circle-fill me-2" /> Besoin d'aide ?</h6>
              <p className="rv-help-desc">
                Notre support client local est basé à Lomé et vous répond immédiatement via le bouton chat vert en bas à droite de votre écran.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}