/* Écran Réservations (client et artisan) : assemble les blocs de reservations/
   (données et actions dans useReservations, une fenêtre par formulaire). */
import React, { useState } from 'react';
import { View, Text, ScrollView, RefreshControl, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Header from '../../components/Header';
import MediaLightbox from '../../components/MediaLightbox';
import SkeletonList from '../../components/Skeleton';
import GPSNavigationModal from '../../components/GPSNavigationModal';
import { useCibleVisite } from '../../components/Visite';
import { useTheme } from '../../context/ThemeContext';
import { ESPACE, TEXTE } from '../../theme/mesures';
import { tr } from '../../i18n';
import useReservations from './reservations/useReservations';
import CarteReservation from './reservations/CarteReservation';
import FenetreDetails from './reservations/FenetreDetails';
import { FenetrePaiement, FenetreLitige, FenetrePrix } from './reservations/FenetresSaisie';
import { Filtres, BandeauErreur, ListeVide, ConnexionRequise } from './reservations/EtatsListe';

export { PREFIXE_CACHE_RESERVATIONS } from './reservations/constantes';

export default function ReservationsScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const resa = useReservations();
  const { user, isClient, reservations, loading, refreshing, error, fetchReservations } = resa;

  const [filtre, setFiltre] = useState('TOUT');
  const [selectedId, setSelectedId] = useState(null);
  const [fenetre, setFenetre] = useState(null); // { type: 'paiement' | 'litige' | 'prix', item }
  const [media, setMedia] = useState(null);
  const [gps, setGps] = useState(null);

  // Cibles du guide de découverte de la page
  const refFiltres = useCibleVisite('resa.filtres');
  const refListe = useCibleVisite('resa.liste');

  if (!user) {
    return (
      <View style={[s.ecran, { backgroundColor: theme.bg }]}>
        <Header title={tr('Mes Réservations')} showBack={false} navigation={navigation} />
        <ConnexionRequise onConnexion={() => navigation.navigate('Login')} />
      </View>
    );
  }

  const selected = reservations.find((r) => r.id === selectedId) || null;
  const filtrees = reservations.filter((r) => filtre === 'TOUT' || r.statut === filtre);
  const fermerFenetre = () => setFenetre(null);
  const actions = {
    resa,
    navigation,
    ouvrir: (type, item) => setFenetre({ type, item }),
    onGps: setGps,
    onFermerDetails: () => setSelectedId(null),
  };
  const rafraichir = () => fetchReservations({ pull: true });

  return (
    <View style={[s.ecran, { backgroundColor: theme.bg }]}>
      <Header
        title={isClient ? tr('Mes Réservations') : tr('Missions & Réservations')}
        showBack={false}
        navigation={navigation}
        onRefresh={rafraichir}
      />

      <ScrollView
        contentContainerStyle={[s.contenu, { paddingBottom: insets.bottom + 90 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={rafraichir} tintColor={theme.primary} />}
      >
        <Text style={[s.titre, { color: theme.textMain }]}>{tr('Suivi des demandes')}</Text>
        <Text style={[s.total, { color: theme.textMuted }]}>
          {reservations.length > 0
            ? tr('{0} réservation{1} au total', [reservations.length, reservations.length > 1 ? 's' : ''])
            : tr('Aucune réservation pour l\'instant')}
        </Text>

        {!!error && <BandeauErreur message={error} onReessayer={() => fetchReservations()} />}

        <View ref={refFiltres} collapsable={false}>
          <Filtres reservations={reservations} actif={filtre} onChoisir={setFiltre} />
        </View>

        {loading ? (
          <SkeletonList count={4} lines={3} />
        ) : filtrees.length === 0 ? (
          <ListeVide filtre={filtre} isClient={isClient} onChercher={() => navigation.navigate('Services')} />
        ) : (
          <View style={s.liste} ref={refListe} collapsable={false}>
            {filtrees.map((item) => (
              <CarteReservation
                key={item.id}
                item={item}
                isClient={isClient}
                onOuvrir={() => setSelectedId(item.id)}
                onMedia={setMedia}
                actions={actions}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <FenetreDetails reservation={selected} onFermer={() => setSelectedId(null)} onMedia={setMedia} actions={actions} />

      {/* Formulaires : montés à l'ouverture, ils repartent de zéro à chaque fois */}
      {fenetre?.type === 'paiement' && (
        <FenetrePaiement
          reservation={fenetre.item}
          onFermer={fermerFenetre}
          onPayer={async (telephone, methode) => {
            const probleme = await resa.payer(fenetre.item, telephone, methode);
            if (!probleme) setSelectedId(null);
            return probleme;
          }}
        />
      )}
      {fenetre?.type === 'litige' && (
        <FenetreLitige
          onFermer={fermerFenetre}
          onDeclarer={(motif, description) => resa.declarerLitige(fenetre.item, motif, description)}
        />
      )}
      {fenetre?.type === 'prix' && (
        <FenetrePrix
          reservation={fenetre.item}
          envoi={resa.actionLoading === `fix-${fenetre.item.id}`}
          onFermer={fermerFenetre}
          onFixer={(saisie) => resa.fixerPrix(fenetre.item, saisie)}
        />
      )}

      <GPSNavigationModal destination={gps} onClose={() => setGps(null)} />
      <MediaLightbox media={media} onClose={() => setMedia(null)} />
    </View>
  );
}

const s = StyleSheet.create({
  ecran: { flex: 1 },
  contenu: { padding: ESPACE.l },
  titre: { fontSize: 20, fontWeight: '800', marginBottom: 2 },
  total: { fontSize: TEXTE.normal, marginBottom: 14 },
  liste: { gap: ESPACE.m },
});
