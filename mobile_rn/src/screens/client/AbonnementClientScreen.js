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
import { useNotification } from '../../context/NotificationContext';

export default function AbonnementClientScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useNotification();
  const [selectedPlan, setSelectedPlan] = useState('drive');

  const handleSubscribe = () => {
    showToast('Redirection vers le paiement Mobile Money (T-Money/Flooz)...', 'info');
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
});
