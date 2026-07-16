import React, { useState } from 'react';
import api from '../../../api/axios';
import { fmt } from '../prestatairedashboard.constants';

export default function PrestataireWithdrawModal({
  stats,
  setStats,
  showRetrait,
  setShowRetrait,
  showRetraitHistory,
  setShowRetraitHistory,
  retraitHistory,
  setRetraitHistory,
  showToast
}) {
  const [retraitAmount, setRetraitAmount] = useState('');
  const [retraitMethode, setRetraitMethode] = useState('flooz');
  const [retraitNumero, setRetraitNumero] = useState('');
  const [retraitLoading, setRetraitLoading] = useState(false);

  const handleRetraitSubmit = async (e) => {
    e.preventDefault();
    if (!retraitAmount || Number(retraitAmount) <= 0) return showToast('Montant invalide.');
    if (Number(retraitAmount) > (stats?.solde || 0)) return showToast('Solde insuffisant.');

    setRetraitLoading(true);
    try {
      await api.post('/retraits/', {
        montant: retraitAmount,
        methode: retraitMethode,
        numero_paiement: retraitNumero
      });
      showToast('Demande de retrait envoyée !');
      setShowRetrait(false);
      setRetraitAmount('');
      setRetraitNumero('');
      
      // Refresh stats and history
      const s = await api.get('/prestataires/stats/');
      setStats(s.data);
      const rt = await api.get('/retraits/');
      setRetraitHistory(rt.data || []);
    } catch (err) {
      showToast(err.response?.data?.detail || 'Erreur lors du retrait.');
    } finally {
      setRetraitLoading(false);
    }
  };

  return (
    <>
      {/* Modal Retrait Form */}
      {showRetrait && (
        <div style={{ position:'fixed', top:0, left:0, right:0, bottom:0, background:'rgba(0,0,0,0.5)', zIndex:1000, display:'flex', alignItems:'center', justifyContent:'center', padding:20 }} onClick={() => setShowRetrait(false)}>
          <div className="modal-box" onClick={e => e.stopPropagation()} style={{ background:'var(--bg-secondary, #fff)', borderRadius:20, padding:24, maxWidth:400, width:'100%', boxShadow:'0 20px 40px rgba(0,0,0,0.2)', border: '1px solid var(--border-light, transparent)' }}>
            <h2 style={{ fontSize:'1.2rem', fontWeight:800, color:'var(--text-dark)', marginBottom:6 }}>Demander un retrait</h2>
            <p style={{ fontSize:'.85rem', color:'var(--text-muted)', marginBottom:20 }}>Votre solde actuel est de <strong style={{ color: 'var(--text-dark)' }}>{(stats?.solde || 0).toLocaleString()} F</strong></p>
            
            <form onSubmit={handleRetraitSubmit}>
              <div style={{ marginBottom:14 }}>
                <label style={{ display:'block', fontSize:'.8rem', fontWeight:600, color:'var(--text-muted)', marginBottom:4 }}>Montant (FCFA) *</label>
                <input type="number" required value={retraitAmount} onChange={e => setRetraitAmount(e.target.value)} 
                       style={{ width:'100%', padding:12, borderRadius:10, border:'1.5px solid var(--border-light, var(--primary-light))', outline:'none', background: 'var(--bg-tertiary, #fff)', color: 'var(--text-dark)', boxSizing: 'border-box' }} placeholder="Ex: 5000" />
              </div>
              
              <div style={{ marginBottom:14 }}>
                <label style={{ display:'block', fontSize:'.8rem', fontWeight:600, color:'var(--text-muted)', marginBottom:4 }}>Méthode de paiement</label>
                <select value={retraitMethode} onChange={e => setRetraitMethode(e.target.value)}
                        style={{ width:'100%', padding:12, borderRadius:10, border:'1.5px solid var(--border-light, var(--primary-light))', outline:'none', background: 'var(--bg-tertiary, #fff)', color: 'var(--text-dark)' }}>
                  <option value="flooz">Flooz</option>
                  <option value="tmoney">T-Money / Mix</option>
                </select>
              </div>

              <div style={{ marginBottom:20 }}>
                <label style={{ display:'block', fontSize:'.8rem', fontWeight:600, color:'var(--text-muted)', marginBottom:4 }}>Numéro de paiement *</label>
                <input type="text" required value={retraitNumero} onChange={e => setRetraitNumero(e.target.value)} 
                       style={{ width:'100%', padding:12, borderRadius:10, border:'1.5px solid var(--border-light, var(--primary-light))', outline:'none', background: 'var(--bg-tertiary, #fff)', color: 'var(--text-dark)', boxSizing: 'border-box' }} placeholder="Ex: 97430290" />
              </div>

              <div style={{ display:'flex', gap:10 }}>
                <button type="button" onClick={() => setShowRetrait(false)} style={{ flex:1, padding:12, borderRadius:10, border:'none', background:'var(--bg-primary)', color:'var(--text-muted)', fontWeight:700, cursor: 'pointer' }}>Annuler</button>
                <button type="submit" disabled={retraitLoading} style={{ flex:1, padding:12, borderRadius:10, border:'none', background:'var(--primary-color)', color:'white', fontWeight:700, cursor: 'pointer' }}>
                  {retraitLoading ? 'Envoi...' : 'Confirmer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Historique des retraits */}
      {showRetraitHistory && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.55)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }} onClick={() => setShowRetraitHistory(false)}>
          <div style={{ background: 'var(--bg-secondary, #fff)', borderRadius: 20, padding: 0, maxWidth: 760, width: '100%', maxHeight: '85vh', display: 'flex', flexDirection: 'column', boxShadow: '0 20px 40px rgba(0,0,0,0.2)', border: '1px solid var(--border-light, transparent)' }} onClick={e => e.stopPropagation()}>
            <div style={{ padding: '18px 24px', borderBottom: '1px solid var(--border-light)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-dark)', display: 'flex', alignItems: 'center', gap: 8 }}>
                <i className="bi bi-cash-stack" style={{ color: '#22c55e' }} /> Historique des retraits
              </h2>
              <button onClick={() => setShowRetraitHistory(false)} style={{ background: 'none', border: 'none', fontSize: '1.4rem', cursor: 'pointer', color: 'var(--text-muted)', lineHeight: 1 }}>×</button>
            </div>
            <div style={{ overflowY: 'auto', padding: '16px 24px 24px' }}>
              {retraitHistory.length === 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '40px 16px', gap: 10 }}>
                  <i className="bi bi-wallet" style={{ fontSize: '2.5rem', color: '#cbd5e1' }} />
                  <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem', fontWeight: 600 }}>Aucun retrait effectué pour le moment.</p>
                </div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table className="pd-res-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Montant</th>
                        <th>Méthode</th>
                        <th>Numéro</th>
                        <th>Statut</th>
                        <th>Notes Admin</th>
                      </tr>
                    </thead>
                    <tbody>
                      {retraitHistory.map(r => {
                        let badgeBg = '#fef3c7';
                        let badgeColor = '#d97706';
                        let badgeIcon = 'clock-fill';
                        let label = 'En attente';
                        if (r.statut === 'validee') {
                          badgeBg = '#d1fae5';
                          badgeColor = '#065f46';
                          badgeIcon = 'check-circle-fill';
                          label = 'Validée';
                        } else if (r.statut === 'rejetee') {
                          badgeBg = '#fee2e2';
                          badgeColor = '#991b1b';
                          badgeIcon = 'x-circle-fill';
                          label = 'Rejetée';
                        }
                        return (
                          <tr key={r.id}>
                            <td style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{fmt(r.date_demande)}</td>
                            <td className="pd-res-amount" style={{ fontWeight: 700, color: 'var(--text-dark)' }}>{Number(r.montant || 0).toLocaleString()} F</td>
                            <td style={{ textTransform: 'uppercase', fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted, #475569)' }}>{r.methode}</td>
                            <td style={{ fontStyle: 'italic', color: 'var(--text-muted)' }}>{r.numero_paiement}</td>
                            <td>
                              <span className="pd-status-badge" style={{ background: badgeBg, color: badgeColor }}>
                                <i className={`bi bi-${badgeIcon}`} /> {label}
                              </span>
                            </td>
                            <td style={{ color: 'var(--text-muted)', fontSize: '0.8rem', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.notes_admin}>{r.notes_admin || '—'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
