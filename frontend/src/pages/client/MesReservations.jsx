import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import LeafletGPSInterne from '../../components/LeafletGPSInterne';

const STATUT = {
  en_attente:          { label:'En attente',  color:'var(--warning)', bg:'var(--warning-soft)', border:'rgba(var(--warning-rgb), .3)', icon:'clock-fill' },
  en_attente_paiement: { label:'À payer',     color:'var(--accent)', bg:'var(--accent-soft)', border:'var(--accent-line)', icon:'credit-card-fill' },
  confirmee:           { label:'Confirmée',   color:'var(--success)', bg:'var(--success-soft)', border:'rgba(var(--success-rgb), .3)', icon:'check-circle-fill' },
  terminee:            { label:'Terminée',    color:'var(--success)', bg:'var(--success-soft)', border:'rgba(var(--success-rgb), .3)', icon:'flag-fill' },
  annulee:             { label:'Annulée',     color:'var(--danger)', bg:'var(--danger-soft)', border:'rgba(var(--danger-rgb), .3)', icon:'x-circle-fill' },
  en_litige:           { label:'En litige',   color:'var(--warning-ink)', bg:'var(--warning-soft)', border:'rgba(var(--warning-rgb), .3)', icon:'exclamation-triangle-fill' },
};

const TABS = [
  { key:'toutes',              label:'Toutes',     icon:'list-ul' },
  { key:'en_attente',          label:'En attente', icon:'clock' },
  { key:'en_attente_paiement', label:'À payer',    icon:'credit-card-fill' },
  { key:'confirmee',           label:'Confirmées', icon:'check-circle' },
  { key:'terminee',            label:'Terminées',  icon:'flag' },
  { key:'annulee',             label:'Annulées',   icon:'x-circle' },
  { key:'favoris',             label:'Favoris',    icon:'heart-fill' },
];

const fmt = d => d ? new Date(d).toLocaleString('fr-FR',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}) : '—';

