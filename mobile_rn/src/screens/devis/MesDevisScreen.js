/* Mes demandes de devis (client) : les offres reçues, de la moins chère à la plus chère. */
import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { Image } from 'expo-image';
import { useFocusEffect } from '@react-navigation/native';
import { Ecran, Carte, Bouton, Vide, Chargement, Statut, Ligne, fcfa, erreurApi } from '../../components/ui';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import api from '../../api/axios';
import { tr } from '../../i18n';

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
  }, []);

  useFocusEffect(useCallback(() => void charger(), [charger]));

  const accepter = async (demande, offre) => {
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
  };

  const annuler = async (demande) => {
    if (!(await showConfirm(tr('Annuler cette demande de devis ?'), tr('Annuler')))) return;
    try {
      await api.post(`/devis/${demande.id}/annuler/`);
      charger();
    } catch (err) {
      showToast(erreurApi(err), 'error');
    }
  };

  return (
    <Ecran navigation={navigation} titre={tr('Mes devis')} onRefresh={() => { setRafraichir(true); charger(); }} refreshing={rafraichir}>
      <Bouton titre={tr('Nouvelle demande de devis')} icone="camera" variante="clair" onPress={() => navigation.navigate('DemandeDevis')} />
      {demandes === null ? (
        <Chargement />
      ) : !demandes.length ? (
        <Vide icone="camera-outline" texte={tr('Aucune demande. Envoyez des photos de votre problème pour recevoir plusieurs prix.')} />
      ) : (
        demandes.map((d) => {
          const [texte, couleur] = STATUTS[d.statut] || STATUTS.fermee;
          return (
            <Carte key={d.id}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: theme.textMain, fontWeight: '800', fontSize: 15 }}>{tr(d.categorie_nom)}</Text>
                <Statut texte={tr(texte)} couleur={couleur} />
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {d.photos.map((uri) => (
                  <Image key={uri} source={{ uri }} style={{ width: 64, height: 64, borderRadius: 10 }} />
                ))}
              </ScrollView>
              {d.description ? <Text style={{ color: theme.textMuted, fontSize: 13 }}>{d.description}</Text> : null}

              {d.offres.length === 0 && d.statut === 'ouverte' && (
                <Ligne icone="time-outline">{tr('Les artisans proches ont été prévenus. Les prix arrivent ici.')}</Ligne>
              )}
              {d.offres.map((o) => (
                <View key={o.id} style={{ borderTopWidth: 1, borderTopColor: theme.border, paddingTop: 10, gap: 4 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ color: theme.textMain, fontWeight: '700', flex: 1 }}>{tr(o.prestataire.nom)}</Text>
                    <Text style={{ color: theme.primary, fontWeight: '900' }}>{fcfa(o.montant)}</Text>
                  </View>
                  <Text style={{ color: theme.textSub, fontSize: 12 }}>{tr(o.prestataire.specialite)}{o.delai ? ` · ${o.delai}` : ''}</Text>
                  {o.message ? <Text style={{ color: theme.textMuted, fontSize: 13 }}>{o.message}</Text> : null}
                  {d.statut === 'ouverte' && (
                    <Bouton titre={tr('Choisir')} onPress={() => accepter(d, o)} chargement={choix === o.id} style={{ paddingVertical: 10, marginTop: 4 }} />
                  )}
                  {o.statut === 'acceptee' && <Statut texte={tr('Choisi')} couleur="vert" />}
                </View>
              ))}
              {d.statut === 'attribuee' && d.reservation && (
                <Bouton titre={tr('Ouvrir la discussion')} icone="chatbubbles" variante="clair" onPress={() => navigation.navigate('Chat', { reservationId: d.reservation })} />
              )}
              {d.statut === 'ouverte' && <Bouton titre={tr('Annuler la demande')} variante="danger" onPress={() => annuler(d)} style={{ paddingVertical: 10 }} />}
            </Carte>
          );
        })
      )}
    </Ecran>
  );
}
