/* Commandes en boutique : « Mes achats » (client) et « Reçues » (ma boutique). */
import React, { useCallback, useState } from 'react';
import { View, Text, Linking, StyleSheet } from 'react-native';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import { Ecran, Carte, Bouton, Puces, Vide, Chargement, Statut, Ligne, fcfa, erreurApi } from '../../components/ui';
import { CodeRemise, SaisieCode, TYPES_CODE } from '../../components/CodeRemise';
import GPSNavigationModal from '../../components/GPSNavigationModal';
import { STATUTS_COMMANDE, STATUTS_COURSE } from './constantes';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import api from '../../api/axios';
import { ESPACE, TEXTE } from '../../theme/mesures';
import { tr } from '../../i18n';
import useTempsReel, { notificationDe } from '../../hooks/useTempsReel';
import { unSeul } from '../../utils/unSeul';

function CarteCommande({ c, role, onAction, onItineraire }) {
  const { theme } = useTheme();
  const [texte, couleur] = STATUTS_COMMANDE[c.statut] || STATUTS_COMMANDE.en_attente;
  const course = c.course;
  const b = c.boutique;
  const boutiqueLocalisee = b?.latitude != null && b?.longitude != null;

  return (
    <Carte>
      <View style={s.ligneEntre}>
        <View style={s.flex}>
          <Text style={[s.titre, { color: theme.textMain }]}>{role === 'boutique' ? c.client_nom : tr(b.nom)}</Text>
          <Text style={[s.mini, { color: theme.textSub }]}>{c.reference}</Text>
        </View>
        <Statut texte={tr(texte)} couleur={couleur} />
      </View>
      {c.lignes.map((l) => (
        <Text key={l.id} style={[s.normal, { color: theme.textMuted }]}>
          {l.quantite} {tr('×')} {l.nom_produit} — {fcfa(l.sous_total)}
        </Text>
      ))}
      <Text style={[s.total, { color: theme.textMain }]}>
        {tr('Total')} {fcfa(c.total)}{c.frais_livraison ? tr('(dont livraison {0})', [fcfa(c.frais_livraison - (c.remise_livraison || 0))]) : ''}
      </Text>
      {c.remise_livraison ? <Ligne icone="gift-outline">{tr('Bon de livraison fidélité : −{0}', [fcfa(c.remise_livraison)])}</Ligne> : null}
      <Ligne icone={c.mode === 'livraison' ? 'bicycle' : 'walk-outline'}>
        {c.mode === 'livraison' ? tr('Livraison : {0}', [c.adresse_livraison || tr('position GPS')]) : tr('Retrait en boutique')}
      </Ligne>
      {c.note ? <Ligne icone="chatbox-outline">{c.note}</Ligne> : null}

      {/* Client en retrait : se rendre à la boutique */}
      {role === 'client' && c.mode === 'retrait' && ['confirmee', 'prete'].includes(c.statut) && (
        <View style={s.pile8}>
          <Ligne icone="location-outline">{b.adresse}</Ligne>
          <View style={s.rangee}>
            {boutiqueLocalisee && (
              <Bouton titre={tr('Itinéraire')} icone="navigate" style={s.boutonMoitie} onPress={() => onItineraire(b)} />
            )}
            {b.telephone ? (
              <Bouton titre={tr('Appeler')} icone="call" variante="clair" style={s.boutonMoitie} onPress={() => Linking.openURL(`tel:${b.telephone}`)} />
            ) : null}
          </View>
        </View>
      )}
      {role === 'boutique' && c.client_telephone ? (
        <Bouton titre={tr('Appeler le client')} icone="call" variante="clair" onPress={() => Linking.openURL(`tel:${c.client_telephone}`)} />
      ) : null}

      {course && (
        <View style={s.pile4}>
          <Statut texte={tr((STATUTS_COURSE[course.statut] || [])[0] || course.statut)} couleur={(STATUTS_COURSE[course.statut] || [])[1]} />
          {course.livreur ? (
            <Ligne icone="bicycle">{tr(course.livreur.nom)} · {course.livreur.vehicule} {course.livreur.immatriculation}</Ligne>
          ) : null}
        </View>
      )}

      {/* Client : les codes à montrer (chiffres ou QR code) */}
      {role === 'client' && c.code_retrait && c.mode === 'retrait' && ['confirmee', 'prete'].includes(c.statut) && (
        <CodeRemise libelle={tr('Code de retrait à donner à la boutique')} code={c.code_retrait} type={TYPES_CODE.RETRAIT} reference={c.reference} />
      )}
      {role === 'client' && course?.code_livraison && ['acceptee', 'recuperee'].includes(course.statut) && (
        <CodeRemise libelle={tr('Code à donner au livreur à l’arrivée')} code={course.code_livraison} type={TYPES_CODE.LIVRAISON} reference={course.reference} />
      )}
      {role === 'client' && c.statut === 'en_attente' && (
        <Bouton titre={tr('Annuler la commande')} icone="close-circle" variante="danger" onPress={() => onAction(c, 'annuler')} />
      )}

      {/* Boutique : étapes */}
      {role === 'boutique' && c.statut === 'en_attente' && (
        <View style={s.rangee}>
          <Bouton titre={tr('Refuser')} icone="close-circle" variante="danger" style={s.boutonMoitie} onPress={() => onAction(c, 'refuser')} />
          <Bouton titre={tr('Accepter')} icone="checkmark-circle" style={s.boutonMoitie} onPress={() => onAction(c, 'confirmer')} />
        </View>
      )}
      {role === 'boutique' && c.statut === 'confirmee' && (
        <Bouton
          titre={c.mode === 'livraison' ? tr('Prête : appeler un livreur') : tr('Prête à retirer')}
          icone={c.mode === 'livraison' ? 'bicycle' : 'checkmark'}
          onPress={() => onAction(c, 'prete')}
        />
      )}
      {role === 'boutique' && c.statut === 'prete' && c.mode === 'retrait' && (
        <SaisieCode
          label={tr('Code de retrait du client (tapez-le ou scannez son QR code)')}
          type={TYPES_CODE.RETRAIT}
          reference={c.reference}
          titreBouton={tr('Remettre la commande')}
          onValider={(code) => onAction(c, 'remettre', { code })}
        />
      )}
      {role === 'boutique' && c.statut === 'en_livraison' && course?.statut === 'acceptee' && (
        <SaisieCode
          label={tr('Code du livreur (tapez-le ou scannez son QR code)')}
          type={TYPES_CODE.RECUPERATION}
          reference={course.reference}
          titreBouton={tr('Remettre au livreur')}
          onValider={(code) => onAction(c, 'remettre-livreur', { code })}
        />
      )}
      {role === 'boutique' && c.statut === 'en_livraison' && course?.statut === 'en_attente' && (
        <Ligne icone="time-outline">{tr('Recherche d’un livreur')}</Ligne>
      )}
    </Carte>
  );
}

