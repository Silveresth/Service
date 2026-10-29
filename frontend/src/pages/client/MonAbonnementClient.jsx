/* Clients : plus d'abonnement. Réserver, commander et demander une course sont gratuits et
   sans limite ; les points de fidélité donnent des bons de livraison. Ceux qui vendent ou
   livrent gèrent leur formule et leur portefeuille dans « Ma formule ». */
import { useNavigate } from 'react-router-dom';

const STYLE = `
.gc { font-family: var(--font-body); background: var(--surface-2); min-height: 100vh; padding: 32px 16px 80px; }
.gc-in { max-width: 720px; margin: 0 auto; display: grid; gap: 16px; }
.gc h1 { font-family: var(--font-display); font-size: 1.9rem; color: var(--ink); margin: 0; }
.gc-carte { background: var(--surface); border: 1px solid var(--line); border-radius: var(--r-lg); padding: 20px; }
.gc-carte h2 { font-size: 1.1rem; margin: 0 0 10px; color: var(--ink); }
.gc-carte ul { margin: 0; padding-left: 18px; color: var(--ink-2); display: grid; gap: 6px; }
.gc-btn { border: none; border-radius: var(--r-md); padding: 12px 18px; font-weight: 800; cursor: pointer; background: var(--success); color: var(--on-accent); margin-top: 12px; }
`;

export default function MonAbonnementClient() {
  const navigate = useNavigate();
  return (
    <div className="gc">
      <style>{STYLE}</style>
      <div className="gc-in">
        <h1>Gratuit pour les clients</h1>
        <div className="gc-carte">
          <h2>Tout est gratuit et sans limite</h2>
          <ul>
            <li>Réservez autant d’artisans que nécessaire : vous ne payez que le prix de la prestation.</li>
            <li>Payez par Mobile Money : l’argent reste bloqué jusqu’à la fin des travaux. En cas de litige, un administrateur arbitre.</li>
            <li>Commandes en boutique et courses : vous payez seulement les produits et la livraison.</li>
          </ul>
        </div>
        <div className="gc-carte">
          <h2>Vos points de fidélité</h2>
          <ul>
            <li>Chaque prestation terminée, avis, commande ou course livrée rapporte des points.</li>
            <li>Échangez-les contre des bons de livraison, déduits automatiquement de vos prochaines livraisons (application mobile, « Mes récompenses »).</li>
          </ul>
        </div>
        <div className="gc-carte">
          <h2>Vous vendez ou vous livrez ?</h2>
          <ul>
            <li>Ouvrir une boutique ou devenir livreur est possible depuis un compte client.</li>
            <li>Commissions, portefeuille et formules Pro et Entreprise se gèrent dans « Ma formule ».</li>
          </ul>
          <button className="gc-btn" onClick={() => navigate('/mon-abonnement')}>Voir ma formule</button>
        </div>
      </div>
    </div>
  );
}
