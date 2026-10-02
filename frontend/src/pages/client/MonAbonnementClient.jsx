/* Clients : plus d'abonnement. Réserver, commander et demander une course sont gratuits et
   sans limite ; les points de fidélité donnent des bons de livraison. Ceux qui vendent ou
   livrent gèrent leur formule et leur portefeuille dans « Ma formule ». */
import { useNavigate } from 'react-router-dom';

const STYLE = `
.gc { font-family: 'Plus Jakarta Sans', sans-serif; background: #f8fafc; min-height: 100vh; padding: 32px 16px 80px; }
.gc-in { max-width: 720px; margin: 0 auto; display: grid; gap: 16px; }
.gc h1 { font-family: 'Outfit', sans-serif; font-size: 1.9rem; color: #0f172a; margin: 0; }
.gc-carte { background: #fff; border: 1px solid #e2e8f0; border-radius: 18px; padding: 20px; }
.gc-carte h2 { font-size: 1.1rem; margin: 0 0 10px; color: #0f172a; }
.gc-carte ul { margin: 0; padding-left: 18px; color: #475569; display: grid; gap: 6px; }
.gc-btn { border: none; border-radius: 12px; padding: 12px 18px; font-weight: 800; cursor: pointer; background: #16a34a; color: #fff; margin-top: 12px; }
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