export default function MesReservations() {
  const { user } = useAuth();
  const { showMessage } = useNotification();
  const [reservations,  setReservations]  = useState([]);
  const [favoris,       setFavoris]       = useState([]);
  const [loading,       setLoading]       = useState(true);   // chargement initial seulement
  const [activeTab,     setActiveTab]     = useState('toutes');
  const [expanded,      setExpanded]      = useState(null);
  const [payModal,      setPayModal]      = useState(null);
  const [payPhone,      setPayPhone]      = useState('');
  const [payMethode,    setPayMethode]    = useState('moov');
  const [paySubmitting, setPaySubmitting] = useState(false);
  const [payError,      setPayError]      = useState('');
  const [gpsReservation, setGpsReservation] = useState(null);
  const [priceModal,      setPriceModal]      = useState(null);
  const [finalPriceInput, setFinalPriceInput] = useState('');
  const [priceSubmitting, setPriceSubmitting] = useState(false);
  const [priceError,      setPriceError]      = useState('');

  const [rescheduleModal, setRescheduleModal] = useState(null);
  const [newDateTimeInput, setNewDateTimeInput] = useState('');
  const [rescheduleSubmitting, setRescheduleSubmitting] = useState(false);
  const [rescheduleError, setRescheduleError] = useState('');

  const [confirmModal, setConfirmModal] = useState(null); // { id, action: 'annuler' | 'terminer' }
  const [confirmSubmitting, setConfirmSubmitting] = useState(false);
  const [litigeModal, setLitigeModal] = useState(null); // reservation object
  const [litigeMotif, setLitigeMotif] = useState('');
  const [litigeDesc, setLitigeDesc] = useState('');
  const [litigeSubmitting, setLitigeSubmitting] = useState(false);

  // Refresh silencieux — ne montre pas de spinner, met à jour les données en arrière-plan
  const silentRefresh = useCallback(() => {
    api.get('/reservations/')
      .then(r => setReservations(r.data))
      .catch(console.error);
  }, []);

  useEffect(() => {
    // Chargement initial — affiche le spinner
    api.get('/reservations/')
      .then(r => setReservations(r.data))
      .catch(console.error)
      .finally(() => setLoading(false));
    
    if (user && user.type_compte === 'client') {
      api.get('/favoris/')
          .then(r => setFavoris(r.data || []))
          .catch(console.error);
    }

    const handleNotif = (e) => {
      const data = e.detail;
      // Refresh silencieux lors des notifications (pas de spinner)
      if (data && (data.notif_type === 'reservation' || data.notif_type === 'chat' || data.notif_type === 'systeme')) {
        silentRefresh();
      }
    };

    window.addEventListener('app_notification', handleNotif);
    return () => {
      window.removeEventListener('app_notification', handleNotif);
    };
  }, [user, silentRefresh]);


  const submitConfirmAction = async () => {
    if (!confirmModal) return;
    setConfirmSubmitting(true);
    try {
      const id = confirmModal.id;
      const isAnnuler = confirmModal.action === 'annuler';
      const nextStatut = isAnnuler ? 'annulee' : 'terminee';
      await api.patch(`/reservations/${id}/`, { statut: nextStatut });
      setReservations(prev => prev.map(r => r.id===id ? {...r, statut: nextStatut} : r));
      showMessage(isAnnuler ? 'Réservation annulée.' : 'Service marqué comme terminé !', 'success');
      setConfirmModal(null);
    } catch { showMessage('Une erreur est survenue.', 'error'); }
    finally { setConfirmSubmitting(false); }
  };

  const handleDeclarerLitige = async () => {
    if (!litigeMotif.trim()) return showMessage('Le motif est obligatoire.', 'error');
    setLitigeSubmitting(true);
    try {
      await api.post(`/reservations/${litigeModal.id}/declarer-litige/`, {
        motif: litigeMotif,
        description: litigeDesc
      });
      setReservations(prev => prev.map(r => r.id === litigeModal.id ? { ...r, statut: 'en_litige' } : r));
      setLitigeModal(null);
      setLitigeMotif('');
      setLitigeDesc('');
      showMessage('Litige déclaré. L\'administrateur va prendre en charge votre dossier.', 'success');
    } catch (e) {
      showMessage(e.response?.data?.error || 'Erreur lors de la déclaration.', 'error');
    } finally {
      setLitigeSubmitting(false);
    }
  };

  const handlePay = async () => {
    if (!payPhone) { setPayError('Entrez votre numéro.'); return; }
    setPaySubmitting(true); setPayError('');
    try {
      // Le montant est calculé côté serveur : on n'envoie que la réservation et le moyen de paiement
      const res = await api.post('/paiement/initier/', { reservation_id: payModal.id, phone_number: payPhone, network: payMethode });
      setPayModal(null);
      if (res.data?.simulation) {
        setReservations(prev => prev.map(r => r.id === payModal.id ? { ...r, statut: 'confirmee' } : r));
        showMessage('Paiement confirmé ! ', 'success');
      } else {
        showMessage('Validez le paiement sur votre téléphone : la réservation sera confirmée à réception.', 'info');
      }
    } catch(e) { setPayError(e.response?.data?.error || 'Erreur de paiement.'); }
    finally { setPaySubmitting(false); }
  };

  const handleFixerPrix = async () => {
    if (!finalPriceInput || Number(finalPriceInput) <= 0) { setPriceError('Entrez un montant valide.'); return; }
    setPriceSubmitting(true); setPriceError('');
    try {
      await api.post(`/reservations/${priceModal.id}/fixer_prix/`, { montant: Number(finalPriceInput) });
      setReservations(prev => prev.map(r => r.id===priceModal.id ? {...r, statut:'en_attente_paiement', montant: Number(finalPriceInput), prix_fixe: true} : r));
      setPriceModal(null);
      showMessage('Prix fixé et envoyé au client !', 'success');
    } catch(e) { setPriceError(e.response?.data?.error || 'Erreur lors de la fixation du prix.'); }
    finally { setPriceSubmitting(false); }
  };

  const handleProposerCreneau = async () => {
    if (!newDateTimeInput) { setRescheduleError('Veuillez entrer une date et heure.'); return; }
    setRescheduleSubmitting(true); setRescheduleError('');
    try {
      await api.post(`/reservations/${rescheduleModal.id}/proposer_creneau/`, { date_debut: newDateTimeInput });
      setReservations(prev => prev.map(r => r.id===rescheduleModal.id ? {...r, date_debut: newDateTimeInput} : r));
      setRescheduleModal(null);
      showMessage('Nouveau créneau proposé !', 'success');
    } catch(e) { setRescheduleError(e.response?.data?.error || 'Erreur lors de la proposition du créneau.'); }
    finally { setRescheduleSubmitting(false); }
  };

  const isPrestataire = user?.type_compte === 'prestataire';

  // Les onglets pour le prestataire n'incluent pas les "Favoris"
  const TABS_DISPLAYED = isPrestataire ? TABS.filter(t => t.key !== 'favoris') : TABS;

  const filtered = activeTab === 'toutes' ? reservations : reservations.filter(r => r.statut === activeTab);
  const counts   = Object.fromEntries(TABS.map(t => [t.key, t.key==='toutes' ? reservations.length : t.key==='favoris' ? favoris.length : reservations.filter(r=>r.statut===t.key).length]));

  if (loading) return (
    <div style={{ minHeight:'70vh', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:16 }}>
      <div style={{ width:44, height:44, borderRadius:'50%', border:'4px solid var(--accent-line)', borderTopColor:'var(--accent)', animation:'spin .8s linear infinite' }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      <p style={{ color: 'var(--text-muted)', fontWeight:500 }}>Chargement des réservations…</p>
    </div>
  );

  return (
    <>
      <style>{`
        @keyframes fadeUp  { from{opacity:0;transform:translateY(16px)} to{opacity:1;transform:translateY(0)} }
        @keyframes spin    { to{transform:rotate(360deg)} }
        @keyframes spinRing{ to{transform:rotate(360deg)} }
        .mr-card  { transition:box-shadow .2s; }
        .mr-card:hover { box-shadow:var(--shadow-md) !important; }
        .mr-tab   { transition:all .2s; }
        .mr-btn   { transition:all .15s; }
        
        /* Action buttons styling */
        .mr-btn-action {
          padding: 10px 16px !important;
          border-radius: var(--r-md) !important;
          font-weight: 700 !important;
          font-size: 0.82rem !important;
          cursor: pointer !important;
          transition: all 0.2s !important;
          display: inline-flex !important;
          align-items: center !important;
          justify-content: center !important;
          gap: 6px !important;
          border: none !important;
          text-decoration: none !important;
          min-height: 38px !important;
        }
        .mr-btn-action:active {
          transform: scale(0.97) !important;
        }
        
        .mr-btn-reschedule {
          background: var(--accent-soft) !important;
          color: var(--accent-strong) !important;
          border: 1px solid var(--accent-line) !important;
        }
        .mr-btn-reschedule:hover {
          background: var(--accent-soft) !important;
        }
        
        .mr-btn-info {
          background: var(--success-soft) !important;
          color: var(--success-ink) !important;
          border: 1px solid rgba(var(--success-rgb), .3) !important;
        }
        .mr-btn-info:hover {
          background: var(--success-soft) !important;
        }
        
        .mr-btn-warn {
          background: var(--warning-soft) !important;
          color: var(--warning-ink) !important;
          border: 1px solid rgba(var(--warning-rgb), .3) !important;
        }
        .mr-btn-warn:hover {
          background: var(--warning-soft) !important;
        }
        
        .mr-btn-primary-grad {
          background: var(--inverse) !important;
          color: var(--on-accent) !important;
          box-shadow: var(--shadow-md) !important;
        }
        .mr-btn-primary-grad:hover {
          opacity: 0.95 !important;
          box-shadow: var(--shadow-md) !important;
        }
        
        .mr-btn-purple {
          background: #faf5ff !important;
          color: #6b21a8 !important;
          border: 1px solid #e9d5ff !important;
        }
        .mr-btn-purple:hover {
          background: var(--accent-2-soft) !important;
        }
        
        .mr-btn-success {
          background: var(--success) !important;
          color: var(--on-accent) !important;
          box-shadow: var(--shadow-md) !important;
        }
        .mr-btn-success:hover {
          background: var(--success) !important;
        }
        
        .mr-btn-litige {
          background: var(--danger-soft) !important;
          color: var(--danger-ink) !important;
          border: 1px solid rgba(var(--danger-rgb), .3) !important;
        }
        .mr-btn-litige:hover {
          background: var(--danger-soft) !important;
        }
        
        .mr-btn-dark-grad {
          background: var(--inverse) !important;
          color: var(--on-accent) !important;
        }
        .mr-btn-dark-grad:hover {
          opacity: 0.95 !important;
        }
      `}</style>

      <div className="mr-page" style={{ background:'var(--accent-soft)', minHeight:'100vh', paddingBottom:60 }}>

        {/* Hero */}
        <div style={{ background: isPrestataire ? 'var(--inverse)' : 'var(--inverse)', padding:'32px 0 56px', color:'var(--on-accent)' }}>
          <div className="container">
            <div style={{ display:'flex', alignItems:'center', gap:16 }}>
              <div style={{ width:52, height:52, borderRadius:'var(--r-lg)', background:'rgba(255,255,255,.12)', backdropFilter:'blur(6px)', display:'flex', alignItems:'center', justifyContent:'center', border:'1px solid rgba(255,255,255,.2)' }}>
                <i className={`bi bi-${isPrestataire ? 'briefcase-fill' : 'calendar-check-fill'}`} style={{ fontSize:'1.5rem' }} />
              </div>
              <div>
                <h1 style={{ fontWeight:900, fontSize:'1.5rem', margin:'0 0 3px' }}>
                  {isPrestataire ? 'Mes Demandes Clients' : 'Mes Réservations'}
                </h1>
                <p style={{ opacity:.75, margin:0, fontSize:'0.85rem' }}>
                  {reservations.length} réservation{reservations.length > 1 ? 's' : ''} au total
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs flottants */}
        <div style={{ position:'sticky', top:0, zIndex:50, background:'transparent', paddingTop:0 }}>
          <div style={{ maxWidth:900, margin:'-20px auto 0', padding:'0 16px' }}>
            <div style={{ display:'flex', gap:6, overflowX:'auto', paddingBottom:4, scrollbarWidth:'none' }}>
              {TABS_DISPLAYED.map(t => (
                <button key={t.key} className="mr-tab" onClick={() => setActiveTab(t.key)}
                  style={{ flexShrink:0, padding:'8px 14px', borderRadius:50, background: activeTab===t.key ? (isPrestataire ? 'var(--success)' : 'var(--accent)') : 'var(--surface)', border:'1.5px solid', borderColor: activeTab===t.key ? (isPrestataire ? 'var(--success)' : 'var(--accent)') : 'var(--accent-line)', color: activeTab===t.key ? 'var(--on-inverse)' : 'var(--ink-3)', fontSize:'.78rem', fontWeight:600, cursor:'pointer', display:'flex', alignItems:'center', gap:6, whiteSpace:'nowrap', boxShadow:'var(--shadow-md)' }}>
                  <i className={`bi bi-${t.icon}`} />
                  {t.label}
                  <span style={{ background: activeTab===t.key ? 'rgba(255,255,255,.2)' : 'var(--accent-soft)', color: activeTab===t.key ? 'var(--on-inverse)' : 'var(--accent)', borderRadius:50, padding:'1px 7px', fontSize:'.7rem', fontWeight:700 }}>
                    {counts[t.key]}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Liste */}
        <div style={{ maxWidth:900, margin:'20px auto 0', padding:'0 16px', display:'flex', flexDirection:'column', gap:14 }}>
          {activeTab === 'favoris' ? (
            favoris.length === 0 ? (
              <div style={{ textAlign:'center', padding:'70px 20px', animation:'fadeUp .4s ease' }}>
                <div style={{ width:72, height:72, borderRadius:'var(--r-xl)', background:'var(--danger-soft)', display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 16px' }}>
                  <i className="bi bi-heart-fill" style={{ fontSize:'2.2rem', color:'var(--danger)' }} />
                </div>
                <h4 style={{ fontWeight:800, color: 'var(--text-dark)', marginBottom:8 }}>Aucun favori</h4>
                <p style={{ color:'var(--ink-3)' }}>Vous n'avez pas encore de prestataires favoris.</p>
                <Link to="/prestataires" style={{ display:'inline-flex', alignItems:'center', gap:8, marginTop:16, padding:'11px 24px', borderRadius:'var(--r-md)', background:'var(--inverse)', color:'var(--on-accent)', textDecoration:'none', fontWeight:700, fontSize:'0.88rem' }}>
                  <i className="bi bi-people" /> Voir les prestataires
                </Link>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 20, animation:'fadeUp .4s ease' }}>
                {favoris.map(fav => {
                  const p = fav.prestataire_details;
                  if (!p) return null;
                  const name = `${p.user?.first_name || ''} ${p.user?.last_name || ''}`.trim() || p.user?.username || 'Artisan';
                  return (
                    <div key={fav.id} style={{ background: 'var(--bg-secondary)', borderRadius: 'var(--r-xl)', border: '1.5px solid var(--accent-line)', padding: 20, boxShadow: 'var(--shadow-md)', display: 'flex', flexDirection: 'column', gap: 14 }}>
                      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                        <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'var(--inverse)', color: 'var(--on-inverse)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '1.2rem', overflow: 'hidden', flexShrink: 0 }}>
                          {p.photo_url ? <img src={p.photo_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : name[0]}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <h5 style={{ margin: '0 0 2px', fontWeight: 800, color: 'var(--text-dark)', fontSize: '0.92rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {name}
                          </h5>
                          <span style={{ fontSize: '0.78rem', color: 'var(--accent)', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>
                            {p.specialite || 'Prestataire'}
                          </span>
                        </div>
                      </div>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                        {p.ville ? `${p.ville}` : '—'}
                      </div>
                      <div style={{ display: 'flex', gap: 8, marginTop: 'auto' }}>
                        <Link to={`/prestataire/${p.id}`} style={{ flex: 1, padding: '8px 10px', fontSize: '0.78rem', borderRadius: 'var(--r-md)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, textDecoration: 'none', background: 'var(--accent)', color: 'var(--on-accent)', fontWeight: 700 }}>
                          <i className="bi bi-person-fill" /> Profil
                        </Link>
                        <button 
                          onClick={async () => {
                            try {
                              await api.post('/favoris/toggle/', { prestataire: p.id });
                              setFavoris(prev => prev.filter(f => f.id !== fav.id));
                              showMessage('Favori retiré.', 'success');
                            } catch {
                              showMessage('Erreur lors du retrait.', 'error');
                            }
                          }}
                          style={{ padding: '8px 10px', borderRadius: 'var(--r-md)', border: '1.5px solid var(--danger)', background: 'transparent', color: 'var(--danger)', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer' }}
                        >
                          Retirer
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : filtered.length === 0 ? (
              <div style={{ textAlign:'center', padding:'70px 20px', animation:'fadeUp .4s ease' }}>
              <div style={{ width:72, height:72, borderRadius:'var(--r-xl)', background:'var(--accent-soft)', display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 16px' }}>
                <i className="bi bi-calendar-x" style={{ fontSize:'2.2rem', color:'var(--accent)' }} />
              </div>
              <h4 style={{ fontWeight:800, color: 'var(--text-dark)', marginBottom:8 }}>Aucune réservation</h4>
              <p style={{ color:'var(--ink-3)' }}>
                {activeTab !== 'toutes' ? `Aucune réservation "${STATUT[activeTab]?.label?.toLowerCase()}"` : 'Vous n\'avez pas encore de réservation.'}
              </p>
              <Link to="/services" style={{ display:'inline-flex', alignItems:'center', gap:8, marginTop:16, padding:'11px 24px', borderRadius:'var(--r-md)', background:'var(--inverse)', color:'var(--on-accent)', textDecoration:'none', fontWeight:700, fontSize:'0.88rem' }}>
                <i className="bi bi-search" /> Voir les services
              </Link>
            </div>
          ) : filtered.map((r, idx) => {
            const s = STATUT[r.statut] || STATUT.en_attente;
            const isOpen = expanded === r.id;
            return (
              <div key={r.id} className="mr-card" style={{ background: 'var(--bg-secondary)', borderRadius:'var(--r-lg)', border:`1.5px solid ${isOpen ? 'var(--accent-line)' : 'var(--accent-line)'}`, boxShadow:'var(--shadow-md)', overflow:'hidden', animation:`fadeUp .4s ease ${idx*.05}s both` }}>

                {/* En-tête card */}
                <div onClick={() => setExpanded(isOpen ? null : r.id)} style={{ padding:'16px 18px', display:'flex', alignItems:'center', gap:14, cursor:'pointer' }}>

                  {/* Image service */}
                  <div style={{ width:56, height:56, borderRadius:'var(--r-lg)', overflow:'hidden', background:'var(--accent-soft)', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                    {r.service?.image_url ? <img src={r.service.image_url} alt="" style={{ width:'100%', height:'100%', objectFit:'cover' }} /> : <i className="bi bi-briefcase" style={{ fontSize:'1.5rem', color:'var(--accent)' }} />}
                  </div>

                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ fontWeight:800, color: 'var(--text-dark)', fontSize:'.95rem', marginBottom:3, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                      {r.service?.nom || 'Service'}
                    </div>
                    <div style={{ fontSize:'.78rem', color: 'var(--text-muted)', display:'flex', gap:10, flexWrap:'wrap', marginBottom:5 }}>
                      <span><i className="bi bi-person me-1" />{isPrestataire ? (r.client?.user?.first_name ? `${r.client.user.first_name} ${r.client.user.last_name || ''}`.trim() : r.client?.user?.username) : (r.service?.prestataire?.user?.first_name ? `${r.service.prestataire.user.first_name} ${r.service.prestataire.user.last_name || ''}`.trim() : r.service?.prestataire?.user?.username || '—')}</span>
                      <span><i className="bi bi-clock me-1" />{fmt(r.date_res || r.created_at)}</span>
                    </div>
                    <span style={{ display:'inline-flex', alignItems:'center', gap:5, padding:'3px 10px', borderRadius:50, fontSize:'.72rem', fontWeight:700, background:s.bg, color:s.color, border:`1px solid ${s.border}` }}>
                      <i className={`bi bi-${s.icon}`} style={{ fontSize:'.7rem' }} />{s.label}
                    </span>
                  </div>

                  <div style={{ textAlign:'right', flexShrink:0 }}>
                    <div style={{ fontWeight:900, color:'var(--accent)', fontSize:'1rem', whiteSpace:'nowrap' }}>
                      {r.prix_fixe ? `${Number(r.montant).toLocaleString()} F` : 'À fixer'}
                    </div>
                    <i className={`bi bi-chevron-down`} style={{ color:'var(--ink-3)', fontSize:'.85rem', transition:'transform .2s', transform: isOpen ? 'rotate(180deg)' : 'rotate(0)' }} />
                  </div>
                </div>

                {/* Corps expandé */}
                {isOpen && (
                  <div style={{ padding:'0 18px 18px', borderTop:'1px solid var(--line)', animation:'fadeUp .2s ease' }}>

                    {/* Provider info block — shown to client */}
                    {user?.type_compte === 'client' && r.service?.prestataire && (
                      <div style={{ display:'flex', alignItems:'center', gap:12, background:'var(--accent-soft)', borderRadius:'var(--r-lg)', padding:'12px 14px', margin:'14px 0 10px', border:'1px solid var(--accent-line)' }}>
                        <div style={{ width:42, height:42, borderRadius:'var(--r-md)', background:'var(--inverse)', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, overflow:'hidden', color:'var(--on-inverse)', fontWeight:800 }}>
                          {r.service.prestataire.photo_url
                            ? <img src={r.service.prestataire.photo_url} alt="" style={{ width:'100%', height:'100%', objectFit:'cover' }} />
                            : (r.service.prestataire.user?.first_name?.[0] || r.service.prestataire.user?.username?.[0] || '?')}
                        </div>
                        <div style={{ flex:1, minWidth:0 }}>
                          <div style={{ fontSize:'.7rem', color:'var(--accent)', fontWeight:700, textTransform:'uppercase', letterSpacing:'.05em', marginBottom:2 }}>Votre prestataire</div>
                          <div style={{ fontWeight:800, color: 'var(--text-dark)', fontSize:'.9rem' }}>
                            {`${r.service.prestataire.user?.first_name || ''} ${r.service.prestataire.user?.last_name || ''}`.trim() || r.service.prestataire.user?.username || 'Artisan'}
                          </div>
                          {r.service.prestataire.specialite && <div style={{ fontSize:'.75rem', color: 'var(--text-muted)' }}>{r.service.prestataire.specialite}</div>}
                        </div>
                        {r.service.prestataire.id && (
                          <a href={`#/prestataire/${r.service.prestataire.id}`} style={{ padding:'6px 12px', borderRadius:'var(--r-sm)', background:'var(--accent)', color:'var(--on-accent)', textDecoration:'none', fontSize:'.72rem', fontWeight:700, flexShrink:0, display:'flex', alignItems:'center', gap:4 }}>
                            <i className="bi bi-person-fill" /> Profil
                          </a>
                        )}
                      </div>
                    )}

                    {/* Client info block — shown to provider */}
                    {user?.type_compte === 'prestataire' && r.client && (
                      <div style={{ display:'flex', alignItems:'center', gap:12, background:'var(--success-soft)', borderRadius:'var(--r-lg)', padding:'12px 14px', margin:'14px 0 10px', border:'1px solid rgba(var(--success-rgb), .3)' }}>
                        <div style={{ width:42, height:42, borderRadius:'var(--r-md)', background:'var(--inverse)', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, overflow:'hidden', color:'var(--on-inverse)', fontWeight:800 }}>
                          {r.client.user?.first_name?.[0] || r.client.user?.username?.[0] || '?'}
                        </div>
                        <div style={{ flex:1, minWidth:0 }}>
                          <div style={{ fontSize:'.7rem', color:'var(--success)', fontWeight:700, textTransform:'uppercase', letterSpacing:'.05em', marginBottom:2 }}>Votre client</div>
                          <div style={{ fontWeight:800, color: 'var(--text-dark)', fontSize:'.9rem' }}>
                            {`${r.client.user?.first_name || ''} ${r.client.user?.last_name || ''}`.trim() || r.client.user?.username || 'Client'}
                          </div>
                          {r.client.user?.telephone && <div style={{ fontSize:'.75rem', color: 'var(--text-muted)' }}>{r.client.user.telephone}</div>}
                        </div>
                      </div>
                    )}

                    <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, margin:'10px 0' }}>
                      {[
                        { lbl:'Date réservation', val:fmt(r.date_res || r.created_at) },
                        { lbl:'Date prestation',  val:r.date_debut ? fmt(r.date_debut) : 'Non définie' },
                        { lbl:'Lieu',             val:r.lieu || 'Non précisé' },
                        { lbl:'Mode',             val: r.type_demande === 'urgente' ? 'Urgente' : r.type_demande === 'programmee' ? 'Programmée' : 'Planifiée' },
                        { lbl:'Déplacement',      val: r.client_se_deplace ? 'Client chez le prestataire' : 'Prestataire se déplace' },
                        { lbl:'Notes',            val:r.notes || 'Aucune note' },
                      ].map((d,i) => (
                        <div key={i} style={{ background:'var(--bg-detail-box, var(--accent-soft))', borderRadius:'var(--r-md)', padding:'10px 12px', gridColumn: (i === 5) ? 'span 2' : undefined }}>
                          <div style={{ fontSize:'.68rem', color:'var(--text-muted, var(--ink-3))', textTransform:'uppercase', letterSpacing:'.05em', marginBottom:2 }}>{d.lbl}</div>
                          <div style={{ fontSize:'.85rem', fontWeight:600, color:'var(--text-dark, var(--ink))' }}>{d.val}</div>
                        </div>
                      ))}
                    </div>

                    {/* Media attachments from reservation */}
                    {(r.images?.length > 0 || r.photo || r.audio_url || r.video_url || r.photo_url) && (
                      <div style={{ marginTop: 14, background: 'var(--bg-tertiary)', borderRadius: 'var(--r-lg)', padding: 14, border: '1.5px solid var(--border-light)' }}>
                        <div style={{ fontSize: '.68rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '.05em', fontWeight: 700, marginBottom: 8 }}>
                          Médias & Fichiers de la demande
                        </div>
                        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                          {/* Image principale si présente */}
                          {(r.photo_url || r.photo) && (
                            <div style={{ width: 80, height: 80, borderRadius: 'var(--r-md)', overflow: 'hidden', border: '1px solid var(--line-strong)', cursor: 'pointer' }} onClick={() => window.open(r.photo_url || r.photo, '_blank')}>
                              <img src={r.photo_url || r.photo} alt="Demande" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            </div>
                          )}
                          {/* Galerie d'images */}
                          {r.images?.map((img, idx) => (
                            <div key={idx} style={{ width: 80, height: 80, borderRadius: 'var(--r-md)', overflow: 'hidden', border: '1px solid var(--line-strong)', cursor: 'pointer' }} onClick={() => window.open(img.image_url || img.image, '_blank')}>
                              <img src={img.image_url || img.image} alt={`Demande ${idx}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            </div>
                          ))}
                          {/* Audio */}
                          {(r.audio || r.audio_url) && (
                            <div style={{ width: '100%', marginTop: 6 }}>
                              <div style={{ fontSize: '.75rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: 4 }}>Note vocale explicative</div>
                              <audio controls src={r.audio_url || r.audio} style={{ width: '100%', height: 36, outline: 'none' }} />
                            </div>
                          )}
                          {/* Vidéo */}
                          {(r.video || r.video_url) && (
                            <div style={{ width: '100%', marginTop: 8 }}>
                              <div style={{ fontSize: '.75rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: 4 }}>Vidéo explicative</div>
                              <video controls src={r.video_url || r.video} style={{ width: '100%', maxHeight: 200, borderRadius: 'var(--r-sm)', background: '#000' }} />
                            </div>
                          )}
                        </div>
                      </div>
                    )}


                    {r.statut === 'en_attente_paiement' && !r.prix_fixe && user?.type_compte === 'client' && (
                      <div style={{ background: '#fff9db', border: '1px solid #ffe3d3', borderRadius: 'var(--r-md)', padding: '10px 14px', fontSize: '0.8rem', color: 'var(--warning-ink)', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                        <i className="bi bi-hourglass-split" style={{ color: 'var(--warning)', fontSize: '1rem' }}></i>
                        <span><strong>En attente du prix final :</strong> Le prestataire doit fixer le prix final de la prestation avant que vous ne puissiez effectuer le paiement.</span>
                      </div>
                    )}

                    {r.statut === 'confirmee' && user?.type_compte === 'client' && (
                      <div style={{ background: 'var(--bg-trust-box, var(--success-soft))', border: '1px solid var(--border-trust-box, rgba(var(--success-rgb), .3))', borderRadius: 'var(--r-md)', padding: '10px 14px', fontSize: '0.8rem', color: 'var(--text-trust-box, var(--success-ink))', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                        <i className="bi bi-shield-fill-check" style={{ color: 'var(--success)', fontSize: '1rem' }}></i>
                        <span><strong>Tiers de confiance :</strong> Votre paiement de {Number(r.montant).toLocaleString()} F est bloqué en paiement protégé. Le prestataire ne sera crédité que lorsque vous cliquerez sur le bouton <strong>"Terminé"</strong>.</span>
                      </div>
                    )}

                    {r.statut === 'confirmee' && user?.type_compte === 'prestataire' && (
                      <div style={{ background: 'var(--bg-warn-box, var(--warning-soft))', border: '1px solid var(--border-warn-box, rgba(var(--warning-rgb), .3))', borderRadius: 'var(--r-md)', padding: '10px 14px', fontSize: '0.8rem', color: 'var(--text-warn-box, var(--warning-ink))', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                        <i className="bi bi-lock-fill" style={{ color: 'var(--warning)', fontSize: '1rem' }}></i>
                        <span><strong>Fonds en paiement protégé :</strong> Le paiement de {Number(r.montant).toLocaleString()} F est sécurisé par la plateforme. Il sera ajouté à votre solde dès que le client aura marqué la prestation comme <strong>"Terminée"</strong>.</span>
                      </div>
                    )}

                    {/* Actions */}
                    <div style={{ display:'flex', gap:8, flexWrap:'wrap', marginTop:4 }}>
                      {/* Annuler */}
                      {['en_attente', 'en_attente_paiement', 'confirmee', 'en_cours'].includes(r.statut) && (
                        <button className="mr-btn" onClick={() => setConfirmModal({ id: r.id, action: 'annuler' })}
                          style={{ padding:'9px 16px', borderRadius:'var(--r-md)', border:'none', background:'var(--danger-soft)', color:'var(--danger)', fontWeight:700, fontSize:'.82rem', cursor:'pointer', display:'flex', alignItems:'center', gap:6 }}>
                          <i className="bi bi-x-circle" /> Annuler
                        </button>
                      )}

                      {/* Confirmer la demande */}
                      {r.statut === 'en_attente' && !r.confirmation && user?.type_compte === 'prestataire' && (
                        <button className="mr-btn" onClick={async () => {
                          try {
                            const res = await api.post(`/reservations/${r.id}/confirmer/`);
                            // La confirmation prestataire → toujours 'confirmee'.
                            // Le passage à 'en_attente_paiement' est déclenché par
                            // le client lors du paiement, pas ici.
                            const backendStatut = res.data?.statut || 'confirmee';
                            setReservations(prev => prev.map(x => x.id===r.id ? {...x, confirmation: true, statut: backendStatut} : x));
                            showMessage('Demande acceptée ! Le chat est maintenant disponible.', 'success');
                          } catch(e) { showMessage(e.response?.data?.error || 'Erreur lors de la confirmation.', 'error'); }
                        }}
                          style={{ padding:'9px 16px', borderRadius:'var(--r-md)', border:'none', background:'var(--success-soft)', color:'var(--success-ink)', fontWeight:700, fontSize:'.82rem', cursor:'pointer', display:'flex', alignItems:'center', gap:6 }}>
                          <i className="bi bi-check-circle-fill" /> Confirmer la demande
                        </button>
                      )}

                      {/* Proposer un créneau — uniquement après confirmation */}
                      {r.confirmation && ['en_attente_paiement', 'confirmee', 'en_cours'].includes(r.statut) && user?.type_compte === 'prestataire' && (
                        <button className="mr-btn-action mr-btn-reschedule" onClick={() => { setRescheduleModal(r); setNewDateTimeInput(''); setRescheduleError(''); }}>
                          <i className="bi bi-calendar-event" /> Proposer un créneau
                        </button>
                      )}

                      {/* Chat */}
                      {r.confirmation && r.statut !== 'annulee' && r.statut !== 'refusee' && (
                        <Link to={`/chat/${r.id}`} className="mr-btn-action mr-btn-info">
                          <i className="bi bi-chat-dots-fill" /> Chat
                        </Link>
                      )}

                      {/* Fixer le prix */}
                      {r.confirmation && !r.prix_fixe && user?.type_compte === 'prestataire' && !['terminee', 'annulee', 'refusee'].includes(r.statut) && (
                        <button className="mr-btn-action mr-btn-warn" onClick={() => {
                          setPriceModal(r);
                          setFinalPriceInput(Number(r.montant).toString());
                          setPriceError('');
                        }}>
                          <i className="bi bi-tag-fill" /> Fixer le prix
                        </button>
                      )}

                      {/* Payer maintenant */}
                      {r.statut === 'en_attente_paiement' && r.prix_fixe && user?.type_compte === 'client' && r.moyen_paiement !== 'Cash' && r.moyen_paiement !== 'Espèces' && (
                        <button className="mr-btn-action mr-btn-dark-grad" onClick={() => { setPayModal(r); setPayError(''); setPayPhone(''); }}>
                          <i className="bi bi-credit-card-fill" /> Payer maintenant
                        </button>
                      )}

                      {/* Suivi GPS (Intervenir pour celui qui bouge, Suivre pour celui qui attend) */}
                      {r.confirmation && ['confirmee', 'en_cours', 'en_attente_paiement'].includes(r.statut) && (
                        (() => {
                          const isDeplacant = (r.client_se_deplace && user?.type_compte === 'client') || (!r.client_se_deplace && user?.type_compte === 'prestataire');
                          const isAttendant = (!r.client_se_deplace && user?.type_compte === 'client') || (r.client_se_deplace && user?.type_compte === 'prestataire');
                          
                          if (isDeplacant) {
                            return (
                              <button className="mr-btn-action mr-btn-primary-grad" onClick={() => {
                                if (r.client_se_deplace) {
                                  if (r.prestataire_latitude && r.prestataire_longitude) {
                                    setGpsReservation({
                                      id: r.id,
                                      is_deplacant: true,
                                      client_se_deplace: true,
                                      start_latitude: r.latitude,
                                      start_longitude: r.longitude,
                                      latitude: r.prestataire_latitude,
                                      longitude: r.prestataire_longitude,
                                      nom: `Boutique/Atelier: ${r.service?.prestataire?.nom_atelier || r.service?.prestataire?.user?.username || 'Prestataire'}`,
                                      adresse: r.prestataire_adresse || r.service?.prestataire?.adresse || "Atelier du prestataire",
                                      telephone: r.service?.prestataire?.user?.telephone || ''
                                    });
                                  } else {
                                    showMessage("Le prestataire n'a pas configuré ses coordonnées de boutique.", "error");
                                  }
                                } else {
                                  if (r.latitude && r.longitude) {
                                    setGpsReservation({
                                      id: r.id,
                                      is_deplacant: true,
                                      client_se_deplace: false,
                                      start_latitude: r.prestataire_latitude,
                                      start_longitude: r.prestataire_longitude,
                                      latitude: r.latitude,
                                      longitude: r.longitude,
                                      nom: `Client: ${r.client?.user?.username || 'Client'}`,
                                      adresse: r.lieu || "Lieu d'intervention",
                                      telephone: r.client?.user?.telephone || ''
                                    });
                                  } else {
                                    showMessage("Le client n'a pas enregistré de coordonnées GPS.", "error");
                                  }
                                }
                              }}>
                                <i className="bi bi-compass-fill" /> {user?.type_compte === 'client' ? "S'y rendre" : "Intervenir"}
                              </button>
                            );
                          } else if (isAttendant) {
                            const label = r.client_se_deplace ? "Suivre le client" : "Suivre l'artisan";
                            return (
                              <button className="mr-btn-action mr-btn-purple" onClick={() => {
                                const destLat = r.client_se_deplace ? r.prestataire_latitude : r.latitude;
                                const destLng = r.client_se_deplace ? r.prestataire_longitude : r.longitude;
                                const startLat = r.client_se_deplace ? r.latitude : r.prestataire_latitude;
                                const startLng = r.client_se_deplace ? r.longitude : r.prestataire_longitude;
                                setGpsReservation({
                                  id: r.id,
                                  is_deplacant: false,
                                  client_se_deplace: r.client_se_deplace,
                                  start_latitude: startLat,
                                  start_longitude: startLng,
                                  latitude: destLat,
                                  longitude: destLng,
                                  nom: r.client_se_deplace ? "Votre Atelier" : "Votre Position (Intervention)",
                                  adresse: r.client_se_deplace ? r.prestataire_adresse : r.lieu,
                                  telephone: r.client_se_deplace ? r.client?.user?.telephone : r.service?.prestataire?.user?.telephone
                                });
                              }}>
                                <i className="bi bi-geo-alt-fill" /> {label}
                              </button>
                            );
                          }
                          return null;
                        })()
                      )}

                      {/* Terminé — client si paiement en ligne, prestataire si paiement cash/especes (seulement si le prix est fixé) */}
                      {(r.prix_fixe || parseFloat(r.montant) > 0) && ((user?.type_compte === 'client' && !['cash', 'especes', 'espèces', 'Cash', 'Espèces'].includes(r.moyen_paiement) && ['confirmee', 'en_cours'].includes(r.statut)) ||
                        (user?.type_compte === 'prestataire' && ['cash', 'especes', 'espèces', 'Cash', 'Espèces'].includes(r.moyen_paiement) && ['confirmee', 'en_cours', 'en_attente_paiement'].includes(r.statut))) && (
                        <button className="mr-btn-action mr-btn-success" onClick={() => setConfirmModal({ id: r.id, action: 'terminer' })}>
                          <i className="bi bi-flag-fill" /> Terminé
                        </button>
                      )}

                      {/* Évaluer */}
                      {r.statut === 'terminee' && !r.evaluation_id && user?.type_compte === 'client' && (
                        <Link to={`/evaluer/${r.id}`} className="mr-btn-action mr-btn-warn">
                          <i className="bi bi-star-fill" /> Évaluer
                        </Link>
                      )}

                      {/* Déclarer un litige */}
                      {['confirmee', 'en_cours'].includes(r.statut) && user?.type_compte === 'client' && (
                        <button className="mr-btn-action mr-btn-litige" onClick={() => { setLitigeModal(r); setLitigeMotif(''); setLitigeDesc(''); }}>
                          <i className="bi bi-exclamation-triangle" /> Déclarer un litige
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal paiement */}
      {payModal && (
        <div onClick={e => e.target===e.currentTarget && setPayModal(null)}
          style={{ position:'fixed', inset:0, background:'rgba(var(--shade-rgb),.55)', backdropFilter:'blur(4px)', zIndex:9999, display:'flex', alignItems:'center', justifyContent:'center', padding:16, animation:'fadeUp .2s ease' }}>
          <div className="modal-box" style={{ background:'var(--bg-secondary, var(--surface))', borderRadius:'var(--r-xl)', padding:28, maxWidth:420, width:'100%', boxShadow:'0 20px 60px rgba(0,0,0,.2)', animation:'fadeUp .25s ease' }}>

            {/* Header modal */}
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:20 }}>
              <div style={{ display:'flex', alignItems:'center', gap:12 }}>
                <div style={{ width:44, height:44, borderRadius:'var(--r-md)', background:'var(--primary-light, var(--on-inverse-2))', display:'flex', alignItems:'center', justifyContent:'center' }}>
                  <i className="bi bi-credit-card-fill" style={{ color:'var(--primary-color, var(--accent))', fontSize:'1.2rem' }} />
                </div>
                <div>
                  <h4 style={{ margin:0, fontWeight:800, color:'var(--text-dark, var(--ink))', fontSize:'1rem' }}>Paiement Mobile</h4>
                  <p style={{ margin:0, color:'var(--text-muted, var(--ink-3))', fontSize:'0.78rem' }}>Paiement sécurisé PayGate</p>
                </div>
              </div>
              <button onClick={() => setPayModal(null)} style={{ background:'var(--bg-primary, var(--surface-2))', border:'none', borderRadius:'var(--r-sm)', width:32, height:32, cursor:'pointer', color:'var(--text-muted, var(--ink-3))', display:'flex', alignItems:'center', justifyContent:'center' }}>✕</button>
            </div>

            {/* Résumé */}
            <div style={{ background:'var(--bg-tertiary, var(--accent-soft))', border:'1px solid var(--border-light, var(--accent-line))', borderRadius:'var(--r-md)', padding:'12px 16px', marginBottom:18 }}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                <span style={{ color:'var(--primary-color, var(--accent-strong))', fontSize:'0.85rem' }}>
                  {payModal.service?.nom}
                </span>
                <span style={{ fontWeight:900, color:'var(--text-dark, var(--ink))', fontSize:'1.05rem' }}>
                  {Number(payModal.montant).toLocaleString()} Fcfa
                </span>
              </div>
            </div>

            {/* Méthode */}
            <div style={{ marginBottom:12 }}>
              <label style={{ display:'block', fontWeight:700, fontSize:'0.78rem', color:'var(--text-dark, var(--ink-2))', marginBottom:8, textTransform:'uppercase', letterSpacing:'.04em' }}>Méthode de paiement</label>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
                {[{val:'moov',label:'Flooz'},{val:'flooz',label:'Mix By Yas'}].map(m => (
                  <button key={m.val} onClick={() => setPayMethode(m.val)} style={{ padding:'10px', borderRadius:'var(--r-md)', border:`1.5px solid ${payMethode===m.val ? 'var(--primary-color, var(--accent))' : 'var(--border-light, var(--line))'}`, background: payMethode===m.val ? 'var(--primary-light, var(--on-inverse-2))' : 'var(--bg-primary, var(--surface-2))', color: payMethode===m.val ? 'var(--primary-color, var(--accent))' : 'var(--text-muted, var(--ink-2))', fontWeight: payMethode===m.val ? 700 : 500, fontSize:'0.85rem', cursor:'pointer' }}>
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Numéro */}
            <div style={{ marginBottom:payError ? 8 : 18 }}>
              <label style={{ display:'block', fontWeight:700, fontSize:'0.78rem', color:'var(--text-dark, var(--ink-2))', marginBottom:8, textTransform:'uppercase', letterSpacing:'.04em' }}>Numéro de téléphone</label>
              <div style={{ display:'flex', alignItems:'center', background:'var(--bg-tertiary, var(--surface))', border:'1.5px solid var(--border-light, var(--line))', borderRadius:'var(--r-md)', overflow:'hidden', transition:'border-color .2s' }}
                onFocusCapture={e => e.currentTarget.style.borderColor='var(--primary-color, var(--accent))'}
                onBlurCapture={e => e.currentTarget.style.borderColor='var(--border-light, var(--line))'}>
                <span style={{ padding:'0 12px', color:'var(--text-muted, var(--ink-3))', fontSize:'0.88rem', borderRight:'1px solid var(--border-light, var(--line))', lineHeight:'46px' }}>+228</span>
                <input type="tel" placeholder="90 12 34 56" value={payPhone} onChange={e => setPayPhone(e.target.value)}
                  style={{ flex:1, padding:'12px 12px', border:'none', outline:'none', fontSize:'0.92rem', color:'var(--text-dark, var(--ink))', background:'transparent' }} />
              </div>
            </div>

            {payError && <div style={{ color:'var(--danger)', fontSize:'.8rem', fontWeight:600, marginBottom:14, textAlign:'center' }}>{payError}</div>}

            <div style={{ display:'flex', gap:10 }}>
              <button onClick={handlePay} disabled={paySubmitting}
                style={{ flex:1, padding:'13px', borderRadius:'var(--r-md)', border:'none', background:'var(--inverse)', color:'var(--on-accent)', fontWeight:800, fontSize:'0.9rem', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', gap:8 }}>
                {paySubmitting ? <><span style={{ width:16, height:16, border:'2.5px solid rgba(255,255,255,.3)', borderTopColor:'var(--surface)', borderRadius:'50%', animation:'spinRing .7s linear infinite', display:'inline-block' }} />Traitement…</> : <><i className="bi bi-check-circle-fill" /> Confirmer</>}
              </button>
              <button onClick={() => setPayModal(null)} style={{ padding:'13px 16px', borderRadius:'var(--r-md)', border:'1.5px solid var(--border-light, var(--line))', background:'var(--bg-primary, var(--surface-2))', color:'var(--text-muted, var(--ink-3))', fontWeight:700, fontSize:'0.88rem', cursor:'pointer' }}>
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal fixation de prix */}
      {priceModal && (
        <div onClick={e => e.target===e.currentTarget && setPriceModal(null)}
          style={{ position:'fixed', inset:0, background:'rgba(var(--shade-rgb),.55)', backdropFilter:'blur(4px)', zIndex:9999, display:'flex', alignItems:'center', justifyContent:'center', padding:16, animation:'fadeUp .2s ease' }}>
          <div className="modal-box" style={{ background:'var(--bg-secondary, var(--surface))', borderRadius:'var(--r-xl)', padding:28, maxWidth:420, width:'100%', boxShadow:'0 20px 60px rgba(0,0,0,.2)', animation:'fadeUp .25s ease' }}>

            {/* Header modal */}
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:20 }}>
              <div style={{ display:'flex', alignItems:'center', gap:12 }}>
                <div style={{ width:44, height:44, borderRadius:'var(--r-md)', background:'var(--primary-light, var(--on-inverse-2))', display:'flex', alignItems:'center', justifyContent:'center' }}>
                  <i className="bi bi-tag-fill" style={{ color:'var(--primary-color, var(--accent))', fontSize:'1.2rem' }} />
                </div>
                <div>
                  <h4 style={{ margin:0, fontWeight:800, color:'var(--text-dark, var(--ink))', fontSize:'1rem' }}>Fixer le Prix Final</h4>
                  <p style={{ margin:0, color:'var(--text-muted, var(--ink-3))', fontSize:'0.78rem' }}>Définir le prix du travail à effectuer</p>
                </div>
              </div>
              <button onClick={() => setPriceModal(null)} style={{ background:'var(--bg-primary, var(--surface-2))', border:'none', borderRadius:'var(--r-sm)', width:32, height:32, cursor:'pointer', color:'var(--text-muted, var(--ink-3))', display:'flex', alignItems:'center', justifyContent:'center' }}>✕</button>
            </div>

            {/* Avertissement prix unique */}
            <div style={{ background:'var(--warning-soft)', border:'1px solid rgba(var(--warning-rgb), .3)', borderRadius:'var(--r-md)', padding:'12px 14px', fontSize: '0.82rem', color:'var(--warning-ink)', marginBottom:18, lineHeight:1.5 }}>
              <i className="bi bi-exclamation-triangle-fill me-1" />
              <strong>Attention :</strong> Vous ne pouvez fixer le prix de cette intervention <strong>qu'une seule fois</strong>. Assurez-vous d'avoir bien discuté des détails avec le client dans le chat.
            </div>

            {/* Service concerné */}
            <div style={{ background:'var(--bg-tertiary, var(--surface-2))', border:'1px solid var(--border-light, var(--line))', borderRadius:'var(--r-md)', padding:'12px 16px', marginBottom:18 }}>
              <div style={{ fontSize:'0.75rem', color: 'var(--text-muted)', fontWeight:700, textTransform:'uppercase', marginBottom:2 }}>Service réservé</div>
              <div style={{ fontWeight:800, color:'var(--text-dark, var(--ink))', fontSize:'0.92rem' }}>{priceModal.service?.nom}</div>
            </div>

            {/* Input Prix */}
            <div style={{ marginBottom:priceError ? 8 : 18 }}>
              <label style={{ display:'block', fontWeight:700, fontSize:'0.78rem', color:'var(--text-dark, var(--ink-2))', marginBottom:8, textTransform:'uppercase', letterSpacing:'.04em' }}>Prix final (FCFA)</label>
              <div style={{ display:'flex', alignItems:'center', background:'var(--bg-tertiary, var(--surface))', border:'1.5px solid var(--border-light, var(--line))', borderRadius:'var(--r-md)', overflow:'hidden', transition:'border-color .2s' }}
                onFocusCapture={e => e.currentTarget.style.borderColor='var(--primary-color, var(--accent))'}
                onBlurCapture={e => e.currentTarget.style.borderColor='var(--border-light, var(--line))'}>
                <input type="number" min="1" placeholder="Ex: 15000" value={finalPriceInput} onChange={e => setFinalPriceInput(e.target.value)}
                  style={{ flex:1, padding:'12px 16px', border:'none', outline:'none', fontSize:'0.95rem', fontWeight:'bold', color:'var(--text-dark, var(--ink))', background:'transparent' }} />
                <span style={{ padding:'0 12px', color:'var(--text-muted, var(--ink-3))', fontSize:'0.85rem', fontWeight:700, borderLeft:'1px solid var(--border-light, var(--line))' }}>FCFA</span>
              </div>
            </div>

            {priceError && <div style={{ color:'var(--danger)', fontSize:'.8rem', fontWeight:600, marginBottom:14, textAlign:'center' }}>{priceError}</div>}

            <div style={{ display:'flex', gap:10 }}>
              <button onClick={handleFixerPrix} disabled={priceSubmitting || !finalPriceInput}
                style={{ flex:1, padding:'13px', borderRadius:'var(--r-md)', border:'none', background:'var(--inverse)', color:'var(--on-accent)', fontWeight:800, fontSize:'0.9rem', cursor:(priceSubmitting || !finalPriceInput) ? 'not-allowed' : 'pointer', display:'flex', alignItems:'center', justifyContent:'center', gap:8 }}>
                {priceSubmitting ? <><span style={{ width:16, height:16, border:'2.5px solid rgba(255,255,255,.3)', borderTopColor:'var(--surface)', borderRadius:'50%', animation:'spinRing .7s linear infinite', display:'inline-block' }} />Envoi…</> : <><i className="bi bi-check-circle-fill" /> Envoyer le prix final</>}
              </button>
              <button onClick={() => setPriceModal(null)} style={{ padding:'13px 16px', borderRadius:'var(--r-md)', border:'1.5px solid var(--border-light, var(--line))', background:'var(--bg-primary, var(--surface-2))', color:'var(--text-muted, var(--ink-3))', fontWeight:700, fontSize:'0.88rem', cursor:'pointer' }}>
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal proposition de créneau */}
      {rescheduleModal && (
        <div onClick={e => e.target===e.currentTarget && setRescheduleModal(null)}
          style={{ position:'fixed', inset:0, background:'rgba(var(--shade-rgb),.55)', backdropFilter:'blur(4px)', zIndex:9999, display:'flex', alignItems:'center', justifyContent:'center', padding:16, animation:'fadeUp .2s ease' }}>
          <div className="modal-box" style={{ background:'var(--bg-secondary, var(--surface))', borderRadius:'var(--r-xl)', padding:28, maxWidth:420, width:'100%', boxShadow:'0 20px 60px rgba(0,0,0,.2)', animation:'fadeUp .25s ease' }}>

            {/* Header modal */}
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:20 }}>
              <div style={{ display:'flex', alignItems:'center', gap:12 }}>
                <div style={{ width:44, height:44, borderRadius:'var(--r-md)', background:'var(--primary-light, var(--accent-2))', display:'flex', alignItems:'center', justifyContent:'center' }}>
                  <i className="bi bi-calendar-event" style={{ color:'var(--accent-2)', fontSize:'1.2rem' }} />
                </div>
                <div>
                  <h4 style={{ margin:0, fontWeight:800, color:'var(--text-dark, var(--ink))', fontSize:'1rem' }}>Proposer un Créneau</h4>
                  <p style={{ margin:0, color:'var(--text-muted, var(--ink-3))', fontSize:'0.78rem' }}>Replanifier la date et l'heure d'intervention</p>
                </div>
              </div>
              <button onClick={() => setRescheduleModal(null)} style={{ background:'var(--bg-primary, var(--surface-2))', border:'none', borderRadius:'var(--r-sm)', width:32, height:32, cursor:'pointer', color:'var(--text-muted, var(--ink-3))', display:'flex', alignItems:'center', justifyContent:'center' }}>✕</button>
            </div>

            {/* Service concerné */}
            <div style={{ background:'var(--bg-tertiary, var(--surface-2))', border:'1px solid var(--border-light, var(--line))', borderRadius:'var(--r-md)', padding:'12px 16px', marginBottom:18 }}>
              <div style={{ fontSize:'0.75rem', color: 'var(--text-muted)', fontWeight:700, textTransform:'uppercase', marginBottom:2 }}>Service réservé</div>
              <div style={{ fontWeight:800, color:'var(--text-dark, var(--ink))', fontSize:'0.92rem' }}>{rescheduleModal.service?.nom}</div>
            </div>

            {/* Input Date/Heure */}
            <div style={{ marginBottom:rescheduleError ? 8 : 18 }}>
              <label style={{ display:'block', fontWeight:700, fontSize:'0.78rem', color:'var(--text-dark, var(--ink-2))', marginBottom:8, textTransform:'uppercase', letterSpacing:'.04em' }}>Nouveau rendez-vous</label>
              <div style={{ display:'flex', alignItems:'center', background:'var(--bg-tertiary, var(--surface))', border:'1.5px solid var(--border-light, var(--line))', borderRadius:'var(--r-md)', overflow:'hidden', transition:'border-color .2s' }}
                onFocusCapture={e => e.currentTarget.style.borderColor='var(--accent-2)'}
                onBlurCapture={e => e.currentTarget.style.borderColor='var(--border-light, var(--line))'}>
                <input type="datetime-local" value={newDateTimeInput} onChange={e => setNewDateTimeInput(e.target.value)}
                  style={{ flex:1, padding:'12px 16px', border:'none', outline:'none', fontSize:'0.95rem', color:'var(--text-dark, var(--ink))', background:'transparent' }} />
              </div>
            </div>

            {rescheduleError && <div style={{ color:'var(--danger)', fontSize:'.8rem', fontWeight:600, marginBottom:14, textAlign:'center' }}>{rescheduleError}</div>}

            <div style={{ display:'flex', gap:10 }}>
              <button onClick={handleProposerCreneau} disabled={rescheduleSubmitting || !newDateTimeInput}
                style={{ flex:1, padding:'13px', borderRadius:'var(--r-md)', border:'none', background:'var(--accent-2)', color:'var(--on-accent)', fontWeight:800, fontSize:'0.9rem', cursor:(rescheduleSubmitting || !newDateTimeInput) ? 'not-allowed' : 'pointer', display:'flex', alignItems:'center', justifyContent:'center', gap:8 }}>
                {rescheduleSubmitting ? <><span style={{ width:16, height:16, border:'2.5px solid rgba(255,255,255,.3)', borderTopColor:'var(--surface)', borderRadius:'50%', animation:'spinRing .7s linear infinite', display:'inline-block' }} />Envoi…</> : <><i className="bi bi-check-circle-fill" /> Envoyer la proposition</>}
              </button>
              <button onClick={() => setRescheduleModal(null)} style={{ padding:'13px 16px', borderRadius:'var(--r-md)', border:'1.5px solid var(--border-light, var(--line))', background:'var(--bg-primary, var(--surface-2))', color:'var(--text-muted, var(--ink-3))', fontWeight:700, fontSize:'0.88rem', cursor:'pointer' }}>
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal confirmation d'annulation ou de terminaison */}
      {confirmModal && (
        <div onClick={e => e.target===e.currentTarget && setConfirmModal(null)}
          style={{ position:'fixed', inset:0, background:'rgba(var(--shade-rgb),.55)', backdropFilter:'blur(4px)', zIndex:9999, display:'flex', alignItems:'center', justifyContent:'center', padding:16, animation:'fadeUp .2s ease' }}>
          <div className="modal-box" style={{ background:'var(--bg-secondary, var(--surface))', borderRadius:'var(--r-xl)', padding:28, maxWidth:400, width:'100%', boxShadow:'0 20px 60px rgba(0,0,0,.2)', animation:'fadeUp .25s ease' }}>
            
            {/* Header */}
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:20 }}>
              <div style={{ display:'flex', alignItems:'center', gap:12 }}>
                <div style={{ width:44, height:44, borderRadius:'var(--r-md)', background: confirmModal.action === 'annuler' ? 'var(--danger-soft)' : 'var(--success-soft)', display:'flex', alignItems:'center', justifyContent:'center' }}>
                  <i className={`bi bi-${confirmModal.action === 'annuler' ? 'x-circle-fill' : 'flag-fill'}`} style={{ color: confirmModal.action === 'annuler' ? 'var(--danger)' : 'var(--success-ink)', fontSize:'1.2rem' }} />
                </div>
                <div>
                  <h4 style={{ margin:0, fontWeight:800, color:'var(--text-dark, var(--ink))', fontSize:'1rem' }}>
                    {confirmModal.action === 'annuler' ? 'Annuler la réservation' : 'Marquer comme terminé'}
                  </h4>
                  <p style={{ margin:0, color:'var(--text-muted, var(--ink-3))', fontSize:'0.78rem' }}>
                    {confirmModal.action === 'annuler' ? 'Confirmation de l\'annulation' : 'Fin de la prestation'}
                  </p>
                </div>
              </div>
              <button onClick={() => setConfirmModal(null)} style={{ background:'var(--bg-primary, var(--surface-2))', border:'none', borderRadius:'var(--r-sm)', width:32, height:32, cursor:'pointer', color:'var(--text-muted, var(--ink-3))', display:'flex', alignItems:'center', justifyContent:'center' }}>✕</button>
            </div>

            {/* Message */}
            <p style={{ color:'var(--text-dark, var(--ink-2))', fontSize:'0.9rem', lineHeight:1.5, marginBottom:24 }}>
              {confirmModal.action === 'annuler' 
                ? 'Êtes-vous sûr de vouloir annuler cette réservation ? Cette action est irréversible.' 
                : 'Êtes-vous sûr de vouloir marquer cette prestation comme terminée ? Cette action débloquera les fonds pour le prestataire et est définitive.'
              }
            </p>

            <div style={{ display:'flex', gap:10 }}>
              <button onClick={submitConfirmAction} disabled={confirmSubmitting}
                style={{ flex:1, padding:'13px', borderRadius:'var(--r-md)', border:'none', background: confirmModal.action === 'annuler' ? 'var(--danger)' : 'var(--success)', color:'var(--on-accent)', fontWeight:800, fontSize:'0.9rem', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', gap:8 }}>
                {confirmSubmitting ? 'Traitement…' : 'Confirmer'}
              </button>
              <button onClick={() => setConfirmModal(null)} style={{ padding:'13px 16px', borderRadius:'var(--r-md)', border:'1.5px solid var(--border-light, var(--line))', background:'var(--bg-primary, var(--surface-2))', color:'var(--text-muted, var(--ink-3))', fontWeight:700, fontSize:'0.88rem', cursor:'pointer' }}>
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GPS Interne */}
      {gpsReservation && (
        <LeafletGPSInterne 
          atelier={gpsReservation} 
          onClose={() => setGpsReservation(null)} 
        />
      )}

      {/* ─── Modal Déclaration Litige ─── */}
      {litigeModal && (
        <div onClick={e => e.target === e.currentTarget && setLitigeModal(null)}
          style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.55)', zIndex:10001, display:'flex', alignItems:'center', justifyContent:'center', padding:16 }}>
          <div style={{ background:'var(--bg-primary,var(--surface))', borderRadius:'var(--r-lg)', padding:28, width:'100%', maxWidth:480, boxShadow:'0 20px 60px rgba(0,0,0,.3)', border:'2px solid rgba(var(--warning-rgb), .3)' }}>
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:20 }}>
              <h3 style={{ margin:0, fontWeight:800, fontSize:'1.05rem', display:'flex', alignItems:'center', gap:10 }}>
                <span style={{ width:36, height:36, borderRadius:'var(--r-md)', background:'var(--warning-soft)', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                  <i className="bi bi-exclamation-triangle-fill" style={{ color:'var(--warning)', fontSize:'1.1rem' }} />
                </span>
                Déclarer un litige
              </h3>
              <button onClick={() => setLitigeModal(null)} style={{ background:'none', border:'none', fontSize:'1.2rem', cursor:'pointer', color: 'var(--text-muted)' }}>✕</button>
            </div>
            <div style={{ background:'#fef9f0', border:'1px solid rgba(var(--warning-rgb), .3)', borderRadius:'var(--r-md)', padding:12, marginBottom:20, fontSize:'0.82rem', color:'var(--warning-ink)', lineHeight:1.5 }}>
              <i className="bi bi-info-circle-fill me-2"></i>
              En cas de litige, les fonds sont bloqués jusqu'à résolution par l'administrateur. Soyez précis dans votre description pour accélérer le traitement.
            </div>
            <div style={{ marginBottom:14 }}>
              <label style={{ fontWeight:700, fontSize:'0.82rem', display:'block', marginBottom:6 }}>Motif du litige *</label>
              <select value={litigeMotif} onChange={e => setLitigeMotif(e.target.value)}
                style={{ width:'100%', padding:'10px 12px', borderRadius:'var(--r-md)', border:'1.5px solid var(--border-light)', background:'var(--bg-primary,var(--surface))', color:'var(--text-dark,var(--ink))', fontSize:'0.85rem', outline:'none' }}>
                <option value="">-- Sélectionner le motif --</option>
                <option value="artisan_absent">L'artisan ne s'est pas présenté</option>
                <option value="travail_defectueux">Travail de mauvaise qualité</option>
                <option value="montant_excessif">Montant excessif non convenu</option>
                <option value="service_incomplet">Service incomplet / non terminé</option>
                <option value="autre">Autre (préciser ci-dessous)</option>
              </select>
            </div>
            <div style={{ marginBottom:20 }}>
              <label style={{ fontWeight:700, fontSize:'0.82rem', display:'block', marginBottom:6 }}>Description détaillée</label>
              <textarea value={litigeDesc} onChange={e => setLitigeDesc(e.target.value)}
                placeholder="Décrivez précisément le problème rencontré..."
                rows={4}
                style={{ width:'100%', padding:'10px 12px', borderRadius:'var(--r-md)', border:'1.5px solid var(--border-light)', background:'var(--bg-primary,var(--surface))', color:'var(--text-dark,var(--ink))', fontSize:'0.85rem', outline:'none', resize:'vertical', boxSizing:'border-box' }} />
            </div>
            <div style={{ display:'flex', gap:10 }}>
              <button onClick={() => setLitigeModal(null)}
                style={{ flex:1, padding:'13px', borderRadius:'var(--r-md)', border:'1.5px solid var(--border-light)', background: 'var(--bg-tertiary)', color: 'var(--text-muted)', fontWeight:700, fontSize:'0.88rem', cursor:'pointer' }}>
                Annuler
              </button>
              <button onClick={handleDeclarerLitige} disabled={litigeSubmitting || !litigeMotif}
                style={{ flex:1, padding:'13px', borderRadius:'var(--r-md)', border:'none', background: litigeSubmitting || !litigeMotif ? 'var(--surface-3)' : 'var(--warning)', color:'var(--on-accent)', fontWeight:800, fontSize:'0.88rem', cursor: litigeSubmitting || !litigeMotif ? 'not-allowed' : 'pointer', display:'flex', alignItems:'center', justifyContent:'center', gap:8 }}>
                {litigeSubmitting ? <><span className="spinner-border spinner-border-sm"></span> Envoi...</> : <><i className="bi bi-send-fill"></i> Soumettre</>}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}