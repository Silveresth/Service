/* Espace livreur (zémidjan) : inscription vérifiée (pièce d'identité recto / verso),
   disponibilité, courses proches, courses en cours avec itinéraire et codes de remise. */
import React, { useCallback, useState } from 'react';
import { View, Text, Linking, TouchableOpacity, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import { Ecran, Carte, Titre, Bouton, Champ, GrandChoix, Vide, Chargement, Statut, Ligne, fcfa, erreurApi } from '../../components/ui';
import { CodeRemise, SaisieCode, TYPES_CODE } from '../../components/CodeRemise';
import GPSNavigationModal from '../../components/GPSNavigationModal';
import SelfieVerification from '../../components/SelfieVerification';
import { STATUTS_COURSE, VEHICULES } from '../materiaux/constantes';
import { getCurrentPosition } from '../../utils/geo';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';
import CartePortefeuille from '../../components/CartePortefeuille';
import api from '../../api/axios';
import { ESPACE, TEXTE } from '../../theme/mesures';
import { tr } from '../../i18n';
import useTempsReel, { notificationDe } from '../../hooks/useTempsReel';
import { unSeul } from '../../utils/unSeul';

const multipart = { headers: { 'Content-Type': 'multipart/form-data' } };
const fichier = (uri, nom) => ({ uri, name: `${nom}.jpg`, type: 'image/jpeg' });

/** Photo d'une face de la pièce d'identité (appareil photo ou galerie). */
function PhotoPiece({ libelle, uri, onChange }) {
  const { theme } = useTheme();
  const { showToast } = useNotification();
  const prendre = async (camera) => {
    const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return showToast(tr('Permission requise.'), 'warning');
    const options = { mediaTypes: ['images'], quality: 0.7 };
    const res = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    if (!res.canceled) onChange(res.assets[0].uri);
  };
  return (
    <View style={s.photoPiece}>
      <Text style={[s.libellePiece, { color: theme.textMuted }]}>{tr(libelle)}</Text>
      {uri ? (
        <TouchableOpacity onPress={() => prendre(true)}>
          <Image source={{ uri }} style={s.piece} contentFit="cover" />
        </TouchableOpacity>
      ) : (
        <TouchableOpacity onPress={() => prendre(true)} style={[s.piece, s.vide, { borderColor: theme.border }]}>
          <Ionicons name="camera" size={36} color={theme.primary} />
          <Text style={[s.mini, { color: theme.textSub }]}>{tr('Photographier')}</Text>
        </TouchableOpacity>
      )}
      <TouchableOpacity onPress={() => prendre(false)} style={s.boutonGalerie}>
        <Text style={[s.lienGalerie, { color: theme.primary }]}>{tr('Galerie')}</Text>
      </TouchableOpacity>
    </View>
  );
}

// Documents exigés (mêmes champs que le serveur : commerce/models.py Livreur.DOCUMENTS)
const PHOTOS_DOSSIER = [
  { champ: 'piece_identite_recto', libelle: "Pièce d'identité — recto" },
  { champ: 'piece_identite_verso', libelle: "Pièce d'identité — verso" },
  { champ: 'permis_conduire', libelle: 'Permis de conduire' },
  { champ: 'photo_vehicule', libelle: 'Photo du véhicule entier' },
  { champ: 'photo_plaque', libelle: "Gros plan de la plaque d'immatriculation" },
];

/** Toutes les photos du dossier livreur + selfie ; `photos` : { champ: uri }. */
function DossierLivreur({ photos, setPhoto }) {
  const { theme } = useTheme();
  return (
    <>
      <Titre sous={tr('Obligatoire : un administrateur vérifie votre dossier avant votre première course.')}>
        {tr('Votre dossier de vérification')}
      </Titre>
      <View style={s.grillePhotos}>
        {PHOTOS_DOSSIER.map((d) => (
          <View key={d.champ} style={s.casePhoto}>
            <PhotoPiece libelle={tr(d.libelle)} uri={photos[d.champ]} onChange={(u) => setPhoto(d.champ, u)} />
          </View>
        ))}
      </View>
      <Text style={[s.petit, { color: theme.textSub }]}>{tr('Documents bien lisibles, sans reflet. La plaque doit être lisible en entier.')}</Text>
      <SelfieVerification uri={photos.selfie} onChange={(u) => setPhoto('selfie', u)} />
    </>
  );
}

const CHAMPS_DOSSIER = [...PHOTOS_DOSSIER.map((d) => d.champ), 'selfie'];

function ajouterPhotos(fd, photos) {
  CHAMPS_DOSSIER.forEach((champ) => photos[champ] && fd.append(champ, fichier(photos[champ], champ)));
}

function Inscription({ onInscrit }) {
  const { theme } = useTheme();
  const { showToast } = useNotification();
  const [vehicule, setVehicule] = useState('moto');
  const [immatriculation, setImmatriculation] = useState('');
  const [zone, setZone] = useState('');
  const [photos, setPhotos] = useState({});
  const [envoi, setEnvoi] = useState(false);
  const setPhoto = (champ, uri) => setPhotos((p) => ({ ...p, [champ]: uri }));

  const envoyer = async () => {
    if (immatriculation.trim().length < 3) return showToast(tr('Indiquez la plaque d’immatriculation.'), 'warning');
    if (CHAMPS_DOSSIER.some((c) => !photos[c])) return showToast(tr('Ajoutez toutes les photos du dossier, selfie compris.'), 'warning');
    const fd = new FormData();
    fd.append('vehicule', vehicule);
    fd.append('immatriculation', immatriculation.trim().toUpperCase());
    fd.append('zone', zone);
    ajouterPhotos(fd, photos);
    setEnvoi(true);
    try {
      await api.post('/commerce/livreurs/moi/', fd, multipart);
      showToast(tr('Inscription envoyée : un administrateur va la vérifier.'), 'success');
      onInscrit();
    } catch (err) {
      showToast(erreurApi(err), 'error');
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <>
      <Carte>
        <Text style={[s.normal, { color: theme.textMuted }]}>
          {tr('Gagnez de l’argent en livrant les commandes des boutiques et les courses des clients. Chaque inscription est vérifiée.')}
        </Text>
      </Carte>
      <Titre>{tr('Votre véhicule')}</Titre>
      {VEHICULES.map((v) => (
        <GrandChoix key={v.valeur} icone={v.icone} titre={tr(v.label)} choisi={vehicule === v.valeur} onPress={() => setVehicule(v.valeur)} />
      ))}
      <Champ label={tr('Immatriculation')} value={immatriculation} onChangeText={setImmatriculation} autoCapitalize="characters" placeholder={tr('TG-1234-AB')} />
      <Champ label={tr('Quartiers où vous travaillez')} value={zone} onChangeText={setZone} placeholder={tr('Bè, Tokoin, Adidogomé…')} />
      <DossierLivreur photos={photos} setPhoto={setPhoto} />
      <Bouton titre={tr('Devenir livreur')} icone="bicycle" onPress={envoyer} chargement={envoi} />
    </>
  );
}

/** Après un refus : motif et nouvel envoi des photos. */
function RenvoiDocuments({ livreur, onEnvoye }) {
  const { showToast } = useNotification();
  const [photos, setPhotos] = useState({});
  const [envoi, setEnvoi] = useState(false);
  const setPhoto = (champ, uri) => setPhotos((p) => ({ ...p, [champ]: uri }));

  const envoyer = async () => {
    if (CHAMPS_DOSSIER.some((c) => !photos[c])) return showToast(tr('Ajoutez toutes les photos du dossier, selfie compris.'), 'warning');
    const fd = new FormData();
    ajouterPhotos(fd, photos);
    setEnvoi(true);
    try {
      await api.patch('/commerce/livreurs/moi/', fd, multipart);
      showToast(tr('Documents envoyés : un administrateur va les vérifier.'), 'success');
      onEnvoye();
    } catch (err) {
      showToast(erreurApi(err), 'error');
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <>
      <Vide icone="alert-circle-outline" texte={tr('Votre inscription a été refusée. Motif : {0}', [livreur.motif_refus || '—'])} />
      <DossierLivreur photos={photos} setPhoto={setPhoto} />
      <Bouton titre={tr('Renvoyer mes documents')} icone="send" onPress={envoyer} chargement={envoi} />
    </>
  );
}

function CarteCourse({ c, onAction, onItineraire, disponible }) {
  const { theme } = useTheme();
  const [texte, couleur] = STATUTS_COURSE[c.statut] || STATUTS_COURSE.en_attente;
  const estCommande = c.type === 'commande';
  const versDepart = c.statut === 'acceptee';

  return (
    <Carte>
      <View style={s.ligneEntre}>
        <View>
          <Text style={[s.prix, { color: theme.primary }]}>{fcfa(c.gain_livreur ?? c.prix)}</Text>
          <Text style={[s.petit, { color: theme.textSub }]}>{tr('pour vous')}</Text>
        </View>
        {disponible ? (
          <Text style={[s.petit, { color: theme.textSub }]}>{c.distance_livreur_km != null ? tr('à {0} km de vous', [c.distance_livreur_km]) : ''}</Text>
        ) : (
          <Statut texte={tr(texte)} couleur={couleur} />
        )}
      </View>
      <Text style={[s.gras, { color: theme.textMain }]}>{c.description}</Text>
      <Ligne icone="arrow-up-circle-outline">
        {tr('Récupérer :')} {estCommande && c.depart?.nom ? `${c.depart.nom} — ` : ''}{c.adresse_depart}
      </Ligne>
      <Ligne icone="arrow-down-circle-outline">{tr('Livrer :')} {c.adresse_arrivee} ({c.distance_km} {tr('km)')}</Ligne>
      <Ligne icone="cash-outline">
        {tr('Le client vous paie : {0}', [fcfa(c.a_payer ?? c.prix)])}
        {c.remise_fidelite ? ` ${tr('(bon fidélité de {0} remboursé sur votre portefeuille)', [fcfa(c.remise_fidelite)])}` : ''}
      </Ligne>

      {/* Se rendre au point de récupération, puis au destinataire */}
      {!disponible && ['acceptee', 'recuperee'].includes(c.statut) && (
        <View style={s.rangee}>
          <Bouton
            titre={versDepart ? tr('Aller récupérer') : tr('Aller livrer')}
            icone="navigate"
            style={s.boutonMoitie}
            onPress={() =>
              onItineraire(
                versDepart
                  ? { latitude: c.latitude_depart, longitude: c.longitude_depart, nom: c.depart?.nom || tr('Point de récupération'), adresse: c.adresse_depart, telephone: c.depart?.telephone }
                  : { latitude: c.latitude_arrivee, longitude: c.longitude_arrivee, nom: tr('Destinataire'), adresse: c.adresse_arrivee, telephone: c.telephone_destinataire }
              )
            }
          />
          {versDepart && c.depart?.telephone ? (
            <Bouton titre={tr('Boutique')} icone="call" variante="clair" style={s.boutonMoitie} onPress={() => Linking.openURL(`tel:${c.depart.telephone}`)} />
          ) : null}
          {!versDepart && c.telephone_destinataire ? (
            <Bouton titre={tr('Destinataire')} icone="call" variante="clair" style={s.boutonMoitie} onPress={() => Linking.openURL(`tel:${c.telephone_destinataire}`)} />
          ) : null}
        </View>
      )}

      {disponible && <Bouton titre={tr('Accepter la course')} icone="checkmark-circle" onPress={() => onAction(c, 'accepter')} />}

      {/* Récupération : commande en boutique → la boutique vérifie le code du livreur */}
      {!disponible && versDepart && estCommande && c.code_recuperation && (
        <CodeRemise libelle={tr('Montrez ce code à la boutique pour récupérer la commande')} code={c.code_recuperation} type={TYPES_CODE.RECUPERATION} reference={c.reference} />
      )}
      {!disponible && versDepart && !estCommande && (
        <Bouton titre={tr('J’ai récupéré l’objet')} icone="cube" onPress={() => onAction(c, 'recuperer')} />
      )}

      {/* Livraison : code du destinataire, tapé ou scanné */}
      {c.statut === 'recuperee' && (
        <SaisieCode
          label={tr('Code du destinataire (tapez-le ou scannez son QR code)')}
          type={TYPES_CODE.LIVRAISON}
          reference={c.reference}
          titreBouton={tr('Confirmer la livraison')}
          onValider={(code) => onAction(c, 'livrer', { code })}
        />
      )}
    </Carte>
  );
}

// Dernier état affiché : l'écran réapparaît aussitôt, puis se met à jour en arrière-plan
// (propre au compte : un autre compte sur le même téléphone repart de zéro)
const VIDE = { compte: null, livreur: undefined, disponibles: [], miennes: [] };
let cache = VIDE;
const lireCache = (compte) => (cache.compte === compte ? cache : VIDE);
const memoriser = (compte, cle, valeur) => {
  cache = { ...lireCache(compte), compte, [cle]: valeur };
  return valeur;
};

const enCours = (data) => (Array.isArray(data) ? data : data?.results || []).filter((c) => ['acceptee', 'recuperee'].includes(c.statut));

export default function EspaceLivreurScreen({ navigation }) {
  const { showToast } = useNotification();
  const compte = useAuth().user?.id;
  const [livreur, setLivreurEtat] = useState(() => lireCache(compte).livreur);
  const [disponibles, setDisponiblesEtat] = useState(() => lireCache(compte).disponibles);
  const [miennes, setMiennesEtat] = useState(() => lireCache(compte).miennes);
  const [rafraichir, setRafraichir] = useState(false);
  const [destination, setDestination] = useState(null);

  const setLivreur = useCallback((l) => setLivreurEtat((x) => memoriser(compte, 'livreur', typeof l === 'function' ? l(x) : l)), [compte]);
  const setDisponibles = useCallback((d) => setDisponiblesEtat(memoriser(compte, 'disponibles', d)), [compte]);
  const setMiennes = useCallback((m) => setMiennesEtat(memoriser(compte, 'miennes', m)), [compte]);

  // Profil, courses en cours et position partent en même temps : rien n'attend le GPS
  const charger = useCallback(async () => {
    const position = getCurrentPosition();
    const courses = api.get('/commerce/courses/', { params: { role: 'livreur', statut: 'acceptee,recuperee' } }).catch(() => null);
    try {
      const r = await api.get('/commerce/livreurs/moi/');
      const l = r.data.livreur;
      setLivreur(l);
      if (l?.statut !== 'valide') return;
      const disponiblesPres = l.disponible
        ? position.then((pos) => {
            if (pos) api.patch('/commerce/livreurs/moi/', { latitude: pos.lat.toFixed(6), longitude: pos.lng.toFixed(6) }).catch(() => {});
            return api.get('/commerce/courses/disponibles/', { params: pos ? { lat: pos.lat, lng: pos.lng } : {} });
          })
        : Promise.resolve({ data: [] });
      const m = await courses;
      if (m) setMiennes(enCours(m.data));
      setDisponibles((await disponiblesPres).data);
    } catch (err) {
      setLivreur((x) => (x === undefined ? null : x));
      showToast(erreurApi(err), 'error');
    } finally {
      setRafraichir(false);
    }
  }, [showToast, setLivreur, setDisponibles, setMiennes]);

  useFocusEffect(useCallback(() => void charger(), [charger]));
  // Temps réel (écran affiché) : nouvelle offre, commande ou course → liste relue
  useTempsReel(charger, { filtre: notificationDe('reservation'), actif: useIsFocused() });

  const basculer = (valeur) => unSeul('livreur-dispo', async () => {
    const avant = livreur;
    setLivreur((x) => (x ? { ...x, disponible: valeur } : x)); // l'interrupteur bouge tout de suite
    if (!valeur) setDisponibles([]);
    try {
      const pos = valeur ? await getCurrentPosition() : null;
      const r = await api.patch('/commerce/livreurs/moi/', {
        disponible: valeur,
        ...(pos ? { latitude: pos.lat.toFixed(6), longitude: pos.lng.toFixed(6) } : {}),
      });
      setLivreur(r.data.livreur);
      charger();
    } catch (err) {
      setLivreur(avant);
      showToast(erreurApi(err), 'error');
    }
  });

  const action = (c, nom, donnees = {}) => unSeul(`course-${c.id}`, async () => {
    try {
      const r = await api.post(`/commerce/courses/${c.id}/${nom}/`, donnees);
      if (nom === 'livrer') showToast(tr('Livraison confirmée. Merci !'), 'success');
      // Mise à jour immédiate de la liste avec la réponse, puis rafraîchissement discret
      const maj = r.data?.id === c.id ? r.data : null;
      if (nom === 'accepter') {
        setDisponibles(disponibles.filter((x) => x.id !== c.id));
        if (maj) setMiennes(enCours([maj, ...miennes]));
      } else if (maj) {
        setMiennes(enCours(miennes.map((x) => (x.id === c.id ? maj : x))));
      }
      charger();
    } catch (err) {
      showToast(erreurApi(err), 'error');
      if (err?.response?.status === 409) charger();
    }
  });

  if (livreur === undefined) {
    return (
      <Ecran navigation={navigation} titre={tr('Espace livreur')}>
        <Chargement />
      </Ecran>
    );
  }

  let contenu;
  if (!livreur) contenu = <Inscription onInscrit={charger} />;
  else if (livreur.statut === 'refuse') contenu = <RenvoiDocuments livreur={livreur} onEnvoye={charger} />;
  else if (livreur.statut === 'suspendu') {
    contenu = <Vide icone="ban-outline" texte={tr('Votre compte livreur est suspendu. Motif : {0}', [livreur.motif_refus || '—'])} />;
  } else if (livreur.statut !== 'valide') {
    contenu = <Vide icone="hourglass-outline" texte={tr('Inscription en cours de vérification. Vous serez prévenu dès qu’elle sera validée.')} />;
  } else {
    contenu = (
      <>
        <GrandChoix
          icone="bicycle"
          titre={tr('Je travaille')}
          sous={tr('Je vois les courses à moins de 15 km')}
          choisi={livreur.disponible}
          onPress={() => !livreur.disponible && basculer(true)}
        />
        <GrandChoix
          icone="moon"
          titre={tr('Je me repose')}
          sous={tr('Je ne reçois pas de courses')}
          couleur="#64748b"
          choisi={!livreur.disponible}
          onPress={() => livreur.disponible && basculer(false)}
        />
        <CartePortefeuille navigation={navigation} texte={tr('Vous gardez 85 % de chaque course ; 15 % sont pris sur ce portefeuille.')} />

        {miennes.length > 0 && <Titre>{tr('Mes courses en cours')}</Titre>}
        {miennes.map((c) => <CarteCourse key={c.id} c={c} onAction={action} onItineraire={setDestination} />)}

        {livreur.disponible && (
          <>
            <Titre sous={tr('Payées par le destinataire à la livraison')}>{tr('Courses proches')}</Titre>
            {!disponibles.length ? (
              <Vide icone="bicycle-outline" texte={tr('Aucune course autour de vous pour le moment. Tirez vers le bas pour actualiser.')} />
            ) : (
              disponibles.map((c) => <CarteCourse key={c.id} c={c} onAction={action} onItineraire={setDestination} disponible />)
            )}
          </>
        )}
      </>
    );
  }

  return (
    <Ecran navigation={navigation} titre={tr('Espace livreur')} onRefresh={() => { setRafraichir(true); charger(); }} refreshing={rafraichir}>
      {contenu}
      <GPSNavigationModal destination={destination} onClose={() => setDestination(null)} />
    </Ecran>
  );
}

const s = StyleSheet.create({
  ligneEntre: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  rangee: { flexDirection: 'row', gap: ESPACE.s },
  mini: { fontSize: TEXTE.normal, fontWeight: '700' },
  petit: { fontSize: TEXTE.normal },
  normal: { fontSize: TEXTE.normal },
  gras: { fontWeight: '800', fontSize: TEXTE.corps },
  photoPiece: { flex: 1, gap: 6 },
  libellePiece: { fontSize: TEXTE.normal, fontWeight: '700' },
  boutonGalerie: { minHeight: 44, justifyContent: 'center' },
  lienGalerie: { fontSize: TEXTE.normal, fontWeight: '800', textAlign: 'center' },
  grillePhotos: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACE.m },
  casePhoto: { width: '47%' },
  prix: { fontWeight: '900', fontSize: 28 },
  boutonMoitie: { flex: 1 },
  piece: { width: '100%', aspectRatio: 1.58, borderRadius: 12 },
  vide: { borderWidth: 2, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', gap: 4 },
});
