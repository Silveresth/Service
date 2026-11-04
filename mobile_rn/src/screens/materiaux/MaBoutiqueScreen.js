/* Ma boutique : la créer, publier ses produits et mettre à jour ses prix. */
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { Ecran, Carte, Titre, Bouton, Champ, Puces, Vide, Chargement, Ligne, fcfa, erreurApi } from '../../components/ui';
import CartePortefeuille from '../../components/CartePortefeuille';
import Fenetre from '../../components/Fenetre';
import { UNITES } from './constantes';
import { getCurrentPosition } from '../../utils/geo';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { ESPACE, RAYON, TEXTE } from '../../theme/mesures';
import api from '../../api/axios';
import { tr } from '../../i18n';

const multipart = { headers: { 'Content-Type': 'multipart/form-data' } };

/** FormData à partir d'un objet ; photo = uri locale éventuelle. */
function formulaire(champs, photo) {
  const fd = new FormData();
  Object.entries(champs).forEach(([k, v]) => v !== undefined && v !== null && fd.append(k, typeof v === 'boolean' ? (v ? 'true' : 'false') : String(v)));
  if (photo) fd.append('photo', { uri: photo, name: 'photo.jpg', type: 'image/jpeg' });
  return fd;
}

async function choisirPhoto() {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return null;
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6 });
  return res.canceled ? null : res.assets[0].uri;
}

/** Grande case à cocher : toute la ligne se touche (plus facile qu'un petit interrupteur). */
function LigneInterrupteur({ libelle, valeur, onChange }) {
  const { theme } = useTheme();
  return (
    <TouchableOpacity
      onPress={() => onChange(!valeur)}
      style={[s.caseLigne, { borderColor: valeur ? theme.primary : theme.border, backgroundColor: valeur ? theme.primaryGlow : theme.card }]}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: !!valeur }}
    >
      <Ionicons name={valeur ? 'checkbox' : 'square-outline'} size={34} color={valeur ? theme.primary : theme.textSub} />
      <Text style={[s.interrupteur, { color: theme.textMain }]}>{tr(libelle)}</Text>
    </TouchableOpacity>
  );
}

