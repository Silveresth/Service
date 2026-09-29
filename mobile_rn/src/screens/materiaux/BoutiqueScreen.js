/* Une quincaillerie : ses produits et ses prix ; on remplit le panier puis on commande. */
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, Linking } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { Ecran, Carte, Bouton, Vide, Chargement, Ligne, fcfa, erreurApi } from '../../components/ui';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import api from '../../api/axios';
import GPSNavigationModal from '../../components/GPSNavigationModal';
import { tr } from '../../i18n';

function Quantite({ valeur, max, onChange }) {
  const { theme } = useTheme();
  const bouton = (icone, delta, actif) => (
    <TouchableOpacity
      onPress={() => onChange(valeur + delta)}
      disabled={!actif}
      style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: theme.surface, alignItems: 'center', justifyContent: 'center', opacity: actif ? 1 : 0.4 }}
      accessibilityLabel={delta > 0 ? tr('Ajouter') : tr('Retirer')}
    >
      <Ionicons name={icone} size={18} color={theme.textMain} />
    </TouchableOpacity>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      {bouton('remove', -1, valeur > 0)}
      <Text style={{ color: theme.textMain, fontWeight: '900', minWidth: 20, textAlign: 'center' }}>{valeur}</Text>
      {bouton('add', 1, max == null || valeur < max)}
    </View>
  );
}

export default function BoutiqueScreen({ navigation, route }) {
  const { theme } = useTheme();
  const { user } = useAuth();
  const { showToast } = useNotification();
  const { id } = route.params;
  const [boutique, setBoutique] = useState(null);
  const [produits, setProduits] = useState(null);
  const [panier, setPanier] = useState({}); // { idProduit: quantité }
  const [destination, setDestination] = useState(null);

  useEffect(() => {
    Promise.all([api.get(`/commerce/boutiques/${id}/`), api.get('/commerce/produits/', { params: { boutique: id } })])
      .then(([b, p]) => {
        setBoutique(b.data);
        setProduits(p.data);
        if (route.params.produit) setPanier({ [route.params.produit]: 1 });
      })
      .catch((err) => {
        setProduits([]);
        showToast(erreurApi(err), 'error');
      });
  }, [id]);

  const lignes = useMemo(
    () => (produits || []).filter((p) => panier[p.id] > 0).map((p) => ({ produit: p.id, nom: p.nom, prix: p.prix, unite: p.unite_label, quantite: panier[p.id] })),
    [produits, panier]
  );
  const total = lignes.reduce((s, l) => s + l.prix * l.quantite, 0);

  const commander = () => {
    if (!user) return navigation.navigate('Login');
    navigation.navigate('Panier', { boutique, lignes });
  };

  if (!boutique) {
    return (
      <Ecran navigation={navigation} titre={tr('Quincaillerie')}>
        {produits === null ? <Chargement /> : <Vide texte={tr('Boutique introuvable.')} />}
      </Ecran>
    );
  }

  return (
    <Ecran
      navigation={navigation}
      titre={tr(boutique.nom)}
      bas={lignes.length ? <Bouton titre={tr('Commander · {0}', [fcfa(total)])} icone="cart" onPress={commander} /> : null}
    >
      <Carte>
        {boutique.photo_url ? <Image source={{ uri: boutique.photo_url }} style={{ width: '100%', height: 140, borderRadius: 12 }} /> : null}
        <Text style={{ color: theme.textMain, fontWeight: '900', fontSize: 17 }}>{tr(boutique.nom)}</Text>
        {boutique.description ? <Text style={{ color: theme.textMuted, fontSize: 13 }}>{boutique.description}</Text> : null}
        <Ligne icone="location-outline">{boutique.adresse}{boutique.ville ? `, ${boutique.ville}` : ''}</Ligne>
        <Ligne icone={boutique.livraison_possible ? 'bicycle' : 'walk-outline'}>
          {boutique.livraison_possible ? tr('Retrait sur place ou livraison par zémidjan') : tr('Retrait sur place uniquement')}
        </Ligne>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {boutique.latitude != null && boutique.longitude != null ? (
            <Bouton
              titre={tr('Itinéraire')}
              icone="navigate"
              variante="clair"
              style={{ flex: 1, paddingVertical: 10 }}
              onPress={() => setDestination({ latitude: boutique.latitude, longitude: boutique.longitude, nom: boutique.nom, adresse: boutique.adresse, telephone: boutique.telephone })}
            />
          ) : null}
          {boutique.telephone ? (
            <Bouton titre={tr('Appeler')} icone="call" variante="clair" style={{ flex: 1, paddingVertical: 10 }} onPress={() => Linking.openURL(`tel:${boutique.telephone}`)} />
          ) : null}
        </View>
      </Carte>

      {produits === null ? (
        <Chargement />
      ) : !produits.length ? (
        <Vide icone="cube-outline" texte={tr('Cette boutique n’a pas encore publié de prix.')} />
      ) : (
        produits.map((p) => (
          <Carte key={p.id} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            {p.photo_url ? <Image source={{ uri: p.photo_url }} style={{ width: 56, height: 56, borderRadius: 10 }} /> : null}
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ color: theme.textMain, fontWeight: '800' }}>{tr(p.nom)}</Text>
              <Text style={{ color: theme.primary, fontWeight: '900' }}>
                {fcfa(p.prix)} <Text style={{ color: theme.textSub, fontSize: 12, fontWeight: '600' }}>/ {tr(p.unite_label)}</Text>
              </Text>
              {p.stock != null && <Text style={{ color: theme.textSub, fontSize: 11 }}>{p.stock} {tr('en stock')}</Text>}
            </View>
            <Quantite valeur={panier[p.id] || 0} max={p.stock} onChange={(q) => setPanier((x) => ({ ...x, [p.id]: Math.max(0, q) }))} />
          </Carte>
        ))
      )}
      <GPSNavigationModal destination={destination} onClose={() => setDestination(null)} />
    </Ecran>
  );
}
