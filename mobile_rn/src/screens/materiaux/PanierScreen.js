/* Validation de la commande : retrait en boutique ou livraison (prix calculé par le serveur). */
import React, { useEffect, useState } from 'react';
import { View, Text } from 'react-native';
import { Ecran, Carte, Titre, Bouton, Champ, Puces, Ligne, fcfa, erreurApi } from '../../components/ui';
import { getCurrentPosition, distanceKm } from '../../utils/geo';
import ChoixLieu from '../../components/ChoixLieu';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import api from '../../api/axios';
import { tr } from '../../i18n';

// Même calcul que le serveur (commerce/tarifs.py), pour information uniquement
const estimerLivraison = (km) => Math.max(500, Math.ceil((300 + 150 * km * 1.3) / 50) * 50);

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
  }, [mode]);

  const km = position && boutique.latitude ? distanceKm(boutique.latitude, boutique.longitude, position.lat, position.lng) : null;
  const frais = mode === 'livraison' && km != null ? estimerLivraison(km) : 0;

  const commander = async () => {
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
  };

  return (
    <Ecran navigation={navigation} titre={tr('Ma commande')} bas={<Bouton titre={tr('Envoyer la commande · {0}', [fcfa(total + frais)])} icone="send" onPress={commander} chargement={envoi} />}>
      <Carte>
        <Text style={{ color: theme.textMain, fontWeight: '900' }}>{tr(boutique.nom)}</Text>
        {lignes.map((l) => (
          <View key={l.produit} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: theme.textMuted, flex: 1 }}>{l.quantite} {tr('×')} {tr(l.nom)}</Text>
            <Text style={{ color: theme.textMain, fontWeight: '700' }}>{fcfa(l.prix * l.quantite)}</Text>
          </View>
        ))}
      </Carte>

      <Titre>{tr('Comment récupérer ?')}</Titre>
      <Puces
        options={[
          { valeur: 'retrait', label: tr('Je passe la chercher'), icone: 'walk' },
          ...(boutique.livraison_possible ? [{ valeur: 'livraison', label: tr('Livraison par zémidjan'), icone: 'bicycle' }] : []),
        ]}
        valeur={mode}
        onChange={setMode}
      />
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
          {km != null && <Ligne icone="navigate-outline">{tr('Environ')} {km.toFixed(1)} {tr('km · livraison ≈')} {fcfa(frais)}</Ligne>}
          <Ligne icone="key-outline">{tr('À l’arrivée, donnez au livreur le code affiché dans « Mes commandes ».')}</Ligne>
        </>
      )}
      <Champ label={tr('Précision pour la boutique (facultatif)')} value={note} onChangeText={setNote} multiline />

      <Carte>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ color: theme.textMuted }}>{tr('Produits')}</Text>
          <Text style={{ color: theme.textMain, fontWeight: '700' }}>{fcfa(total)}</Text>
        </View>
        {mode === 'livraison' && (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: theme.textMuted }}>{tr('Livraison (estimation)')}</Text>
            <Text style={{ color: theme.textMain, fontWeight: '700' }}>{fcfa(frais)}</Text>
          </View>
        )}
        <Text style={{ color: theme.textSub, fontSize: 12 }}>{tr('Paiement à la boutique ou au livreur (espèces ou Mobile Money).')}</Text>
      </Carte>
    </Ecran>
  );
}
