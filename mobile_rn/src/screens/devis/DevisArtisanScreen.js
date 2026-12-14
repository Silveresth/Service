/* Demandes de devis (artisan) : les demandes proches dans ses métiers ; il propose un prix. */
import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import { Ecran, Carte, Titre, Bouton, Champ, Puces, Vide, Chargement, Statut, Ligne, fcfa, erreurApi } from '../../components/ui';
import MediaLightbox, { AudioPlayerInline } from '../../components/MediaLightbox';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import { TEXTE } from '../../theme/mesures';
import api from '../../api/axios';
import { tr } from '../../i18n';
import useTempsReel, { notificationDe } from '../../hooks/useTempsReel';
import { unSeul } from '../../utils/unSeul';

const STATUT_OFFRE = { proposee: ['Envoyé', 'orange'], acceptee: ['Retenu', 'vert'], refusee: ['Non retenu', 'gris'] };

function FormulaireOffre({ demande, onEnvoye }) {
  const { showToast } = useNotification();
  const [montant, setMontant] = useState(demande.mon_offre ? String(demande.mon_offre.montant) : '');
  const [delai, setDelai] = useState(demande.mon_offre?.delai || '');
  const [message, setMessage] = useState(demande.mon_offre?.message || '');
  const [envoi, setEnvoi] = useState(false);

  const envoyer = () => unSeul(`offre-${demande.id}`, async () => {
    const prix = parseInt(montant.replace(/\D/g, ''), 10);
    if (!prix) return showToast(tr('Indiquez votre prix.'), 'warning');
    setEnvoi(true);
    try {
      await api.post(`/devis/${demande.id}/proposer/`, { montant: prix, delai, message });
      showToast(tr('Prix envoyé au client.'), 'success');
      onEnvoye();
    } catch (err) {
      showToast(erreurApi(err), 'error');
    } finally {
      setEnvoi(false);
    }
  });

  return (
    <View style={s.pile}>
      <Champ label={tr('Votre prix (FCFA)')} value={montant} onChangeText={setMontant} keyboardType="number-pad" placeholder="15000" style={s.champPrix} />
      <Titre>{tr('Quand pouvez-vous venir ?')}</Titre>
      <Puces
        options={[['Aujourd’hui', 'today'], ['Demain', 'sunny'], ['Cette semaine', 'calendar']].map(([d, icone]) => ({ valeur: d, label: d, icone }))}
        valeur={delai}
        onChange={setDelai}
      />
      <Champ value={message} onChangeText={setMessage} label={tr('Ce que comprend le prix (facultatif)')} placeholder={tr('Pièces, déplacement…')} multiline />
      <Bouton titre={demande.mon_offre ? tr('Modifier mon prix') : tr('Envoyer mon prix')} icone="send" onPress={envoyer} chargement={envoi} />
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
  }, [showToast]);

  useFocusEffect(useCallback(() => void charger(), [charger]));
  // Temps réel (écran affiché) : nouvelle offre, commande ou course → liste relue
  useTempsReel(charger, { filtre: notificationDe('reservation'), actif: useIsFocused() });

  return (
    <Ecran navigation={navigation} titre={tr('Prix sur photo')} onRefresh={() => { setRafraichir(true); charger(); }} refreshing={rafraichir}>
      <Puces
        options={[
          { valeur: 'ouvertes', label: tr('Près de moi{0}', [ouvertes ? ` (${ouvertes.length})` : '']), icone: 'location' },
          { valeur: 'offres', label: tr('Mes prix envoyés'), icone: 'pricetags' },
        ]}
        valeur={onglet}
        onChange={setOnglet}
      />

      {onglet === 'ouvertes' &&
        (ouvertes === null ? (
          <Chargement />
        ) : !ouvertes.length ? (
          <Vide icone="camera-outline" texte={tr('Aucune demande de devis près de vous pour le moment. Vous serez prévenu dès qu’un client en envoie une.')} />
        ) : (
          ouvertes.map((d) => (
            <Carte key={d.id}>
              <View style={s.ligneEntre}>
                <Text style={[s.categorie, { color: theme.textMain }]}>{tr(d.categorie_nom)}</Text>
                {d.mon_offre ? <Statut texte={tr('Mon prix : {0}', [fcfa(d.mon_offre.montant)])} couleur="bleu" /> : null}
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.photos}>
                {d.photos.map((uri) => (
                  <TouchableOpacity key={uri} onPress={() => setMedia({ url: uri, type: 'image' })}>
                    <Image source={{ uri }} style={s.photo} />
                  </TouchableOpacity>
                ))}
              </ScrollView>
              {d.audio_url ? <AudioPlayerInline url={d.audio_url} color={theme.primary} textColor={theme.textMain} label={tr('Explication du client')} /> : null}
              {d.description ? <Text style={[s.normal, { color: theme.textMuted }]}>{d.description}</Text> : null}
              {d.gros_travaux && <Ligne icone="business-outline">{tr('Gros travaux (chantier)')}</Ligne>}
              {d.distance_km != null && <Ligne icone="navigate-outline">{tr('À {0} km de vous', [d.distance_km])}</Ligne>}
              <Ligne icone="people-outline">{tr('{0} prix déjà proposé(s)', [d.nb_offres])}</Ligne>
              {ouverte === d.id ? (
                <FormulaireOffre demande={d} onEnvoye={() => { setOuverte(null); charger(); }} />
              ) : (
                <Bouton titre={d.mon_offre ? tr('Modifier mon prix') : tr('Proposer un prix')} icone="pricetag" variante={d.mon_offre ? 'clair' : 'plein'} onPress={() => setOuverte(d.id)} />
              )}
            </Carte>
          ))
        ))}

      {onglet === 'offres' &&
        (!offres.length ? (
          <Vide icone="pricetags-outline" texte={tr('Vous n’avez encore envoyé aucun prix.')} />
        ) : (
          offres.map((o) => {
            const [texte, couleur] = STATUT_OFFRE[o.statut] || STATUT_OFFRE.proposee;
            return (
              <Carte key={o.id}>
                <View style={s.ligneEntre}>
                  <Text style={[s.gras, { color: theme.textMain }]}>{tr(o.demande.categorie_nom)}</Text>
                  <Statut texte={tr(texte)} couleur={couleur} />
                </View>
                <Text style={[s.montant, { color: theme.primary }]}>{fcfa(o.montant)}</Text>
                {o.demande.reservation ? (
                  <Bouton titre={tr('Discuter avec le client')} icone="chatbubbles" variante="clair" onPress={() => navigation.navigate('Chat', { reservationId: o.demande.reservation })} />
                ) : null}
              </Carte>
            );
          })
        ))}
      <MediaLightbox media={media} onClose={() => setMedia(null)} />
    </Ecran>
  );
}

const s = StyleSheet.create({
  pile: { gap: 12 },
  // Titre puis état en dessous : un long nom n'est jamais coupé
  ligneEntre: { gap: 8, alignItems: 'flex-start' },
  categorie: { fontWeight: '800', fontSize: TEXTE.corps },
  champPrix: { fontSize: 26, fontWeight: '900', minHeight: 64 },
  photos: { gap: 10 },
  photo: { width: 110, height: 110, borderRadius: 14 },
  normal: { fontSize: TEXTE.normal },
  gras: { fontWeight: '800', fontSize: TEXTE.corps },
  montant: { fontWeight: '900', fontSize: 24 },
});
