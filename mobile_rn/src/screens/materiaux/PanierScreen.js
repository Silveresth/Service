/* Validation de la commande : retrait en boutique ou livraison (prix calculé par le serveur). */
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ecran, Carte, Titre, Bouton, Champ, GrandChoix, Ligne, fcfa, erreurApi } from '../../components/ui';
import { getCurrentPosition } from '../../utils/geo';
import DetailPrixCourse, { useEstimationCourse } from '../../components/DetailPrixCourse';
import ChoixLieu from '../../components/ChoixLieu';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import { TEXTE } from '../../theme/mesures';
import api from '../../api/axios';
import { tr } from '../../i18n';
import { unSeul } from '../../utils/unSeul';

export default function PanierScreen({ navigation, route }) {
  const { theme } = useTheme();
  const { showToast } = useNotification();
  const { boutique, lignes } = route.params;
  const [mode, setMode] = useState('retrait');
  const [position, setPosition] = useState(null);
  const [adresse, setAdresse] = useState('');
  const [note, setNote] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const total = lignes.reduce((s, l) => s + l.prix * l.quantite, 0);

  useEffect(() => {
    if (mode !== 'livraison' || position) return;
    getCurrentPosition({ withAddress: true }).then((pos) => {
      if (!pos) {
        showToast(tr('Activez la localisation pour la livraison.'), 'warning');
        return;
      }
      setPosition({ ...pos, gps: true });
      setAdresse((a) => a || pos.adresse || '');
    });
  }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps -- position demandée au passage en livraison

  // Frais calculés par le serveur (même barème que la commande)
  const estimation = useEstimationCourse(
    mode === 'livraison' && boutique.latitude != null ? { lat: boutique.latitude, lng: boutique.longitude } : null,
    position
  );
  const frais = mode === 'livraison' && estimation ? estimation.prix : 0;

  const commander = () => unSeul('commande', async () => {
    if (mode === 'livraison' && !position) return showToast(tr('Position de livraison requise.'), 'warning');
    setEnvoi(true);
    try {
      await api.post('/commerce/commandes/', {
        boutique: boutique.id,
        lignes: lignes.map((l) => ({ produit: l.produit, quantite: l.quantite })),
        mode,
        note,
        ...(mode === 'livraison'
          ? { adresse_livraison: adresse, latitude: position.lat.toFixed(6), longitude: position.lng.toFixed(6) }
          : {}),
      });
      showToast(tr('Commande envoyée à la boutique.'), 'success');
      navigation.navigate('Commandes');
    } catch (err) {
      showToast(erreurApi(err), 'error');
    } finally {
      setEnvoi(false);
    }
  });

  return (
    <Ecran navigation={navigation} titre={tr('Ma commande')} bas={<Bouton titre={tr('Commander · {0}', [fcfa(total + frais)])} icone="send" onPress={commander} chargement={envoi} />}>
      <Carte>
        <Text style={[s.boutique, { color: theme.textMain }]}>{tr(boutique.nom)}</Text>
        {lignes.map((l) => (
          <View key={l.produit} style={s.ligne}>
            <Text style={[s.flex, s.normal, { color: theme.textMuted }]}>{l.quantite} {tr('×')} {tr(l.nom)}</Text>
            <Text style={[s.gras, { color: theme.textMain }]}>{fcfa(l.prix * l.quantite)}</Text>
          </View>
        ))}
      </Carte>

      <Titre>{tr('Comment récupérer ?')}</Titre>
      <GrandChoix icone="walk" titre={tr('Je vais la chercher')} sous={tr('À la boutique')} choisi={mode === 'retrait'} onPress={() => setMode('retrait')} />
      {boutique.livraison_possible && (
        <GrandChoix icone="bicycle" titre={tr('On me l’apporte')} sous={tr('Livraison par zémidjan')} choisi={mode === 'livraison'} onPress={() => setMode('livraison')} />
      )}
      {mode === 'retrait' ? (
        <Ligne icone="key-outline">{tr('Vous recevrez un code de retrait à donner à la boutique.')}</Ligne>
      ) : (
        <>
          <ChoixLieu
              label={tr('Adresse de livraison')}
              valeur={position ? { ...position, adresse: adresse } : { adresse: adresse }}
              onChange={(l) => {
                setAdresse(l?.adresse || '');
                setPosition(l?.lat ? l : null);
              }}
            />
          {estimation ? (
            <Carte>
              <DetailPrixCourse estimation={estimation} />
            </Carte>
          ) : null}
          <Ligne icone="key-outline">{tr('À l’arrivée, donnez au livreur le code affiché dans « Mes commandes ».')}</Ligne>
        </>
      )}
      <Champ label={tr('Précision pour la boutique (facultatif)')} value={note} onChangeText={setNote} multiline />

      <Carte>
        <View style={s.ligne}>
          <Text style={[s.normal, { color: theme.textMuted }]}>{tr('Produits')}</Text>
          <Text style={[s.gras, { color: theme.textMain }]}>{fcfa(total)}</Text>
        </View>
        {mode === 'livraison' && (
          <View style={s.ligne}>
            <Text style={[s.normal, { color: theme.textMuted }]}>{tr('Livraison')}</Text>
            <Text style={[s.gras, { color: theme.textMain }]}>{fcfa(frais)}</Text>
          </View>
        )}
        <View style={[s.ligne, s.totalLigne, { borderTopColor: theme.border }]}>
          <Text style={[s.total, { color: theme.textMain }]}>{tr('Total')}</Text>
          <Text style={[s.total, { color: theme.primary }]}>{fcfa(total + frais)}</Text>
        </View>
        <Ligne icone="cash-outline">{tr('Vous payez à la boutique ou au livreur, en espèces ou Mobile Money.')}</Ligne>
      </Carte>
    </Ecran>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  boutique: { fontWeight: '900', fontSize: TEXTE.corps },
  ligne: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  normal: { fontSize: TEXTE.normal },
  gras: { fontWeight: '700', fontSize: TEXTE.normal },
  totalLigne: { borderTopWidth: 1, paddingTop: 10 },
  total: { fontWeight: '900', fontSize: 20 },
});
