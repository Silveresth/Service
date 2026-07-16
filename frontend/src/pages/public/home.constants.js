// Constantes de la page d'accueil — extraites de Home.jsx pour la lisibilité.

export const STEPS = [
  { n: '01', icon: 'search', color: 'var(--primary-color)', bg: 'var(--primary-light)', title: 'Recherchez', desc: "Parcourez notre catalogue ou localisez un atelier près de chez vous en quelques secondes." },
  { n: '02', icon: 'calendar-check', color: 'var(--primary-color)', bg: 'var(--primary-light)', title: 'Réservez', desc: "Choisissez le créneau de votre choix, échangez en direct et validez la commande." },
  { n: '03', icon: 'credit-card', color: 'var(--primary-color)', bg: 'var(--primary-light)', title: 'Payez & Profitez', desc: "Payez en toute sécurité via T-money ou Flooz. Laissez une note après le service." },
];

export const TESTIMONIALS = [
  { name: 'Koffi Mensah', role: 'Client (Lomé)', text: "J'ai trouvé un électricien certifié en moins de 15 minutes pour dépanner mon compteur. Service client réactif et prestataire très professionnel !", rating: 5, avatar: 'KM' },
  { name: 'Abla Lawson', role: 'Prestataire Coiffure (Kara)', text: "Depuis que j'ai inscrit mon salon de coiffure sur Service Market, mon carnet de rendez-vous est toujours plein. L'application est vraiment simple à utiliser.", rating: 5, avatar: 'AL' },
  { name: 'Folly Amegan', role: 'Client (Kpalimé)', text: "Très pratique pour trouver des artisans de confiance au Togo. Le système de géolocalisation sur carte m'a permis de trouver un plombier juste dans mon quartier.", rating: 4, avatar: 'FA' }
];

export const FAQS = [
  { q: "Comment fonctionne la réservation ?", a: "C'est simple ! Recherchez le service souhaité, choisissez un prestataire, sélectionnez la date de rendez-vous, puis effectuez le paiement en ligne sécurisé par Flooz ou T-Money." },
  { q: "Les prestataires sont-ils vérifiés ?", a: "Oui, tous les profils de nos prestataires passent par une vérification administrative stricte. Nous exigeons une pièce d'identité valide et vérifions leurs compétences et avis précédents." },
  { q: "Quels sont les moyens de paiement acceptés ?", a: "Nous acceptons les paiements mobiles locaux largement utilisés au Togo, notamment T-Money (TMix) et Moov Money (Flooz)." },
  { q: "Que faire en cas de problème avec une prestation ?", a: "Notre service client est à votre disposition 24/7. Vous pouvez le contacter via le chatbot intégré ou directement par e-mail/téléphone pour signaler tout incident et réclamer un remboursement." }
];
