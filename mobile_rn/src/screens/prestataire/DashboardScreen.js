/* Tableau de bord du prestataire : assemble les blocs du dossier ./dashboard.
   Données et actions : useTableauDeBord ; chaque bloc et chaque fenêtre a son fichier. */
import React, { useEffect, useState } from 'react';
import { View, ScrollView, RefreshControl, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Header from '../../components/Header';
import MediaLightbox from '../../components/MediaLightbox';
import GPSNavigationModal from '../../components/GPSNavigationModal';
import { useVisite, useCibleVisite } from '../../components/Visite';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import { ESPACE } from '../../theme/mesures';
import { getClientName, getClientPhone } from '../../utils/reservation';
import { tr } from '../../i18n';
import useTableauDeBord from './dashboard/useTableauDeBord';
import { ETAPES_PRESTATAIRE } from './dashboard/constantes';
import EnTeteProfil from './dashboard/EnTeteProfil';
import Portefeuille from './dashboard/Portefeuille';
import BandeauVerification from './dashboard/BandeauVerification';
import { Statistiques, AccesRapides } from './dashboard/Statistiques';
import ListeMissions from './dashboard/ListeMissions';
import FenetreDevis from './dashboard/FenetreDevis';
import FenetreRetrait from './dashboard/FenetreRetrait';
import FenetreHistoriqueRetraits from './dashboard/FenetreHistoriqueRetraits';
import FenetreVerification from './dashboard/FenetreVerification';
import FenetrePortfolio from './dashboard/FenetrePortfolio';

export default function DashboardScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useNotification();
  const tdb = useTableauDeBord();

  // Fenêtres ouvertes
  const [reservationDevis, setReservationDevis] = useState(null);
  const [fenetre, setFenetre] = useState(null); // 'retrait' | 'historique' | 'verification' | 'portfolio'
  const [media, setMedia] = useState(null);
  const [destinationGps, setDestinationGps] = useState(null);
  const fermer = () => setFenetre(null);

  // Guide de découverte (première visite)
  const { active: visiteActive, demande, dejaVue, demarrer } = useVisite();
  const refCloche = useCibleVisite('cloche');
  useEffect(() => {
    if (tdb.chargement || visiteActive) return undefined;
    let annule = false;
    (async () => {
      if (demande === 'prestataire' || !(await dejaVue('prestataire'))) {
        setTimeout(() => !annule && demarrer('prestataire', ETAPES_PRESTATAIRE), 600);
      }
    })();
    return () => {
      annule = true;
    };
  }, [tdb.chargement, visiteActive, demande, dejaVue, demarrer]);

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
      <Header title={tr('Tableau de bord')} showBack={false} navigation={navigation} onRefresh={() => tdb.charger({ pull: true })} refCloche={refCloche} />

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
        <Portefeuille
          solde={solde}
          formule={formule}
          onRecharger={() => navigation.navigate('MonAbonnement')}
          onRetrait={() => setFenetre('retrait')}
          onHistorique={() => setFenetre('historique')}
        />
        <BandeauVerification statut={tdb.verification} onOuvrir={() => setFenetre('verification')} />
        <Statistiques stats={tdb.stats} nbReservations={tdb.reservations.total} />
        <AccesRapides navigation={navigation} onPortfolio={() => setFenetre('portfolio')} />
        <ListeMissions reservations={tdb.reservations} chargement={tdb.chargement} actions={actions} />
      </ScrollView>

      <FenetreDevis key={reservationDevis?.id ?? 'aucune'} reservation={reservationDevis} onFermer={() => setReservationDevis(null)} onEnvoyer={tdb.envoyerDevis} />
      <FenetreRetrait visible={fenetre === 'retrait'} solde={solde} onFermer={fermer} onEffectue={() => tdb.charger()} />
      <FenetreHistoriqueRetraits visible={fenetre === 'historique'} retraits={tdb.historiqueRetraits} onFermer={fermer} />
      <FenetreVerification
        visible={fenetre === 'verification'}
        onFermer={fermer}
        onSoumis={(statut) => {
          tdb.setVerification(statut);
          fermer();
        }}
      />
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
