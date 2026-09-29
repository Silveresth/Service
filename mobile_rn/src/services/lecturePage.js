/* Lecture à voix haute de toute la page affichée.
   Le texte est relevé dans l'arbre d'affichage de React (textes réellement à
   l'écran : titres, boutons, noms, prix, statuts…) pour l'écran dont la route est
   donnée. Aucune liste à maintenir : toute nouvelle page est lisible d'office. */
import { tr } from '../i18n';

const TAG_HOST_ROOT = 3;
const TAG_HOST_TEXT = 6;

/** Nœud interne de React associé à un élément natif (clé privée, variable selon l'architecture). */
function noeudReact(instance) {
  if (!instance) return null;
  const cles = [...Object.getOwnPropertyNames(instance), ...Object.getOwnPropertySymbols(instance)];
  for (const cle of cles) {
    const v = instance[cle];
    if (v && typeof v === 'object' && 'return' in v && 'memoizedProps' in v && 'tag' in v) return v;
    // Architecture Fabric : { canonical: { internalInstanceHandle } }
    const h = v?.internalInstanceHandle || v?.canonical?.internalInstanceHandle;
    if (h && 'return' in h) return h;
  }
  return null;
}

/** Racine de l'arbre actuellement affiché (et non une copie de travail périmée). */
function racineCourante(noeud) {
  let n = noeud;
  while (n?.return) n = n.return;
  return n?.tag === TAG_HOST_ROOT ? n.stateNode?.current || n : n;
}

function trouverEcran(racine, cleRoute) {
  const pile = [racine];
  while (pile.length) {
    const n = pile.pop();
    if (!n) continue;
    if (n.memoizedProps?.route?.key === cleRoute && n.memoizedProps?.navigation) return n;
    if (n.sibling) pile.push(n.sibling);
    if (n.child) pile.push(n.child);
  }
  return null;
}

/** Textes visibles de l'écran, dans l'ordre d'affichage : une liste de blocs (un bloc
    par zone de texte), chaque bloc étant la liste de ses morceaux (texte traduit, valeur…). */
function releverTextes(ecran) {
  const blocs = [];
  let parentPrecedent = null;
  const parcourir = (n) => {
    for (let c = n; c; c = c.sibling) {
      if (c.tag === TAG_HOST_TEXT && typeof c.memoizedProps === 'string') {
        const texte = c.memoizedProps.trim();
        const parent = c.return;
        if (texte) {
          if (parent === parentPrecedent && blocs.length) blocs[blocs.length - 1].push(texte);
          else blocs.push([texte]);
          parentPrecedent = parent;
        }
      }
      // Élément masqué (display: none) : ignoré
      const style = c.memoizedProps?.style;
      const masque = style && typeof style === 'object' && !Array.isArray(style) && style.display === 'none';
      if (c.child && !masque) parcourir(c.child);
    }
  };
  parcourir(ecran.child);
  // Les icônes (caractères privés des polices d'icônes) et les doublons ne sont pas lus
  const lisibles = blocs
    .map((b) => b.filter((m) => /[\p{L}\p{N}]/u.test(m)))
    .filter((b) => b.length);
  return lisibles.filter((b, i) => i === 0 || b.join(' ') !== lisibles[i - 1].join(' '));
}

/**
 * Textes à lire pour l'écran de la route donnée.
 * @param instance élément natif situé dans l'écran (ex. l'en-tête)
 * @param cleRoute route.key de l'écran
 */
export function textesDeLaPage(instance, cleRoute) {
  try {
    const noeud = noeudReact(instance);
    const ecran = noeud && trouverEcran(racineCourante(noeud), cleRoute);
    if (!ecran) return [];
    return releverTextes(ecran);
  } catch (e) {
    console.warn('[lecture] relevé impossible', e);
    return [];
  }
}

export const MESSAGE_VIDE = () => tr('Rien à lire sur cette page.');
