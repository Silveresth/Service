/* Vente de matériaux : les prix publiés par les quincailleries, du plus proche au plus loin. */
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { Ecran, Carte, Bouton, Champ, Puces, Vide, Chargement, Ligne, fcfa, erreurApi } from '../../components/ui';
import { CATEGORIES_PRODUIT } from './constantes';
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

  useEffect(() => {
    getCurrentPosition().then(setPosition);
  }, []);

  const charger = useCallback(async () => {
    const params = position ? { lat: position.lat, lng: position.lng } : {};
    try {
      const [p, b] = await Promise.all([
        api.get('/commerce/produits/', { params: { ...params, ...(categorie ? { categorie } : {}), ...(recherche.trim() ? { q: recherche.trim() } : {}) } }),
        api.get('/commerce/boutiques/', { params }),
      ]);
      setProduits(p.data);
      setBoutiques(b.data);
    } catch (err) {
      setProduits((x) => x || []);
      showToast(erreurApi(err), 'error');
    }
  }, [position, categorie, recherche]); // eslint-disable-line react-hooks/exhaustive-deps -- showToast ne change pas

  // Recherche lancée 400 ms après la dernière frappe
  useEffect(() => {
    const minuteur = setTimeout(charger, 400);
    return () => clearTimeout(minuteur);
  }, [charger]);

  return (
    <Ecran navigation={navigation} titre={tr('Matériaux')}>
      <View style={s.boutons}>
        <Bouton titre={tr('Mes commandes')} icone="receipt-outline" variante="clair" style={s.boutonMoitie} onPress={() => navigation.navigate('Commandes')} />
        <Bouton titre={tr('Ma boutique')} icone="storefront-outline" variante="clair" style={s.boutonMoitie} onPress={() => navigation.navigate('MaBoutique')} />
      </View>
      <Champ value={recherche} onChangeText={setRecherche} placeholder={tr('Ciment, tuyau PVC, fer de 10…')} returnKeyType="search" />
      <Puces
        options={[
          { valeur: 'produits', label: tr('Produits'), icone: 'pricetag' },
          { valeur: 'boutiques', label: tr('Quincailleries'), icone: 'storefront' },
        ]}
        valeur={vue}
        onChange={setVue}
      />

      {vue === 'produits' && (
        <>
          <Puces options={[{ valeur: null, label: tr('Tout') }, ...CATEGORIES_PRODUIT]} valeur={categorie} onChange={setCategorie} />
          {produits === null ? (
            <Chargement />
          ) : !produits.length ? (
            <Vide icone="hammer-outline" texte={tr('Aucun produit trouvé. Les quincailleries de votre ville arrivent bientôt.')} />
          ) : (
            produits.map((p) => (
              <CarteProduit key={p.id} produit={p} onPress={() => navigation.navigate('Boutique', { id: p.boutique, produit: p.id })} />
            ))
          )}
        </>
      )}

      {vue === 'boutiques' &&
        (!boutiques.length ? (
          <Vide icone="storefront-outline" texte={tr('Aucune quincaillerie inscrite près de vous pour le moment.')} />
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
