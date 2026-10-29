/* « Ma formule » (site web) : pour tout compte qui vend (services, boutique) ou livre.
   Formule actuelle et portefeuille, fonctionnement des commissions, choix Essentiel / Pro /
   Entreprise, paiement par le portefeuille ou Mobile Money, recharge, dossier entreprise.
   Prix, limites et commissions viennent du serveur (GET /offres/, service/offres.py). */
import { useCallback, useEffect, useState } from 'react';
import api from '../../api/axios';
import { useNotification } from '../../context/NotificationContext';

const STYLE = `
.mf { font-family: var(--font-body); background: var(--surface-2); min-height: 100vh; padding: 32px 16px 80px; }
.mf-in { max-width: 1040px; margin: 0 auto; }
.mf h1 { font-family: var(--font-display); font-size: 1.9rem; color: var(--ink); margin: 0 0 6px; }
.mf-sous { color: var(--ink-3); margin: 0 0 24px; }
.mf-carte { background: var(--surface); border: 1px solid var(--line); border-radius: var(--r-lg); padding: 20px; }
.mf-haut { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px; }
.mf-etiq { font-size: .75rem; font-weight: 700; color: var(--ink-3); letter-spacing: .04em; }
.mf-val { font-size: 1.4rem; font-weight: 800; color: var(--ink); margin-top: 4px; }
.mf-alerte { margin-top: 12px; padding: 10px 12px; border-radius: var(--r-md); font-size: .9rem; }
.mf-btn { border: none; border-radius: var(--r-md); padding: 12px 18px; font-weight: 800; cursor: pointer; font-size: .95rem; }
.mf-btn:disabled { opacity: .6; cursor: default; }
.mf-vert { background: var(--success); color: var(--on-accent); }
.mf-violet { background: var(--accent-2); color: var(--on-accent); }
.mf-gris { background: var(--surface-2); color: var(--ink-2); }
.mf-lignes { display: grid; gap: 10px; margin: 0; padding: 0; list-style: none; }
.mf-lignes li { display: flex; gap: 10px; color: var(--ink-2); font-size: .92rem; }
.mf-grille { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin: 20px 0; }
.mf-formule { position: relative; display: flex; flex-direction: column; gap: 10px; }
.mf-formule.active { border: 2px solid var(--success); }
.mf-badge { position: absolute; top: -10px; right: 16px; color: var(--on-inverse); font-size: .7rem; font-weight: 800; padding: 3px 8px; border-radius: var(--r-sm); }
.mf-nom { font-family: var(--font-display); font-size: 1.25rem; font-weight: 800; margin: 0; }
.mf-prix { font-weight: 800; color: var(--ink); }
.mf-durees { display: flex; gap: 8px; }
.mf-durees button { flex: 1; }
.mf-durees .choisie { outline: 2px solid var(--success); }
.mf-fond { position: fixed; inset: 0; background: rgba(var(--shade-rgb),.55); display: flex; align-items: center; justify-content: center; padding: 16px; z-index: 50; }
.mf-modal { background: var(--surface); border-radius: var(--r-lg); padding: 22px; width: 100%; max-width: 440px; display: grid; gap: 12px; }
.mf-modal input, .mf-modal select { width: 100%; padding: 11px 12px; border: 1.5px solid var(--line); border-radius: var(--r-md); font-size: .95rem; box-sizing: border-box; }
.mf-erreur { color: var(--danger); font-size: .88rem; }
@media (max-width: 860px) { .mf-grille, .mf-haut { grid-template-columns: 1fr; } }
`;

const NOMS = { gratuit: 'Essentiel', pro: 'Pro', entreprise: 'Entreprise' };
const COULEURS = { gratuit: 'var(--ink-3)', pro: 'var(--success)', entreprise: 'var(--accent-2)' };
const fcfa = (n) => `${Number(n || 0).toLocaleString('fr-FR')} FCFA`;
const erreur = (e) => e.response?.data?.error || 'Erreur de communication avec le serveur.';

