/* File d'envoi hors connexion : les demandes faites sans réseau (message de chat,
   réservation rapide) sont gardées sur le téléphone et envoyées automatiquement
   dès que la connexion revient. Les fichiers (note vocale) restent sur l'appareil
   jusqu'à l'envoi. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import api from '../api/axios';
import { emit } from '../utils/events';

let compteActif = null; // les envois en attente appartiennent au compte qui les a faits

const CLE = 'sm_file_attente';
const MAX_ELEMENTS = 30;
const MAX_TENTATIVES = 5;
let envoiEnCours = false;

async function lire() {
  try {
    return JSON.parse((await AsyncStorage.getItem(CLE)) || '[]');
  } catch (e) {
    return [];
  }
}

const ecrire = (liste) => AsyncStorage.setItem(CLE, JSON.stringify(liste.slice(-MAX_ELEMENTS)));

/** Vrai si l'erreur axios vient d'une absence de réseau (et non d'un refus du serveur). */
export const erreurReseau = (err) => !!err && !err.response;

/**
 * Met une requête en attente.
 * @param {object} el { type, url, donnees?, fichiers?: [{ champ, uri, name, type }], libelle }
 */
export async function mettreEnAttente(el) {
  const liste = await lire();
  liste.push({ ...el, compte: compteActif, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, tentatives: 0, cree: Date.now() });
  await ecrire(liste);
  emit('file_attente', { taille: liste.length });
}

export async function tailleFile() {
  return (await lire()).length;
}

function corps(el) {
  if (!el.fichiers?.length) return [el.donnees || {}, undefined];
  const fd = new FormData();
  Object.entries(el.donnees || {}).forEach(([k, v]) => v != null && fd.append(k, String(v)));
  el.fichiers.forEach((f) => fd.append(f.champ, { uri: f.uri, name: f.name, type: f.type }));
  return [fd, { headers: { 'Content-Type': 'multipart/form-data' } }];
}

/** Envoie tout ce qui attend. Les éléments refusés par le serveur (4xx) sont abandonnés. */
export async function viderFile() {
  if (envoiEnCours) return;
  envoiEnCours = true;
  try {
    let liste = await lire();
    const restants = [];
    for (const el of liste) {
      // Jamais envoyé avec la session d'un autre compte
      if (!compteActif) {
        restants.push(el);
        continue;
      }
      if (el.compte !== compteActif) continue; // autre compte (ou inconnu) : abandonné
      try {
        const [donnees, config] = corps(el);
        const res = await api.post(el.url, donnees, config);
        emit('file_attente_envoye', { element: el, reponse: res.data });
      } catch (err) {
        if (erreurReseau(err) && el.tentatives + 1 < MAX_TENTATIVES) {
          restants.push({ ...el, tentatives: el.tentatives + 1 });
          // Toujours hors ligne : inutile d'essayer les suivants maintenant
          const index = liste.indexOf(el);
          restants.push(...liste.slice(index + 1));
          break;
        }
        emit('file_attente_echec', { element: el, message: err?.response?.data?.error });
      }
    }
    // Des éléments ajoutés pendant l'envoi ne doivent pas être perdus
    const actuelle = await lire();
    const traites = new Set(liste.map((e) => e.id));
    await ecrire([...restants, ...actuelle.filter((e) => !traites.has(e.id))]);
    emit('file_attente', { taille: restants.length });
  } finally {
    envoiEnCours = false;
  }
}

/** Vide la file (à la déconnexion) : rien n'est envoyé plus tard avec un autre compte. */
export async function viderPourDeconnexion() {
  compteActif = null;
  await AsyncStorage.removeItem(CLE).catch(() => {});
}

/** À appeler à la connexion : vide la file à chaque retour du réseau. */
export function surveillerConnexion(idCompte) {
  compteActif = idCompte || null;
  viderFile();
  return NetInfo.addEventListener((etat) => {
    if (etat.isConnected && etat.isInternetReachable !== false) viderFile();
  });
}
