/* Suppression du compte depuis le site (lien exigé par Google Play pour les demandes de
   suppression hors application). Même procédure que dans l'application : code de confirmation,
   puis anonymisation par le serveur (/comptes/supprimer-mon-compte/). */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import { useNotification } from '../../context/NotificationContext';

const STYLE = `
.sc { font-family: var(--font-body); background: var(--surface-2); min-height: 100vh; padding: 32px 16px 80px; }
.sc-in { max-width: 560px; margin: 0 auto; background: var(--surface); border: 1px solid var(--line); border-radius: var(--r-lg); padding: 24px; display: grid; gap: 14px; }
.sc h1 { font-family: var(--font-display); font-size: 1.6rem; color: var(--danger-ink); margin: 0; }
.sc ul { margin: 0; padding-left: 18px; color: var(--ink-2); display: grid; gap: 6px; }
.sc input { padding: 11px 12px; border: 1.5px solid var(--line); border-radius: var(--r-md); font-size: 1rem; }
.sc-btn { border: none; border-radius: var(--r-md); padding: 12px 18px; font-weight: 800; cursor: pointer; }
.sc-btn:disabled { opacity: .6; cursor: default; }
.sc-rouge { background: var(--danger); color: var(--on-accent); }
.sc-gris { background: var(--surface-2); color: var(--ink-2); }
.sc-msg { font-size: .92rem; }
`;

export default function SuppressionCompte() {
  const { showConfirm, showMessage } = useNotification();
  const navigate = useNavigate();
  const [destination, setDestination] = useState('');
  const [code, setCode] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const erreur = (e) => showMessage(e.response?.data?.error || 'Erreur de communication avec le serveur.', 'error');

  const demanderCode = async () => {
    setEnvoi(true);
    try {
      const r = await api.post('/comptes/envoyer-code/', { objet: 'suppression' });
      setDestination(r.data.destination || 'votre contact');
    } catch (e) {
      erreur(e);
    } finally {
      setEnvoi(false);
    }
  };

  const supprimer = async () => {
    if (!(await showConfirm('Supprimer définitivement votre compte ? Cette action est irréversible.', 'Supprimer le compte', { confirmLabel: 'Supprimer', danger: true }))) return;
    setEnvoi(true);
    try {
      await api.post('/comptes/supprimer-mon-compte/', { code: code.trim() });
      localStorage.clear();
      await showMessage('Votre compte a été supprimé.', 'success');
      navigate('/');
    } catch (e) {
      erreur(e);
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <div className="sc">
      <style>{STYLE}</style>
      <div className="sc-in">
        <h1>Supprimer mon compte</h1>
        <ul>
          <li>Vos informations personnelles, photos et documents d’identité sont effacés.</li>
          <li>Vos services, votre boutique et votre espace livreur sont fermés.</li>
          <li>L’historique des réservations et des paiements est conservé de façon anonyme (obligation légale).</li>
          <li>Avant de supprimer : terminez vos réservations, commandes et courses en cours, et videz votre portefeuille.</li>
        </ul>
        {!destination ? (
          <button className="sc-btn sc-gris" disabled={envoi} onClick={demanderCode}>Recevoir un code de confirmation</button>
        ) : (
          <>
            <div className="sc-msg">Code envoyé à {destination}.</div>
            <input inputMode="numeric" maxLength={6} placeholder="Code à 6 chiffres" value={code} onChange={(e) => setCode(e.target.value)} />
            <button className="sc-btn sc-rouge" disabled={envoi || code.trim().length !== 6} onClick={supprimer}>Supprimer définitivement</button>
          </>
        )}
      </div>
    </div>
  );
}
