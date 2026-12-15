/* Mes courses (demandeur) : suivi, livreur, code de livraison. */
import React, { useCallback, useState } from 'react';
import { View, Text, Linking, StyleSheet } from 'react-native';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import { Ecran, Carte, Bouton, Vide, Chargement, Statut, Ligne, fcfa, erreurApi } from '../../components/ui';
import { STATUTS_COURSE } from '../materiaux/constantes';
import { CodeRemise, TYPES_CODE } from '../../components/CodeRemise';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import { TEXTE } from '../../theme/mesures';
import api from '../../api/axios';
import { tr } from '../../i18n';
import useTempsReel, { notificationDe } from '../../hooks/useTempsReel';
import { unSeul } from '../../utils/unSeul';

export default function MesCoursesScreen({ navigation }) {
  const { theme } = useTheme();
  const { showToast, showConfirm } = useNotification();
  const [courses, setCourses] = useState(null);
  const [rafraichir, setRafraichir] = useState(false);

  const charger = useCallback(async () => {
    try {
      const r = await api.get('/commerce/courses/', { params: { role: 'demandeur' } });
      setCourses(Array.isArray(r.data) ? r.data : r.data?.results || []);
    } catch (err) {
      setCourses([]);
      showToast(erreurApi(err), 'error');
    } finally {
      setRafraichir(false);
    }
  }, [showToast]);

  useFocusEffect(useCallback(() => void charger(), [charger]));
  // Temps réel (écran affiché) : nouvelle offre, commande ou course → liste relue
  useTempsReel(charger, { filtre: notificationDe('reservation'), actif: useIsFocused() });

  const annuler = (c) => unSeul(`course-${c.id}`, async () => {
    if (!(await showConfirm(tr('Annuler cette course ?'), tr('Annuler')))) return;
    try {
      const r = await api.post(`/commerce/courses/${c.id}/annuler/`);
      if (r.data?.id === c.id) setCourses((liste) => (liste || []).map((x) => (x.id === c.id ? r.data : x)));
      else charger();
    } catch (err) {
      showToast(erreurApi(err), 'error');
    }
  });

  return (
    <Ecran navigation={navigation} titre={tr('Mes courses')} onRefresh={() => { setRafraichir(true); charger(); }} refreshing={rafraichir}>
      <Bouton titre={tr('Faire livrer un objet')} icone="bicycle" onPress={() => navigation.navigate('NouvelleCourse')} />
      {courses === null ? (
        <Chargement />
      ) : !courses.length ? (
        <Vide icone="bicycle-outline" texte={tr('Aucune course. Un zémidjan inscrit peut récupérer une pièce chez un fournisseur pour vous.')} />
      ) : (
        courses.map((c) => {
          const [texte, couleur] = STATUTS_COURSE[c.statut] || STATUTS_COURSE.en_attente;
          return (
            <Carte key={c.id}>
              <View style={s.ligneEntre}>
                <View style={s.flex}>
                  <Text style={[s.titre, { color: theme.textMain }]} numberOfLines={2}>{c.description}</Text>
                  <Text style={[s.mini, { color: theme.textSub }]}>{c.reference}</Text>
                </View>
                <Statut texte={tr(texte)} couleur={couleur} />
              </View>
              <Ligne icone="arrow-up-circle-outline">{tr('Prendre : {0}', [c.adresse_depart])}</Ligne>
              <Ligne icone="arrow-down-circle-outline">{tr('Livrer : {0}', [c.adresse_arrivee])}</Ligne>
              <Ligne icone="cash-outline">{fcfa(c.a_payer ?? c.prix)} · {c.distance_km} {tr('km')}</Ligne>
              {c.remise_fidelite ? <Ligne icone="gift-outline">{tr('Bon de livraison fidélité : −{0}', [fcfa(c.remise_fidelite)])}</Ligne> : null}
              {c.livreur && (
                <>
                  <Ligne icone="bicycle">{tr(c.livreur.nom)} · {c.livreur.vehicule} {c.livreur.immatriculation}</Ligne>
                  {c.livreur.telephone ? (
                    <Bouton titre={tr('Appeler le livreur')} icone="call" variante="clair" onPress={() => Linking.openURL(`tel:${c.livreur.telephone}`)} />
                  ) : null}
                </>
              )}
              {c.code_livraison && ['acceptee', 'recuperee'].includes(c.statut) && (
                <CodeRemise libelle={tr('Code à donner au livreur à l’arrivée')} code={c.code_livraison} type={TYPES_CODE.LIVRAISON} reference={c.reference} />
              )}
              {c.statut === 'en_attente' && <Bouton titre={tr('Annuler')} icone="close-circle" variante="danger" onPress={() => annuler(c)} />}
            </Carte>
          );
        })
      )}
    </Ecran>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  // Titre puis état en dessous : un long nom n'est jamais coupé
  ligneEntre: { gap: 8, alignItems: 'flex-start' },
  titre: { fontWeight: '800', fontSize: TEXTE.corps },
  mini: { fontSize: TEXTE.petit },
});
