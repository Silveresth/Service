import React from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const sansAccents = (t) =>
  String(t || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

// Mot-clé du nom de catégorie → icône du métier (MaterialCommunityIcons).
// Ordre important : les termes les plus précis d'abord.
const REGLES = [
  [['electromenager', 'frigo', 'refrigerat'], 'washing-machine'],
  [['clim', 'froid', 'frigori'], 'air-conditioner'],
  [['plomb', 'sanitaire', 'fuite'], 'pipe-wrench'],
  [['electri', 'courant', 'cablage'], 'flash'],
  [['solaire', 'panneau'], 'solar-panel'],
  [['menuis', 'ebenis', 'bois'], 'hand-saw'],
  [['macon', 'btp', 'construction'], 'wall'],
  [['carrel', 'revetement'], 'floor-plan'],
  [['peint'], 'format-paint'],
  [['soud', 'metal', 'ferronn'], 'fire'],
  [['serrur', 'cle'], 'key-variant'],
  [['vitr'], 'window-closed-variant'],
  [['lavage auto', 'car wash'], 'car-wash'],
  [['mecani', 'garage', 'auto'], 'car-wrench'],
  [['moto'], 'motorbike'],
  [['demenag'], 'truck'],
  [['livraison', 'colis', 'coursier'], 'package-variant-closed'],
  [['transport'], 'truck-delivery'],
  [['nettoy', 'menage', 'entretien'], 'broom'],
  [['jardin', 'espaces verts'], 'shovel'],
  [['piscine'], 'pool'],
  [['informati', 'ordinateur', 'reseau', 'web'], 'laptop'],
  [['telephon', 'smartphone'], 'cellphone'],
  [['tele', 'tv', 'antenne'], 'television'],
  [['alarme', 'camera', 'video surveillance', 'videosurveillance'], 'cctv'],
  [['securite', 'gardien'], 'shield-lock'],
  [['coiff', 'barb'], 'content-cut'],
  [['maquill', 'esthet', 'beaute', 'onglerie'], 'lipstick'],
  [['coutur', 'mode', 'tailleur', 'retouche'], 'needle'],
  [['repass', 'pressing', 'blanchiss'], 'iron'],
  [['photo'], 'camera'],
  [['cours', 'formation', 'soutien', 'repetit'], 'school'],
  [['cuisin', 'traiteur', 'patiss'], 'chef-hat'],
  [['sante', 'bien-etre', 'bien etre', 'massage', 'infirm'], 'heart-pulse'],
  [['coach', 'sport', 'fitness'], 'dumbbell'],
  [['baby', 'nounou', 'enfant', 'garde d\'enfant'], 'baby-carriage'],
  [['animaux', 'animal', 'veterin'], 'paw'],
  [['compta', 'fiscal', 'finance'], 'calculator'],
  [['tradu', 'redact'], 'translate'],
  [['juridi', 'avocat', 'notai'], 'scale-balance'],
  [['secretar', 'impression', 'imprim'], 'printer'],
  [['evenement', 'dj', 'musique', 'sono'], 'music'],
  [['decor', 'interieur'], 'sofa'],
  [['gaz'], 'gas-cylinder'],
  [['bricol', 'depann', 'reparat'], 'hammer-wrench'],
];

export function iconeCategorie(nom) {
  const n = sansAccents(nom);
  for (const [mots, icone] of REGLES) {
    if (mots.some((m) => n.includes(m))) return icone;
  }
  return 'toolbox';
}

/** Icône de métier d'une catégorie (nom de la catégorie en entrée). */
export function CategoryIcon({ nom, size = 22, color }) {
  return <MaterialCommunityIcons name={iconeCategorie(nom)} size={size} color={color} />;
}
