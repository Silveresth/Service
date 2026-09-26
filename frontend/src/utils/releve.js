import api from '../api/axios';

/** Télécharge le relevé PDF des transactions de l'utilisateur connecté. */
export async function telechargerReleve(annee) {
  const res = await api.get('/paiements/releve-pdf/', {
    params: annee ? { annee } : {},
    responseType: 'blob',
  });
  const url = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
  const lien = document.createElement('a');
  lien.href = url;
  lien.download = `releve-servicemarket-${annee || 'complet'}.pdf`;
  document.body.appendChild(lien);
  lien.click();
  lien.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
