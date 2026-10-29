/* Mot de passe oublié, en deux étapes (même parcours que l'application) : envoi d'un code
   à 6 chiffres (WhatsApp / SMS si le numéro est vérifié, sinon email), puis code + nouveau
   mot de passe. Le serveur ne révèle jamais si un compte correspond à l'identifiant. */
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import { useNotification } from '../../context/NotificationContext';

const STYLE = `
.mdp { min-height: calc(100vh - 68px); display: flex; justify-content: center; padding: clamp(28px, 6vw, 72px) 16px 64px; }
.mdp-carte { width: 100%; max-width: 440px; background: var(--surface); border: 1px solid var(--line); border-radius: var(--r-xl); padding: 32px; box-shadow: var(--shadow-md); align-self: flex-start; }
.mdp-icone { width: 48px; height: 48px; border-radius: var(--r-md); background: var(--accent-soft); color: var(--accent); display: flex; align-items: center; justify-content: center; font-size: 1.3rem; margin-bottom: 18px; }
.mdp h1 { font-size: 1.9rem; margin: 0 0 8px; color: var(--ink); }
.mdp-texte { color: var(--ink-2); font-size: .95rem; line-height: 1.55; margin: 0 0 24px; }
.mdp-form { display: grid; gap: 16px; }
.mdp-champ { display: grid; gap: 7px; }
.mdp-champ label { font-weight: 600; font-size: .86rem; color: var(--ink-2); }
.mdp-champ input { height: 48px; padding: 0 14px; border: 1px solid var(--line-strong); border-radius: var(--r-md); background: var(--surface); color: var(--ink); font-size: .97rem; }
.mdp-champ input:focus { outline: none; border-color: var(--accent); box-shadow: 0 0 0 3px rgba(var(--accent-rgb), .16); }
.mdp-code { text-align: center; letter-spacing: .5em; font-size: 1.3rem !important; font-weight: 700; }
.mdp-aide { font-size: .8rem; color: var(--ink-3); }
.mdp-erreur { display: flex; gap: 8px; align-items: flex-start; padding: 12px 14px; border-radius: var(--r-md); background: var(--danger-soft); color: var(--danger-ink); font-size: .9rem; }
.mdp-btn { height: 50px; border: 0; border-radius: var(--r-md); background: var(--accent); color: var(--on-accent); font-weight: 600; font-size: 1rem; cursor: pointer; }
.mdp-btn:hover:not(:disabled) { background: var(--accent-strong); }
.mdp-btn:disabled { opacity: .6; cursor: not-allowed; }
.mdp-liens { display: flex; justify-content: space-between; gap: 12px; margin-top: 22px; font-size: .9rem; }
.mdp-liens button, .mdp-liens a { background: none; border: 0; padding: 0; color: var(--ink-2); text-decoration: underline; text-underline-offset: 3px; cursor: pointer; font: inherit; }
.mdp-liens button:hover, .mdp-liens a:hover { color: var(--ink); }
`;

const erreurServeur = (err, defaut) => err.response?.data?.error || defaut;

export default function MotDePasseOublie() {
  const navigate = useNavigate();
  const { showMessage } = useNotification();
  const [identifiant, setIdentifiant] = useState('');
  const [codeEnvoye, setCodeEnvoye] = useState(false);
  const [code, setCode] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);

  // Étape 1 : demande d'un code
  const envoyerCode = async (e) => {
    e?.preventDefault();
    if (!identifiant.trim()) return setErreur('Entrez votre email, votre numéro ou votre nom d’utilisateur.');
    setErreur('');
    setEnvoi(true);
    try {
      await api.post('/auth/reset-code/', { identifiant: identifiant.trim() });
      setCode('');
      setCodeEnvoye(true);
    } catch (err) {
      setErreur(erreurServeur(err, 'Envoi impossible pour le moment. Réessayez.'));
    } finally {
      setEnvoi(false);
    }
  };

  // Étape 2 : code + nouveau mot de passe
  const confirmer = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code.trim())) return setErreur('Saisissez le code à 6 chiffres reçu.');
    if (motDePasse.length < 8 || /^\d+$/.test(motDePasse)) {
      return setErreur('Mot de passe : 8 caractères minimum, pas uniquement des chiffres.');
    }
    if (motDePasse !== confirmation) return setErreur('Les deux mots de passe ne correspondent pas.');
    setErreur('');
    setEnvoi(true);
    try {
      await api.post('/auth/reset-code/confirmer/', { identifiant: identifiant.trim(), code: code.trim(), password: motDePasse });
      await showMessage('Mot de passe modifié. Vous pouvez vous connecter.', 'success');
      navigate('/login', { replace: true });
    } catch (err) {
      setErreur(erreurServeur(err, 'Code invalide ou expiré.'));
      setEnvoi(false);
    }
  };

  return (
    <div className="mdp">
      <style>{STYLE}</style>
      <div className="mdp-carte">
        <div className="mdp-icone"><i className="bi bi-key" /></div>
        <h1>Mot de passe oublié</h1>

        {!codeEnvoye ? (
          <form className="mdp-form" onSubmit={envoyerCode} noValidate>
            <p className="mdp-texte">
              Indiquez l'email, le numéro de téléphone ou le nom d'utilisateur de votre compte.
              Vous recevrez un code à 6 chiffres pour choisir un nouveau mot de passe.
            </p>
            <div className="mdp-champ">
              <label htmlFor="mdp-identifiant">Email, téléphone ou nom d'utilisateur</label>
              <input
                id="mdp-identifiant"
                autoComplete="username"
                autoCapitalize="none"
                value={identifiant}
                onChange={(e) => setIdentifiant(e.target.value)}
                autoFocus
              />
            </div>
            {erreur && <div className="mdp-erreur" role="alert"><i className="bi bi-exclamation-circle-fill" /> {erreur}</div>}
            <button className="mdp-btn" disabled={envoi}>{envoi ? 'Envoi…' : 'Recevoir le code'}</button>
          </form>
        ) : (
          <form className="mdp-form" onSubmit={confirmer} noValidate>
            <p className="mdp-texte">
              Si un compte correspond, un code vient d'être envoyé par WhatsApp ou SMS
              (ou par email si votre numéro n'est pas vérifié). Il est valable 10 minutes.
            </p>
            <div className="mdp-champ">
              <label htmlFor="mdp-code">Code reçu</label>
              <input
                id="mdp-code"
                className="mdp-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                autoFocus
              />
            </div>
            <div className="mdp-champ">
              <label htmlFor="mdp-nouveau">Nouveau mot de passe</label>
              <input id="mdp-nouveau" type="password" autoComplete="new-password" value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} />
              <span className="mdp-aide">8 caractères minimum, pas uniquement des chiffres.</span>
            </div>
            <div className="mdp-champ">
              <label htmlFor="mdp-confirmation">Confirmez le mot de passe</label>
              <input id="mdp-confirmation" type="password" autoComplete="new-password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} />
            </div>
            {erreur && <div className="mdp-erreur" role="alert"><i className="bi bi-exclamation-circle-fill" /> {erreur}</div>}
            <button className="mdp-btn" disabled={envoi}>{envoi ? 'Enregistrement…' : 'Changer mon mot de passe'}</button>
          </form>
        )}

        <div className="mdp-liens">
          {codeEnvoye
            ? <button type="button" onClick={() => envoyerCode()} disabled={envoi}>Renvoyer un code</button>
            : <span />}
          <Link to="/login">Retour à la connexion</Link>
        </div>
      </div>
    </div>
  );
}
