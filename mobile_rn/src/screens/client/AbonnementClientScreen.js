import React, { useState } from 'react';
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
  const { user, updateUser } = useAuth();
  const { showToast } = useNotification();
  const [selectedPlan, setSelectedPlan] = useState('drive');

  // Modal de paiement
  const [showPayModal, setShowPayModal] = useState(false);
  const [telephone, setTelephone] = useState(user?.telephone || '');
  const [network, setNetwork] = useState('TMONEY');
  const [submitting, setSubmitting] = useState(false);

  const handleSubscribe = () => {
    if (selectedPlan === 'free') {
      showToast('La formule standard est gratuite.', 'info');
      return;
    }
    setShowPayModal(true);
  };

  const handleConfirmPayment = async () => {
    if (!telephone.trim()) {
      showToast('Veuillez indiquer votre numéro de téléphone.', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/paiement/initier-abonnement/', {
        plan: selectedPlan,
        phone_number: telephone.trim(),
        network: network,
      });

      if (res.data?.simulation || res.data?.already_paid) {
        showToast(res.data.message || 'Pass Privilège activé avec succès !', 'success');
        updateUser({
          type_abonnement: selectedPlan,
          date_expiration_abonnement: res.data.date_expiration_abonnement,
        });
        setShowPayModal(false);
      } else {
        showToast('Demande envoyée. Validez sur votre téléphone avec votre code USSD.', 'success');
        setShowPayModal(false);
      }
    } catch (err) {
      console.warn('[AbonnementClient] Error:', err);
      const msg = err.response?.data?.error || err.response?.data?.detail || 'Erreur lors de la souscription.';
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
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
            Bénéficiez d'un accès illimité aux artisans certifiés avec dépannage prioritaire au Togo.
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
              <Text style={[styles.perkText, { color: theme.textMuted }]}>Recherche de prestataires</Text>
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
              <Text style={[styles.planTitle, { color: theme.textMain }]}>Pass Privilège VIP</Text>
              <Text style={{ color: theme.textMuted, fontSize: 13 }}>Dépannage express & réductions</Text>
            </View>
            <Text style={[styles.planPrice, { color: '#f59e0b' }]}>2 500 F / mois</Text>
          </View>

          <View style={styles.perksList}>
            <View style={styles.perkRow}>
              <Ionicons name="checkmark-circle" size={16} color="#f59e0b" />
              <Text style={[styles.perkText, { color: theme.textMain }]}>Assistance prioritaire 7j/7</Text>
            </View>
            <View style={styles.perkRow}>
              <Ionicons name="checkmark-circle" size={16} color="#f59e0b" />
              <Text style={[styles.perkText, { color: theme.textMain }]}>Radar express sous 30 minutes</Text>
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
            <Text style={styles.subscribeBtnText}>Souscrire avec T-Money / Flooz</Text>
            <Ionicons name="arrow-forward" size={18} color="#ffffff" />
          </LinearGradient>
        </TouchableOpacity>
      </ScrollView>

      {/* Modal Paiement Mobile Money */}
      <Modal visible={showPayModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={[styles.modalTitle, { color: theme.textMain }]}>Pass Privilège Client</Text>
              <TouchableOpacity onPress={() => setShowPayModal(false)}>
                <Ionicons name="close" size={22} color={theme.textSub} />
              </TouchableOpacity>
            </View>

            <Text style={{ color: theme.textMuted, fontSize: 13, marginBottom: 14 }}>
              Formule : <Text style={{ color: '#f59e0b', fontWeight: '800' }}>Pass Privilège VIP (2 500 FCFA/mois)</Text>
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
                  Payer 2 500 FCFA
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
