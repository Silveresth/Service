/* Blocage du correspondant : état, blocage et déblocage. Seule la personne qui a bloqué voit
   l'état « bloqué » ; l'autre reçoit un refus du serveur si elle écrit ou appelle. */
import { useEffect, useState } from 'react';
import api from '../../../api/axios';
import { useNotification } from '../../../context/NotificationContext';
import { apiError, extractList } from '../../../utils/reservation';
import { tr } from '../../../i18n';

export default function useBlocage(compteId, nom) {
  const { showToast, showConfirm } = useNotification();
  const [bloque, setBloque] = useState(false);

  useEffect(() => {
    if (!compteId) return undefined;
    let actif = true;
    api
      .get('/blocages/')
      .then((res) => actif && setBloque(extractList(res.data).some((b) => b.compte?.id === compteId)))
      .catch(() => {}); // hors connexion : le serveur refusera de toute façon l'envoi
    return () => {
      actif = false;
    };
  }, [compteId]);

  const bloquer = async () => {
    const question = tr('Bloquer {0} ? Vous ne pourrez plus échanger de messages, d’appels ni de réservations. Vos réservations en cours ne sont pas annulées.', [nom]);
    if (!(await showConfirm(question, tr('Bloquer')))) return;
    try {
      await api.post('/blocages/', { compte: compteId });
      setBloque(true);
      showToast(tr('Personne bloquée.'), 'success');
    } catch (err) {
      showToast(apiError(err, tr('Blocage impossible.')), 'error');
    }
  };

  const debloquer = async () => {
    try {
      await api.delete(`/blocages/${compteId}/`);
      setBloque(false);
      showToast(tr('Personne débloquée.'), 'success');
    } catch (err) {
      showToast(apiError(err, tr('Déblocage impossible.')), 'error');
    }
  };

  return { bloque, bloquer, debloquer };
}
