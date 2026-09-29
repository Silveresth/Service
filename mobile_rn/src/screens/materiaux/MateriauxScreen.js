/* Vente de matériaux : les prix publiés par les quincailleries, du plus proche au plus loin. */
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { Ecran, Carte, Bouton, Champ, Puces, Vide, Chargement, Ligne, fcfa, erreurApi } from '../../components/ui';
import { CATEGORIES_PRODUIT } from './constantes';
import { getCurrentPosition, formatDistance } from '../../utils/geo';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import api from '../../api/axios';
import { tr } from '../../i18n';

export default function MateriauxScreen({ navigation }) {
  const { theme } = useTheme();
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
  }, [position, categorie, recherche]);

  // Recherche lancée 400 ms après la dernière frappe
  useEffect(() => {
    const minuteur = setTimeout(charger, 400);
    return () => clearTimeout(minuteur);
  }, [charger]);

  return (
    <Ecran navigation={navigation} titre={tr('Matériaux')}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Bouton titre={tr('Mes commandes')} icone="receipt-outline" variante="clair" style={{ flex: 1, paddingVertical: 10 }} onPress={() => navigation.navigate('Commandes')} />
        <Bouton titre={tr('Ma boutique')} icone="storefront-outline" variante="clair" style={{ flex: 1, paddingVertical: 10 }} onPress={() => navigation.navigate('MaBoutique')} />
      </View>
      <Champ value={recherche} onChangeText={setRecherche} placeholder={tr('Ciment, tuyau PVC, fer de 10…')} returnKeyType="search" />
      <Puces
        options={[{ valeur: 'produits', label: tr('Produits'), icone: 'pricetag' }, { valeur: 'boutiques', label: tr('Quincailleries'), icone: 'storefront' }]}
        valeur={vue}
        onChange={setVue}
      />

      {vue === 'produits' && (
        <>
          <Puces
            options={[{ valeur: null, label: tr('Tout') }, ...CATEGORIES_PRODUIT]}
            valeur={categorie}
            onChange={setCategorie}
          />
          {produits === null ? (
            <Chargement />
          ) : !produits.length ? (
            <Vide icone="hammer-outline" texte={tr('Aucun produit trouvé. Les quincailleries de votre ville arrivent bientôt.')} />
          ) : (
            produits.map((p) => (
              <Carte key={p.id} onPress={() => navigation.navigate('Boutique', { id: p.boutique, produit: p.id })} style={{ flexDirection: 'row', gap: 12 }}>
                {p.photo_url ? (
                  <Image source={{ uri: p.photo_url }} style={{ width: 70, height: 70, borderRadius: 10 }} />
                ) : (
                  <View style={{ width: 70, height: 70, borderRadius: 10, backgroundColor: theme.surface, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="cube-outline" size={26} color={theme.textSub} />
                  </View>
                )}
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={{ color: theme.textMain, fontWeight: '800' }} numberOfLines={2}>{tr(p.nom)}</Text>
                  <Text style={{ color: theme.primary, fontWeight: '900' }}>
                    {fcfa(p.prix)} <Text style={{ color: theme.textSub, fontWeight: '600', fontSize: 12 }}>/ {tr(p.unite_label)}</Text>
                  </Text>
                  <Ligne icone="storefront-outline">
                    {p.boutique_nom}{p.distance_km != null ? ` · ${formatDistance(p.distance_km)}` : ''}
                  </Ligne>
                </View>
              </Carte>
            ))
          )}
        </>
      )}

      {vue === 'boutiques' &&
        (!boutiques.length ? (
          <Vide icone="storefront-outline" texte={tr('Aucune quincaillerie inscrite près de vous pour le moment.')} />
        ) : (
          boutiques.map((b) => (
            <Carte key={b.id} onPress={() => navigation.navigate('Boutique', { id: b.id })}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                {b.photo_url ? (
                  <Image source={{ uri: b.photo_url }} style={{ width: 52, height: 52, borderRadius: 12 }} />
                ) : (
                  <View style={{ width: 52, height: 52, borderRadius: 12, backgroundColor: theme.surface, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="storefront" size={24} color={theme.primary} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={{ color: theme.textMain, fontWeight: '800' }}>{tr(b.nom)}</Text>
                  <Text style={{ color: theme.textSub, fontSize: 12 }}>
                    {b.nb_produits || 0} {tr('produit(s)')}{b.distance_km != null ? ` · ${formatDistance(b.distance_km)}` : ''}
                  </Text>
                </View>
                {b.livraison_possible && <Ionicons name="bicycle" size={20} color={theme.primary} accessibilityLabel={tr('Livraison possible')} />}
              </View>
              <Ligne icone="location-outline">{b.adresse}{b.ville ? `, ${b.ville}` : ''}</Ligne>
            </Carte>
          ))
        ))}
    </Ecran>
  );
}
