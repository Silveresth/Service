import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TextInput,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Header from '../../components/Header';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import api from '../../api/axios';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function DashboardScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { showToast, showConfirm } = useNotification();

  const [stats, setStats] = useState(null);
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [disponible, setDisponible] = useState(true);

  // Retrait modal
  const [showRetrait, setShowRetrait] = useState(false);
  const [montantRetrait, setMontantRetrait] = useState('');
  const [moyenRetrait, setMoyenRetrait] = useState('tmoney');
  const [numeroRetrait, setNumeroRetrait] = useState('');
  const [retraitLoading, setRetraitLoading] = useState(false);

  const loadData = useCallback(async (isPull = false) => {
    if (isPull) setRefreshing(true);
    try {
      const [statsRes, resRes] = await Promise.all([
        api.get('/prestataires/stats/').catch(() => null),
        api.get('/reservations/?role=prestataire').catch(() => api.get('/reservations/')),
      ]);

      if (statsRes?.data) setStats(statsRes.data);
      const list = Array.isArray(resRes?.data) ? resRes.data : resRes?.data?.results || [];
      setReservations(list);
    } catch (err) {
      console.warn('[DashboardScreen] Fetch error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Handle Booking Status Update (Prestataire role)
  const handleUpdateStatus = async (id, nextStatut) => {
    try {
      if (nextStatut === 'confirmee') {
        await api.post(`/reservations/${id}/confirmer/`).catch(() =>
          api.patch(`/reservations/${id}/`, { statut: 'confirmee' })
        );
        showToast('Réservation acceptée et confirmée !', 'success');
      } else {
        await api.patch(`/reservations/${id}/`, { statut: nextStatut });
        showToast(`Statut mis à jour : ${nextStatut}`, 'info');
      }

      setReservations((prev) =>
        prev.map((r) => (r.id === id ? { ...r, statut: nextStatut } : r))
      );
    } catch (e) {
      showToast('Impossible de modifier le statut.', 'error');
    }
  };

  const handleRetraitSubmit = async () => {
    const montant = parseFloat(montantRetrait);
    if (!montant || montant < 1000) {
      showToast('Le montant minimum de retrait est de 1 000 FCFA.', 'warning');
      return;
    }
    if (!numeroRetrait.trim()) {
      showToast('Veuillez renseigner votre numéro de téléphone (T-Money ou Flooz).', 'warning');
      return;
    }

    setRetraitLoading(true);
    try {
      await api.post('/retraits/', {
        montant,
        methode: moyenRetrait,
        numero_paiement: numeroRetrait.trim(),
      });
      showToast('Demande de retrait enregistrée avec succès !', 'success');
      setShowRetrait(false);
      setMontantRetrait('');
      setNumeroRetrait('');
      loadData();
    } catch (err) {
      const msg = err.response?.data?.error || err.response?.data?.detail || err.response?.data?.montant?.[0] || 'Erreur lors du traitement du retrait.';
      showToast(typeof msg === 'string' ? msg : 'Erreur lors du traitement du retrait.', 'error');
    } finally {
      setRetraitLoading(false);
    }
  };

  const pendingBookings = reservations.filter((r) => r.statut === 'en_attente');
  const inProgressBookings = reservations.filter((r) => r.statut === 'en_cours' || r.statut === 'confirmee');
  const completedCount = stats?.interventions_terminees || reservations.filter((r) => r.statut === 'terminee').length;
  const ratingAvg = parseFloat(stats?.note_moyenne || user?.note_moyenne || 4.9).toFixed(1);
  const soldeNum = stats?.solde ? Number(stats.solde) : 0;

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header
        title="Tableau de bord"
        showBack={false}
        navigation={navigation}
        onRefresh={() => loadData(true)}
      />

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 90 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadData(true)}
            tintColor={theme.primary}
          />
        }
      >
        {/* Availability Switch Header */}
        <View style={[styles.profileStrip, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.profileTitle, { color: theme.textMain }]}>
              {user?.nom_complet || user?.username || 'Mon Espace Artisan'}
            </Text>
            <Text style={{ color: theme.textMuted, fontSize: 12, marginTop: 2 }}>
              Statut actuel : {disponible ? 'En ligne & Disponible' : 'Indisponible'}
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.dispoBtn,
              { backgroundColor: disponible ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)' },
            ]}
            onPress={() => {
              setDisponible(!disponible);
              showToast(
                !disponible ? 'Vous êtes maintenant visible et disponible' : 'Statut indisponible activé',
                'info'
              );
            }}
          >
            <View
              style={[
                styles.dispoDot,
                { backgroundColor: disponible ? '#10b981' : '#ef4444' },
              ]}
            />
            <Text style={{ color: disponible ? '#10b981' : '#ef4444', fontSize: 12, fontWeight: '800' }}>
              {disponible ? 'Disponible' : 'Occupé'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* 1. WALLET CARD (Portefeuille & Gains) */}
        <View style={[styles.walletCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={styles.walletHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={[styles.walletIconBox, { backgroundColor: theme.surface }]}>
                <Ionicons name="wallet" size={18} color={theme.primary} />
              </View>
              <Text style={{ color: theme.textMuted, fontSize: 13, fontWeight: '700' }}>
                Gains disponibles
              </Text>
            </View>
            <View style={[styles.aboTag, { backgroundColor: theme.surface }]}>
              <Text style={[styles.aboTagText, { color: theme.primary }]}>
                {(user?.type_abonnement || 'STANDARD').toUpperCase()}
              </Text>
            </View>
          </View>

          <View style={styles.walletBalanceRow}>
            <Text style={[styles.balanceAmount, { color: theme.textMain }]}>
              {soldeNum.toLocaleString('fr-FR')}
            </Text>
            <Text style={[styles.currencyText, { color: theme.primary }]}>FCFA</Text>
          </View>

          {/* Wallet Actions */}
          <View style={[styles.walletActionsRow, { borderTopColor: theme.border }]}>
            <TouchableOpacity
              style={[styles.walletBtn, { backgroundColor: theme.primary }]}
              onPress={() => navigation.navigate('AbonnementPrestataire')}
              activeOpacity={0.8}
            >
              <Ionicons name="add-circle" size={16} color="#ffffff" />
              <Text style={styles.walletBtnText}>Abonnement</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.walletBtn, { backgroundColor: theme.surface }]}
              onPress={() => setShowRetrait(true)}
              activeOpacity={0.8}
            >
              <Ionicons name="arrow-up-circle" size={16} color={theme.textMain} />
              <Text style={[styles.walletBtnText, { color: theme.textMain }]}>Retrait</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.walletBtn, { backgroundColor: theme.surface }]}
              onPress={() => navigation.navigate('MonCompte')}
              activeOpacity={0.8}
            >
              <Ionicons name="time" size={16} color={theme.textMain} />
              <Text style={[styles.walletBtnText, { color: theme.textMain }]}>Historique</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 2. THE 3 STATS CARDS ON THE EXACT SAME LINE (3 Columns) */}
        <View style={styles.threeCardsRow}>
          {/* Card 1: Nouvelles demandes */}
          <View style={[styles.singleStatCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={[styles.statIconBox, { backgroundColor: 'rgba(245, 158, 11, 0.12)' }]}>
              <Ionicons name="hourglass" size={18} color="#f59e0b" />
            </View>
            <Text style={[styles.statValue, { color: theme.textMain }]}>
              {pendingBookings.length}
            </Text>
            <Text style={[styles.statLabelText, { color: theme.textMuted }]} numberOfLines={2}>
              Nouvelles demandes
            </Text>
          </View>

          {/* Card 2: Interventions faites */}
          <View style={[styles.singleStatCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={[styles.statIconBox, { backgroundColor: 'rgba(2, 132, 199, 0.12)' }]}>
              <Ionicons name="checkmark-done-circle" size={18} color={theme.primary} />
            </View>
            <Text style={[styles.statValue, { color: theme.textMain }]}>
              {completedCount}
            </Text>
            <Text style={[styles.statLabelText, { color: theme.textMuted }]} numberOfLines={2}>
              Interventions faites
            </Text>
          </View>

          {/* Card 3: Note satisfaction */}
          <View style={[styles.singleStatCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={[styles.statIconBox, { backgroundColor: 'rgba(245, 158, 11, 0.12)' }]}>
              <Ionicons name="star" size={18} color="#f59e0b" />
            </View>
            <Text style={[styles.statValue, { color: theme.textMain }]}>
              {ratingAvg}
            </Text>
            <Text style={[styles.statLabelText, { color: theme.textMuted }]} numberOfLines={2}>
              Note satisfaction
            </Text>
          </View>
        </View>

        {/* Quick Navigation Action Grid */}
        <View style={styles.quickGrid}>
          <TouchableOpacity
            style={[styles.quickTile, { backgroundColor: theme.card, borderColor: theme.border }]}
            onPress={() => navigation.navigate('AjouterService')}
          >
            <Ionicons name="add-circle" size={20} color={theme.primary} />
            <Text style={[styles.quickTileText, { color: theme.textMain }]}>Ajouter Service</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.quickTile, { backgroundColor: theme.card, borderColor: theme.border }]}
            onPress={() => navigation.navigate('MesServices')}
          >
            <Ionicons name="list" size={20} color="#10b981" />
            <Text style={[styles.quickTileText, { color: theme.textMain }]}>Mes Services</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.quickTile, { backgroundColor: theme.card, borderColor: theme.border }]}
            onPress={() => navigation.navigate('MonAtelier')}
          >
            <Ionicons name="storefront" size={20} color="#8b5cf6" />
            <Text style={[styles.quickTileText, { color: theme.textMain }]}>Mon Atelier</Text>
          </TouchableOpacity>
        </View>

        {/* 3. SECTION NOUVELLES DEMANDES EN ATTENTE */}
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, { color: theme.textMain }]}>
            Demandes à traiter ({pendingBookings.length})
          </Text>
        </View>

        {pendingBookings.length === 0 ? (
          <View style={[styles.emptyBox, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Ionicons name="checkmark-circle-outline" size={36} color="#10b981" />
            <Text style={[styles.emptyText, { color: theme.textMain }]}>Aucune demande en attente</Text>
            <Text style={{ color: theme.textMuted, fontSize: 12, marginTop: 2 }}>
              Toutes vos demandes récentes ont été traitées.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 10, marginBottom: 20 }}>
            {pendingBookings.map((b) => (
              <View
                key={b.id}
                style={[styles.bookingCard, { backgroundColor: theme.card, borderColor: theme.border }]}
              >
                <View style={styles.bookingTopRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.bookingTitle, { color: theme.textMain }]}>
                      {b.service?.nom || b.service?.titre || 'Demande d’intervention'}
                    </Text>
                    <Text style={{ color: theme.textMuted, fontSize: 13, marginTop: 2 }}>
                      Client : {b.client?.nom_complet || b.client?.user?.username || 'Client'}
                    </Text>
                  </View>
                  <View style={styles.pendingBadge}>
                    <Text style={styles.pendingBadgeText}>NOUVEAU</Text>
                  </View>
                </View>

                <View style={styles.infoLine}>
                  <Ionicons name="location-outline" size={14} color={theme.textSub} />
                  <Text style={{ color: theme.textMuted, fontSize: 12 }}>
                    {b.lieu || 'Lomé, Togo'}
                  </Text>
                </View>

                {b.description && (
                  <Text style={[styles.descBox, { backgroundColor: theme.surface, color: theme.textMain }]}>
                    « {b.description} »
                  </Text>
                )}

                <View style={[styles.bookingActionsRow, { borderTopColor: theme.border }]}>
                  <TouchableOpacity
                    style={[styles.refuseBtn, { borderColor: theme.border }]}
                    onPress={() => handleUpdateStatus(b.id, 'refusee')}
                  >
                    <Text style={{ color: '#ef4444', fontWeight: '800', fontSize: 12 }}>Refuser</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.acceptBtn, { backgroundColor: theme.primary }]}
                    onPress={() => handleUpdateStatus(b.id, 'confirmee')}
                  >
                    <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 12 }}>Accepter</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* 4. SECTION MISSIONS EN COURS */}
        {inProgressBookings.length > 0 && (
          <View style={{ marginTop: 14 }}>
            <Text style={[styles.sectionTitle, { color: theme.textMain, marginBottom: 12 }]}>
              Missions en cours ({inProgressBookings.length})
            </Text>
            <View style={{ gap: 10 }}>
              {inProgressBookings.map((b) => (
                <View
                  key={b.id}
                  style={[styles.bookingCard, { backgroundColor: theme.card, borderColor: theme.border }]}
                >
                  <View style={styles.bookingTopRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.bookingTitle, { color: theme.textMain }]}>
                        {b.service?.nom || b.service?.titre || 'Mission'}
                      </Text>
                      <Text style={{ color: theme.textMuted, fontSize: 13, marginTop: 2 }}>
                        Client : {b.client?.nom_complet || 'Client'}
                      </Text>
                    </View>
                    <View style={[styles.inProgressBadge, { backgroundColor: 'rgba(2, 132, 199, 0.12)' }]}>
                      <Text style={[styles.inProgressBadgeText, { color: theme.primary }]}>
                        {b.statut === 'en_cours' ? 'EN COURS' : 'CONFIRMÉE'}
                      </Text>
                    </View>
                  </View>

                  <View style={[styles.bookingActionsRow, { borderTopColor: theme.border }]}>
                    <TouchableOpacity
                      style={[styles.chatBtn, { backgroundColor: theme.surface }]}
                      onPress={() => navigation.navigate('Chat', { reservationId: b.id })}
                    >
                      <Ionicons name="chatbubbles" size={15} color={theme.textMain} />
                      <Text style={{ color: theme.textMain, fontWeight: '700', fontSize: 12 }}>Message</Text>
                    </TouchableOpacity>

                    {b.statut === 'confirmee' && (
                      <TouchableOpacity
                        style={[styles.acceptBtn, { backgroundColor: '#10b981' }]}
                        onPress={() => handleUpdateStatus(b.id, 'en_cours')}
                      >
                        <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 12 }}>
                          Démarrer intervention
                        </Text>
                      </TouchableOpacity>
                    )}

                    {b.statut === 'en_cours' && (
                      <TouchableOpacity
                        style={[styles.acceptBtn, { backgroundColor: '#10b981' }]}
                        onPress={() => handleUpdateStatus(b.id, 'terminee')}
                      >
                        <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 12 }}>
                          Terminer mission
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}
      </ScrollView>

      {/* Retrait Modal */}
      <Modal visible={showRetrait} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={[styles.modalTitle, { color: theme.textMain }]}>Retirer mes gains</Text>
              <TouchableOpacity onPress={() => setShowRetrait(false)}>
                <Ionicons name="close" size={22} color={theme.textSub} />
              </TouchableOpacity>
            </View>

            <Text style={{ color: theme.textMuted, fontSize: 13, marginBottom: 14 }}>
              Solde disponible : <Text style={{ color: theme.primary, fontWeight: '800' }}>{soldeNum.toLocaleString('fr-FR')} FCFA</Text>
            </Text>

            <Text style={[styles.inputLabel, { color: theme.textMain }]}>Montant à retirer (FCFA) *</Text>
            <TextInput
              style={[
                styles.modalInput,
                { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
              ]}
              placeholder="Ex: 25000"
              placeholderTextColor={theme.textSub}
              keyboardType="numeric"
              value={montantRetrait}
              onChangeText={setMontantRetrait}
            />

            <Text style={[styles.inputLabel, { color: theme.textMain, marginTop: 12 }]}>
              Moyen de retrait *
            </Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
              <TouchableOpacity
                style={[
                  styles.moyenBtn,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                  moyenRetrait === 'tmoney' && { borderColor: theme.primary, backgroundColor: 'rgba(2,132,199,0.1)' },
                ]}
                onPress={() => setMoyenRetrait('tmoney')}
              >
                <Text style={{ fontWeight: '800', color: moyenRetrait === 'tmoney' ? theme.primary : theme.textMain }}>
                  T-Money
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.moyenBtn,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                  moyenRetrait === 'flooz' && { borderColor: '#10b981', backgroundColor: 'rgba(16,185,129,0.1)' },
                ]}
                onPress={() => setMoyenRetrait('flooz')}
              >
                <Text style={{ fontWeight: '800', color: moyenRetrait === 'flooz' ? '#10b981' : theme.textMain }}>
                  Moov Flooz
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={[styles.inputLabel, { color: theme.textMain, marginTop: 12 }]}>
              Numéro de téléphone *
            </Text>
            <TextInput
              style={[
                styles.modalInput,
                { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
              ]}
              placeholder="Ex: 90 00 00 00"
              placeholderTextColor={theme.textSub}
              keyboardType="phone-pad"
              value={numeroRetrait}
              onChangeText={setNumeroRetrait}
            />

            <TouchableOpacity
              style={[styles.submitWithdrawBtn, { backgroundColor: theme.primary }]}
              onPress={handleRetraitSubmit}
              disabled={retraitLoading}
            >
              {retraitLoading ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 15 }}>
                  Confirmer le retrait
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  profileStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 14,
  },
  profileTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  dispoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    gap: 6,
  },
  dispoDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  walletCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    marginBottom: 14,
  },
  walletHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  walletIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aboTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  aboTagText: {
    fontSize: 10,
    fontWeight: '800',
  },
  walletBalanceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginVertical: 12,
  },
  balanceAmount: {
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  currencyText: {
    fontSize: 15,
    fontWeight: '800',
  },
  walletActionsRow: {
    flexDirection: 'row',
    gap: 8,
    borderTopWidth: 1,
    paddingTop: 12,
  },
  walletBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 10,
    gap: 6,
  },
  walletBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  threeCardsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  singleStatCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  statValue: {
    fontSize: 17,
    fontWeight: '900',
  },
  statLabelText: {
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 2,
  },
  quickGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 20,
  },
  quickTile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    gap: 6,
  },
  quickTileText: {
    fontSize: 11,
    fontWeight: '700',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  emptyBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 14,
    fontWeight: '800',
    marginTop: 8,
  },
  bookingCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  bookingTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  bookingTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  pendingBadge: {
    backgroundColor: '#f59e0b',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  pendingBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
  },
  inProgressBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  inProgressBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  infoLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  descBox: {
    padding: 10,
    borderRadius: 10,
    fontSize: 12,
    marginTop: 8,
    fontStyle: 'italic',
  },
  bookingActionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  refuseBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
  acceptBtn: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 8,
  },
  chatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    gap: 5,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 20,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  modalInput: {
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 44,
    fontSize: 14,
  },
  moyenBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
  },
  submitWithdrawBtn: {
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 20,
  },
});
