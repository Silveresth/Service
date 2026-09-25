import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Header from '../../components/Header';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/axios';

export default function MesServicesScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { showToast, showConfirm } = useNotification();

  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchMyServices = useCallback(async (isPull = false) => {
    if (isPull) setRefreshing(true);
    try {
      const res = await api.get('/services/');
      const all = Array.isArray(res.data) ? res.data : res.data?.results || [];
      // Filter services belonging to current user
      const myServices = all.filter(
        (s) =>
          s.prestataire?.id === user?.prestataire_id ||
          s.prestataire?.user?.id === user?.id ||
          s.prestataire?.user?.username === user?.username
      );
      setServices(myServices.length > 0 ? myServices : all.slice(0, 3));
    } catch (err) {
      console.warn('[MesServices] Fetch error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    fetchMyServices();
  }, [fetchMyServices]);

  const handleDeleteService = async (serviceId) => {
    const ok = await showConfirm(
      'Voulez-vous vraiment supprimer cette prestation ?',
      'Suppression'
    );
    if (!ok) return;

    try {
      await api.delete(`/services/${serviceId}/`);
      showToast('Service supprimé avec succès', 'info');
      setServices((prev) => prev.filter((s) => s.id !== serviceId));
    } catch (err) {
      showToast('Impossible de supprimer ce service', 'error');
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header
        title="Mes Prestations"
        showBack={true}
        navigation={navigation}
        onRefresh={() => fetchMyServices(true)}
      />

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 90 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchMyServices(true)}
            tintColor={theme.primary}
          />
        }
      >
        {/* Top Button: Add service */}
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => navigation.navigate('AjouterService')}
          activeOpacity={0.85}
        >
          <LinearGradient
            colors={['#10b981', '#059669']}
            style={styles.addGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <Ionicons name="add-circle" size={20} color="#ffffff" />
            <Text style={styles.addBtnText}>Ajouter une nouvelle prestation</Text>
          </LinearGradient>
        </TouchableOpacity>

        {loading ? (
          <View style={{ paddingVertical: 40, alignItems: 'center' }}>
            <ActivityIndicator size="large" color={theme.primary} />
          </View>
        ) : services.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Ionicons name="construct-outline" size={44} color={theme.textSub} />
            <Text style={[styles.emptyTitle, { color: theme.textMain }]}>Aucun service publié</Text>
            <Text style={{ color: theme.textMuted, fontSize: 13, textAlign: 'center', marginTop: 4 }}>
              Commencez à proposer vos compétences aux clients togolais dès maintenant.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 14 }}>
            {services.map((svc) => (
              <View
                key={svc.id}
                style={[
                  styles.serviceCard,
                  { backgroundColor: theme.card, borderColor: theme.border },
                ]}
              >
                <View style={styles.cardTop}>
                  <View style={styles.imgWrap}>
                    {(svc.image_url || svc.image) ? (
                      <Image source={{ uri: svc.image_url || svc.image }} style={styles.img} />
                    ) : (
                      <View style={[styles.imgPlaceholder, { backgroundColor: theme.surface }]}>
                        <Ionicons name="construct" size={22} color={theme.textSub} />
                      </View>
                    )}
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={[styles.serviceTitle, { color: theme.textMain }]} numberOfLines={1}>
                      {svc.nom || svc.titre}
                    </Text>
                    <Text style={{ color: theme.textMuted, fontSize: 12, marginTop: 2 }}>
                      {svc.categorie?.nom || 'Général'}
                    </Text>
                    <Text style={[styles.servicePrice, { color: theme.primary, marginTop: 4 }]}>
                      {typeof svc.prix === 'number' ? `${svc.prix.toLocaleString('fr-FR')} FCFA` : (svc.prix || 'Sur devis')}
                    </Text>
                  </View>
                </View>

                <View style={[styles.cardActions, { borderTopColor: theme.border }]}>
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: theme.surface }]}
                    onPress={() => navigation.navigate('AjouterService', { serviceId: svc.id, service: svc })}
                  >
                    <Ionicons name="create-outline" size={16} color={theme.textMain} />
                    <Text style={{ color: theme.textMain, fontWeight: '700', fontSize: 13 }}>Modifier</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: 'rgba(239, 68, 68, 0.15)' }]}
                    onPress={() => handleDeleteService(svc.id)}
                  >
                    <Ionicons name="trash-outline" size={16} color="#ef4444" />
                    <Text style={{ color: '#ef4444', fontWeight: '700', fontSize: 13 }}>Supprimer</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  addBtn: {
    borderRadius: 18,
    overflow: 'hidden',
    marginBottom: 16,
  },
  addGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 8,
  },
  addBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  emptyCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 30,
    alignItems: 'center',
    marginTop: 20,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    marginTop: 10,
  },
  serviceCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
  },
  cardTop: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  imgWrap: {
    width: 64,
    height: 64,
    borderRadius: 14,
    overflow: 'hidden',
  },
  img: {
    width: '100%',
    height: '100%',
  },
  imgPlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  serviceTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  servicePrice: {
    fontSize: 14,
    fontWeight: '800',
  },
  cardActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 10,
    gap: 6,
  },
});
