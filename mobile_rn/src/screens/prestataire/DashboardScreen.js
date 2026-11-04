/* Tableau de bord de l'artisan « facile pour tous » : bonjour et disponibilité, puis les
   demandes (Accepter / Refuser en grand), l'argent, les chiffres et les raccourcis.
   Données et actions : useTableauDeBord ; chaque bloc et chaque fenêtre a son fichier.
   Le guide n'est plus lancé tout seul (« Moi » → « Revoir le guide »). */
import React, { useState } from 'react';
import { View, ScrollView, RefreshControl, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Header from '../../components/Header';
import MediaLightbox from '../../components/MediaLightbox';
import GPSNavigationModal from '../../components/GPSNavigationModal';
import { useCibleVisite } from '../../components/Visite';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import { ESPACE } from '../../theme/mesures';
import { getClientName, getClientPhone } from '../../utils/reservation';
import { tr } from '../../i18n';
import useTableauDeBord from './dashboard/useTableauDeBord';
import EnTeteProfil from './dashboard/EnTeteProfil';
import Portefeuille from './dashboard/Portefeuille';
import { Statistiques, AccesRapides } from './dashboard/Statistiques';
import ListeMissions from './dashboard/ListeMissions';
import FenetreDevis from './dashboard/FenetreDevis';
import FenetreRetrait from './dashboard/FenetreRetrait';
import FenetreHistoriqueRetraits from './dashboard/FenetreHistoriqueRetraits';
import FenetrePortfolio from './dashboard/FenetrePortfolio';

export default function DashboardScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useNotification();
  const tdb = useTableauDeBord();

  // Fenêtres ouvertes
  const [reservationDevis, setReservationDevis] = useState(null);
  const [fenetre, setFenetre] = useState(null); // 'retrait' | 'historique' | 'portfolio'
  const [media, setMedia] = useState(null);
  const [destinationGps, setDestinationGps] = useState(null);
  const fermer = () => setFenetre(null);

  // Cible du guide de découverte (lancé sur demande depuis « Moi »)
  const refCloche = useCibleVisite('cloche');

  const intervenir = (r) => {
    if (!r.latitude || !r.longitude) {
      showToast(tr('Cette réservation n\'a pas de coordonnées GPS.'), 'warning');
      return;
    }
    setDestinationGps({
      latitude: r.latitude,
      longitude: r.longitude,
      nom: `Client : ${getClientName(r)}`,
      adresse: r.lieu || "Lieu d'intervention",
      telephone: getClientPhone(r),
    });
  };

  // Actions disponibles sur les cartes de réservation
  const actions = {
    actionEnCours: tdb.actionEnCours,
    confirmer: tdb.confirmer,
    refuser: tdb.refuser,
    terminer: tdb.terminer,
    fixerPrix: setReservationDevis,
    intervenir,
    contacter: (r) => navigation.navigate('Chat', { reservationId: r.id }),
    onMedia: setMedia,
  };

  const solde = Number(tdb.stats?.solde || 0);
  const formule = tdb.stats?.type_abonnement || 'gratuit';

  return (
    <View style={[s.ecran, { backgroundColor: theme.bg }]}>
      <Header showBack={false} navigation={navigation} refCloche={refCloche} />

      <ScrollView
        contentContainerStyle={[s.contenu, { paddingBottom: insets.bottom + 90 }]}
        refreshControl={<RefreshControl refreshing={tdb.rafraichissement} onRefresh={() => tdb.charger({ pull: true })} tintColor={theme.primary} />}
      >
        <EnTeteProfil
          prenom={tdb.user?.first_name || tdb.user?.username}
          formule={formule}
          statut={tdb.statutActivite}
          onChangerStatut={tdb.changerStatut}
        />
        <ListeMissions reservations={tdb.reservations} chargement={tdb.chargement} actions={actions} />
        <Portefeuille
          solde={solde}
          formule={formule}
          onRecharger={() => navigation.navigate('MonAbonnement')}
          onRetrait={() => setFenetre('retrait')}
          onHistorique={() => setFenetre('historique')}
        />
        <Statistiques stats={tdb.stats} nbReservations={tdb.reservations.total} />
        <AccesRapides navigation={navigation} onPortfolio={() => setFenetre('portfolio')} />
      </ScrollView>

      <FenetreDevis key={reservationDevis?.id ?? 'aucune'} reservation={reservationDevis} onFermer={() => setReservationDevis(null)} onEnvoyer={tdb.envoyerDevis} />
      <FenetreRetrait visible={fenetre === 'retrait'} solde={solde} onFermer={fermer} onEffectue={() => tdb.charger()} />
      <FenetreHistoriqueRetraits visible={fenetre === 'historique'} retraits={tdb.historiqueRetraits} onFermer={fermer} />
      <FenetrePortfolio
        visible={fenetre === 'portfolio'}
        onFermer={fermer}
        realisations={tdb.portfolio}
        setRealisations={tdb.setPortfolio}
        onMedia={setMedia}
      />

      <GPSNavigationModal destination={destinationGps} onClose={() => setDestinationGps(null)} />
      <MediaLightbox media={media} onClose={() => setMedia(null)} />
    </View>
  );
}

const s = StyleSheet.create({
  ecran: { flex: 1 },
  contenu: { padding: ESPACE.l },
});
