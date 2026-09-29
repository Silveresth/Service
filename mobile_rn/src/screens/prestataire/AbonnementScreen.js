import React, { useState, useEffect, useCallback } from 'react';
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

const PLAN_COST = { pro: 5000, prestige: 15000 };

export default function AbonnementScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { showToast, showConfirm } = useNotification();

  // Le plan, le solde et les abonnements déjà payés viennent de /prestataires/stats/
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedPlan, setSelectedPlan] = useState('pro'); // 'gratuit' | 'pro' | 'prestige'

  // Modal Mobile Money (abonnement)
  const [showPayModal, setShowPayModal] = useState(false);
  const [telephone, setTelephone] = useState(user?.telephone || '');
  const [network, setNetwork] = useState('FLOOZ');
  const [submitting, setSubmitting] = useState(false);

  // Modal recharge du solde
  const [showRecharge, setShowRecharge] = useState(false);
  const [rechargeMontant, setRechargeMontant] = useState('');
  const [rechargePhone, setRechargePhone] = useState(user?.telephone || '');
  const [rechargeNetwork, setRechargeNetwork] = useState('FLOOZ');

  const refreshProfile = useCallback(async () => {
    try {
      const res = await api.get('/prestataires/stats/');
      setProfile(res.data);
      return res.data;
    } catch (e) {
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile().then((p) => {
      if (p?.type_abonnement === 'prestige') setSelectedPlan('prestige');
    });
  }, [refreshProfile]);

  const currentPlan = profile?.type_abonnement || 'gratuit';
  const solde = Number(profile?.solde || 0);

  // Plan déjà payé et encore valide → réactivation sans frais
  const isReactivationGratuite = (plan) => {
    if (plan === 'gratuit') return false;
    const exp = profile?.abonnements_payes?.[plan];
    return !!exp && new Date(exp) > new Date();
  };

  // Gratuit, réactivation gratuite ou paiement par le solde
  const activateViaSolde = async (plan) => {
    setSubmitting(true);
    try {
      await api.post('/prestataires/souscrire_abonnement/', { plan });
      await refreshProfile();
      showToast(
        plan === 'gratuit'
          ? 'Repassé sur la formule Gratuite.'
          : isReactivationGratuite(plan)
          ? `Abonnement ${plan.toUpperCase()} réactivé sans frais !`
          : `Abonnement ${plan.toUpperCase()} activé avec succès !`,
        'success'
      );
    } catch (err) {
      showToast(err.response?.data?.error || 'Erreur de communication avec le serveur.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubscribe = async () => {
    if (selectedPlan === currentPlan) {
      showToast('Cette formule est déjà active.', 'info');
      return;
    }
    if (selectedPlan === 'gratuit') {
      const ok = await showConfirm(
        'Repasser en Gratuit ? Vous pourrez réactiver sans frais votre formule payante tant qu’elle reste valide.',
        'Formule Gratuite'
      );
      if (ok) activateViaSolde('gratuit');
      return;
    }
    if (isReactivationGratuite(selectedPlan)) {
      activateViaSolde(selectedPlan);
      return;
    }
    if (solde >= PLAN_COST[selectedPlan]) {
      const ok = await showConfirm(
        `Payer ${PLAN_COST[selectedPlan].toLocaleString('fr-FR')} FCFA avec votre solde (${solde.toLocaleString('fr-FR')} FCFA) ?`,
        `Activer ${selectedPlan.toUpperCase()}`
      );
      if (ok) activateViaSolde(selectedPlan);
      return;
    }
    setShowPayModal(true);
  };

  const handleConfirmPayment = async () => {
    if (!telephone.trim()) {
      showToast('Entrez votre numéro de téléphone.', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/paiement/abonnement/initier/', {
        plan: selectedPlan,
        phone_number: telephone.trim(),
        network,
      });
      setShowPayModal(false);
      if (res.data?.already_paid || res.data?.type_abonnement) {
        await refreshProfile();
        showToast(res.data.message || `Abonnement ${selectedPlan.toUpperCase()} activé !`, 'success');
      } else {
        showToast('Paiement Mobile Money initié. Validez la demande sur votre téléphone.', 'success');
      }
    } catch (err) {
      showToast(err.response?.data?.error || 'Erreur de paiement.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecharge = async () => {
    const montant = parseInt(rechargeMontant, 10);
    if (!montant || montant <= 0) {
      showToast('Entrez un montant valide.', 'warning');
      return;
    }
    if (!rechargePhone.trim()) {
      showToast('Entrez votre numéro.', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/paiement/recharge/initier/', {
        montant,
        phone_number: rechargePhone.trim(),
        network: rechargeNetwork,
      });
      setShowRecharge(false);
      if (res.data?.simulation) {
        await refreshProfile();
        showToast(`Votre compte a été rechargé de ${montant.toLocaleString('fr-FR')} FCFA !`, 'success');
      } else {
        showToast('Recharge initiée. Veuillez valider le paiement.', 'success');
      }
    } catch (err) {
      showToast(err.response?.data?.error || 'Erreur.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const actionLabel = () => {
    if (selectedPlan === currentPlan) return 'Formule actuelle';
    if (selectedPlan === 'gratuit') return 'Repasser en Gratuit';
    if (isReactivationGratuite(selectedPlan)) return 'Réactiver sans frais';
    if (solde >= PLAN_COST[selectedPlan]) return `Payer avec mon solde (${PLAN_COST[selectedPlan].toLocaleString('fr-FR')} F)`;
    return 'Activer avec T-Money / Flooz';
  };

  const currentLabel = currentPlan === 'prestige' ? 'Prestige' : currentPlan === 'pro' ? 'Pro' : 'Standard';

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg }}>
        <Header title="Abonnement Prestataire" showBack navigation={navigation} />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header
        title="Abonnement Prestataire"
        showBack={true}
        navigation={navigation}
      />

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 90 }}>
        {/* Plan actuel & solde */}
        <View style={[styles.planCard, { backgroundColor: theme.card, borderColor: theme.border, marginBottom: 16 }]}>
          <View style={styles.planHeader}>
            <View>
              <Text style={{ color: theme.textMuted, fontSize: 11, fontWeight: '700' }}>PLAN ACTUEL</Text>
              <Text style={[styles.planTitle, { color: theme.textMain }]}>{currentLabel}</Text>
              {!!profile?.date_expiration_abonnement && (
                <Text style={{ color: theme.textMuted, fontSize: 12, marginTop: 2 }}>
                  Expire le {new Date(profile.date_expiration_abonnement).toLocaleDateString('fr-FR')}
                </Text>
              )}
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={{ color: theme.textMuted, fontSize: 11, fontWeight: '700' }}>SOLDE</Text>
              <Text style={[styles.planPrice, { color: '#10b981' }]}>{solde.toLocaleString('fr-FR')} FCFA</Text>
            </View>
          </View>
          <TouchableOpacity
            style={[styles.confirmPayBtn, { backgroundColor: '#10b981', marginTop: 0 }]}
            onPress={() => {
              setRechargeMontant('');
              setShowRecharge(true);
            }}
          >
            <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 14 }}>Recharger mon solde</Text>
          </TouchableOpacity>
        </View>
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
            selectedPlan === 'gratuit' && { borderColor: theme.primary, borderWidth: 2 },
          ]}
          onPress={() => setSelectedPlan('gratuit')}
          activeOpacity={0.8}
        >
          <View style={styles.planHeader}>
            <View>
              <Text style={[styles.planTitle, { color: theme.textMain }]}>
                Formule Standard {currentPlan === 'gratuit' ? '(actif)' : ''}
              </Text>
              <Text style={{ color: theme.textMuted, fontSize: 13 }}>Idéal pour démarrer</Text>
            </View>
            <Text style={[styles.planPrice, { color: theme.textMain }]}>0 FCFA</Text>
          </View>

          <View style={styles.perksList}>
            <View style={styles.perkRow}>
              <Ionicons name="checkmark-circle" size={16} color="#10b981" />
              <Text style={[styles.perkText, { color: theme.textMuted }]}>Jusqu'à 3 réservations reçues par jour</Text>
            </View>
            <View style={styles.perkRow}>
              <Ionicons name="checkmark-circle" size={16} color="#10b981" />
              <Text style={[styles.perkText, { color: theme.textMuted }]}>Commission plateforme de 10 %</Text>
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
              <Text style={[styles.planTitle, { color: theme.textMain }]}>
                Formule PRO {currentPlan === 'pro' ? '(actif)' : ''}
              </Text>
              <Text style={{ color: theme.textMuted, fontSize: 13 }}>
                {isReactivationGratuite('pro') && currentPlan !== 'pro' ? 'Déjà payé — réactivation gratuite' : 'Multipliez vos interventions'}
              </Text>
            </View>
            <Text style={[styles.planPrice, { color: '#10b981' }]}>5 000 F / mois</Text>
          </View>

          <View style={styles.perksList}>
            <View style={styles.perkRow}>
              <Ionicons name="checkmark-circle" size={16} color="#10b981" />
              <Text style={[styles.perkText, { color: theme.textMain }]}>Jusqu'à 10 réservations reçues par jour</Text>
            </View>
            <View style={styles.perkRow}>
              <Ionicons name="checkmark-circle" size={16} color="#10b981" />
              <Text style={[styles.perkText, { color: theme.textMain }]}>Commission réduite à 3 %</Text>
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
              <Text style={[styles.planTitle, { color: theme.textMain }]}>
                Formule PRESTIGE {currentPlan === 'prestige' ? '(actif)' : ''}
              </Text>
              <Text style={{ color: theme.textMuted, fontSize: 13 }}>
                {isReactivationGratuite('prestige') && currentPlan !== 'prestige' ? 'Déjà payé — réactivation gratuite' : 'Visibilité maximale garantie'}
              </Text>
            </View>
            <Text style={[styles.planPrice, { color: '#f59e0b' }]}>15 000 F / mois</Text>
          </View>

          <View style={styles.perksList}>
            <View style={styles.perkRow}>
              <Ionicons name="checkmark-circle" size={16} color="#f59e0b" />
              <Text style={[styles.perkText, { color: theme.textMain }]}>Réservations illimitées</Text>
            </View>
            <View style={styles.perkRow}>
              <Ionicons name="checkmark-circle" size={16} color="#f59e0b" />
              <Text style={[styles.perkText, { color: theme.textMain }]}>0 % de commission</Text>
            </View>
            <View style={styles.perkRow}>
              <Ionicons name="checkmark-circle" size={16} color="#f59e0b" />
              <Text style={[styles.perkText, { color: theme.textMain }]}>Badge doré PRESTIGE certifié</Text>
            </View>
            <View style={styles.perkRow}>
              <Ionicons name="checkmark-circle" size={16} color="#f59e0b" />
              <Text style={[styles.perkText, { color: theme.textMain }]}>Toujours proposé en premier dans « Trouver vite »</Text>
            </View>
          </View>
        </TouchableOpacity>

        {/* Action Button */}
        <TouchableOpacity
          style={styles.subscribeBtn}
          onPress={handleSubscribe}
          activeOpacity={0.85}
          disabled={submitting}
        >
          <LinearGradient
            colors={['#10b981', '#059669']}
            style={styles.btnGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            {submitting ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <>
                <Text style={styles.btnText}>{actionLabel()}</Text>
                <Ionicons name="arrow-forward" size={18} color="#ffffff" />
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>

        {/* Paiement direct Mobile Money même si le solde suffit */}
        {['pro', 'prestige'].includes(selectedPlan) &&
          selectedPlan !== currentPlan &&
          !isReactivationGratuite(selectedPlan) &&
          solde >= PLAN_COST[selectedPlan] && (
            <TouchableOpacity style={{ alignItems: 'center', marginTop: 14 }} onPress={() => setShowPayModal(true)}>
              <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 13 }}>Payer plutôt par Mobile Money</Text>
            </TouchableOpacity>
          )}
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

      {/* Modal Recharge du solde */}
      <Modal visible={showRecharge} transparent animationType="slide" onRequestClose={() => setShowRecharge(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={[styles.modalTitle, { color: theme.textMain }]}>Recharger mon solde</Text>
              <TouchableOpacity onPress={() => setShowRecharge(false)}>
                <Ionicons name="close" size={22} color={theme.textSub} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.inputLabel, { color: theme.textMain }]}>Montant (FCFA) *</Text>
            <TextInput
              style={[styles.modalInput, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
              placeholder="Ex: 5000"
              placeholderTextColor={theme.textSub}
              keyboardType="numeric"
              value={rechargeMontant}
              onChangeText={setRechargeMontant}
            />

            <Text style={[styles.inputLabel, { color: theme.textMain }]}>Réseau Mobile Money *</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 6, marginBottom: 14 }}>
              {[
                { id: 'FLOOZ', label: 'Moov Flooz' },
                { id: 'TMONEY', label: 'T-Money' },
              ].map((n) => (
                <TouchableOpacity
                  key={n.id}
                  style={[
                    styles.moyenBtn,
                    { backgroundColor: theme.surface, borderColor: theme.border },
                    rechargeNetwork === n.id && { borderColor: theme.primary, backgroundColor: 'rgba(2,132,199,0.1)' },
                  ]}
                  onPress={() => setRechargeNetwork(n.id)}
                >
                  <Text style={{ fontWeight: '800', color: rechargeNetwork === n.id ? theme.primary : theme.textMain }}>{n.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={[styles.inputLabel, { color: theme.textMain }]}>Numéro de téléphone *</Text>
            <TextInput
              style={[styles.modalInput, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
              placeholder="Ex: 90 00 00 00"
              placeholderTextColor={theme.textSub}
              keyboardType="phone-pad"
              value={rechargePhone}
              onChangeText={setRechargePhone}
            />

            <TouchableOpacity style={[styles.confirmPayBtn, { backgroundColor: '#10b981' }]} onPress={handleRecharge} disabled={submitting}>
              {submitting ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 15 }}>Recharger</Text>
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
