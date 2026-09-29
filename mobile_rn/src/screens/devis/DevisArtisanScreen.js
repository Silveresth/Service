/* Demandes de devis (artisan) : les demandes proches dans ses métiers ; il propose un prix. */
import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { Image } from 'expo-image';
import { useFocusEffect } from '@react-navigation/native';
import { Ecran, Carte, Bouton, Champ, Puces, Vide, Chargement, Statut, Ligne, fcfa, erreurApi } from '../../components/ui';
import MediaLightbox, { AudioPlayerInline } from '../../components/MediaLightbox';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import api from '../../api/axios';

const STATUT_OFFRE = { proposee: ['Envoyé', 'orange'], acceptee: ['Retenu', 'vert'], refusee: ['Non retenu', 'gris'] };

function FormulaireOffre({ demande, onEnvoye }) {
  const { showToast } = useNotification();
  const [montant, setMontant] = useState(demande.mon_offre ? String(demande.mon_offre.montant) : '');
  const [delai, setDelai] = useState(demande.mon_offre?.delai || '');
  const [message, setMessage] = useState(demande.mon_offre?.message || '');
  const [envoi, setEnvoi] = useState(false);

  const envoyer = async () => {
    const prix = parseInt(montant.replace(/\D/g, ''), 10);
    if (!prix) return showToast('Indiquez votre prix.', 'warning');
    setEnvoi(true);
    try {
      await api.post(`/devis/${demande.id}/proposer/`, { montant: prix, delai, message });
      showToast('Prix envoyé au client.', 'success');
      onEnvoye();
    } catch (err) {
      showToast(erreurApi(err), 'error');
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <View style={{ gap: 10 }}>
      <Champ label="Votre prix (FCFA)" value={montant} onChangeText={setMontant} keyboardType="number-pad" placeholder="15000" />
      <Puces
        options={['Aujourd’hui', 'Demain', 'Cette semaine'].map((d) => ({ valeur: d, label: d }))}
        valeur={delai}
        onChange={setDelai}
      />
      <Champ value={message} onChangeText={setMessage} placeholder="Ce que comprend le prix (pièces, déplacement…)" multiline />
      <Bouton titre={demande.mon_offre ? 'Modifier mon prix' : 'Envoyer mon prix'} icone="send" onPress={envoyer} chargement={envoi} />
    </View>
  );
}

export default function DevisArtisanScreen({ navigation }) {
  const { theme } = useTheme();
  const { showToast } = useNotification();
  const [onglet, setOnglet] = useState('ouvertes');
  const [ouvertes, setOuvertes] = useState(null);
  const [offres, setOffres] = useState([]);
  const [ouverte, setOuverte] = useState(null);
  const [media, setMedia] = useState(null);
  const [rafraichir, setRafraichir] = useState(false);

  const charger = useCallback(async () => {
    try {
      const [a, b] = await Promise.all([api.get('/devis/ouvertes/'), api.get('/devis/mes-offres/')]);
      setOuvertes(a.data);
      setOffres(b.data);
    } catch (err) {
      setOuvertes((o) => o || []);
      showToast(erreurApi(err), 'error');
    } finally {
      setRafraichir(false);
    }
  }, []);

  useFocusEffect(useCallback(() => void charger(), [charger]));

  return (
    <Ecran navigation={navigation} titre="Demandes de devis" onRefresh={() => { setRafraichir(true); charger(); }} refreshing={rafraichir}>
      <Puces
        options={[
          { valeur: 'ouvertes', label: `Près de moi${ouvertes ? ` (${ouvertes.length})` : ''}`, icone: 'location' },
          { valeur: 'offres', label: 'Mes prix envoyés', icone: 'pricetags' },
        ]}
        valeur={onglet}
        onChange={setOnglet}
      />

      {onglet === 'ouvertes' &&
        (ouvertes === null ? (
          <Chargement />
        ) : !ouvertes.length ? (
          <Vide icone="camera-outline" texte="Aucune demande de devis près de vous pour le moment. Vous serez prévenu dès qu’un client en envoie une." />
        ) : (
          ouvertes.map((d) => (
            <Carte key={d.id}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: theme.textMain, fontWeight: '800', fontSize: 15 }}>{d.categorie_nom}</Text>
                {d.mon_offre ? <Statut texte={`Mon prix : ${fcfa(d.mon_offre.montant)}`} couleur="bleu" /> : null}
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {d.photos.map((uri) => (
                  <TouchableOpacity key={uri} onPress={() => setMedia({ url: uri, type: 'image' })}>
                    <Image source={{ uri }} style={{ width: 90, height: 90, borderRadius: 10 }} />
                  </TouchableOpacity>
                ))}
              </ScrollView>
              {d.audio_url ? <AudioPlayerInline url={d.audio_url} color={theme.primary} textColor={theme.textMain} label="Explication du client" /> : null}
              {d.description ? <Text style={{ color: theme.textMuted, fontSize: 13 }}>{d.description}</Text> : null}
              {d.distance_km != null && <Ligne icone="navigate-outline">À {d.distance_km} km · {d.nb_offres} prix déjà proposé(s)</Ligne>}
              {ouverte === d.id ? (
                <FormulaireOffre demande={d} onEnvoye={() => { setOuverte(null); charger(); }} />
              ) : (
                <Bouton titre={d.mon_offre ? 'Modifier mon prix' : 'Proposer un prix'} variante={d.mon_offre ? 'clair' : 'plein'} onPress={() => setOuverte(d.id)} />
              )}
            </Carte>
          ))
        ))}

      {onglet === 'offres' &&
        (!offres.length ? (
          <Vide icone="pricetags-outline" texte="Vous n’avez encore envoyé aucun prix." />
        ) : (
          offres.map((o) => {
            const [texte, couleur] = STATUT_OFFRE[o.statut] || STATUT_OFFRE.proposee;
            return (
              <Carte key={o.id}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ color: theme.textMain, fontWeight: '800' }}>{o.demande.categorie_nom}</Text>
                  <Statut texte={texte} couleur={couleur} />
                </View>
                <Text style={{ color: theme.primary, fontWeight: '900' }}>{fcfa(o.montant)}</Text>
                {o.demande.reservation ? (
                  <Bouton titre="Discuter avec le client" icone="chatbubbles" variante="clair" onPress={() => navigation.navigate('Chat', { reservationId: o.demande.reservation })} />
                ) : null}
              </Carte>
            );
          })
        ))}
      <MediaLightbox media={media} onClose={() => setMedia(null)} />
    </Ecran>
  );
}
