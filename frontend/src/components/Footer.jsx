import { Link } from 'react-router-dom';

const LIENS = [
  ['/', 'Accueil'],
  ['/services', 'Services'],
  ['/prestataires', 'Prestataires'],
  ['/ateliers', 'Ateliers'],
];

const LEGAL = [
  ['/conditions-generales', 'Conditions générales (CGU)'],
  ['/remboursements', 'Remboursements & réclamations'],
  ['/politique-confidentialite', 'Politique de confidentialité'],
];

const METIERS = ['Plomberie', 'Électricité', 'Ménage', 'Jardinage', 'Dépannage'];

const RESEAUX = [
  { icon: 'facebook', label: 'Facebook' },
  { icon: 'instagram', label: 'Instagram' },
  { icon: 'linkedin', label: 'LinkedIn' },
  { icon: 'twitter-x', label: 'X (Twitter)' },
];

export default function Footer() {
  return (
    <footer className="footer-custom ft-root">
      <div className="ft-inner">
        <div className="ft-top">
          <div className="ft-brand">
            <p className="ft-wordmark">Service<em>Market</em></p>
            <p className="ft-pitch">
              Les artisans et prestataires de Lomé, vérifiés et notés par leurs clients.
              Réservez, échangez et payez au même endroit.
            </p>
            <div className="ft-social">
              {RESEAUX.map(r => (
                <button key={r.icon} className="ft-social-btn" title={r.label} aria-label={`Suivez-nous sur ${r.label}`}>
                  <i className={`bi bi-${r.icon}`} aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>

          <div className="ft-col">
            <h5>Explorer</h5>
            <ul>
              {LIENS.map(([to, label]) => <li key={to}><Link to={to}>{label}</Link></li>)}
            </ul>
          </div>

          <div className="ft-col">
            <h5>Métiers</h5>
            <ul>
              {METIERS.map(s => <li key={s}><Link to="/services">{s}</Link></li>)}
            </ul>
          </div>

          <div className="ft-col">
            <h5>Contact</h5>
            <ul className="ft-contact">
              <li><i className="bi bi-geo-alt" /> Lomé, Togo</li>
              <li><i className="bi bi-telephone" /> +228 93 35 49 22</li>
              <li><i className="bi bi-envelope" /> soumdinasilvere@gmail.com</li>
              <li><i className="bi bi-whatsapp" /> +228 93 35 49 22</li>
            </ul>
          </div>
        </div>

        <div className="ft-bottom footer-bottom">
          <p>© {new Date().getFullYear()} Service Market · Lomé</p>
          <ul>
            {LEGAL.map(([to, label]) => <li key={to}><Link to={to}>{label}</Link></li>)}
          </ul>
        </div>
      </div>
    </footer>
  );
}
