import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Modal,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Header from '../../components/Header';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import api from '../../api/axios';

export default function AbonnementClientScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { user, updateUser, fetchProfile } = useAuth();

  // Statut d'abonnement à jour (un paiement Mobile Money a pu être validé entre-temps)
  useEffect(() => {
    fetchProfile();
  }, []);
  const { showToast, showConfirm } = useNotification();
  const [selectedPlan, setSelectedPlan] = useState('drive');

  // Abonnement actuel (fourni par CompteSerializer.client_abonnement)
  const clientAbonnement = user?.client_abonnement || { type_abonnement: 'gratuit', date_expiration_abonnement: null };
  const isDriveActive = clientAbonnement.type_abonnement === 'drive';
  const dateExpiration = clientAbonnement.date_expiration_abonnement
    ? new Date(clientAbonnement.date_expiration_abonnement).toLocaleDateString('fr-FR')
    : null;

  // Modal de paiement
  const [showPayModal, setShowPayModal] = useState(false);
  const [telephone, setTelephone] = useState(user?.telephone || '');
  const [network, setNetwork] = useState('TMONEY'); // le backend normalise la casse
  const [submitting, setSubmitting] = useState(false);

  const subscribe = async (plan) => {
    setSubmitting(true);
    try {
      const payload = { plan };
      if (plan === 'drive') {
        payload.phone_number = telephone.trim();
        payload.network = network;
      }
      const res = await api.post('/comptes/souscrire_abonnement_client/', payload);
      setShowPayModal(false);
      if (res.data?.status === 'pending') {
        showToast('Paiement initié ! Veuillez valider la transaction sur votre téléphone.', 'success');
      } else {
        updateUser(res.data);
        showToast(
          plan === 'gratuit'
            ? 'Retour au plan Gratuit effectué.'
            : 'Félicitations ! Votre Formule Plus est maintenant activée pour 30 jours.',
          'success'
        );
      }
      setTimeout(() => navigation.goBack(), 1500);
    } catch (err) {
      showToast(err.response?.data?.error || 'Erreur de souscription.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubscribe = async () => {
    if (selectedPlan === 'free') {
      if (!isDriveActive) {
        showToast('Vous êtes déjà sur le plan Gratuit.', 'info');
        return;
      }
      const ok = await showConfirm('Résilier votre Formule Plus et repasser en Gratuit ?', 'Plan Gratuit');
      if (ok) subscribe('gratuit');
      return;
    }
    if (isDriveActive) {
      // Déjà payé pour la période en cours : pas de double paiement
      showToast(`Votre Formule Plus est déjà active${dateExpiration ? ` jusqu'au ${dateExpiration}` : ''}.`, 'info');
      return;
    }
    setShowPayModal(true);
  };

  const handleConfirmPayment = () => {
    if (!telephone.trim()) {
      showToast('Veuillez entrer votre numéro de téléphone.', 'warning');
      return;
    }
    subscribe('drive');
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header
        title="Abonnement Client"
        showBack={true}
        navigation={navigation}
      />

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 90 }}>
        {/* Banner */}
        <LinearGradient
          colors={['#0284c7', '#4f46e5']}
          style={styles.banner}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.bannerIconBox}>
            <Ionicons name="diamond" size={26} color="#ffffff" />
          </View>
          <Text style={styles.bannerTitle}>Service Market Privilège</Text>
          <Text style={styles.bannerSub}>
            Plan actuel : {isDriveActive ? 'Formule Plus' : 'Gratuit'} — {isDriveActive ? '10' : '2'} réservations / jour
            {isDriveActive && clientAbonnement.date_expiration_abonnement
              ? `\nExpire le ${new Date(clientAbonnement.date_expiration_abonnement).toLocaleDateString('fr-FR')}`
              : ''}
          </Text>
        </LinearGradient>

        {/* Free Plan */}
        <TouchableOpacity
          style={[
            styles.planCard,
            { backgroundColor: theme.card, borderColor: theme.border },
            selectedPlan === 'free' && { borderColor: theme.primary, borderWidth: 2 },
          ]}
          onPress={() => setSelectedPlan('free')}
          activeOpacity={0.8}
        >
          <View style={styles.planHeader}>
            <View>
              <Text style={[styles.planTitle, { color: theme.textMain }]}>Formule Standard</Text>
              <Text style={{ color: theme.textMuted, fontSize: 13 }}>Idéal pour les besoins ponctuels</Text>
            </View>
            <Text style={[styles.planPrice, { color: theme.textMain }]}>0 FCFA</Text>
          </View>

          <View style={styles.perksList}>
            <View style={styles.perkRow}>
              <Ionicons name="checkmark-circle" size={16} color="#10b981" />
              <Text style={[styles.perkText, { color: theme.textMuted }]}>Limite stricte de 2 réservations par jour</Text>
            </View>
            <View style={styles.perkRow}>
              <Ionicons name="checkmark-circle" size={16} color="#10b981" />
              <Text style={[styles.perkText, { color: theme.textMuted }]}>Messagerie intégrée</Text>
            </View>
          </View>
        </TouchableOpacity>

        {/* VIP / Drive Plan */}
        <TouchableOpacity
          style={[
            styles.planCard,
            { backgroundColor: theme.card, borderColor: theme.border, marginTop: 14 },
            selectedPlan === 'drive' && { borderColor: '#f59e0b', borderWidth: 2 },
          ]}
          onPress={() => setSelectedPlan('drive')}
          activeOpacity={0.8}
        >
          <View style={styles.recommendedBadge}>
            <Text style={styles.recommendedText}>RECOMMANDÉ</Text>
          </View>

          <View style={styles.planHeader}>
            <View>
              <Text style={[styles.planTitle, { color: theme.textMain }]}>Formule Plus {isDriveActive ? '(actif)' : ''}</Text>
              <Text style={{ color: theme.textMuted, fontSize: 13 }}>Valable 30 jours</Text>
            </View>
            <Text style={[styles.planPrice, { color: '#f59e0b' }]}>1 500 F / mois</Text>
          </View>

          <View style={styles.perksList}>
            <View style={styles.perkRow}>
              <Ionicons name="checkmark-circle" size={16} color="#f59e0b" />
              <Text style={[styles.perkText, { color: theme.textMain }]}>Jusqu'à 10 réservations de services par jour</Text>
            </View>
            <View style={styles.perkRow}>
              <Ionicons name="checkmark-circle" size={16} color="#f59e0b" />
              <Text style={[styles.perkText, { color: theme.textMain }]}>Recherche « Trouver vite » prioritaire</Text>
            </View>
            <View style={styles.perkRow}>
              <Ionicons name="checkmark-circle" size={16} color="#f59e0b" />
              <Text style={[styles.perkText, { color: theme.textMain }]}>Garantie satisfaction intervention</Text>
            </View>
            <View style={styles.perkRow}>
              <Ionicons name="checkmark-circle" size={16} color="#f59e0b" />
              <Text style={[styles.perkText, { color: theme.textMain }]}>Réductions exclusives sur les devis</Text>
            </View>
          </View>
        </TouchableOpacity>

        {/* Subscribe Action */}
        <TouchableOpacity
          style={styles.subscribeBtn}
          onPress={handleSubscribe}
          activeOpacity={0.85}
        >
          <LinearGradient
            colors={['#0284c7', '#4f46e5']}
            style={styles.subscribeGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <Text style={styles.subscribeBtnText}>
              {selectedPlan === 'free'
                ? isDriveActive
                  ? 'Repasser en Gratuit'
                  : 'Plan actuel'
                : isDriveActive
                ? `Formule Plus active${dateExpiration ? ` jusqu'au ${dateExpiration}` : ''}`
                : 'Souscrire avec T-Money / Flooz'}
            </Text>
            <Ionicons name="arrow-forward" size={18} color="#ffffff" />
          </LinearGradient>
        </TouchableOpacity>
      </ScrollView>

      {/* Modal Paiement Mobile Money */}
      <Modal visible={showPayModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={[styles.modalTitle, { color: theme.textMain }]}>Formule Plus</Text>
              <TouchableOpacity onPress={() => setShowPayModal(false)}>
                <Ionicons name="close" size={22} color={theme.textSub} />
              </TouchableOpacity>
            </View>

            <Text style={{ color: theme.textMuted, fontSize: 13, marginBottom: 14 }}>
              Formule : <Text style={{ color: '#f59e0b', fontWeight: '800' }}>Formule Plus (1 500 FCFA / 30 jours)</Text>
            </Text>

            <Text style={[styles.inputLabel, { color: theme.textMain }]}>Réseau Mobile Money *</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 6, marginBottom: 14 }}>
              <TouchableOpacity
                style={[
                  styles.moyenBtn,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                  network === 'TMONEY' && { borderColor: theme.primary, backgroundColor: 'rgba(2,132,199,0.1)' },
                ]}
                onPress={() => setNetwork('TMONEY')}
              >
                <Text style={{ fontWeight: '800', color: network === 'TMONEY' ? theme.primary : theme.textMain }}>
                  T-Money
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.moyenBtn,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                  network === 'FLOOZ' && { borderColor: '#10b981', backgroundColor: 'rgba(16,185,129,0.1)' },
                ]}
                onPress={() => setNetwork('FLOOZ')}
              >
                <Text style={{ fontWeight: '800', color: network === 'FLOOZ' ? '#10b981' : theme.textMain }}>
                  Moov Flooz
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={[styles.inputLabel, { color: theme.textMain }]}>Numéro de téléphone payeur *</Text>
            <TextInput
              style={[
                styles.modalInput,
                { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
              ]}
              placeholder="Ex: 90 00 00 00"
              placeholderTextColor={theme.textSub}
              keyboardType="phone-pad"
              value={telephone}
              onChangeText={setTelephone}
            />

            <TouchableOpacity
              style={[styles.confirmPayBtn, { backgroundColor: '#f59e0b' }]}
              onPress={handleConfirmPayment}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 15 }}>
                  Payer 1 500 FCFA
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
  banner: {
    borderRadius: 22,
    padding: 18,
    marginBottom: 16,
  },
  bannerIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  bannerTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
  },
  bannerSub: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 13,
    marginTop: 4,
    lineHeight: 18,
  },
  planCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    position: 'relative',
  },
  recommendedBadge: {
    position: 'absolute',
    top: -10,
    right: 18,
    backgroundColor: '#f59e0b',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  recommendedText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
  },
  planHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  planTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  planPrice: {
    fontSize: 15,
    fontWeight: '800',
  },
  perksList: {
    gap: 8,
  },
  perkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  perkText: {
    fontSize: 13,
  },
  subscribeBtn: {
    borderRadius: 20,
    overflow: 'hidden',
    marginTop: 24,
  },
  subscribeGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 15,
    gap: 8,
  },
  subscribeBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    padding: 20,
    paddingBottom: 36,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 6,
  },
  moyenBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalInput: {
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 46,
    fontSize: 14,
    marginBottom: 16,
  },
  confirmPayBtn: {
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
});
