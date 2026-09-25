import AsyncStorage from '@react-native-async-storage/async-storage';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import api from '../api/axios';

/**
 * Télécharge le relevé PDF des transactions (authentifié) puis ouvre la feuille
 * de partage (enregistrer, imprimer, envoyer). Le fichier reste dans le cache de l'app.
 */
export async function telechargerReleve(annee) {
  const token = await AsyncStorage.getItem('token');
  const base = (api.defaults.baseURL || '').replace(/\/?$/, '/');
  const url = `${base}paiements/releve-pdf/${annee ? `?annee=${annee}` : ''}`;
  const destination = new File(Paths.cache, `releve-servicemarket-${annee || 'complet'}.pdf`);

  const fichier = await File.downloadFileAsync(url, destination, {
    headers: { Authorization: `Bearer ${token}` },
    idempotent: true,
  });

  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("Le partage de fichiers n'est pas disponible sur cet appareil.");
  }
  await Sharing.shareAsync(fichier.uri, {
    mimeType: 'application/pdf',
    UTI: 'com.adobe.pdf',
    dialogTitle: 'Relevé de transactions',
  });
}