export default function CommandesScreen({ navigation, route }) {
  const { showToast, showConfirm } = useNotification();
  // Depuis « Ma boutique » : on ouvre directement les commandes reçues
  const [role, setRole] = useState(route?.params?.role === 'boutique' ? 'boutique' : 'client');
  const [commandes, setCommandes] = useState(null);
  // Listes déjà chargées par onglet : le changement d'onglet s'affiche aussitôt
  const [parRole, setParRole] = useState({});
  const [rafraichir, setRafraichir] = useState(false);
  const [destination, setDestination] = useState(null);

  const charger = useCallback(async () => {
    try {
      const r = await api.get('/commerce/commandes/', { params: { role } });
      const liste = Array.isArray(r.data) ? r.data : r.data?.results || [];
      setCommandes(liste);
      setParRole((p) => ({ ...p, [role]: liste }));
    } catch (err) {
      setCommandes([]);
      showToast(erreurApi(err), 'error');
    } finally {
      setRafraichir(false);
    }
  }, [role, showToast]);

  useFocusEffect(useCallback(() => void charger(), [charger]));
  // Temps réel (écran affiché) : nouvelle offre, commande ou course → liste relue
  useTempsReel(charger, { filtre: notificationDe('reservation'), actif: useIsFocused() });

  const action = (c, nom, donnees = {}) => unSeul(`commande-${c.id}`, async () => {
    if (['refuser', 'annuler'].includes(nom) && !(await showConfirm(nom === 'refuser' ? tr('Refuser cette commande ?') : tr('Annuler cette commande ?'), tr('Confirmer')))) return;
    try {
      const r = await api.post(`/commerce/commandes/${c.id}/${nom}/`, donnees);
      if (nom === 'remettre' || nom === 'remettre-livreur') showToast(tr('Remise confirmée.'), 'success');
      // La réponse contient la commande à jour : pas de rechargement de toute la liste
      if (r.data?.id === c.id) setCommandes((liste) => (liste || []).map((x) => (x.id === c.id ? r.data : x)));
      else charger();
    } catch (err) {
      showToast(erreurApi(err), 'error');
      if (err?.response?.status === 409) charger();
    }
  });

  return (
    <Ecran navigation={navigation} titre={role === 'client' ? tr('Mes achats') : tr('Ma boutique')} onRefresh={() => { setRafraichir(true); charger(); }} refreshing={rafraichir}>
      <Puces
        options={[{ valeur: 'client', label: tr('Mes achats'), icone: 'cart' }, { valeur: 'boutique', label: tr('Ma boutique'), icone: 'storefront' }]}
        valeur={role}
        onChange={(r) => { setCommandes(parRole[r] || null); setRole(r); }}
      />
      {commandes === null ? (
        <Chargement />
      ) : !commandes.length ? (
        <Vide
          icone="receipt-outline"
          texte={role === 'client' ? tr('Vous n’avez encore rien acheté.') : tr('Aucune commande reçue. Publiez vos prix dans « Ma boutique ».')}
          action={role === 'client' ? <Bouton titre={tr('Voir la boutique')} icone="storefront" variante="clair" onPress={() => navigation.navigate('Materiaux')} /> : null}
        />
      ) : (
        commandes.map((c) => (
          <CarteCommande
            key={c.id}
            c={c}
            role={role}
            onAction={action}
            onItineraire={(b) => setDestination({ latitude: b.latitude, longitude: b.longitude, nom: b.nom, adresse: b.adresse, telephone: b.telephone })}
          />
        ))
      )}
      <GPSNavigationModal destination={destination} onClose={() => setDestination(null)} />
    </Ecran>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  // Titre puis état en dessous : un long nom n'est jamais coupé
  ligneEntre: { gap: 8, alignItems: 'flex-start' },
  rangee: { flexDirection: 'row', gap: ESPACE.s },
  pile4: { gap: ESPACE.xs },
  pile8: { gap: ESPACE.s },
  titre: { fontWeight: '800', fontSize: TEXTE.corps },
  total: { fontWeight: '900', fontSize: 19 },
  mini: { fontSize: TEXTE.petit },
  normal: { fontSize: TEXTE.normal },
  boutonMoitie: { flex: 1 },
});
