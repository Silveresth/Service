/* Course : un zémidjan inscrit récupère une pièce ou un matériel et l'apporte. */
import React, { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import InteractiveMap from '../../components/InteractiveMap';
import ChoixLieu from '../../components/ChoixLieu';
import DetailPrixCourse, { useEstimationCourse } from '../../components/DetailPrixCourse';
import { Ecran, Carte, Titre, Bouton, Champ, Ligne, fcfa, erreurApi } from '../../components/ui';
import { getCurrentPosition } from '../../utils/geo';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import api from '../../api/axios';
import { tr } from '../../i18n';

export default function NouvelleCourseScreen({ navigation }) {
  const { user } = useAuth();
  const { showToast } = useNotification();
  const [description, setDescription] = useState('');
  const [points, setPoints] = useState({ depart: null, arrivee: null }); // { lat, lng, adresse }
  const [envoi, setEnvoi] = useState(false);
  const [centre, setCentre] = useState(null); // position de l'utilisateur, pour privilégier les lieux proches

  // Par défaut, la livraison se fait là où je suis : position rapide d'abord, puis mesure GPS précise
  useEffect(() => {
    const placer = (pos) => {
      if (!pos) return;
      setCentre({ lat: pos.lat, lng: pos.lng });
      const ici = { lat: pos.lat, lng: pos.lng, adresse: pos.adresse || tr('Ma position'), gps: true, precision: pos.precision };
      // Remplace seulement une position GPS automatique, jamais un lieu choisi par l'utilisateur
      setPoints((p) => ({ ...p, arrivee: !p.arrivee || p.arrivee.gps ? ici : p.arrivee }));
    };
    getCurrentPosition({ withAddress: true })
      .then(placer)
      .then(() => getCurrentPosition({ withAddress: true, precise: true }))
      .then(placer);
  }, []);

  // Prix estimé par le serveur pour le trajet choisi (null tant qu'un point manque)
  const estimation = useEstimationCourse(points.depart, points.arrivee);

  const majPoint = (cle) => (lieu) => setPoints((p) => ({ ...p, [cle]: lieu }));

  const envoyer = async () => {
    if (!user) return navigation.navigate('Login');
    if (description.trim().length < 3) return showToast(tr('Dites ce qu’il faut récupérer.'), 'warning');
    const { depart, arrivee } = points;
    if (!depart?.lat || !arrivee?.lat) return showToast(tr('Choisissez les deux adresses (position ou lieu de la liste).'), 'warning');
    setEnvoi(true);
    try {
      await api.post('/commerce/courses/', {
        description: description.trim(),
        adresse_depart: depart.adresse, latitude_depart: depart.lat.toFixed(6), longitude_depart: depart.lng.toFixed(6),
        adresse_arrivee: arrivee.adresse, latitude_arrivee: arrivee.lat.toFixed(6), longitude_arrivee: arrivee.lng.toFixed(6),
      });
      showToast(tr('Course envoyée aux livreurs proches.'), 'success');
      navigation.replace('MesCourses');
    } catch (err) {
      showToast(erreurApi(err), 'error');
    } finally {
      setEnvoi(false);
    }
  };

  const marqueurs = ['depart', 'arrivee']
    .filter((k) => points[k]?.lat)
    .map((k) => ({ lat: points[k].lat, lng: points[k].lng, icone: k, title: k === 'depart' ? tr('Récupérer ici') : tr('Livrer ici'), snippet: points[k].adresse }));

  return (
    <Ecran
      navigation={navigation}
      titre={tr('Faire livrer')}
      bas={<Bouton titre={estimation ? tr('Appeler un livreur · {0}', [fcfa(estimation.prix)]) : tr('Appeler un livreur')} icone="bicycle" onPress={envoyer} chargement={envoi} desactive={estimation && !estimation.possible} />}
    >
      <Titre>{tr('1. Quel objet ?')}</Titre>
      <Champ value={description} onChangeText={setDescription} placeholder={tr('Ex. : robinet commandé chez Quinca Bè, au nom de Kossi')} multiline />

      <Carte>
        <ChoixLieu
          label={tr('2. On le prend où ?')}
          valeur={points.depart}
          onChange={majPoint('depart')}
          proche={centre}
          placeholder={tr('Nom du fournisseur, quartier, repère…')}
        />
      </Carte>
      <Carte>
        <ChoixLieu label={tr('3. On l’apporte où ?')} valeur={points.arrivee} onChange={majPoint('arrivee')} proche={centre} />
      </Carte>

      {/* Aperçu du trajet (lecture seule) */}
      {marqueurs.length === 2 && (
        <View style={s.carte} pointerEvents="none">
          <InteractiveMap center={points.depart} zoom={12} markers={marqueurs} />
        </View>
      )}

      {estimation && (
        <Carte>
          <DetailPrixCourse estimation={estimation} />
          <Ligne icone="cash-outline">{tr('Vous payez le livreur à l’arrivée.')}</Ligne>
          <Ligne icone="key-outline">{tr('Donnez-lui le code affiché dans « Mes courses ».')}</Ligne>
        </Carte>
      )}
    </Ecran>
  );
}

const s = StyleSheet.create({
  carte: { height: 200, borderRadius: 16, overflow: 'hidden' },
});
