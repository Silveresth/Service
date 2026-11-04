/* Boutique : les produits publiés par les boutiques proches, du plus proche au plus loin. */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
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
          <Ionicons name="cube-outline" size={36} color={theme.textSub} />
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
      <Ionicons name="chevron-forward" size={28} color={theme.textSub} />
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
            <Ionicons name="storefront" size={32} color={theme.primary} />
          </View>
        )}
        <View style={s.flex}>
          <Text style={[s.nom, { color: theme.textMain }]}>{tr(b.nom)}</Text>
          <Text style={[s.petit, { color: theme.textSub }]}>
            {b.nb_produits || 0} {tr('produit(s)')}
            {b.distance_km != null ? ` · ${formatDistance(b.distance_km)}` : ''}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={28} color={theme.textSub} />
      </View>
      <Ligne icone="location-outline">
        {b.adresse}
        {b.ville ? `, ${b.ville}` : ''}
      </Ligne>
      {b.livraison_possible && <Ligne icone="bicycle">{tr('Livraison possible')}</Ligne>}
    </Carte>
  );
}

/** Lien discret pour les vendeurs : la plupart des gens viennent acheter. */
function LienVendeur({ onPress }) {
  const { theme } = useTheme();
  return (
    <TouchableOpacity onPress={onPress} style={[s.vendeur, { borderColor: theme.border }]} accessibilityRole="button">
      <Ionicons name="storefront-outline" size={26} color={theme.primary} />
      <Text style={[s.vendeurTexte, { color: theme.textMain }]}>{tr('Vous vendez du matériel ? Ma boutique')}</Text>
      <Ionicons name="chevron-forward" size={24} color={theme.textSub} />
    </TouchableOpacity>
  );
}

export default function MateriauxScreen({ navigation }) {
  const { theme } = useTheme();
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
      <Bouton titre={tr('Mes achats')} icone="receipt-outline" variante="clair" onPress={() => navigation.navigate('Commandes')} />
      <View style={s.recherche}>
        <Ionicons name="search" size={26} color={theme.textSub} style={s.loupe} />
        <Champ value={recherche} onChangeText={setRecherche} placeholder={tr('Chercher : ciment, robinet…')} returnKeyType="search" style={s.champRecherche} />
      </View>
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
          {categories.length > 0 && <Puces options={[{ valeur: null, label: tr('Tout'), icone: 'apps' }, ...categories]} valeur={categorie} onChange={setCategorie} />}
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

      <LienVendeur onPress={() => navigation.navigate('MaBoutique')} />
    </Ecran>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  centre: { alignItems: 'center', justifyContent: 'center' },
  centreVertical: { alignItems: 'center' },
  rangee: { flexDirection: 'row', gap: ESPACE.m, alignItems: 'center' },
  recherche: { justifyContent: 'center' },
  loupe: { position: 'absolute', left: 14, zIndex: 1 },
  champRecherche: { paddingLeft: 50 },
  photoProduit: { width: 84, height: 84, borderRadius: RAYON.moyen },
  photoBoutique: { width: 64, height: 64, borderRadius: RAYON.champ },
  infosProduit: { flex: 1, gap: 4 },
  nom: { fontWeight: '800', fontSize: TEXTE.corps },
  prix: { fontWeight: '900', fontSize: 20 },
  unite: { fontWeight: '600', fontSize: TEXTE.normal },
  petit: { fontSize: TEXTE.normal },
  vendeur: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, borderWidth: 1.5, borderStyle: 'dashed', borderRadius: RAYON.carte, paddingHorizontal: 14, marginTop: 8 },
  vendeurTexte: { flex: 1, fontSize: TEXTE.normal, fontWeight: '700' },
});
