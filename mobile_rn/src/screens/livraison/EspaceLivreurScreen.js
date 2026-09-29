/* Espace livreur (zémidjan) : inscription, disponibilité, courses proches, courses en cours. */
import React, { useCallback, useState } from 'react';
import { View, Text, Switch, Linking } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ecran, Carte, Titre, Bouton, Champ, Puces, Vide, Chargement, Statut, Ligne, fcfa, erreurApi } from '../../components/ui';
import { STATUTS_COURSE, VEHICULES } from '../materiaux/constantes';
import { getCurrentPosition } from '../../utils/geo';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import api from '../../api/axios';
import { tr } from '../../i18n';

function Inscription({ onInscrit }) {
  const { theme } = useTheme();
  const { showToast } = useNotification();
  const [vehicule, setVehicule] = useState('moto');
  const [immatriculation, setImmatriculation] = useState('');
  const [zone, setZone] = useState('');
  const [envoi, setEnvoi] = useState(false);

  const envoyer = async () => {
    if (immatriculation.trim().length < 3) return showToast(tr('Indiquez la plaque d’immatriculation.'), 'warning');
    setEnvoi(true);
    try {
      await api.post('/commerce/livreurs/moi/', { vehicule, immatriculation: immatriculation.trim().toUpperCase(), zone });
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
        <Text style={{ color: theme.textMuted, fontSize: 13 }}>
          {tr('Gagnez de l’argent en récupérant des pièces et des matériaux chez les fournisseurs pour les artisans et les clients. Chaque inscription est vérifiée.')}
        </Text>
      </Carte>
      <Titre>{tr('Votre véhicule')}</Titre>
      <Puces options={VEHICULES} valeur={vehicule} onChange={setVehicule} />
      <Champ label={tr('Immatriculation')} value={immatriculation} onChangeText={setImmatriculation} autoCapitalize="characters" placeholder={tr('TG-1234-AB')} />
      <Champ label={tr('Quartiers où vous travaillez')} value={zone} onChangeText={setZone} placeholder={tr('Bè, Tokoin, Adidogomé…')} />
      <Bouton titre={tr('Devenir livreur')} icone="bicycle" onPress={envoyer} chargement={envoi} />
    </>
  );
}

function CarteCourse({ c, onAction, disponible }) {
  const { theme } = useTheme();
  const [code, setCode] = useState('');
  const [texte, couleur] = STATUTS_COURSE[c.statut] || STATUTS_COURSE.en_attente;
  return (
    <Carte>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ color: theme.primary, fontWeight: '900', fontSize: 17 }}>{fcfa(c.prix)}</Text>
        {disponible ? (
          <Text style={{ color: theme.textSub, fontSize: 12 }}>{c.distance_livreur_km != null ? tr('à {0} km de vous', [c.distance_livreur_km]) : ''}</Text>
        ) : (
          <Statut texte={tr(texte)} couleur={couleur} />
        )}
      </View>
      <Text style={{ color: theme.textMain, fontWeight: '700' }}>{c.description}</Text>
      <Ligne icone="storefront-outline">{tr('Récupérer :')} {c.adresse_depart}</Ligne>
      <Ligne icone="home-outline">{tr('Livrer :')} {c.adresse_arrivee} ({c.distance_km} {tr('km)')}</Ligne>
      {c.telephone_destinataire ? (
        <Bouton titre={tr('Appeler le destinataire')} icone="call" variante="clair" style={{ paddingVertical: 10 }} onPress={() => Linking.openURL(`tel:${c.telephone_destinataire}`)} />
      ) : null}
      {!disponible && ['acceptee', 'recuperee'].includes(c.statut) && (
        <Bouton
          titre={tr('Itinéraire')}
          icone="navigate"
          variante="clair"
          style={{ paddingVertical: 10 }}
          onPress={() => {
            const cible = c.statut === 'acceptee' ? [c.latitude_depart, c.longitude_depart] : [c.latitude_arrivee, c.longitude_arrivee];
            Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${cible[0]},${cible[1]}`);
          }}
        />
      )}
      {disponible && <Bouton titre={tr('Accepter la course')} icone="checkmark" onPress={() => onAction(c, 'accepter')} />}
      {c.statut === 'acceptee' && !disponible && <Bouton titre={tr('J’ai récupéré l’objet')} onPress={() => onAction(c, 'recuperer')} />}
      {c.statut === 'recuperee' && (
        <View style={{ gap: 8 }}>
          <Champ label={tr('Code donné par le destinataire')} value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={4} />
          <Bouton titre={tr('Confirmer la livraison')} onPress={() => onAction(c, 'livrer', { code })} />
        </View>
      )}
    </Carte>
  );
}

export default function EspaceLivreurScreen({ navigation }) {
  const { theme } = useTheme();
  const { showToast } = useNotification();
  const [livreur, setLivreur] = useState(undefined);
  const [disponibles, setDisponibles] = useState([]);
  const [miennes, setMiennes] = useState([]);
  const [rafraichir, setRafraichir] = useState(false);

  const charger = useCallback(async () => {
    try {
      const r = await api.get('/commerce/livreurs/moi/');
      const l = r.data.livreur;
      setLivreur(l);
      if (l?.statut === 'valide') {
        const pos = await getCurrentPosition();
        const params = pos ? { lat: pos.lat, lng: pos.lng } : {};
        if (pos && l.disponible) api.patch('/commerce/livreurs/moi/', { latitude: pos.lat.toFixed(6), longitude: pos.lng.toFixed(6) }).catch(() => {});
        const [d, m] = await Promise.all([
          l.disponible ? api.get('/commerce/courses/disponibles/', { params }) : Promise.resolve({ data: [] }),
          api.get('/commerce/courses/', { params: { role: 'livreur' } }),
        ]);
        setDisponibles(d.data);
        setMiennes((Array.isArray(m.data) ? m.data : m.data?.results || []).filter((c) => ['acceptee', 'recuperee'].includes(c.statut)));
      }
    } catch (err) {
      setLivreur((x) => (x === undefined ? null : x));
      showToast(erreurApi(err), 'error');
    } finally {
      setRafraichir(false);
    }
  }, []);

  useFocusEffect(useCallback(() => void charger(), [charger]));

  const basculer = async (valeur) => {
    try {
      const pos = valeur ? await getCurrentPosition() : null;
      const r = await api.patch('/commerce/livreurs/moi/', {
        disponible: valeur,
        ...(pos ? { latitude: pos.lat.toFixed(6), longitude: pos.lng.toFixed(6) } : {}),
      });
      setLivreur(r.data.livreur);
      charger();
    } catch (err) {
      showToast(erreurApi(err), 'error');
    }
  };

  const action = async (c, nom, donnees = {}) => {
    try {
      await api.post(`/commerce/courses/${c.id}/${nom}/`, donnees);
      if (nom === 'livrer') showToast(tr('Livraison confirmée. Merci !'), 'success');
      charger();
    } catch (err) {
      showToast(erreurApi(err), 'error');
      if (err?.response?.status === 409) charger();
    }
  };

  if (livreur === undefined) {
    return (
      <Ecran navigation={navigation} titre={tr('Espace livreur')}>
        <Chargement />
      </Ecran>
    );
  }

  return (
    <Ecran navigation={navigation} titre={tr('Espace livreur')} onRefresh={() => { setRafraichir(true); charger(); }} refreshing={rafraichir}>
      {!livreur ? (
        <Inscription onInscrit={charger} />
      ) : livreur.statut !== 'valide' ? (
        <Vide
          icone={livreur.statut === 'suspendu' ? 'ban-outline' : 'hourglass-outline'}
          texte={livreur.statut === 'suspendu' ? tr('Votre compte livreur est suspendu. Contactez le support.') : tr('Inscription en cours de vérification. Vous serez prévenu dès qu’elle sera validée.')}
        />
      ) : (
        <>
          <Carte style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.textMain, fontWeight: '800' }}>{livreur.disponible ? tr('Disponible') : tr('Indisponible')}</Text>
              <Text style={{ color: theme.textSub, fontSize: 12 }}>{livreur.disponible ? tr('Vous voyez les courses à moins de 15 km.') : tr('Activez pour recevoir des courses.')}</Text>
            </View>
            <Switch value={livreur.disponible} onValueChange={basculer} trackColor={{ true: theme.primary }} />
          </Carte>

          {miennes.length > 0 && <Titre>{tr('Mes courses en cours')}</Titre>}
          {miennes.map((c) => <CarteCourse key={c.id} c={c} onAction={action} />)}

          {livreur.disponible && (
            <>
              <Titre sous={tr('Payées par le destinataire à la livraison')}>{tr('Courses proches')}</Titre>
              {!disponibles.length ? (
                <Vide icone="bicycle-outline" texte={tr('Aucune course autour de vous pour le moment. Tirez vers le bas pour actualiser.')} />
              ) : (
                disponibles.map((c) => <CarteCourse key={c.id} c={c} onAction={action} disponible />)
              )}
            </>
          )}
        </>
      )}
    </Ecran>
  );
}
