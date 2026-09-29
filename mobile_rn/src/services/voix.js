/* Lecture à voix haute des textes de l'application.
   - Français / anglais : synthèse vocale du téléphone (expo-speech).
   - Éwé / kabiyè : enregistrements pré-générés (voix MMS-TTS de Meta), car les
     téléphones n'ont pas de voix dans ces langues. Sans enregistrement pour une
     clé, le texte français est lu. */
import * as Speech from 'expo-speech';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import VOIX_ENREGISTREES from '../i18n/voix';
import fr from '../i18n/fr';

const LANGUE_SYNTHESE = { fr: 'fr-FR', en: 'en-US' };
let lecteur = null;
let abonnement = null;
let jeton = 0; // invalide une lecture en cours quand une nouvelle commence
let finEnCours = null; // prévient le bouton de la lecture interrompue

export function arreterLecture() {
  jeton += 1;
  const fin = finEnCours;
  finEnCours = null;
  fin?.();
  Speech.stop();
  abonnement?.remove();
  abonnement = null;
  if (lecteur) {
    try {
      lecteur.remove();
    } catch (e) {}
    lecteur = null;
  }
}

function jouerFichiers(sources, monJeton, fin) {
  if (monJeton !== jeton) return;
  if (!sources.length) {
    fin?.();
    return;
  }
  const [source, ...suite] = sources;
  lecteur = createAudioPlayer(source);
  abonnement = lecteur.addListener('playbackStatusUpdate', (etat) => {
    if (etat.didJustFinish && monJeton === jeton) {
      abonnement?.remove();
      lecteur?.remove();
      lecteur = null;
      jouerFichiers(suite, monJeton, fin);
    }
  });
  lecteur.play();
}

/**
 * Lit une liste de clés de traduction dans la langue choisie.
 * @param {string[]} cles
 * @param {string} langue code de langue de l'application
 * @param {(cle: string) => string} t fonction de traduction
 * @param {() => void} [fin] appelée à la fin de la lecture
 */
export async function lireCles(cles, langue, t, fin) {
  arreterLecture();
  const monJeton = jeton;
  finEnCours = fin;
  await setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
  const enregistrees = VOIX_ENREGISTREES[langue];
  if (enregistrees && cles.every((c) => enregistrees[c])) {
    jouerFichiers(cles.map((c) => enregistrees[c]), monJeton, fin);
    return;
  }
  const synthese = LANGUE_SYNTHESE[langue];
  const texte = cles.map((c) => (synthese ? t(c) : fr[c] || c)).join('. ');
  Speech.speak(texte, { language: synthese || 'fr-FR', rate: 0.95, onDone: fin, onStopped: fin });
}

/**
 * Lit toute une page, bloc par bloc (une phrase par bloc de texte affiché).
 * Anglais : voix anglaise ; autres langues : voix française (les téléphones n'ont
 * pas de voix éwé ou kabiyè, les blocs sont alors fournis en français).
 */
export function lirePage(blocs, langue, fin) {
  arreterLecture();
  const monJeton = jeton;
  finEnCours = fin;
  setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
  const voix = langue === 'en' ? 'en-US' : 'fr-FR';
  const terminer = () => {
    if (monJeton !== jeton) return;
    finEnCours = null;
    fin?.();
  };
  blocs.forEach((bloc, i) => {
    Speech.speak(bloc, { language: voix, rate: 0.95, onDone: i === blocs.length - 1 ? terminer : undefined, onError: terminer });
  });
}

/** Lit un texte libre (français ou anglais uniquement). */
export function lireTexte(texte, langue, fin) {
  arreterLecture();
  Speech.speak(texte, { language: LANGUE_SYNTHESE[langue] || 'fr-FR', rate: 0.95, onDone: fin, onStopped: fin });
}
