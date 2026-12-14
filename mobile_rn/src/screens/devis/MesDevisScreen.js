/* Mes demandes de devis (client) : les offres reçues, de la moins chère à la plus chère. */
import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import { Ecran, Carte, Bouton, Vide, Chargement, Statut, Ligne, fcfa, erreurApi } from '../../components/ui';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import api from '../../api/axios';
import { ESPACE, RAYON, TEXTE } from '../../theme/mesures';
import { tr } from '../../i18n';
import useTempsReel, { notificationDe } from '../../hooks/useTempsReel';
import { unSeul } from '../../utils/unSeul';

const STATUTS = {
  ouverte: ['En attente de prix', 'orange'],
  attribuee: ['Artisan choisi', 'vert'],
  fermee: ['Annulée', 'gris'],
  expiree: ['Expirée', 'gris'],
};

export default function MesDevisScreen({ navigation }) {
  const { theme } = useTheme();
  const { showToast, showConfirm } = useNotification();
  const [demandes, setDemandes] = useState(null);
  const [rafraichir, setRafraichir] = useState(false);
  const [choix, setChoix] = useState(null);

  const charger = useCallback(async () => {
    try {
      const r = await api.get('/devis/');
      setDemandes(r.data);
    } catch (err) {
      setDemandes((d) => d || []);
      showToast(erreurApi(err), 'error');
    } finally {
      setRafraichir(false);
    }
  }, [showToast]);

  useFocusEffect(useCallback(() => void charger(), [charger]));
  // Temps réel (écran affiché) : nouvelle offre, commande ou course → liste relue
  useTempsReel(charger, { filtre: notificationDe('reservation'), actif: useIsFocused() });

  const accepter = (demande, offre) => unSeul(`devis-${demande.id}`, async () => {
    const ok = await showConfirm(tr('Choisir {0} pour {1} ?', [offre.prestataire.nom, fcfa(offre.montant)]), tr('Choisir cet artisan'));
    if (!ok) return;
    setChoix(offre.id);
    try {
      const r = await api.post(`/devis/${demande.id}/offres/${offre.id}/accepter/`);
      showToast(tr('Artisan choisi : discutez des détails avec lui.'), 'success');
      navigation.navigate('Chat', { reservationId: r.data.reservation_id });
    } catch (err) {
      showToast(erreurApi(err), 'error');
    } finally {
      setChoix(null);
    }
  });

  const annuler = (demande) => unSeul(`devis-${demande.id}`, async () => {
    if (!(await showConfirm(tr('Annuler cette demande de devis ?'), tr('Annuler')))) return;
    try {
      await api.post(`/devis/${demande.id}/annuler/`);
      charger();
    } catch (err) {
      showToast(erreurApi(err), 'error');
    }
  });

  return (
    <Ecran navigation={navigation} titre={tr('Mes prix sur photo')} onRefresh={() => { setRafraichir(true); charger(); }} refreshing={rafraichir}>
      <Bouton titre={tr('Nouvelle demande')} icone="camera" onPress={() => navigation.navigate('DemandeDevis')} />
      {demandes === null ? (
        <Chargement />
      ) : !demandes.length ? (
        <Vide icone="camera-outline" texte={tr('Aucune demande. Envoyez des photos de votre problème pour recevoir plusieurs prix.')} />
      ) : (
        demandes.map((d) => {
          const [texte, couleur] = STATUTS[d.statut] || STATUTS.fermee;
          return (
            <Carte key={d.id}>
              <View style={s.ligneEntre}>
                <Text style={[s.categorie, { color: theme.textMain }]}>{tr(d.categorie_nom)}</Text>
                <Statut texte={tr(texte)} couleur={couleur} />
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.photos}>
                {d.photos.map((uri) => (
                  <Image key={uri} source={{ uri }} style={s.photo} />
                ))}
              </ScrollView>
              {d.description ? <Text style={[s.normal, { color: theme.textMuted }]}>{d.description}</Text> : null}

              {d.offres.length === 0 && d.statut === 'ouverte' && (
                <Ligne icone="time-outline">{tr('Les artisans proches sont prévenus. Leurs prix arriveront ici.')}</Ligne>
              )}
              {d.offres.map((o) => (
                <View key={o.id} style={[s.offre, { borderTopColor: theme.border }]}>
                  <View style={s.offreEntete}>
                    <Text style={[s.artisan, { color: theme.textMain }]}>{tr(o.prestataire.nom)}</Text>
                    <Text style={[s.montant, { color: theme.primary }]}>{fcfa(o.montant)}</Text>
                  </View>
                  <Text style={[s.petit, { color: theme.textSub }]}>
                    {tr(o.prestataire.specialite)}
                    {o.delai ? ` · ${o.delai}` : ''}
                  </Text>
                  {o.message ? <Text style={[s.normal, { color: theme.textMuted }]}>{o.message}</Text> : null}
                  {d.statut === 'ouverte' && <Bouton titre={tr('Choisir cet artisan')} icone="checkmark-circle" onPress={() => accepter(d, o)} chargement={choix === o.id} style={s.choisir} />}
                  {o.statut === 'acceptee' && <Statut texte={tr('Choisi')} couleur="vert" />}
                </View>
              ))}
              {d.statut === 'attribuee' && d.reservation && (
                <Bouton titre={tr('Ouvrir la discussion')} icone="chatbubbles" variante="clair" onPress={() => navigation.navigate('Chat', { reservationId: d.reservation })} />
              )}
              {d.statut === 'ouverte' && <Bouton titre={tr('Annuler la demande')} icone="close-circle" variante="danger" onPress={() => annuler(d)} />}
            </Carte>
          );
        })
      )}
    </Ecran>
  );
}

const s = StyleSheet.create({
  // Titre puis état en dessous : un long nom n'est jamais coupé
  ligneEntre: { gap: 8, alignItems: 'flex-start' },
  categorie: { fontWeight: '800', fontSize: TEXTE.corps },
  photos: { gap: ESPACE.s },
  photo: { width: 80, height: 80, borderRadius: RAYON.moyen },
  normal: { fontSize: TEXTE.normal },
  petit: { fontSize: TEXTE.secondaire },
  offre: { borderTopWidth: 1, paddingTop: ESPACE.s + 2, gap: ESPACE.xs },
  offreEntete: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  artisan: { fontWeight: '800', fontSize: TEXTE.corps, flex: 1 },
  montant: { fontWeight: '900', fontSize: 22 },
  choisir: { marginTop: ESPACE.xs },
});
