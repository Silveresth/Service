/* Lecture à voix haute des textes de l'application.
   - Français / anglais : synthèse vocale du téléphone (expo-speech).
   - Éwé / kabiyè : enregistrements de locuteurs natifs (les téléphones n'ont pas de voix
     dans ces langues), branchés par scripts/voix_natives.py :
       · textes du guide et de l'accueil : embarqués dans l'application (i18n/voix/index.js) ;
       · textes des écrans : servis par le serveur, gardés sur le téléphone après la
         première écoute (i18n/voix/disponibles.json).
     Tant qu'un texte n'a pas d'enregistrement (et pour les noms, montants, adresses), il est
     lu en français par la voix du téléphone. Les anciennes voix de synthèse MMS-TTS (licence
     non commerciale) ne sont plus utilisées. */
import * as Speech from 'expo-speech';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { Directory, File, Paths } from 'expo-file-system';
import VOIX_ENREGISTREES from '../i18n/voix';
import DISPONIBLES from '../i18n/voix/disponibles.json';
import fr from '../i18n/fr';
import ee from '../i18n/ee';
import kbp from '../i18n/kbp';
import textesEe from '../i18n/textes/ee';
import textesKbp from '../i18n/textes/kbp';
import api from '../api/axios';

const LANGUE_SYNTHESE = { fr: 'fr-FR', en: 'en-US' };
const CLES = { ee, kbp }; // dictionnaires à clés (guide, accueil…)
const TEXTES = { ee: textesEe, kbp: textesKbp }; // dictionnaires « texte français → traduction »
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
    } catch {}
    lecteur = null;
  }
}

/** Empreinte d'un texte français (FNV-1a 32 bits, identique à scripts/generer_voix_textes.py). */
export function empreinte(texte) {
  let h = 0x811c9dc5;
  for (const caractere of texte) {
    h ^= caractere.codePointAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

// Index inverses « texte affiché → clé / texte français », construits à la première lecture
const inverses = {};
function inverse(langue) {
  if (!inverses[langue]) {
    const parCle = new Map(Object.entries(CLES[langue] || {}).map(([cle, t]) => [t.trim(), cle]));
    const parTexte = new Map(Object.entries(TEXTES[langue] || {}).map(([f, t]) => [t.trim(), f]));
    inverses[langue] = { parCle, parTexte, disponibles: new Set(DISPONIBLES[langue] || []) };
  }
  return inverses[langue];
}

const racineVoix = () => {
  const base = (api.defaults.baseURL || 'https://apk-back.onrender.com/api/').replace(/\/api\/?$/, '');
  return `${base}/static/voix`;
};

/** Enregistrement serveur gardé en cache sur le téléphone (téléchargé une seule fois). */
async function fichierCache(langue, nom) {
  const dossier = new Directory(Paths.cache, 'voix', langue);
  if (!dossier.exists) dossier.create({ intermediates: true, idempotent: true });
  const fichier = new File(dossier, `${nom}.mp3`);
  if (fichier.exists && fichier.size > 0) return fichier.uri;
  const telecharge = await File.downloadFileAsync(`${racineVoix()}/${langue}/${nom}.mp3`, fichier, { idempotent: true });
  return telecharge.uri;
}

/**
 * Transforme les morceaux de texte affichés en éléments à jouer :
 * { source } (enregistrement) ou { texte } (voix du téléphone).
 */
function planifier(morceaux, langue) {
  const { parCle, parTexte, disponibles } = inverse(langue);
  const embarques = VOIX_ENREGISTREES[langue] || {};
  return morceaux.map((m) => {
    const t = m.trim();
    const cle = parCle.get(t);
    if (cle && embarques[cle]) return { source: embarques[cle] };
    const francais = parTexte.get(t);
    if (francais && disponibles.has(empreinte(francais))) return { distant: empreinte(francais), repli: francais };
    return { texte: francais || t };
  });
}

/** Joue une suite d'éléments ; le suivant est téléchargé pendant la lecture du courant. */
function jouerSuite(elements, langue, monJeton, fin) {
  const prets = new Map(); // index → promesse de l'URI locale
  const preparer = (i) => {
    const el = elements[i];
    if (el?.distant && !prets.has(i)) prets.set(i, fichierCache(langue, el.distant).catch(() => null));
  };

  const suivant = async (i) => {
    if (monJeton !== jeton) return;
    if (i >= elements.length) {
      finEnCours = null;
      fin?.();
      return;
    }
    preparer(i);
    preparer(i + 1);
    preparer(i + 2);
    const el = elements[i];
    let source = el.source;
    if (el.distant) {
      const uri = await prets.get(i);
      if (monJeton !== jeton) return;
      source = uri ? { uri } : null;
    }
    if (!source) {
      // Pas d'enregistrement (ou hors connexion) : voix du téléphone
      Speech.speak(el.texte || el.repli, { language: 'fr-FR', rate: 0.95, onDone: () => suivant(i + 1), onError: () => suivant(i + 1) });
      return;
    }
    lecteur = createAudioPlayer(source);
    abonnement = lecteur.addListener('playbackStatusUpdate', (etat) => {
      if (etat.didJustFinish && monJeton === jeton) {
        abonnement?.remove();
        lecteur?.remove();
        lecteur = null;
        suivant(i + 1);
      }
    });
    lecteur.play();
  };
  suivant(0);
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
    jouerSuite(cles.map((c) => ({ source: enregistrees[c] })), langue, monJeton, fin);
    return;
  }
  const synthese = LANGUE_SYNTHESE[langue];
  const texte = cles.map((c) => (synthese ? t(c) : fr[c] || c)).join('. ');
  Speech.speak(texte, { language: synthese || 'fr-FR', rate: 0.95, onDone: fin, onStopped: fin });
}

/**
 * Lit toute une page. `blocs` : liste de blocs de texte affichés, chaque bloc étant
 * une liste de morceaux (un morceau = un texte traduit ou une valeur).
 * Éwé / kabiyè : même voix que le guide ; français / anglais : voix du téléphone.
 */
export async function lirePage(blocs, langue, fin) {
  arreterLecture();
  const monJeton = jeton;
  finEnCours = fin;
  await setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
  if (monJeton !== jeton) return;
  if (CLES[langue]) {
    jouerSuite(planifier(blocs.flat(), langue), langue, monJeton, fin);
    return;
  }
  const voix = LANGUE_SYNTHESE[langue] || 'fr-FR';
  const terminer = () => {
    if (monJeton !== jeton) return;
    finEnCours = null;
    fin?.();
  };
  blocs.forEach((bloc, i) => {
    Speech.speak(bloc.join(' '), { language: voix, rate: 0.95, onDone: i === blocs.length - 1 ? terminer : undefined, onError: terminer });
  });
}

/** Lit un texte libre (français ou anglais uniquement). */
export function lireTexte(texte, langue, fin) {
  arreterLecture();
  Speech.speak(texte, { language: LANGUE_SYNTHESE[langue] || 'fr-FR', rate: 0.95, onDone: fin, onStopped: fin });
}
