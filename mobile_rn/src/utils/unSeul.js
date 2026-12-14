/* Protection contre le double appui : tant qu'une action est en cours, un second appui
   (doigt qui tremble, réseau lent) est ignoré. Sans cela, deux appuis rapides avant que le
   bouton passe en « chargement » créaient deux réservations, deux commandes ou deux paiements. */
import { useRef } from 'react';

const enCours = new Set();

/** Exécute action() sauf si une action de même clé est déjà en cours (renvoie alors undefined). */
export async function unSeul(cle, action) {
  if (enCours.has(cle)) return undefined;
  enCours.add(cle);
  try {
    return await action();
  } finally {
    enCours.delete(cle);
  }
}

/** Version composant : renvoie un gestionnaire d'appui qui ignore les appuis pendant
 * qu'onPress (s'il renvoie une promesse) n'est pas terminé. */
export function useAppuiUnique(onPress) {
  const occupe = useRef(false);
  return (...args) => {
    if (occupe.current || !onPress) return undefined;
    const resultat = onPress(...args);
    if (resultat && typeof resultat.then === 'function') {
      occupe.current = true;
      resultat.finally(() => {
        occupe.current = false;
      }).catch(() => {});
    }
    return resultat;
  };
}
