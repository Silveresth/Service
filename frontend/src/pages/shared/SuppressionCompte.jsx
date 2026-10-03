/* Suppression du compte depuis le site (lien exigé par Google Play pour les demandes de
   suppression hors application). Même procédure que dans l'application : code de confirmation,
   puis anonymisation par le serveur (/comptes/supprimer-mon-compte/). */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';

const STYLE = `
.sc { font-family: 'Plus Jakarta Sans', sans-serif; background: #f8fafc; min-height: 100vh; padding: 32px 16px 80px; }
.sc-in { max-width: 560px; margin: 0 auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 18px; padding: 24px; display: grid; gap: 14px; }
.sc h1 { font-family: 'Outfit', sans-serif; font-size: 1.6rem; color: #b91c1c; margin: 0; }
.sc ul { margin: 0; padding-left: 18px; color: #334155; display: grid; gap: 6px; }
.sc input { padding: 11px 12px; border: 1.5px solid #e2e8f0; border-radius: 10px; font-size: 1rem; }
.sc-btn { border: none; border-radius: 12px; padding: 12px 18px; font-weight: 800; cursor: pointer; }
.sc-btn:disabled { opacity: .6; cursor: default; }
.sc-rouge { background: #dc2626; color: #fff; }
.sc-gris { background: #f1f5f9; color: #334155; }
.sc-msg { font-size: .92rem; }
`;

export default function SuppressionCompte() {
  const navigate = useNavigate();
  const [destination, setDestination] = useState('');
  const [code, setCode] = useState('');
  const [message, setMessage] = useState({ texte: '', erreur: false });
  const [envoi, setEnvoi] = useState(false);
  const erreur = (e) => setMessage({ texte: e.response?.data?.error || 'Erreur de communication avec le serveur.', erreur: true });

  const demanderCode = async () => {
    setEnvoi(true);
    try {
      const r = await api.post('/comptes/envoyer-code/', { objet: 'suppression' });
      setDestination(r.data.destination || 'votre contact');
      setMessage({ texte: '', erreur: false });
    } catch (e) {
      erreur(e);
    } finally {
      setEnvoi(false);
    }
  };

  const supprimer = async () => {
    if (!window.confirm('Supprimer définitivement votre compte ? Cette action est irréversible.')) return;
    setEnvoi(true);
    try {
      await api.post('/comptes/supprimer-mon-compte/', { code: code.trim() });
      localStorage.clear();
      setMessage({ texte: 'Votre compte a été supprimé.', erreur: false });
      setTimeout(() => navigate('/'), 2000);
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
        {message.texte && <div className="sc-msg" style={{ color: message.erreur ? '#dc2626' : '#15803d' }}>{message.texte}</div>}
      </div>
    </div>
  );
}