function FormulaireBoutique({ boutique, onEnregistre }) {
  const { user } = useAuth();
  const { showToast } = useNotification();
  const [champs, setChamps] = useState({
    nom: boutique?.nom || '',
    telephone: boutique?.telephone || user?.telephone || '',
    adresse: boutique?.adresse || '',
    ville: boutique?.ville || '',
    description: boutique?.description || '',
    livraison_possible: boutique?.livraison_possible ?? true,
    latitude: boutique?.latitude || null,
    longitude: boutique?.longitude || null,
  });
  const [photo, setPhoto] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const maj = (k) => (v) => setChamps((c) => ({ ...c, [k]: v }));

  const localiser = async () => {
    const pos = await getCurrentPosition({ withAddress: true });
    if (!pos) return showToast(tr('Activez la localisation, dans la boutique de préférence.'), 'warning');
    setChamps((c) => ({ ...c, latitude: pos.lat.toFixed(6), longitude: pos.lng.toFixed(6), adresse: c.adresse || pos.adresse || '', ville: c.ville || pos.ville || '' }));
    showToast(tr('Position de la boutique enregistrée.'), 'success');
  };

  const enregistrer = async () => {
    if (!champs.nom.trim() || !champs.telephone.trim() || !champs.adresse.trim()) return showToast(tr('Nom, téléphone et adresse sont obligatoires.'), 'warning');
    if (!champs.latitude) return showToast(tr('Touchez « Ma position » depuis la boutique.'), 'warning');
    setEnvoi(true);
    try {
      const fd = formulaire(champs, photo);
      if (boutique) await api.patch('/commerce/boutiques/ma-boutique/', fd, multipart);
      else await api.post('/commerce/boutiques/ma-boutique/', fd, multipart);
      showToast(tr('Boutique enregistrée.'), 'success');
      onEnregistre();
    } catch (err) {
      showToast(erreurApi(err), 'error');
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <View style={s.pile}>
      <Bouton titre={champs.latitude ? tr('Position enregistrée (mettre à jour)') : tr('Je suis dans ma boutique : prendre ma position')} icone={champs.latitude ? 'checkmark-circle' : 'locate'} variante={champs.latitude ? 'clair' : 'plein'} onPress={localiser} />
      <Champ label={tr('Nom de la boutique')} value={champs.nom} onChangeText={maj('nom')} placeholder={tr('Boutique de Bè')} />
      <Champ label={tr('Téléphone de la boutique')} value={champs.telephone} onChangeText={maj('telephone')} keyboardType="phone-pad" />
      <Champ label={tr('Adresse')} value={champs.adresse} onChangeText={maj('adresse')} placeholder={tr('Rue, quartier, repère')} />
      <Champ label={tr('Ville')} value={champs.ville} onChangeText={maj('ville')} />
      <Champ label={tr('Description (facultatif)')} value={champs.description} onChangeText={maj('description')} multiline />
      <LigneInterrupteur libelle={tr('Je peux faire livrer par un zémidjan')} valeur={champs.livraison_possible} onChange={maj('livraison_possible')} />
      <Bouton titre={photo ? tr('Photo choisie') : tr('Photo de la boutique (facultatif)')} icone="image" variante="clair" onPress={async () => setPhoto((await choisirPhoto()) || photo)} />
      <Bouton titre={boutique ? tr('Enregistrer') : tr('Créer ma boutique')} icone="checkmark-circle" onPress={enregistrer} chargement={envoi} />
    </View>
  );
}

/** Rayon du produit : texte libre, avec les rayons déjà utilisés (les miens d'abord) en suggestions. */
function ChoixCategorie({ valeur, onChange }) {
  const { theme } = useTheme();
  const [suggestions, setSuggestions] = useState([]);
  useEffect(() => {
    Promise.all([
      api.get('/commerce/produits/categories/', { params: { miennes: 1 } }).catch(() => ({ data: [] })),
      api.get('/commerce/produits/categories/').catch(() => ({ data: [] })),
    ]).then(([miennes, toutes]) => {
      const vues = new Set();
      const liste = [...miennes.data, ...toutes.data].filter((c) => {
        const cle = c.label.toLowerCase();
        if (vues.has(cle) || c.valeur === 'autre') return false;
        vues.add(cle);
        return true;
      });
      setSuggestions(liste.slice(0, 12));
    });
  }, []);
  const proches = suggestions.filter((c) => !valeur.trim() || c.label.toLowerCase().includes(valeur.trim().toLowerCase()));
  return (
    <View style={s.pile8}>
      <Champ label={tr('Catégorie (rayon)')} value={valeur} onChangeText={onChange} placeholder={tr('Ex : Téléphonie, Alimentation, Ciment…')} />
      {proches.length > 0 && (
        <View style={s.suggestions}>
          {proches.map((c) => (
            <Text key={c.label} onPress={() => onChange(c.label)} style={[s.suggestion, { color: theme.primary, borderColor: theme.border, backgroundColor: theme.surface }]}>
              {tr(c.label)}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

function FenetreProduit({ produit, onFermer, onEnregistre }) {
  const { showToast } = useNotification();
  const [champs, setChamps] = useState({
    nom: produit?.nom || '',
    categorie: produit ? produit.categorie_label || produit.categorie : '',
    prix: produit?.prix ? String(produit.prix) : '',
    unite: produit?.unite || 'piece',
    stock: produit?.stock != null ? String(produit.stock) : '',
    description: produit?.description || '',
    est_disponible: produit?.est_disponible ?? true,
  });
  const [photo, setPhoto] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const maj = (k) => (v) => setChamps((c) => ({ ...c, [k]: v }));

  const enregistrer = async () => {
    const prix = parseInt(champs.prix.replace(/\D/g, ''), 10);
    if (!champs.nom.trim() || !prix) return showToast(tr('Nom et prix obligatoires.'), 'warning');
    const stock = champs.stock.trim() === '' ? '' : parseInt(champs.stock.replace(/\D/g, ''), 10) || 0;
    setEnvoi(true);
    try {
      const fd = formulaire({ ...champs, prix, stock }, photo);
      if (produit) await api.patch(`/commerce/produits/${produit.id}/`, fd, multipart);
      else await api.post('/commerce/produits/', fd, multipart);
      onEnregistre();
    } catch (err) {
      showToast(erreurApi(err), 'error');
    } finally {
      setEnvoi(false);
    }
  };

  const supprimer = async () => {
    try {
      await api.delete(`/commerce/produits/${produit.id}/`);
      onEnregistre();
    } catch (err) {
      showToast(erreurApi(err), 'error');
    }
  };

  return (
    <Fenetre visible titre={produit ? tr('Modifier le produit') : tr('Nouveau produit')} onFermer={onFermer}>
      <ScrollView contentContainerStyle={s.pile} keyboardShouldPersistTaps="handled">
        <Champ label={tr('Nom')} value={champs.nom} onChangeText={maj('nom')} placeholder={tr('Ciment CIMTOGO 50 kg')} />
        <ChoixCategorie valeur={champs.categorie} onChange={maj('categorie')} />
        <View style={s.rangee}>
          <View style={s.flex}>
            <Champ label={tr('Prix (FCFA)')} value={champs.prix} onChangeText={maj('prix')} keyboardType="number-pad" />
          </View>
          <View style={s.flex}>
            <Champ label={tr('Stock (facultatif)')} value={champs.stock} onChangeText={maj('stock')} keyboardType="number-pad" />
          </View>
        </View>
        <Puces options={UNITES} valeur={champs.unite} onChange={maj('unite')} />
        <LigneInterrupteur libelle={tr('Disponible à la vente')} valeur={champs.est_disponible} onChange={maj('est_disponible')} />
        <Bouton titre={photo ? tr('Photo choisie') : tr('Photo (facultatif)')} icone="image" variante="clair" onPress={async () => setPhoto((await choisirPhoto()) || photo)} />
        <Bouton titre={tr('Enregistrer')} icone="checkmark-circle" onPress={enregistrer} chargement={envoi} />
        {produit && <Bouton titre={tr('Supprimer ce produit')} icone="trash" variante="danger" onPress={supprimer} />}
      </ScrollView>
    </Fenetre>
  );
}

function CarteProduit({ produit: p, onPress }) {
  const { theme } = useTheme();
  return (
    <Carte onPress={onPress} style={[s.produit, !p.est_disponible && s.indisponible]}>
      <View style={s.flex}>
        <Text style={[s.produitNom, { color: theme.textMain }]}>{tr(p.nom)}</Text>
        <Text style={[s.petit, { color: theme.textSub }]}>
          {tr(p.categorie_label)}
          {p.stock != null ? tr('· {0} en stock', [p.stock]) : ''}
          {p.est_disponible ? '' : tr('· indisponible')}
        </Text>
      </View>
      <View style={s.prixBloc}>
        <Text style={[s.prix, { color: theme.primary }]}>{fcfa(p.prix)}</Text>
        <Text style={[s.petit, { color: theme.textSub }]}>/ {tr(p.unite_label)}</Text>
      </View>
      <Ionicons name="create-outline" size={26} color={theme.textSub} />
    </Carte>
  );
}

export default function MaBoutiqueScreen({ navigation }) {
  const { theme } = useTheme();
  const [boutique, setBoutique] = useState(undefined); // undefined = chargement, null = pas de boutique
  const [produits, setProduits] = useState([]);
  const [edition, setEdition] = useState(false);
  const [fenetre, setFenetre] = useState(null); // { produit } ou { produit: null } pour un nouveau

  const charger = useCallback(async () => {
    try {
      const r = await api.get('/commerce/boutiques/ma-boutique/');
      setBoutique(r.data.boutique);
      if (r.data.boutique) {
        const p = await api.get('/commerce/produits/', { params: { boutique: r.data.boutique.id, tous: 1 } });
        setProduits(p.data);
      }
    } catch {
      setBoutique(null);
    }
  }, []);

  useFocusEffect(useCallback(() => void charger(), [charger]));

  if (boutique === undefined) {
    return (
      <Ecran navigation={navigation} titre={tr('Ma boutique')}>
        <Chargement />
      </Ecran>
    );
  }

  if (!boutique || edition) {
    return (
      <Ecran navigation={navigation} titre={boutique ? tr('Modifier ma boutique') : tr('Ouvrir ma boutique')}>
        {!boutique && (
          <Carte>
            <Text style={[s.normal, { color: theme.textMuted }]}>
              {tr('Publiez vos prix : les artisans et les clients proches commandent directement, en retrait ou en livraison.')}
            </Text>
          </Carte>
        )}
        <FormulaireBoutique
          boutique={boutique}
          onEnregistre={() => {
            setEdition(false);
            charger();
          }}
        />
      </Ecran>
    );
  }

  return (
    <Ecran navigation={navigation} titre={tr('Ma boutique')} bas={<Bouton titre={tr('Ajouter un produit')} icone="add" onPress={() => setFenetre({ produit: null })} />}>
      <Carte>
        {boutique.photo_url ? <Image source={{ uri: boutique.photo_url }} style={s.photo} /> : null}
        <Text style={[s.nomBoutique, { color: theme.textMain }]}>{tr(boutique.nom)}</Text>
        <Ligne icone="location-outline">{boutique.adresse}</Ligne>
        {boutique.statut !== 'active' && <Ligne icone="alert-circle-outline">{tr('Boutique suspendue : contactez le support.')}</Ligne>}
        <View style={s.rangee8}>
          <Bouton titre={tr('Modifier')} icone="create-outline" variante="clair" style={s.boutonMoitie} onPress={() => setEdition(true)} />
          <Bouton titre={tr('Commandes')} icone="receipt-outline" variante="clair" style={s.boutonMoitie} onPress={() => navigation.navigate('Commandes', { role: 'boutique' })} />
        </View>
      </Carte>
      <CartePortefeuille navigation={navigation} texte={tr('Une petite commission sur les produits vendus est prise ici à chaque remise.')} />

      <Titre sous={tr('Touchez un produit pour changer son prix ou son stock')}>
        {tr('Mes produits (')}
        {produits.length})
      </Titre>
      {!produits.length ? (
        <Vide icone="cube-outline" texte={tr('Ajoutez vos premiers produits avec leur prix.')} />
      ) : (
        produits.map((p) => <CarteProduit key={p.id} produit={p} onPress={() => setFenetre({ produit: p })} />)
      )}
      {fenetre && (
        <FenetreProduit
          produit={fenetre.produit}
          onFermer={() => setFenetre(null)}
          onEnregistre={() => {
            setFenetre(null);
            charger();
          }}
        />
      )}
    </Ecran>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  pile: { gap: ESPACE.m },
  pile8: { gap: ESPACE.s },
  suggestions: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACE.s },
  suggestion: { fontSize: TEXTE.secondaire, fontWeight: '700', borderWidth: 1, borderRadius: RAYON.grand, paddingHorizontal: ESPACE.m, paddingVertical: 10, overflow: 'hidden' },
  rangee: { flexDirection: 'row', gap: ESPACE.s + 2 },
  rangee8: { flexDirection: 'row', gap: ESPACE.s },
  caseLigne: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, borderWidth: 2, borderRadius: RAYON.carte, paddingHorizontal: 14 },
  interrupteur: { fontWeight: '700', flex: 1, fontSize: TEXTE.corps },
  normal: { fontSize: TEXTE.normal },
  petit: { fontSize: TEXTE.normal },
  photo: { width: '100%', height: 120, borderRadius: RAYON.champ },
  nomBoutique: { fontWeight: '900', fontSize: TEXTE.titre },
  boutonMoitie: { flex: 1 },
  produit: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.m },
  indisponible: { opacity: 0.55 },
  produitNom: { fontWeight: '800', fontSize: TEXTE.corps },
  prixBloc: { alignItems: 'flex-end' },
  prix: { fontWeight: '900', fontSize: 19 },
});