function avantages(f) {
  const limite = (n, txt, sans) => (n === null || n === undefined ? sans : `${n} ${txt}`);
  const liste = [
    `Commission de ${f.commission_services} % sur vos prestations`,
    `Commission de ${f.commission_boutique} % sur vos ventes en boutique`,
    limite(f.max_services, 'services publiés', 'Services illimités'),
    limite(f.max_produits, 'produits en boutique', 'Produits illimités'),
    limite(f.max_offres_devis, 'offres de devis par mois', 'Offres de devis illimitées'),
  ];
  if (f.gros_travaux) liste.push('Accès aux demandes de gros travaux');
  if (f.badge) liste.push(`Badge ${f.badge} et meilleur classement à qualité égale`);
  if (f.reserve_entreprises) liste.push('Réservée aux sociétés vérifiées (RCCM et NIF)');
  return liste;
}

function prixTexte(prix) {
  const morceaux = [];
  if (prix?.mois) morceaux.push(`${prix.mois.toLocaleString('fr-FR')} F / mois`);
  if (prix?.semaine) morceaux.push(`${prix.semaine.toLocaleString('fr-FR')} F / semaine`);
  return morceaux.join(' · ') || 'Gratuit';
}

export default function MonAbonnement() {
  const [offre, setOffre] = useState(null);
  const [etat, setEtat] = useState(null);
  const [fenetre, setFenetre] = useState(null); // { type: 'paiement', formule, duree } | { type: 'recharge' } | { type: 'entreprise' }
  const [saisie, setSaisie] = useState({});
  const [erreurChargement, setErreurChargement] = useState('');
  const { showMessage } = useNotification();
  const [erreurFenetre, setErreurFenetre] = useState('');
  const [envoi, setEnvoi] = useState(false);

  const charger = useCallback(() => Promise.all([api.get('/offres/'), api.get('/formule/')])
    .then(([o, e]) => { setOffre(o.data); setEtat(e.data); })
    .catch((e) => setErreurChargement(erreur(e))), []);

  useEffect(() => { charger(); }, [charger]);

  const ouvrir = (f) => { setErreurFenetre(''); setSaisie({ reseau: 'FLOOZ' }); setFenetre(f); };
  const champ = (cle) => ({ value: saisie[cle] || '', onChange: (e) => setSaisie((s) => ({ ...s, [cle]: e.target.value })) });

  const choisir = (f, duree) => {
    if (f.reserve_entreprises && etat.entreprise_statut !== 'verifiee') return ouvrir({ type: 'entreprise' });
    ouvrir({ type: 'paiement', formule: f.code, duree, prix: f.prix[duree] });
  };

  const payer = async (moyen) => {
    setEnvoi(true);
    setErreurFenetre('');
    try {
      if (moyen === 'portefeuille') {
        const r = await api.post('/formule/souscrire/', { formule: fenetre.formule, duree: fenetre.duree });
        setEtat(r.data);
        showMessage(`Formule ${NOMS[fenetre.formule]} activée !`, 'success');
      } else {
        const r = await api.post('/paiement/abonnement/initier/', {
          formule: fenetre.formule, duree: fenetre.duree, phone_number: saisie.telephone, network: saisie.reseau,
        });
        if (r.data.simulation) await charger();
        showMessage(r.data.simulation ? `Formule ${NOMS[fenetre.formule]} activée !` : 'Paiement initié : validez-le sur votre téléphone.', r.data.simulation ? 'success' : 'info');
      }
      setFenetre(null);
    } catch (e) {
      setErreurFenetre(erreur(e));
    } finally {
      setEnvoi(false);
    }
  };

  const recharger = async () => {
    setEnvoi(true);
    setErreurFenetre('');
    try {
      const r = await api.post('/paiement/recharge/initier/', { montant: saisie.montant, phone_number: saisie.telephone, network: saisie.reseau });
      if (r.data.simulation) await charger();
      showMessage(r.data.simulation ? `Portefeuille rechargé de ${fcfa(saisie.montant)}.` : 'Recharge initiée : validez-la sur votre téléphone.', r.data.simulation ? 'success' : 'info');
      setFenetre(null);
    } catch (e) {
      setErreurFenetre(erreur(e));
    } finally {
      setEnvoi(false);
    }
  };

  const envoyerEntreprise = async () => {
    const fd = new FormData();
    ['raison_sociale', 'rccm', 'nif'].forEach((c) => fd.append(c, saisie[c] || ''));
    if (saisie.document) fd.append('document_rccm', saisie.document);
    setEnvoi(true);
    setErreurFenetre('');
    try {
      const r = await api.post('/formule/entreprise/', fd);
      setEtat(r.data);
      showMessage('Dossier envoyé : un administrateur vérifie votre entreprise.', 'success');
      setFenetre(null);
    } catch (e) {
      setErreurFenetre(erreur(e));
    } finally {
      setEnvoi(false);
    }
  };

  if (!offre || !etat) {
    return <div className="mf"><style>{STYLE}</style><div className="mf-in">{erreurChargement || 'Chargement…'}</div></div>;
  }

  const solde = Number(etat.solde || 0);
  const actif = etat.formule;

  return (
    <div className="mf">
      <style>{STYLE}</style>
      <div className="mf-in">
        <h1>Ma formule et mon portefeuille</h1>
        <p className="mf-sous">Utiliser Service Market est gratuit : vous ne payez que sur ce que vous gagnez.</p>

        <div className="mf-haut">
          <div className="mf-carte">
            <div className="mf-etiq">MA FORMULE</div>
            <div className="mf-val" style={{ color: COULEURS[actif] }}>{NOMS[actif]}</div>
            {etat.formule_expiration && (
              <div style={{ color: 'var(--ink-3)', marginTop: 4 }}>Active jusqu’au {new Date(etat.formule_expiration).toLocaleDateString('fr-FR')}</div>
            )}
            {etat.entreprise_statut === 'en_cours' && <div className="mf-alerte" style={{ background: 'var(--warning-soft)' }}>Dossier entreprise en cours de vérification.</div>}
            {etat.entreprise_statut === 'verifiee' && <div className="mf-alerte" style={{ background: 'var(--accent-2-soft)' }}>{etat.raison_sociale} : entreprise vérifiée.</div>}
            {etat.entreprise_statut === 'rejetee' && <div className="mf-alerte" style={{ background: 'var(--danger-soft)' }}>Dossier refusé : {etat.motif_rejet_entreprise}</div>}
          </div>
          <div className="mf-carte">
            <div className="mf-etiq">PORTEFEUILLE</div>
            <div className="mf-val" style={{ color: etat.portefeuille_bloque ? 'var(--danger)' : solde < 0 ? 'var(--warning)' : 'var(--success)' }}>{fcfa(solde)}</div>
            {solde < 0 && (
              <div className="mf-alerte" style={{ background: etat.portefeuille_bloque ? 'var(--danger-soft)' : 'var(--warning-soft)' }}>
                {etat.portefeuille_bloque
                  ? `Portefeuille sous ${fcfa(offre.seuil_portefeuille)} : rechargez-le pour accepter de nouveaux travaux.`
                  : `Commissions de vos ventes payées en espèces. Rechargez avant ${fcfa(offre.seuil_portefeuille)}.`}
              </div>
            )}
            <button className="mf-btn mf-vert" style={{ marginTop: 14 }} onClick={() => ouvrir({ type: 'recharge' })}>Recharger mon portefeuille</button>
          </div>
        </div>

        <div className="mf-carte">
          <ul className="mf-lignes">
            <li><i className="bi bi-phone me-2" />Paiement Mobile Money : la commission est retenue avant le versement sur votre portefeuille.</li>
            <li><i className="bi bi-cash-coin me-2" />Paiement en espèces : la commission est prise sur votre portefeuille, à recharger par Mobile Money.</li>
            <li><i className="bi bi-bicycle me-2" />Livraisons et courses : vous gardez {100 - offre.commission_course} % du prix, sans abonnement.</li>
          </ul>
        </div>

        <div className="mf-grille">
          {offre.formules.map((f) => (
            <div key={f.code} className={`mf-carte mf-formule${actif === f.code ? ' active' : ''}`}>
              {f.badge && <span className="mf-badge" style={{ background: COULEURS[f.code] }}>{f.badge}</span>}
              <p className="mf-nom" style={{ color: COULEURS[f.code] }}>{NOMS[f.code]}</p>
              <div style={{ color: 'var(--ink-3)' }}>{f.accroche}</div>
              <div className="mf-prix">{prixTexte(f.prix)}</div>
              <ul className="mf-lignes">{avantages(f).map((a) => <li key={a}>✓ {a}</li>)}</ul>
              <div style={{ marginTop: 'auto' }}>
                {actif === f.code ? (
                  <button className="mf-btn mf-gris" disabled style={{ width: '100%' }}>Formule actuelle</button>
                ) : f.code === 'gratuit' ? (
                  <button className="mf-btn mf-gris" disabled style={{ width: '100%' }}>Automatique à la fin d’une formule</button>
                ) : (
                  <div className="mf-durees">
                    {Object.keys(f.prix).reverse().map((duree) => (
                      <button key={duree} className={`mf-btn ${f.code === 'entreprise' ? 'mf-violet' : 'mf-vert'}`} onClick={() => choisir(f, duree)}>
                        {duree === 'semaine' ? 'À la semaine' : 'Au mois'}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {fenetre && (
        <div className="mf-fond" onClick={() => setFenetre(null)}>
          <div className="mf-modal" onClick={(e) => e.stopPropagation()}>
            {fenetre.type === 'paiement' && (
              <>
                <h3 style={{ margin: 0 }}>Formule {NOMS[fenetre.formule]} — {fcfa(fenetre.prix)} {fenetre.duree === 'semaine' ? 'pour 7 jours' : 'pour 30 jours'}</h3>
                <button className="mf-btn mf-vert" disabled={envoi || solde < fenetre.prix} onClick={() => payer('portefeuille')}>
                  Payer avec mon portefeuille ({fcfa(solde)})
                </button>
                <div style={{ color: 'var(--ink-3)', textAlign: 'center' }}>ou par Mobile Money</div>
                <select {...champ('reseau')}><option value="FLOOZ">Moov Flooz</option><option value="TMONEY">T-Money</option></select>
                <input placeholder="Numéro (ex : 90 00 00 00)" {...champ('telephone')} />
                <button className="mf-btn mf-gris" disabled={envoi} onClick={() => payer('mobile')}>Payer {fcfa(fenetre.prix)} par Mobile Money</button>
              </>
            )}
            {fenetre.type === 'recharge' && (
              <>
                <h3 style={{ margin: 0 }}>Recharger mon portefeuille</h3>
                <input type="number" min="100" placeholder="Montant (FCFA)" {...champ('montant')} />
                <select {...champ('reseau')}><option value="FLOOZ">Moov Flooz</option><option value="TMONEY">T-Money</option></select>
                <input placeholder="Numéro (ex : 90 00 00 00)" {...champ('telephone')} />
                <button className="mf-btn mf-vert" disabled={envoi} onClick={recharger}>Recharger</button>
              </>
            )}
            {fenetre.type === 'entreprise' && (
              <>
                <h3 style={{ margin: 0 }}>Vérifier mon entreprise</h3>
                <div style={{ color: 'var(--ink-3)', fontSize: '.9rem' }}>
                  La formule Entreprise est réservée aux sociétés enregistrées. Un administrateur vérifie votre RCCM et votre NIF, en général sous 48 heures.
                </div>
                <input placeholder="Raison sociale" {...champ('raison_sociale')} />
                <input placeholder="Numéro RCCM (ex : TG-LOM-2024-B-1234)" {...champ('rccm')} />
                <input placeholder="NIF" {...champ('nif')} />
                <input type="file" accept="image/*" onChange={(e) => setSaisie((s) => ({ ...s, document: e.target.files?.[0] }))} />
                <button className="mf-btn mf-violet" disabled={envoi} onClick={envoyerEntreprise}>Envoyer le dossier</button>
              </>
            )}
            {erreurFenetre && <div className="mf-erreur">{erreurFenetre}</div>}
            <button className="mf-btn mf-gris" onClick={() => setFenetre(null)}>Fermer</button>
          </div>
        </div>
      )}
    </div>
  );
}
