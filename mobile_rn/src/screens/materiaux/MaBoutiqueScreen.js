/* Ma quincaillerie : créer la boutique, publier et mettre à jour ses prix. */
import React, { useCallback, useState } from 'react';
import { View, Text, Switch, TouchableOpacity, Modal, ScrollView } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ecran, Carte, Titre, Bouton, Champ, Puces, Vide, Chargement, Ligne, fcfa, erreurApi } from '../../components/ui';
import { CATEGORIES_PRODUIT, UNITES } from './constantes';
import { getCurrentPosition } from '../../utils/geo';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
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

function LigneInterrupteur({ libelle, valeur, onChange }) {
  const { theme } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Text style={{ color: theme.textMain, fontWeight: '700', flex: 1 }}>{tr(libelle)}</Text>
      <Switch value={valeur} onValueChange={onChange} trackColor={{ true: theme.primary }} />
    </View>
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
    <View style={{ gap: 12 }}>
      <Champ label={tr('Nom de la boutique')} value={champs.nom} onChangeText={maj('nom')} placeholder={tr('Quincaillerie de Bè')} />
      <Champ label={tr('Téléphone de la boutique')} value={champs.telephone} onChangeText={maj('telephone')} keyboardType="phone-pad" />
      <Champ label={tr('Adresse')} value={champs.adresse} onChangeText={maj('adresse')} placeholder={tr('Rue, quartier, repère')} />
      <Champ label={tr('Ville')} value={champs.ville} onChangeText={maj('ville')} />
      <Champ label={tr('Description (facultatif)')} value={champs.description} onChangeText={maj('description')} multiline />
      <Bouton titre={champs.latitude ? tr('Position enregistrée (mettre à jour)') : tr('Utiliser ma position actuelle (depuis la boutique)')} icone="locate" variante="clair" onPress={localiser} />
      <LigneInterrupteur libelle={tr('Je peux faire livrer par un zémidjan')} valeur={champs.livraison_possible} onChange={maj('livraison_possible')} />
      <Bouton titre={photo ? tr('Photo choisie') : tr('Photo de la boutique (facultatif)')} icone="image" variante="clair" onPress={async () => setPhoto((await choisirPhoto()) || photo)} />
      <Bouton titre={boutique ? tr('Enregistrer') : tr('Créer ma boutique')} onPress={enregistrer} chargement={envoi} />
    </View>
  );
}

function FenetreProduit({ produit, onFermer, onEnregistre }) {
  const { theme } = useTheme();
  const { showToast } = useNotification();
  const insets = useSafeAreaInsets();
  const [champs, setChamps] = useState({
    nom: produit?.nom || '',
    categorie: produit?.categorie || 'quincaillerie',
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
    <Modal visible transparent animationType="slide" onRequestClose={onFermer}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' }}>
        <View style={{ backgroundColor: theme.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: insets.bottom + 16, maxHeight: '92%' }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <Text style={{ color: theme.textMain, fontSize: 18, fontWeight: '800' }}>{produit ? tr('Modifier le produit') : tr('Nouveau produit')}</Text>
            <TouchableOpacity onPress={onFermer} accessibilityLabel={tr('Fermer')}>
              <Ionicons name="close" size={24} color={theme.textMain} />
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={{ gap: 12 }} keyboardShouldPersistTaps="handled">
            <Champ label={tr('Nom')} value={champs.nom} onChangeText={maj('nom')} placeholder={tr('Ciment CIMTOGO 50 kg')} />
            <Puces options={CATEGORIES_PRODUIT} valeur={champs.categorie} onChange={maj('categorie')} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Champ label={tr('Prix (FCFA)')} value={champs.prix} onChangeText={maj('prix')} keyboardType="number-pad" />
              </View>
              <View style={{ flex: 1 }}>
                <Champ label={tr('Stock (vide = non suivi)')} value={champs.stock} onChangeText={maj('stock')} keyboardType="number-pad" />
              </View>
            </View>
            <Puces options={UNITES} valeur={champs.unite} onChange={maj('unite')} />
            <LigneInterrupteur libelle={tr('Disponible à la vente')} valeur={champs.est_disponible} onChange={maj('est_disponible')} />
            <Bouton titre={photo ? tr('Photo choisie') : tr('Photo (facultatif)')} icone="image" variante="clair" onPress={async () => setPhoto((await choisirPhoto()) || photo)} />
            <Bouton titre={tr('Enregistrer')} onPress={enregistrer} chargement={envoi} />
            {produit && <Bouton titre={tr('Supprimer ce produit')} variante="danger" onPress={supprimer} />}
          </ScrollView>
        </View>
      </View>
    </Modal>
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
    } catch (e) {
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
      <Ecran navigation={navigation} titre={boutique ? tr('Modifier ma boutique') : tr('Ouvrir ma quincaillerie')}>
        {!boutique && (
          <Carte>
            <Text style={{ color: theme.textMuted, fontSize: 13 }}>
              {tr('Publiez vos prix : les artisans et les clients proches commandent directement, en retrait ou en livraison.')}
            </Text>
          </Carte>
        )}
        <FormulaireBoutique boutique={boutique} onEnregistre={() => { setEdition(false); charger(); }} />
      </Ecran>
    );
  }

  return (
    <Ecran navigation={navigation} titre={tr('Ma boutique')} bas={<Bouton titre={tr('Ajouter un produit')} icone="add" onPress={() => setFenetre({ produit: null })} />}>
      <Carte>
        {boutique.photo_url ? <Image source={{ uri: boutique.photo_url }} style={{ width: '100%', height: 120, borderRadius: 12 }} /> : null}
        <Text style={{ color: theme.textMain, fontWeight: '900', fontSize: 17 }}>{tr(boutique.nom)}</Text>
        <Ligne icone="location-outline">{boutique.adresse}</Ligne>
        {boutique.statut !== 'active' && <Ligne icone="alert-circle-outline">{tr('Boutique suspendue : contactez le support.')}</Ligne>}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Bouton titre={tr('Modifier')} icone="create-outline" variante="clair" style={{ flex: 1, paddingVertical: 10 }} onPress={() => setEdition(true)} />
          <Bouton titre={tr('Commandes')} icone="receipt-outline" variante="clair" style={{ flex: 1, paddingVertical: 10 }} onPress={() => navigation.navigate('Commandes')} />
        </View>
      </Carte>

      <Titre sous={tr('Touchez un produit pour changer son prix ou son stock')}>{tr('Mes produits (')}{produits.length})</Titre>
      {!produits.length ? (
        <Vide icone="cube-outline" texte={tr('Ajoutez vos premiers produits avec leur prix.')} />
      ) : (
        produits.map((p) => (
          <Carte key={p.id} onPress={() => setFenetre({ produit: p })} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, opacity: p.est_disponible ? 1 : 0.55 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.textMain, fontWeight: '800' }}>{tr(p.nom)}</Text>
              <Text style={{ color: theme.textSub, fontSize: 12 }}>
                {tr(p.categorie_label)}{p.stock != null ? tr('· {0} en stock', [p.stock]) : ''}{p.est_disponible ? '' : tr('· indisponible')}
              </Text>
            </View>
            <Text style={{ color: theme.primary, fontWeight: '900' }}>{fcfa(p.prix)}</Text>
            <Text style={{ color: theme.textSub, fontSize: 12 }}>/ {tr(p.unite_label)}</Text>
          </Carte>
        ))
      )}
      {fenetre && (
        <FenetreProduit
          produit={fenetre.produit}
          onFermer={() => setFenetre(null)}
          onEnregistre={() => { setFenetre(null); charger(); }}
        />
      )}
    </Ecran>
  );
}
