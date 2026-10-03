import { lireJetonStocke } from './jetons';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import api from '../api/axios';

/**
 * Télécharge le relevé des transactions (authentifié) puis ouvre la feuille de partage
 * (enregistrer, imprimer, envoyer). periode : 'semaine' | 'mois' | 'annee' | null (tout) ;
 * format : 'pdf' | 'csv' (tableur). Le fichier reste dans le cache de l'app.
 */
export async function telechargerReleve({ periode = null, format = 'pdf' } = {}) {
  const token = await lireJetonStocke();
  const base = (api.defaults.baseURL || '').replace(/\/?$/, '/');
  const params = new URLSearchParams();
  if (periode) params.append('periode', periode);
  if (format === 'csv') params.append('fichier', 'csv');
  const url = `${base}paiements/releve-pdf/${params.toString() ? `?${params}` : ''}`;
  const destination = new File(Paths.cache, `releve-servicemarket-${periode || 'complet'}.${format}`);

  const fichier = await File.downloadFileAsync(url, destination, {
    headers: { Authorization: `Bearer ${token}` },
    idempotent: true,
  });

  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("Le partage de fichiers n'est pas disponible sur cet appareil.");
  }
  await Sharing.shareAsync(fichier.uri, {
    mimeType: format === 'csv' ? 'text/csv' : 'application/pdf',
    UTI: format === 'csv' ? 'public.comma-separated-values-text' : 'com.adobe.pdf',
    dialogTitle: 'Relevé de transactions',
  });
}
