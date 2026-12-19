/* Une boutique : ses produits et ses prix ; on remplit le panier puis on commande. */
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, Linking, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { Ecran, Carte, Bouton, Vide, Chargement, Ligne, fcfa, erreurApi } from '../../components/ui';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { ESPACE, RAYON, TEXTE } from '../../theme/mesures';
import api from '../../api/axios';
import GPSNavigationModal from '../../components/GPSNavigationModal';
import FenetreSignaler from '../../components/FenetreSignaler';
import { tr } from '../../i18n';

function BoutonQuantite({ icone, actif, libelle, onPress }) {
  const { theme } = useTheme();
  return (
    <TouchableOpacity onPress={onPress} disabled={!actif} style={[s.rond, { backgroundColor: theme.surface }, !actif && s.inactif]} accessibilityLabel={libelle}>
      <Ionicons name={icone} size={18} color={theme.textMain} />
    </TouchableOpacity>
  );
}

function Quantite({ valeur, max, onChange }) {
  const { theme } = useTheme();
  return (
    <View style={s.quantite}>
      <BoutonQuantite icone="remove" actif={valeur > 0} libelle={tr('Retirer')} onPress={() => onChange(valeur - 1)} />
      <Text style={[s.nombre, { color: theme.textMain }]}>{valeur}</Text>
      <BoutonQuantite icone="add" actif={max == null || valeur < max} libelle={tr('Ajouter')} onPress={() => onChange(valeur + 1)} />
    </View>
  );
}

function EnTeteBoutique({ boutique: b, onItineraire }) {
  const { theme } = useTheme();
  return (
    <Carte>
      {b.photo_url ? <Image source={{ uri: b.photo_url }} style={s.photo} /> : null}
      <Text style={[s.nomBoutique, { color: theme.textMain }]}>{tr(b.nom)}</Text>
      {b.description ? <Text style={[s.normal, { color: theme.textMuted }]}>{b.description}</Text> : null}
      <Ligne icone="location-outline">
        {b.adresse}
        {b.ville ? `, ${b.ville}` : ''}
      </Ligne>
      <Ligne icone={b.livraison_possible ? 'bicycle' : 'walk-outline'}>
        {b.livraison_possible ? tr('Retrait sur place ou livraison par zémidjan') : tr('Retrait sur place uniquement')}
      </Ligne>
      <View style={s.boutons}>
        {b.latitude != null && b.longitude != null ? (
          <Bouton titre={tr('Itinéraire')} icone="navigate" variante="clair" style={s.boutonMoitie} onPress={onItineraire} />
        ) : null}
        {b.telephone ? (
          <Bouton titre={tr('Appeler')} icone="call" variante="clair" style={s.boutonMoitie} onPress={() => Linking.openURL(`tel:${b.telephone}`)} />
        ) : null}
      </View>
    </Carte>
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
  const [signalement, setSignalement] = useState(false);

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
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps -- chargement par boutique

  const lignes = useMemo(
    () => (produits || []).filter((p) => panier[p.id] > 0).map((p) => ({ produit: p.id, nom: p.nom, prix: p.prix, unite: p.unite_label, quantite: panier[p.id] })),
    [produits, panier]
  );
  const total = lignes.reduce((somme, l) => somme + l.prix * l.quantite, 0);

  const commander = () => {
    if (!user) return navigation.navigate('Login');
    navigation.navigate('Panier', { boutique, lignes });
  };

  if (!boutique) {
    return (
      <Ecran navigation={navigation} titre={tr('Boutique')}>
        {produits === null ? <Chargement /> : <Vide texte={tr('Boutique introuvable.')} />}
      </Ecran>
    );
  }

  return (
    <Ecran navigation={navigation} titre={tr(boutique.nom)} bas={lignes.length ? <Bouton titre={tr('Commander · {0}', [fcfa(total)])} icone="cart" onPress={commander} /> : null}>
      <EnTeteBoutique
        boutique={boutique}
        onItineraire={() => setDestination({ latitude: boutique.latitude, longitude: boutique.longitude, nom: boutique.nom, adresse: boutique.adresse, telephone: boutique.telephone })}
      />

      {produits === null ? (
        <Chargement />
      ) : !produits.length ? (
        <Vide icone="cube-outline" texte={tr('Cette boutique n’a pas encore publié de prix.')} />
      ) : (
        produits.map((p) => (
          <Carte key={p.id} style={s.produit}>
            {p.photo_url ? <Image source={{ uri: p.photo_url }} style={s.photoProduit} /> : null}
            <View style={s.infos}>
              <Text style={[s.nom, { color: theme.textMain }]}>{tr(p.nom)}</Text>
              <Text style={[s.prix, { color: theme.primary }]}>
                {fcfa(p.prix)} <Text style={[s.unite, { color: theme.textSub }]}>/ {tr(p.unite_label)}</Text>
              </Text>
              {p.stock != null && (
                <Text style={[s.mini, { color: theme.textSub }]}>
                  {p.stock} {tr('en stock')}
                </Text>
              )}
            </View>
            <Quantite valeur={panier[p.id] || 0} max={p.stock} onChange={(q) => setPanier((x) => ({ ...x, [p.id]: Math.max(0, q) }))} />
          </Carte>
        ))
      )}
      <TouchableOpacity style={s.signaler} onPress={() => (user ? setSignalement(true) : navigation.navigate('Login'))} accessibilityRole="button">
        <Ionicons name="flag-outline" size={15} color={theme.textSub} />
        <Text style={[s.normal, { color: theme.textSub }]}>{tr('Signaler cette boutique')}</Text>
      </TouchableOpacity>
      {signalement && <FenetreSignaler cible={{ type: 'boutique', reference: boutique.id }} onFermer={() => setSignalement(false)} />}
      <GPSNavigationModal destination={destination} onClose={() => setDestination(null)} />
    </Ecran>
  );
}

const s = StyleSheet.create({
  normal: { fontSize: TEXTE.normal },
  mini: { fontSize: TEXTE.petit },
  rond: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  inactif: { opacity: 0.4 },
  signaler: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: ESPACE.s, paddingVertical: ESPACE.m },
  quantite: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.s + 2 },
  nombre: { fontWeight: '900', minWidth: ESPACE.xl, textAlign: 'center' },
  photo: { width: '100%', height: 140, borderRadius: RAYON.champ },
  nomBoutique: { fontWeight: '900', fontSize: TEXTE.titre },
  boutons: { flexDirection: 'row', gap: ESPACE.s },
  boutonMoitie: { flex: 1, paddingVertical: ESPACE.s + 2 },
  produit: { flexDirection: 'row', gap: ESPACE.m, alignItems: 'center' },
  photoProduit: { width: 56, height: 56, borderRadius: RAYON.moyen },
  infos: { flex: 1, gap: 2 },
  nom: { fontWeight: '800' },
  prix: { fontWeight: '900' },
  unite: { fontSize: TEXTE.secondaire, fontWeight: '600' },
});
