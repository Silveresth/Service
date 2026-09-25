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
  Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Header from '../../components/Header';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import api from '../../api/axios';

const STATUS_CONFIG = {
  en_attente: { label: 'En attente', color: '#f59e0b', icon: 'hourglass-outline' },
  confirmee: { label: 'Confirmée', color: '#38bdf8', icon: 'checkmark-circle' },
  en_cours: { label: 'En cours', color: '#a855f7', icon: 'construct' },
  terminee: { label: 'Terminée', color: '#10b981', icon: 'ribbon' },
  annulee: { label: 'Annulée', color: '#ef4444', icon: 'close-circle' },
  refusee: { label: 'Refusée', color: '#ef4444', icon: 'ban' },
};

const TABS = [
  { id: 'TOUT', label: 'Toutes' },
  { id: 'en_attente', label: 'En attente' },
  { id: 'confirmee', label: 'Confirmées' },
  { id: 'en_cours', label: 'En cours' },
  { id: 'terminee', label: 'Terminées' },
];

export default function ReservationsScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { showToast, showConfirm } = useNotification();

  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState('TOUT');

  // Detailed Modal for full data & media view
  const [selectedBooking, setSelectedBooking] = useState(null);

  // Litige Modal
  const [litigeModal, setLitigeModal] = useState(null);
  const [litigeMotif, setLitigeMotif] = useState('');
  const [litigeDesc, setLitigeDesc] = useState('');
  const [litigeLoading, setLitigeLoading] = useState(false);

  const fetchReservations = useCallback(async (isPull = false) => {
    if (isPull) setRefreshing(true);
    try {
      const endpoint = user?.type_compte === 'prestataire'
        ? '/reservations/?role=prestataire'
        : '/reservations/';

      const res = await api.get(endpoint).catch(() => api.get('/reservations/'));
      const list = Array.isArray(res.data) ? res.data : res.data?.results || [];
      setReservations(list);
      await AsyncStorage.setItem('sm_cached_reservations', JSON.stringify(list));
    } catch (err) {
      console.warn('[Reservations] Fetch error:', err);
      try {
        const cached = await AsyncStorage.getItem('sm_cached_reservations');
        if (cached) setReservations(JSON.parse(cached));
      } catch (e) {}
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.type_compte]);

  useEffect(() => {
    fetchReservations();
  }, [fetchReservations]);

  const handleCancelBooking = async (item) => {
    const ok = await showConfirm(
      'Voulez-vous vraiment annuler cette réservation ?',
      'Annulation'
    );
    if (!ok) return;

    try {
      await api.patch(`/reservations/${item.id}/`, { statut: 'annulee' });
      showToast('Réservation annulée', 'info');
      setReservations((prev) =>
        prev.map((r) => (r.id === item.id ? { ...r, statut: 'annulee' } : r))
      );
    } catch (err) {
      showToast("Impossible d'annuler la réservation", 'error');
    }
  };

  const handleSendLitige = async () => {
    if (!litigeMotif.trim()) {
      showToast('Veuillez indiquer un motif', 'warning');
      return;
    }
    setLitigeLoading(true);
    try {
      await api.post(`/reservations/${litigeModal.id}/declarer-litige/`, {
        motif: litigeMotif.trim(),
        description: litigeDesc.trim(),
      });
      showToast('Litige déclaré auprès de l’assistance.', 'success');
      setLitigeModal(null);
      setLitigeMotif('');
      setLitigeDesc('');
      fetchReservations();
    } catch (err) {
      showToast('Erreur lors de la déclaration du litige', 'error');
    } finally {
      setLitigeLoading(false);
    }
  };

  const filtered = reservations.filter((r) => {
    if (activeTab === 'TOUT') return true;
    return r.statut === activeTab;
  });

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header
        title={user?.type_compte === 'prestataire' ? 'Missions & Réservations' : 'Mes Réservations'}
        showBack={false}
        navigation={navigation}
        onRefresh={() => fetchReservations(true)}
      />

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 90 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchReservations(true)}
            tintColor={theme.primary}
          />
        }
      >
        {/* Status Filter Tabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginBottom: 16 }}
          contentContainerStyle={{ gap: 8 }}
        >
          {TABS.map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[
                  styles.tabChip,
                  { backgroundColor: theme.card, borderColor: theme.border },
                  isSelected && { backgroundColor: theme.primary, borderColor: theme.primary },
                ]}
                onPress={() => setActiveTab(tab.id)}
              >
                <Text
                  style={[
                    styles.tabChipText,
                    { color: theme.textMain },
                    isSelected && { color: '#ffffff', fontWeight: '800' },
                  ]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {loading ? (
          <View style={{ paddingVertical: 40, alignItems: 'center' }}>
            <ActivityIndicator size="large" color={theme.primary} />
          </View>
        ) : filtered.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Ionicons name="calendar-outline" size={48} color={theme.textSub} />
            <Text style={[styles.emptyTitle, { color: theme.textMain }]}>Aucune réservation</Text>
            <Text style={{ color: theme.textMuted, fontSize: 13, textAlign: 'center', marginTop: 4 }}>
              Vos réservations et demandes de service apparaîtront ici.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {filtered.map((item) => {
              const cfg = STATUS_CONFIG[item.statut] || STATUS_CONFIG.en_attente;
              const dateStr = item.date_debut
                ? new Date(item.date_debut).toLocaleDateString('fr-FR', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                  })
                : 'Date non définie';

              const otherParty =
                user?.type_compte === 'prestataire'
                  ? item.client?.nom_complet || item.client?.user?.username || 'Client'
                  : item.service?.prestataire?.nom_complet || item.prestataire?.nom_complet || 'Artisan Qualifié';

              // Role strict evaluation: only client who ordered can evaluate
              const isClientUser = user?.type_compte === 'client' || (!user?.type_compte && user?.id !== item.prestataire?.id);
              const canEvaluate = isClientUser && item.statut === 'terminee' && !item.a_ete_evalue;

              return (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.resCard,
                    { backgroundColor: theme.card, borderColor: theme.border },
                  ]}
                  onPress={() => setSelectedBooking(item)}
                  activeOpacity={0.8}
                >
                  <View style={styles.resCardHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.resServiceTitle, { color: theme.textMain }]} numberOfLines={1}>
                        {item.service?.nom || item.service?.titre || 'Prestation sur-mesure'}
                      </Text>
                      <Text style={{ color: theme.textMuted, fontSize: 13, marginTop: 2 }}>
                        {user?.type_compte === 'prestataire' ? `Client : ${otherParty}` : `Artisan : ${otherParty}`}
                      </Text>
                    </View>

                    <View style={[styles.statusBadge, { backgroundColor: `${cfg.color}18` }]}>
                      <Ionicons name={cfg.icon} size={13} color={cfg.color} />
                      <Text style={[styles.statusText, { color: cfg.color }]}>{cfg.label}</Text>
                    </View>
                  </View>

                  <View style={styles.resInfoRow}>
                    <Ionicons name="calendar-outline" size={15} color={theme.textSub} />
                    <Text style={[styles.infoText, { color: theme.textMuted }]}>{dateStr}</Text>
                  </View>

                  <View style={styles.resInfoRow}>
                    <Ionicons name="location-outline" size={15} color={theme.textSub} />
                    <Text style={[styles.infoText, { color: theme.textMuted }]} numberOfLines={1}>
                      {item.lieu || 'Lomé, Togo'}
                    </Text>
                  </View>

                  <View style={[styles.resCardFooter, { borderTopColor: theme.border }]}>
                    <Text style={[styles.priceText, { color: theme.primary }]}>
                      {(() => {
                        const p = item.prix || item.service?.prix;
                        return typeof p === 'number' ? `${p.toLocaleString('fr-FR')} FCFA` : (p || 'Sur devis');
                      })()}
                    </Text>

                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      {/* Message Chat Button */}
                      <TouchableOpacity
                        style={[styles.actionBtn, { backgroundColor: theme.surface }]}
                        onPress={() =>
                          navigation.navigate('Chat', {
                            reservationId: item.id,
                            prestataireId: item.service?.prestataire?.id || item.prestataire?.id,
                          })
                        }
                      >
                        <Ionicons name="chatbubbles" size={16} color={theme.textMain} />
                      </TouchableOpacity>

                      {/* Cancel Button (pending only) */}
                      {item.statut === 'en_attente' && isClientUser && (
                        <TouchableOpacity
                          style={[styles.actionBtn, { backgroundColor: 'rgba(239, 68, 68, 0.12)' }]}
                          onPress={() => handleCancelBooking(item)}
                        >
                          <Ionicons name="close" size={16} color="#ef4444" />
                        </TouchableOpacity>
                      )}

                      {/* Evaluate button strictly for CLIENT */}
                      {canEvaluate && (
                        <TouchableOpacity
                          style={[styles.evalBtn, { backgroundColor: '#f59e0b' }]}
                          onPress={() =>
                            navigation.navigate('Evaluer', {
                              serviceId: item.service?.id || item.service,
                              reservationId: item.id,
                            })
                          }
                        >
                          <Ionicons name="star" size={13} color="#ffffff" />
                          <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 12 }}>
                            Évaluer
                          </Text>
                        </TouchableOpacity>
                      )}

                      {/* View Media & Details */}
                      <TouchableOpacity
                        style={[styles.detailsBtn, { backgroundColor: theme.surface }]}
                        onPress={() => setSelectedBooking(item)}
                      >
                        <Text style={[styles.detailsBtnText, { color: theme.textMain }]}>Détails</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* ============================================================ */}
      {/* DETAILED BOOKING & MEDIA MODAL */}
      {/* ============================================================ */}
      <Modal visible={!!selectedBooking} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.detailModalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeaderRow}>
              <View>
                <Text style={[styles.modalTitle, { color: theme.textMain }]}>Détails de la réservation</Text>
                <Text style={{ color: theme.textSub, fontSize: 12 }}>Réf: #{selectedBooking?.id}</Text>
              </View>
              <TouchableOpacity onPress={() => setSelectedBooking(null)}>
                <Ionicons name="close" size={24} color={theme.textSub} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 420 }}>
              {selectedBooking && (
                <View style={{ gap: 12, paddingVertical: 6 }}>
                  {/* Service Title */}
                  <View style={[styles.detailBox, { backgroundColor: theme.surface }]}>
                    <Text style={{ color: theme.textSub, fontSize: 11, fontWeight: '700' }}>PRESTATION</Text>
                    <Text style={[styles.detailValueTitle, { color: theme.textMain }]}>
                      {selectedBooking.service?.nom || selectedBooking.service?.titre || 'Service de dépannage'}
                    </Text>
                    <Text style={{ color: theme.primary, fontSize: 14, fontWeight: '800', marginTop: 4 }}>
                      {(() => {
                        const p = selectedBooking.prix || selectedBooking.service?.prix;
                        return typeof p === 'number' ? `${p.toLocaleString('fr-FR')} FCFA` : (p || 'Sur devis');
                      })()}
                    </Text>
                  </View>

                  {/* Intervenants */}
                  <View style={[styles.detailBox, { backgroundColor: theme.surface }]}>
                    <Text style={{ color: theme.textSub, fontSize: 11, fontWeight: '700' }}>INTERVENANTS</Text>
                    <Text style={{ color: theme.textMain, fontSize: 13, marginTop: 4 }}>
                      • Artisan : <Text style={{ fontWeight: '700' }}>{selectedBooking.service?.prestataire?.nom_complet || 'Prestataire certifié'}</Text>
                    </Text>
                    <Text style={{ color: theme.textMain, fontSize: 13, marginTop: 2 }}>
                      • Client : <Text style={{ fontWeight: '700' }}>{selectedBooking.client?.nom_complet || selectedBooking.client?.user?.username || 'Client'}</Text>
                    </Text>
                  </View>

                  {/* Date & Lieu */}
                  <View style={[styles.detailBox, { backgroundColor: theme.surface }]}>
                    <Text style={{ color: theme.textSub, fontSize: 11, fontWeight: '700' }}>LIEU & HORAIRE</Text>
                    <Text style={{ color: theme.textMain, fontSize: 13, marginTop: 4 }}>
                      📍 {selectedBooking.lieu || 'Lomé, Togo'}
                    </Text>
                    <Text style={{ color: theme.textMuted, fontSize: 13, marginTop: 2 }}>
                      📅 {selectedBooking.date_debut ? new Date(selectedBooking.date_debut).toLocaleString('fr-FR') : 'Date à convenir'}
                    </Text>
                  </View>

                  {/* Médias & Photos de la prestation */}
                  <View style={[styles.detailBox, { backgroundColor: theme.surface }]}>
                    <Text style={{ color: theme.textSub, fontSize: 11, fontWeight: '700', marginBottom: 6 }}>
                      MÉDIAS & JUSTIFICATIFS DE TRAVAUX
                    </Text>
                    {selectedBooking.service?.image ? (
                      <Image
                        source={{ uri: selectedBooking.service.image }}
                        style={styles.detailMediaImg}
                        resizeMode="cover"
                      />
                    ) : (
                      <Text style={{ color: theme.textMuted, fontSize: 12, fontStyle: 'italic' }}>
                        Aucune photo attachée à cette fiche.
                      </Text>
                    )}
                  </View>
                </View>
              )}
            </ScrollView>

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
              <TouchableOpacity
                style={[styles.modalActionSecondary, { borderColor: theme.border }]}
                onPress={() => {
                  const b = selectedBooking;
                  setSelectedBooking(null);
                  setLitigeModal(b);
                }}
              >
                <Ionicons name="warning-outline" size={16} color="#ef4444" />
                <Text style={{ color: '#ef4444', fontWeight: '800', fontSize: 13 }}>Signaler litige</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalActionPrimary, { backgroundColor: theme.primary }]}
                onPress={() => setSelectedBooking(null)}
              >
                <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 13 }}>Fermer</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Litige Modal */}
      <Modal visible={!!litigeModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.litigeCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={[styles.modalTitle, { color: theme.textMain }]}>Déclarer un litige</Text>
              <TouchableOpacity onPress={() => setLitigeModal(null)}>
                <Ionicons name="close" size={22} color={theme.textSub} />
              </TouchableOpacity>
            </View>

            <TextInput
              style={[
                styles.litigeInput,
                { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
              ]}
              placeholder="Motif (ex: Retard important, travail non conforme...)"
              placeholderTextColor={theme.textSub}
              value={litigeMotif}
              onChangeText={setLitigeMotif}
            />

            <TextInput
              style={[
                styles.litigeArea,
                { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
              ]}
              placeholder="Description détaillée de la situation..."
              placeholderTextColor={theme.textSub}
              multiline
              numberOfLines={4}
              value={litigeDesc}
              onChangeText={setLitigeDesc}
            />

            <TouchableOpacity
              style={[styles.litigeSubmitBtn, { backgroundColor: '#dc2626' }]}
              onPress={handleSendLitige}
              disabled={litigeLoading}
            >
              {litigeLoading ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 14 }}>
                  Transmettre au support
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
  tabChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  tabChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  emptyCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 32,
    alignItems: 'center',
    marginTop: 20,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 10,
  },
  resCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  resCardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 8,
  },
  resServiceTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 4,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '800',
  },
  resInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  infoText: {
    fontSize: 12,
  },
  resCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    marginTop: 12,
    paddingTop: 10,
  },
  priceText: {
    fontSize: 13,
    fontWeight: '800',
  },
  actionBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  evalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    gap: 4,
  },
  detailsBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  detailsBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    padding: 20,
  },
  detailModalCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 20,
    maxHeight: '85%',
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  detailBox: {
    padding: 12,
    borderRadius: 12,
  },
  detailValueTitle: {
    fontSize: 14,
    fontWeight: '800',
    marginTop: 2,
  },
  detailMediaImg: {
    width: '100%',
    height: 140,
    borderRadius: 10,
  },
  modalActionSecondary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 6,
  },
  modalActionPrimary: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
  },
  litigeCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
  },
  litigeInput: {
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    fontSize: 13,
    marginTop: 10,
  },
  litigeArea: {
    borderWidth: 1.5,
    borderRadius: 12,
    padding: 12,
    fontSize: 13,
    marginTop: 10,
    textAlignVertical: 'top',
    height: 90,
  },
  litigeSubmitBtn: {
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 14,
  },
});
