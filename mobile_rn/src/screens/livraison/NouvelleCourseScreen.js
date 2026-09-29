/* Course : un zémidjan inscrit récupère une pièce ou un matériel et l'apporte. */
import React, { useEffect, useState } from 'react';
import { View, Text } from 'react-native';
import InteractiveMap from '../../components/InteractiveMap';
import { Ecran, Carte, Titre, Bouton, Champ, Puces, Ligne, fcfa, erreurApi } from '../../components/ui';
import { getCurrentPosition, reverseGeocode } from '../../utils/geo';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import api from '../../api/axios';
import { tr } from '../../i18n';

const LOME = { lat: 6.1319, lng: 1.2228 };

export default function NouvelleCourseScreen({ navigation }) {
  const { theme } = useTheme();
  const { user } = useAuth();
  const { showToast } = useNotification();
  const [description, setDescription] = useState('');
  const [points, setPoints] = useState({ depart: null, arrivee: null }); // { lat, lng, adresse }
  const [actif, setActif] = useState('depart');
  const [estimation, setEstimation] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const [centre, setCentre] = useState(LOME);

  // Par défaut, la livraison se fait là où je suis
  useEffect(() => {
    getCurrentPosition({ withAddress: true }).then((pos) => {
      if (!pos) return;
      setCentre({ lat: pos.lat, lng: pos.lng });
      setPoints((p) => ({ ...p, arrivee: p.arrivee || { lat: pos.lat, lng: pos.lng, adresse: pos.adresse || 'Ma position' } }));
    });
  }, []);

  useEffect(() => {
    const { depart, arrivee } = points;
    if (!depart || !arrivee) return setEstimation(null);
    api
      .post('/commerce/courses/estimer/', {
        latitude_depart: depart.lat, longitude_depart: depart.lng,
        latitude_arrivee: arrivee.lat, longitude_arrivee: arrivee.lng,
      })
      .then((r) => setEstimation(r.data))
      .catch(() => setEstimation(null));
  }, [points.depart, points.arrivee]);

  const placer = async (lat, lng) => {
    const lieu = await reverseGeocode(lat, lng);
    setPoints((p) => ({ ...p, [actif]: { lat, lng, adresse: p[actif]?.adresse && p[actif]?.manuelle ? p[actif].adresse : lieu?.adresse || '' } }));
    if (actif === 'depart' && !points.arrivee) setActif('arrivee');
  };

  const majAdresse = (cle) => (texte) => setPoints((p) => ({ ...p, [cle]: { ...(p[cle] || {}), adresse: texte, manuelle: true } }));

  const envoyer = async () => {
    if (!user) return navigation.navigate('Login');
    if (description.trim().length < 3) return showToast(tr('Dites ce qu’il faut récupérer.'), 'warning');
    const { depart, arrivee } = points;
    if (!depart?.lat || !arrivee?.lat) return showToast(tr('Placez les deux points sur la carte.'), 'warning');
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
    .map((k) => ({ lat: points[k].lat, lng: points[k].lng, title: k === 'depart' ? tr('Récupérer ici') : tr('Livrer ici'), snippet: points[k].adresse }));

  return (
    <Ecran
      navigation={navigation}
      titre={tr('Course par zémidjan')}
      bas={<Bouton titre={estimation ? tr('Demander un livreur · {0}', [fcfa(estimation.prix)]) : tr('Demander un livreur')} icone="bicycle" onPress={envoyer} chargement={envoi} desactive={estimation && !estimation.possible} />}
    >
      <Champ label={tr('Que faut-il récupérer ?')} value={description} onChangeText={setDescription} placeholder={tr('Ex. : robinet commandé chez Quinca Bè, au nom de Kossi')} multiline />

      <Titre sous={tr('Choisissez le point puis touchez la carte')}>{tr('Les deux adresses')}</Titre>
      <Puces
        options={[{ valeur: 'depart', label: tr('Où récupérer'), icone: 'storefront' }, { valeur: 'arrivee', label: tr('Où livrer'), icone: 'home' }]}
        valeur={actif}
        onChange={setActif}
      />
      <View style={{ height: 240, borderRadius: 14, overflow: 'hidden' }}>
        <InteractiveMap center={points[actif]?.lat ? points[actif] : centre} zoom={14} selectable onLocationSelect={(l) => placer(l.lat, l.lng)} markers={marqueurs} />
      </View>
      <Champ label={tr('Adresse de récupération')} value={points.depart?.adresse || ''} onChangeText={majAdresse('depart')} placeholder={tr('Nom du fournisseur, quartier')} />
      <Champ label={tr('Adresse de livraison')} value={points.arrivee?.adresse || ''} onChangeText={majAdresse('arrivee')} placeholder={tr('Quartier, repère')} />

      {estimation && (
        <Carte>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: theme.textMuted }}>{tr('Distance')}</Text>
            <Text style={{ color: theme.textMain, fontWeight: '700' }}>{estimation.distance_km} {tr('km')}</Text>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: theme.textMuted }}>{tr('Prix de la course')}</Text>
            <Text style={{ color: theme.primary, fontWeight: '900' }}>{fcfa(estimation.prix)}</Text>
          </View>
          {!estimation.possible && <Ligne icone="alert-circle-outline">{tr('Trajet trop long pour une course en zémidjan (40 km maximum).')}</Ligne>}
          <Text style={{ color: theme.textSub, fontSize: 12 }}>{tr('Payé au livreur à la livraison. Donnez-lui le code affiché dans « Mes courses » à l’arrivée.')}</Text>
        </Carte>
      )}
    </Ecran>
  );
}
