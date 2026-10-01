/* Boutique : les produits publiés par les boutiques proches, du plus proche au plus loin. */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { Ecran, Carte, Bouton, Champ, Puces, Vide, Chargement, Ligne, fcfa, erreurApi } from '../../components/ui';
import { optionsCategories } from './constantes';
import { getCurrentPosition, formatDistance } from '../../utils/geo';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import { ESPACE, RAYON, TEXTE } from '../../theme/mesures';
import api from '../../api/axios';
import { tr } from '../../i18n';

function CarteProduit({ produit: p, onPress }) {
  const { theme } = useTheme();
  return (
    <Carte onPress={onPress} style={s.rangee}>
      {p.photo_url ? (
        <Image source={{ uri: p.photo_url }} style={s.photoProduit} />
      ) : (
        <View style={[s.photoProduit, s.centre, { backgroundColor: theme.surface }]}>
          <Ionicons name="cube-outline" size={26} color={theme.textSub} />
        </View>
      )}
      <View style={s.infosProduit}>
        <Text style={[s.nom, { color: theme.textMain }]} numberOfLines={2}>{tr(p.nom)}</Text>
        <Text style={[s.prix, { color: theme.primary }]}>
          {fcfa(p.prix)} <Text style={[s.unite, { color: theme.textSub }]}>/ {tr(p.unite_label)}</Text>
        </Text>
        <Ligne icone="storefront-outline">
          {p.boutique_nom}
          {p.distance_km != null ? ` · ${formatDistance(p.distance_km)}` : ''}
        </Ligne>
      </View>
    </Carte>
  );
}

function CarteBoutique({ boutique: b, onPress }) {
  const { theme } = useTheme();
  return (
    <Carte onPress={onPress}>
      <View style={[s.rangee, s.centreVertical]}>
        {b.photo_url ? (
          <Image source={{ uri: b.photo_url }} style={s.photoBoutique} />
        ) : (
          <View style={[s.photoBoutique, s.centre, { backgroundColor: theme.surface }]}>
            <Ionicons name="storefront" size={24} color={theme.primary} />
          </View>
        )}
        <View style={s.flex}>
          <Text style={[s.nom, { color: theme.textMain }]}>{tr(b.nom)}</Text>
          <Text style={[s.petit, { color: theme.textSub }]}>
            {b.nb_produits || 0} {tr('produit(s)')}
            {b.distance_km != null ? ` · ${formatDistance(b.distance_km)}` : ''}
          </Text>
        </View>
        {b.livraison_possible && <Ionicons name="bicycle" size={20} color={theme.primary} accessibilityLabel={tr('Livraison possible')} />}
      </View>
      <Ligne icone="location-outline">
        {b.adresse}
        {b.ville ? `, ${b.ville}` : ''}
      </Ligne>
    </Carte>
  );
}

export default function MateriauxScreen({ navigation }) {
  const { showToast } = useNotification();
  const [vue, setVue] = useState('produits');
  const [categorie, setCategorie] = useState(null);
  const [recherche, setRecherche] = useState('');
  const [position, setPosition] = useState(null);
  const [produits, setProduits] = useState(null);
  const [boutiques, setBoutiques] = useState([]);
  const [categories, setCategories] = useState([]);

  // Position (en arrière-plan : les produits s'affichent sans l'attendre) et rayons réels
  useEffect(() => {
    getCurrentPosition().then(setPosition);
    api.get('/commerce/produits/categories/').then((r) => setCategories(optionsCategories(r.data))).catch(() => {});
  }, []);

  const lieu = position ? { lat: position.lat, lng: position.lng } : {};

  // Boutiques : au départ, puis triées par distance quand la position est connue
  useEffect(() => {
    api.get('/commerce/boutiques/', { params: lieu }).then((r) => setBoutiques(r.data)).catch(() => {});
  }, [position]); // eslint-disable-line react-hooks/exhaustive-deps -- lieu se déduit de position

  // Produits : tout de suite au changement de rayon, 350 ms après la dernière frappe pour la recherche
  const chargerProduits = useCallback(
    () =>
      api
        .get('/commerce/produits/', { params: { ...lieu, ...(categorie ? { categorie } : {}), ...(recherche.trim() ? { q: recherche.trim() } : {}) } })
        .then((r) => setProduits(r.data))
        .catch((err) => {
          setProduits((x) => x || []);
          showToast(erreurApi(err), 'error');
        }),
    [position, categorie, recherche] // eslint-disable-line react-hooks/exhaustive-deps -- lieu se déduit de position
  );
  const derniereRecherche = useRef(recherche);
  useEffect(() => {
    const frappe = derniereRecherche.current !== recherche;
    derniereRecherche.current = recherche;
    const minuteur = setTimeout(chargerProduits, frappe ? 350 : 0);
    return () => clearTimeout(minuteur);
  }, [chargerProduits, recherche]);

  return (
    <Ecran navigation={navigation} titre={tr('Boutique')}>
      <View style={s.boutons}>
        <Bouton titre={tr('Mes commandes')} icone="receipt-outline" variante="clair" style={s.boutonMoitie} onPress={() => navigation.navigate('Commandes')} />
        <Bouton titre={tr('Ma boutique')} icone="storefront-outline" variante="clair" style={s.boutonMoitie} onPress={() => navigation.navigate('MaBoutique')} />
      </View>
      <Champ value={recherche} onChangeText={setRecherche} placeholder={tr('Rechercher un produit…')} returnKeyType="search" />
      <Puces
        options={[
          { valeur: 'produits', label: tr('Produits'), icone: 'pricetag' },
          { valeur: 'boutiques', label: tr('Boutiques'), icone: 'storefront' },
        ]}
        valeur={vue}
        onChange={setVue}
      />

      {vue === 'produits' && (
        <>
          {categories.length > 0 && <Puces options={[{ valeur: null, label: tr('Tout') }, ...categories]} valeur={categorie} onChange={setCategorie} />}
          {produits === null ? (
            <Chargement />
          ) : !produits.length ? (
            <Vide icone="hammer-outline" texte={tr('Aucun produit trouvé. Les boutiques de votre ville arrivent bientôt.')} />
          ) : (
            produits.map((p) => (
              <CarteProduit key={p.id} produit={p} onPress={() => navigation.navigate('Boutique', { id: p.boutique, produit: p.id })} />
            ))
          )}
        </>
      )}

      {vue === 'boutiques' &&
        (!boutiques.length ? (
          <Vide icone="storefront-outline" texte={tr('Aucune boutique inscrite près de vous pour le moment.')} />
        ) : (
          boutiques.map((b) => <CarteBoutique key={b.id} boutique={b} onPress={() => navigation.navigate('Boutique', { id: b.id })} />)
        ))}
    </Ecran>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  centre: { alignItems: 'center', justifyContent: 'center' },
  centreVertical: { alignItems: 'center' },
  rangee: { flexDirection: 'row', gap: ESPACE.m },
  boutons: { flexDirection: 'row', gap: ESPACE.s },
  boutonMoitie: { flex: 1, paddingVertical: ESPACE.s + 2 },
  photoProduit: { width: 70, height: 70, borderRadius: RAYON.moyen },
  photoBoutique: { width: 52, height: 52, borderRadius: RAYON.champ },
  infosProduit: { flex: 1, gap: 3 },
  nom: { fontWeight: '800' },
  prix: { fontWeight: '900' },
  unite: { fontWeight: '600', fontSize: TEXTE.secondaire },
  petit: { fontSize: TEXTE.secondaire },
});
