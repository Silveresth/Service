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

export default function AbonnementScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { user, updateUser } = useAuth();
  const { showToast } = useNotification();

  const currentPlan = user?.type_abonnement || 'standard';
  const [selectedPlan, setSelectedPlan] = useState(currentPlan === 'prestige' ? 'prestige' : 'pro');

  // Modal de paiement
  const [showPayModal, setShowPayModal] = useState(false);
  const [telephone, setTelephone] = useState(user?.telephone || '');
  const [network, setNetwork] = useState('TMONEY');
  const [submitting, setSubmitting] = useState(false);

  const handleSubscribe = () => {
    if (selectedPlan === 'standard') {
      showToast('Le plan standard est gratuit par défaut.', 'info');
      return;
    }
    setShowPayModal(true);
  };

  const handleConfirmPayment = async () => {
    if (!telephone.trim()) {
      showToast('Veuillez renseigner votre numéro de téléphone.', 'warning');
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
        showToast(res.data.message || `Abonnement ${selectedPlan.toUpperCase()} activé avec succès !`, 'success');
        updateUser({
          type_abonnement: selectedPlan,
          date_expiration_abonnement: res.data.date_expiration_abonnement,
        });
        setShowPayModal(false);
      } else {
        showToast('Demande de paiement envoyée. Validez sur votre téléphone via votre code secret.', 'success');
        setShowPayModal(false);
      }
    } catch (err) {
      console.warn('[Abonnement] Error:', err);
      const msg = err.response?.data?.error || err.response?.data?.detail || 'Erreur lors de la souscription.';
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header
        title="Abonnement Prestataire"
        showBack={true}
        navigation={navigation}
      />

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 90 }}>
        {/* Banner */}
        <LinearGradient
          colors={['#059669', '#047857']}
          style={styles.banner}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.bannerIconBox}>
            <Ionicons name="sparkles" size={24} color="#ffffff" />
          </View>
          <Text style={styles.bannerTitle}>Boostez vos clients & chantiers</Text>
          <Text style={styles.bannerSub}>
            Apparaissez en priorité lors des recherches de services et devis à Lomé et dans tout le Togo.
          </Text>
        </LinearGradient>

        {/* Standard Plan */}
        <TouchableOpacity
          style={[
            styles.planCard,
            { backgroundColor: theme.card, borderColor: theme.border },
            selectedPlan === 'standard' && { borderColor: theme.primary, borderWidth: 2 },
          ]}
          onPress={() => setSelectedPlan('standard')}
          activeOpacity={0.8}
        >
          <View style={styles.planHeader}>
            <View>
              <Text style={[styles.planTitle, { color: theme.textMain }]}>Formule Standard</Text>
              <Text style={{ color: theme.textMuted, fontSize: 13 }}>Idéal pour démarrer</Text>
            </View>
            <Text style={[styles.planPrice, { color: theme.textMain }]}>0 FCFA</Text>
          </View>

          <View style={styles.perksList}>
            <View style={styles.perkRow}>
              <Ionicons name="checkmark-circle" size={16} color="#10b981" />
              <Text style={[styles.perkText, { color: theme.textMuted }]}>Jusqu'à 3 prestations publiées</Text>
            </View>
            <View style={styles.perkRow}>
              <Ionicons name="checkmark-circle" size={16} color="#10b981" />
              <Text style={[styles.perkText, { color: theme.textMuted }]}>Réception des demandes clients</Text>
            </View>
          </View>
        </TouchableOpacity>

        {/* Pro Plan */}
        <TouchableOpacity
          style={[
            styles.planCard,
            { backgroundColor: theme.card, borderColor: theme.border, marginTop: 14 },
            selectedPlan === 'pro' && { borderColor: '#10b981', borderWidth: 2 },
          ]}
          onPress={() => setSelectedPlan('pro')}
          activeOpacity={0.8}
        >
          <View style={[styles.badgeTag, { backgroundColor: '#10b981' }]}>
            <Text style={styles.badgeTagText}>POPULAIRE</Text>
          </View>

          <View style={styles.planHeader}>
            <View>
              <Text style={[styles.planTitle, { color: theme.textMain }]}>Formule PRO</Text>
              <Text style={{ color: theme.textMuted, fontSize: 13 }}>Multipliez vos interventions</Text>
            </View>
            <Text style={[styles.planPrice, { color: '#10b981' }]}>5 000 F / mois</Text>
          </View>

          <View style={styles.perksList}>
            <View style={styles.perkRow}>
              <Ionicons name="checkmark-circle" size={16} color="#10b981" />
              <Text style={[styles.perkText, { color: theme.textMain }]}>Services illimités</Text>
            </View>
            <View style={styles.perkRow}>
              <Ionicons name="checkmark-circle" size={16} color="#10b981" />
              <Text style={[styles.perkText, { color: theme.textMain }]}>Badge vert PRO sur le profil</Text>
            </View>
            <View style={styles.perkRow}>
              <Ionicons name="checkmark-circle" size={16} color="#10b981" />
              <Text style={[styles.perkText, { color: theme.textMain }]}>Classement prioritaire dans les recherches</Text>
            </View>
          </View>
        </TouchableOpacity>

        {/* Prestige Plan */}
        <TouchableOpacity
          style={[
            styles.planCard,
            { backgroundColor: theme.card, borderColor: theme.border, marginTop: 14 },
            selectedPlan === 'prestige' && { borderColor: '#f59e0b', borderWidth: 2 },
          ]}
          onPress={() => setSelectedPlan('prestige')}
          activeOpacity={0.8}
        >
          <View style={[styles.badgeTag, { backgroundColor: '#f59e0b' }]}>
            <Text style={styles.badgeTagText}>ÉLITE</Text>
          </View>

          <View style={styles.planHeader}>
            <View>
              <Text style={[styles.planTitle, { color: theme.textMain }]}>Formule PRESTIGE</Text>
              <Text style={{ color: theme.textMuted, fontSize: 13 }}>Visibilité maximale garantie</Text>
            </View>
            <Text style={[styles.planPrice, { color: '#f59e0b' }]}>15 000 F / mois</Text>
          </View>

          <View style={styles.perksList}>
            <View style={styles.perkRow}>
              <Ionicons name="checkmark-circle" size={16} color="#f59e0b" />
              <Text style={[styles.perkText, { color: theme.textMain }]}>En tête de liste sur toute la plateforme</Text>
            </View>
            <View style={styles.perkRow}>
              <Ionicons name="checkmark-circle" size={16} color="#f59e0b" />
              <Text style={[styles.perkText, { color: theme.textMain }]}>Badge doré PRESTIGE certifié</Text>
            </View>
            <View style={styles.perkRow}>
              <Ionicons name="checkmark-circle" size={16} color="#f59e0b" />
              <Text style={[styles.perkText, { color: theme.textMain }]}>Priorité absolue sur le radar SmartMatch</Text>
            </View>
          </View>
        </TouchableOpacity>

        {/* Action Button */}
        <TouchableOpacity
          style={styles.subscribeBtn}
          onPress={handleSubscribe}
          activeOpacity={0.85}
        >
          <LinearGradient
            colors={['#10b981', '#059669']}
            style={styles.btnGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <Text style={styles.btnText}>Activer avec T-Money / Flooz</Text>
            <Ionicons name="arrow-forward" size={18} color="#ffffff" />
          </LinearGradient>
        </TouchableOpacity>
      </ScrollView>

      {/* Modal Paiement Mobile Money */}
      <Modal visible={showPayModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={[styles.modalTitle, { color: theme.textMain }]}>Paiement Abonnement</Text>
              <TouchableOpacity onPress={() => setShowPayModal(false)}>
                <Ionicons name="close" size={22} color={theme.textSub} />
              </TouchableOpacity>
            </View>

            <Text style={{ color: theme.textMuted, fontSize: 13, marginBottom: 14 }}>
              Formule sélectionnée : <Text style={{ color: theme.primary, fontWeight: '800' }}>{selectedPlan.toUpperCase()} ({selectedPlan === 'prestige' ? '15 000' : '5 000'} FCFA/mois)</Text>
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
              style={[styles.confirmPayBtn, { backgroundColor: theme.primary }]}
              onPress={handleConfirmPayment}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 15 }}>
                  Payer {selectedPlan === 'prestige' ? '15 000' : '5 000'} FCFA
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
  badgeTag: {
    position: 'absolute',
    top: -10,
    right: 18,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  badgeTagText: {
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
  btnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 15,
    gap: 8,
  },
  btnText: {
    color: '#ffffff',
    fontSize: 16,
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
