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
import { tr } from '../../i18n';

function BoutonQuantite({ icone, actif, libelle, onPress }) {
  const { theme } = useTheme();
  return (
    <TouchableOpacity onPress={onPress} disabled={!actif} style={[s.rond, { backgroundColor: theme.surface, borderColor: theme.border }, !actif && s.inactif]} accessibilityLabel={libelle}>
      <Ionicons name={icone} size={28} color={theme.textMain} />
    </TouchableOpacity>
  );
}

/** À zéro : un seul bouton « Ajouter » ; ensuite − quantité +. */
function Quantite({ valeur, max, onChange }) {
  const { theme } = useTheme();
  if (max === 0) {
    return (
      <View style={[s.epuise, { backgroundColor: theme.surface }]}>
        <Ionicons name="close-circle" size={24} color={theme.textSub} />
        <Text style={[s.epuiseTexte, { color: theme.textSub }]}>{tr('Épuisé')}</Text>
      </View>
    );
  }
  if (!valeur) {
    return (
      <TouchableOpacity onPress={() => onChange(1)} style={[s.ajouter, { backgroundColor: theme.primary }]} accessibilityRole="button">
        <Ionicons name="add" size={26} color="#ffffff" />
        <Text style={s.ajouterTexte}>{tr('Ajouter')}</Text>
      </TouchableOpacity>
    );
  }
  return (
    <View style={s.quantite}>
      <BoutonQuantite icone="remove" actif libelle={tr('Retirer')} onPress={() => onChange(valeur - 1)} />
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
          <Carte key={p.id}>
            <View style={s.produit}>
              {p.photo_url ? <Image source={{ uri: p.photo_url }} style={s.photoProduit} /> : null}
              <View style={s.infos}>
                <Text style={[s.nom, { color: theme.textMain }]}>{tr(p.nom)}</Text>
                <Text style={[s.prix, { color: theme.primary }]}>
                  {fcfa(p.prix)} <Text style={[s.unite, { color: theme.textSub }]}>/ {tr(p.unite_label)}</Text>
                </Text>
                {!!p.stock && (
                  <Text style={[s.mini, { color: theme.textSub }]}>
                    {p.stock} {tr('en stock')}
                  </Text>
                )}
              </View>
            </View>
            <Quantite valeur={panier[p.id] || 0} max={p.stock} onChange={(q) => setPanier((x) => ({ ...x, [p.id]: Math.max(0, q) }))} />
          </Carte>
        ))
      )}
      <GPSNavigationModal destination={destination} onClose={() => setDestination(null)} />
    </Ecran>
  );
}

const s = StyleSheet.create({
  normal: { fontSize: TEXTE.normal },
  mini: { fontSize: TEXTE.normal },
  rond: { width: 56, height: 56, borderRadius: 28, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  inactif: { opacity: 0.4 },
  quantite: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: ESPACE.l },
  nombre: { fontWeight: '900', fontSize: 24, minWidth: 40, textAlign: 'center' },
  ajouter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 56, borderRadius: RAYON.champ },
  epuise: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 56, borderRadius: RAYON.champ },
  epuiseTexte: { fontWeight: '800', fontSize: TEXTE.corps },
  ajouterTexte: { color: '#ffffff', fontWeight: '800', fontSize: TEXTE.corps },
  photo: { width: '100%', height: 140, borderRadius: RAYON.champ },
  nomBoutique: { fontWeight: '900', fontSize: TEXTE.titre },
  boutons: { flexDirection: 'row', gap: ESPACE.s },
  boutonMoitie: { flex: 1 },
  produit: { flexDirection: 'row', gap: ESPACE.m, alignItems: 'center' },
  photoProduit: { width: 72, height: 72, borderRadius: RAYON.moyen },
  infos: { flex: 1, gap: 4 },
  nom: { fontWeight: '800', fontSize: TEXTE.corps },
  prix: { fontWeight: '900', fontSize: 20 },
  unite: { fontSize: TEXTE.normal, fontWeight: '600' },
});
