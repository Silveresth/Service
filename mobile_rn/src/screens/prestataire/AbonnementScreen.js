import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Header from '../../components/Header';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';

export default function AbonnementScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { showToast } = useNotification();

  const currentPlan = user?.type_abonnement || 'standard';
  const [selectedPlan, setSelectedPlan] = useState(currentPlan === 'prestige' ? 'prestige' : 'pro');

  const handleSubscribe = () => {
    showToast('Lancement du paiement Mobile Money sécurisé...', 'info');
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
});
