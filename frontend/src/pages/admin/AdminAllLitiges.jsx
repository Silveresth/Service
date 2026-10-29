import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import api from "../../api/axios";
import { useNotification } from "../../context/NotificationContext";

export default function AdminAllLitiges() {
  const { showMessage } = useNotification();
  const [litiges, setLitiges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [arbitrageModal, setArbitrageModal] = useState(null);
  const [decision, setDecision] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [detailModal, setDetailModal] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [loadingChat, setLoadingChat] = useState(false);

  useEffect(() => {
    loadLitiges();
  }, []);

  const loadLitiges = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get("/admin/all_litiges/");
      setLitiges(res.data || []);
    } catch (err) {
      setError(err.response?.data?.detail || "Erreur lors du chargement des litiges");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const activeRes = detailModal || arbitrageModal;
    if (activeRes) {
      setLoadingChat(true);
      setChatMessages([]);
      api.get(`/reservations/${activeRes.id}/messages/`)
        .then(res => {
          setChatMessages(res.data || []);
          setLoadingChat(false);
        })
        .catch(err => {
          console.error(err);
          setLoadingChat(false);
        });
    } else {
      setChatMessages([]);
    }
  }, [detailModal, arbitrageModal]);

  const renderChatTranscript = (resId) => {
    return (
      <div style={{ marginTop: 20, background: 'var(--bg-secondary)', borderRadius: 'var(--r-md)', border: "1px solid var(--border-light)", overflow: "hidden", textAlign: "left" }}>
        <div style={{ padding: "12px 16px", background: 'var(--bg-tertiary)', borderBottom: "1px solid var(--line)", fontWeight: 700, color: 'var(--text-dark)', display: "flex", alignItems: "center", gap: 8 }}>
          <i className="bi bi-chat-left-text-fill" style={{ color: "var(--accent)" }}></i>
          Discussion entre le client et l'artisan
        </div>
        <div style={{ padding: 16, maxHeight: "230px", overflowY: "auto", display: "flex", flexDirection: "column", gap: 10, background: 'var(--bg-tertiary)' }}>
          {loadingChat ? (
            <div style={{ textAlign: "center", color: 'var(--text-muted)', fontSize: "0.85rem", padding: "10px 0" }}>
              <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" style={{ width: "1rem", height: "1rem", border: "2px solid currentColor", borderRightColor: "transparent", borderRadius: "50%", display: "inline-block", animation: "spin 0.75s linear infinite" }}></span>
              Chargement des messages...
            </div>
          ) : chatMessages.length === 0 ? (
            <div style={{ textAlign: "center", color: 'var(--text-muted)', fontStyle: "italic", fontSize: "0.85rem", padding: "10px 0" }}>
              Aucun message échangé dans le chat.
            </div>
          ) : (
            chatMessages.map((m, idx) => {
              const senderName = typeof m.sender === 'object' ? (m.sender.first_name ? `${m.sender.first_name} ${m.sender.last_name}`.trim() : m.sender.username) : m.sender;
              const isClient = m.sender?.type_compte === 'client';
              
              return (
                <div key={idx} style={{ display: "flex", flexDirection: "column", alignItems: isClient ? "flex-start" : "flex-end" }}>
                  <div style={{ fontSize: "0.7rem", color: 'var(--text-muted)', marginBottom: 2, fontWeight: 600 }}>
                    {senderName} ({isClient ? "Client" : "Prestataire"}) • {new Date(m.timestamp || m.date_envoi).toLocaleTimeString("fr-FR", { hour: '2-digit', minute: '2-digit' })}
                  </div>
                  <div style={{ 
                    background: isClient ? "var(--accent-soft)" : "var(--success-soft)", 
                    color: isClient ? "var(--accent-strong)" : "var(--success-ink)", 
                    borderRadius: 'var(--r-md)', 
                    padding: "8px 12px", 
                    fontSize: "0.85rem", 
                    maxWidth: "80%", 
                    boxShadow: "0 2px 4px rgba(0,0,0,0.02)",
                    whiteSpace: "pre-line"
                  }}>
                    {m.message || m.contenu}
                    {m.image_url && (
                      <div style={{ marginTop: 8 }}>
                        <a href={m.image_url} target="_blank" rel="noreferrer">
                          <img src={m.image_url} alt="Pièce jointe" style={{ maxWidth: "100%", maxHeight: "150px", borderRadius: 'var(--r-sm)' }} />
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  };

  const handleResoudre = async (type) => {
    if (!decision.trim()) {
      showMessage("Veuillez rédiger une décision d'arbitrage avant de valider.", 'warning');
      return;
    }
    setSubmitting(true);
    const endpoint =
      type === "rembourser"
        ? `/admin/${arbitrageModal.id}/resoudre-litige-rembourser/`
        : `/admin/${arbitrageModal.id}/resoudre-litige-liberer/`;
    try {
      await api.post(endpoint, { decision });
      showMessage(
        type === "rembourser"
          ? "Litige résolu : le client sera remboursé."
          : "Litige résolu : les fonds sont libérés au prestataire.",
        "success"
      );
      setArbitrageModal(null);
      setDecision("");
      loadLitiges();
    } catch (err) {
      showMessage(err.response?.data?.error || "Erreur lors de la résolution du litige.", 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleString("fr-FR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getAuteurBadge = (auteur) => {
    if (auteur === "client")
      return (
        <span style={{ background: "#3b82f620", color: "var(--accent)", border: "1px solid #3b82f640", borderRadius: 'var(--r-xl)', padding: "2px 10px", fontSize: "0.78rem", fontWeight: 600 }}>
          Client
        </span>
      );
    if (auteur === "prestataire")
      return (
        <span style={{ background: "#f59e0b20", color: "var(--warning)", border: "1px solid #f59e0b40", borderRadius: 'var(--r-xl)', padding: "2px 10px", fontSize: "0.78rem", fontWeight: 600 }}>
          Artisan
        </span>
      );
    return <span style={{ background: "#6b72801a", color: "var(--ink-3)", borderRadius: 'var(--r-xl)', padding: "2px 10px", fontSize: "0.78rem" }}>—</span>;
  };

  if (loading) {
    return (
      <div className="admin-page">
        <div className="admin-container">
          <div className="admin-loading">
            <div className="admin-loading-spinner"></div>
            <p className="admin-loading-text">Chargement des litiges...</p>
          </div>
        </div>
      </div>
    );
  }

  const totalEscrow = litiges.reduce((s, l) => s + parseFloat(l.montant || 0), 0);

  return (
    <div className="admin-page">
      <div className="admin-container">

        {/* Header */}
        <div className="admin-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16 }}>
          <div>
            <h1>
              <i className="bi bi-shield-exclamation" style={{ color: "var(--danger)", marginRight: 10 }}></i>
              Gestion des Litiges &amp; Arbitrage
            </h1>
            <p>Arbitrez les conflits entre clients et artisans. Liberez les fonds ou initiez un remboursement.</p>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={loadLitiges} className="btn-outline-primary-custom btn-sm-custom" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <i className="bi bi-arrow-clockwise" /> Actualiser
            </button>
            <Link to="/admin-dashboard" className="btn-outline-primary-custom btn-sm-custom" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <i className="bi bi-arrow-left" /> Dashboard
            </Link>
          </div>
        </div>

        {error && (
          <div className="admin-alert admin-alert-danger">
            <i className="bi bi-exclamation-triangle"></i>
            <span>{error}</span>
            <button onClick={loadLitiges} className="btn-outline-danger-custom btn-sm-custom ms-auto">Reessayer</button>
          </div>
        )}

        {/* Stats cards */}
        <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginBottom: 20 }}>
          <div style={{ background: "var(--danger)", color: "var(--on-inverse)", borderRadius: 'var(--r-lg)', padding: "16px 24px", display: "flex", alignItems: "center", gap: 16, minWidth: 200, boxShadow: "0 4px 16px #ef444440" }}>
            <i className="bi bi-exclamation-triangle-fill" style={{ fontSize: 28 }}></i>
            <div>
              <div style={{ fontSize: "1.8rem", fontWeight: 800 }}>{litiges.length}</div>
              <div style={{ fontSize: "0.82rem", opacity: 0.8 }}>Litige(s) en attente</div>
            </div>
          </div>
          <div style={{ background: "var(--warning)", color: "var(--on-inverse)", borderRadius: 'var(--r-lg)', padding: "16px 24px", display: "flex", alignItems: "center", gap: 16, minWidth: 220, boxShadow: "0 4px 16px #f59e0b40" }}>
            <i className="bi bi-cash-coin" style={{ fontSize: 28 }}></i>
            <div>
              <div style={{ fontSize: "1.8rem", fontWeight: 800 }}>{totalEscrow.toLocaleString("fr-FR")} F</div>
              <div style={{ fontSize: "0.82rem", opacity: 0.8 }}>Montant total en escrow</div>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="admin-card">
          <div className="admin-card-header">
            <h2 className="admin-card-title">
              <i className="bi bi-list-ul"></i> Liste des Litiges ({litiges.length})
            </h2>
          </div>
          <div className="admin-card-body">
            {litiges.length === 0 ? (
              <div className="admin-empty">
                <div className="admin-empty-icon" style={{ background: "var(--danger-soft)", color: "var(--danger)" }}>
                  <i className="bi bi-shield-check"></i>
                </div>
                <p className="admin-empty-title">Aucun litige actif</p>
                <p className="admin-empty-text">Tous les litiges ont ete resolus. Felicitations !</p>
              </div>
            ) : (
              <div className="admin-table-wrapper">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>#Res.</th>
                      <th>Service</th>
                      <th>Client</th>
                      <th>Artisan</th>
                      <th>Declare par</th>
                      <th>Motif</th>
                      <th>Montant (Escrow)</th>
                      <th>Date litige</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {litiges.map((l) => (
                      <tr key={l.id}>
                        <td><strong>{l.reference}</strong></td>
                        <td><strong>{l.service_nom || "—"}</strong></td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{l.client_nom}</div>
                          <div style={{ fontSize: "0.78rem", color: 'var(--text-muted)' }}>
                            <i className="bi bi-phone"></i> {l.client_telephone || "—"}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{l.prestataire_nom}</div>
                          <div style={{ fontSize: "0.78rem", color: 'var(--text-muted)' }}>
                            <i className="bi bi-phone"></i> {l.prestataire_telephone || "—"}
                          </div>
                        </td>
                        <td>{getAuteurBadge(l.litige_auteur)}</td>
                        <td>
                          <div style={{ maxWidth: 180, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {l.litige_motif || "—"}
                          </div>
                        </td>
                        <td>
                          <strong style={{ color: "var(--danger)", fontSize: "1rem" }}>
                            {parseFloat(l.montant).toLocaleString("fr-FR")} F
                          </strong>
                          <div style={{ fontSize: "0.75rem", color: 'var(--text-muted)' }}>
                            {l.fonds_liberes ? (
                              <span style={{ color: "var(--success)" }}><i className="bi bi-unlock-fill"></i> Liberes</span>
                            ) : (
                              <span style={{ color: "var(--warning)" }}><i className="bi bi-lock-fill"></i> Bloques</span>
                            )}
                          </div>
                        </td>
                        <td style={{ fontSize: "0.82rem" }}>{formatDate(l.date_litige)}</td>
                        <td>
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            <button
                              className="btn-outline-primary-custom btn-sm-custom"
                              onClick={() => setDetailModal(l)}
                              title="Voir les details"
                            >
                              <i className="bi bi-eye"></i>
                            </button>
                            <button
                              className="btn-primary-custom btn-sm-custom"
                              style={{ background: "var(--warning)", color: "var(--on-accent)", border: "none", display: "flex", alignItems: "center", gap: 6 }}
                              onClick={() => { setArbitrageModal(l); setDecision(""); }}
                              title="Arbitrer"
                            >
                              <i className="bi bi-hammer"></i> Arbitrer
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal Detail */}
      {detailModal && (
        <div className="modal-overlay" onClick={() => setDetailModal(null)} style={{ background: "rgba(var(--shade-rgb),0.6)" }}>
          <div className="modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: "800px", borderRadius: "var(--r-lg)", maxHeight: "90vh", overflowY: "auto" }}>
            <div className="modal-header-custom" style={{ background: "var(--danger)", color: "var(--on-inverse)" }}>
              <h3 style={{ margin: 0, fontSize: "1.1rem", color: "var(--on-inverse)" }}>
                <i className="bi bi-shield-exclamation me-2"></i>
                Detail du litige — Réservation {detailModal.reference}
              </h3>
              <button onClick={() => setDetailModal(null)} style={{ background: "none", border: "none", fontSize: "1.5rem", cursor: "pointer", color: "var(--on-inverse)" }}>×</button>
            </div>
            <div className="modal-body-custom" style={{ padding: 24, background: 'var(--bg-tertiary)' }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                {[
                  { icon: "bi-tools", label: "Service", value: detailModal.service_nom },
                  { icon: "bi-cash-coin", label: "Montant Escrow", value: `${parseFloat(detailModal.montant).toLocaleString("fr-FR")} FCFA`, hl: true },
                  { icon: "bi-person-badge", label: "Client", value: `${detailModal.client_nom} — ${detailModal.client_telephone}` },
                  { icon: "bi-person-gear", label: "Artisan", value: `${detailModal.prestataire_nom} — ${detailModal.prestataire_telephone}` },
                  { icon: "bi-calendar-event", label: "Date reservation", value: formatDate(detailModal.date_res) },
                  { icon: "bi-calendar-x", label: "Date du litige", value: formatDate(detailModal.date_litige) },
                  { icon: "bi-person-exclamation", label: "Declare par", value: detailModal.litige_auteur === "client" ? "Client" : "Artisan" },
                  { icon: "bi-tag", label: "Motif", value: detailModal.litige_motif || "—" },
                ].map((b, i) => (
                  <div key={i} style={{ background: 'var(--bg-secondary)', borderRadius: 'var(--r-md)', padding: "12px 16px", border: "1px solid var(--border-light)" }}>
                    <div style={{ fontSize: "0.75rem", color: 'var(--text-muted)', marginBottom: 4 }}>
                      <i className={`bi ${b.icon} me-1`}></i>{b.label}
                    </div>
                    <div style={{ fontWeight: 700, color: b.hl ? "var(--danger)" : "var(--ink)", fontSize: b.hl ? "1.1rem" : "0.95rem" }}>
                      {b.value || "—"}
                    </div>
                  </div>
                ))}
              </div>
              {detailModal.litige_description && (
                <div style={{ marginTop: 16, background: 'var(--bg-secondary)', borderRadius: 'var(--r-md)', padding: 16, border: "1px solid var(--border-light)" }}>
                  <div style={{ fontWeight: 700, marginBottom: 6, color: "var(--ink-2)" }}>
                    <i className="bi bi-chat-text me-2"></i>Description :
                  </div>
                  <p style={{ margin: 0, color: 'var(--text-muted)', lineHeight: 1.6 }}>{detailModal.litige_description}</p>
                </div>
              )}
              {renderChatTranscript(detailModal.id)}
            </div>
            <div className="modal-footer-custom" style={{ padding: "16px 24px", borderTop: "1px solid var(--line)", display: "flex", gap: "12px", justifyContent: "flex-end", background: 'var(--bg-tertiary)' }}>
              <button
                className="btn-primary-custom"
                style={{ background: "var(--warning)", color: "var(--on-accent)", border: "none", display: "flex", alignItems: "center", gap: 6 }}
                onClick={() => { setDetailModal(null); setArbitrageModal(detailModal); setDecision(""); }}
              >
                <i className="bi bi-hammer me-2"></i>Arbitrer ce litige
              </button>
              <button className="btn-secondary-custom" onClick={() => setDetailModal(null)}>Fermer</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Arbitrage */}
      {arbitrageModal && (
        <div className="modal-overlay" onClick={() => setArbitrageModal(null)} style={{ background: "rgba(var(--shade-rgb),0.75)" }}>
          <div className="modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: "800px", borderRadius: "var(--r-lg)", maxHeight: "90vh", overflowY: "auto" }}>
            <div className="modal-header-custom" style={{ background: "var(--inverse-2)", color: "var(--on-inverse)" }}>
              <h3 style={{ margin: 0, fontSize: "1.1rem", color: "var(--on-accent)" }}>
                <i className="bi bi-hammer me-2"></i>
                Arbitrer — Réservation {arbitrageModal.reference}
              </h3>
              <button onClick={() => setArbitrageModal(null)} style={{ background: "none", border: "none", fontSize: "1.5rem", cursor: "pointer", color: "var(--on-accent)" }}>×</button>
            </div>
            <div className="modal-body-custom" style={{ padding: 24 }}>
              <div style={{ background: "var(--danger-soft)", border: "1px solid rgba(var(--danger-rgb), .3)", borderRadius: 'var(--r-md)', padding: 16, marginBottom: 20 }}>
                <div style={{ fontWeight: 700, color: "var(--danger)", marginBottom: 8 }}>
                  <i className="bi bi-exclamation-triangle-fill me-2"></i>Resume du litige
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, fontSize: "0.9rem" }}>
                  <div><strong>Service :</strong> {arbitrageModal.service_nom}</div>
                  <div><strong>Escrow :</strong> <span style={{ color: "var(--danger)", fontWeight: 700 }}>{parseFloat(arbitrageModal.montant).toLocaleString("fr-FR")} FCFA</span></div>
                  <div><strong>Client :</strong> {arbitrageModal.client_nom}</div>
                  <div><strong>Artisan :</strong> {arbitrageModal.prestataire_nom}</div>
                  <div><strong>Motif :</strong> {arbitrageModal.litige_motif || "—"}</div>
                  <div><strong>Declare par :</strong> {arbitrageModal.litige_auteur === "client" ? "Client" : "Artisan"}</div>
                </div>
                {arbitrageModal.litige_description && (
                  <p style={{ margin: "8px 0 0", padding: "8px 12px", background: 'var(--bg-secondary)', borderRadius: 'var(--r-sm)', color: 'var(--text-muted)', fontSize: "0.85rem" }}>
                    {arbitrageModal.litige_description}
                  </p>
                )}
              </div>
              {renderChatTranscript(arbitrageModal.id)}

              <div style={{ marginBottom: 20 }}>
                <label className="form-label" style={{ fontWeight: 700, display: "block", marginBottom: 8 }}>
                  <i className="bi bi-pencil-square me-2"></i>
                  Decision d arbitrage (envoyee aux deux parties) :
                </label>
                <textarea
                  className="form-control"
                  rows="4"
                  value={decision}
                  onChange={(e) => setDecision(e.target.value)}
                  placeholder="Ex: Apres examen, le prestataire ne s est pas presente. Remboursement accorde au client."
                  style={{ width: "100%", padding: "10px 12px", borderRadius: 'var(--r-md)', border: "1.5px solid var(--line-strong)", outline: "none", boxSizing: "border-box" }}
                ></textarea>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div style={{ background: "#3b82f610", border: "2px solid #3b82f630", borderRadius: 'var(--r-md)', padding: 16, display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 8, color: "var(--accent)" }}>
                  <i className="bi bi-person-check-fill" style={{ fontSize: 28 }}></i>
                  <div style={{ fontWeight: 700 }}>En faveur du Client</div>
                  <div style={{ fontSize: "0.82rem", opacity: 0.85 }}>Annulation — fonds bloques pour remboursement.</div>
                  <button
                    className="btn-primary-custom btn-sm-custom"
                    style={{ width: "100%", marginTop: 8, display: "flex", justifyItems: "center", justifyContent: "center" }}
                    onClick={() => handleResoudre("rembourser")}
                    disabled={submitting}
                  >
                    <i className="bi bi-arrow-return-left me-2"></i>
                    {submitting ? "Traitement..." : "Rembourser le client"}
                  </button>
                </div>
                <div style={{ background: "#16a34a10", border: "2px solid #16a34a30", borderRadius: 'var(--r-md)', padding: 16, display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 8, color: "var(--success)" }}>
                  <i className="bi bi-person-gear" style={{ fontSize: 28 }}></i>
                  <div style={{ fontWeight: 700 }}>En faveur de l Artisan</div>
                  <div style={{ fontSize: "0.82rem", opacity: 0.85 }}>Termine — fonds liberes sur le solde artisan.</div>
                  <button
                    className="btn-primary-custom btn-sm-custom"
                    style={{ width: "100%", marginTop: 8, display: "flex", justifyItems: "center", justifyContent: "center", background: "var(--success)", border: "none" }}
                    onClick={() => handleResoudre("liberer")}
                    disabled={submitting}
                  >
                    <i className="bi bi-unlock-fill me-2"></i>
                    {submitting ? "Traitement..." : "Liberer les fonds"}
                  </button>
                </div>
              </div>
            </div>
            <div className="modal-footer-custom" style={{ padding: "16px 24px", borderTop: "1px solid var(--line)", display: "flex", gap: "12px", justifyContent: "flex-end" }}>
              <button className="btn-outline-primary-custom" onClick={() => setArbitrageModal(null)} disabled={submitting}>
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
