import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Header from '../../components/Header';
import SkeletonList from '../../components/Skeleton';
import { useTheme } from '../../context/ThemeContext';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { tr } from '../../i18n';

export default function NotificationsScreen({ navigation }) {
  const { theme } = useTheme();
  const { refreshUnread } = useAuth();
  const insets = useSafeAreaInsets();

  const [notifs, setNotifs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchNotifications = useCallback(async (isPull = false) => {
    if (isPull) setRefreshing(true);
    try {
      const res = await api.get('/notifications/');
      const list = Array.isArray(res.data) ? res.data : res.data?.results || [];
      setNotifs(list);
    } catch (err) {
      console.warn('[Notifications] Fetch error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const markAllRead = async () => {
    try {
      await api.post('/notifications/lire_tout/');
    } catch (e) {}
    setNotifs((prev) => prev.map((n) => ({ ...n, lue: true, is_read: true })));
    refreshUnread();
  };

  const handleNotifPress = async (notif) => {
    try {
      await api.patch(`/notifications/${notif.id}/`, { lue: true });
    } catch (e) {}
    refreshUnread();
    setNotifs((prev) =>
      prev.map((n) => (n.id === notif.id ? { ...n, lue: true, is_read: true } : n))
    );

    const type = (notif.type || notif.type_notif || '').toLowerCase();
    if (type.includes('reservation') || type.includes('devis') || type.includes('mission')) {
      navigation.navigate('Reservations');
    } else if (type.includes('message') || type.includes('chat')) {
      navigation.navigate('Chat');
    } else {
      navigation.navigate('Compte');
    }
  };

  const deleteNotif = async (id) => {
    try {
      await api.delete(`/notifications/${id}/`);
    } catch (e) {}
    setNotifs((prev) => prev.filter((n) => n.id !== id));
  };

  const unreadCount = notifs.filter((n) => !n.is_read && !n.lue).length;

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header
        title={tr('Notifications')}
        showBack={true}
        navigation={navigation}
        onRefresh={() => fetchNotifications(true)}
      />

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 90 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchNotifications(true)}
            tintColor={theme.primary}
          />
        }
      >
        {/* Header bar */}
        <View style={styles.topRow}>
          <Text style={[styles.title, { color: theme.textMain }]}>
            {tr('Alertes')} {unreadCount > 0 && tr('({0} non lue{1})', [unreadCount, unreadCount > 1 ? 's' : ''])}
          </Text>
          {unreadCount > 0 && (
            <TouchableOpacity onPress={markAllRead}>
              <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 13 }}>
                {tr('Tout marquer lu')}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {loading ? (
          <SkeletonList count={6} lines={1} avatar />
        ) : notifs.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Ionicons name="notifications-off-outline" size={44} color={theme.textSub} />
            <Text style={[styles.emptyTitle, { color: theme.textMain }]}>{tr('Aucune notification')}</Text>
            <Text style={{ color: theme.textMuted, fontSize: 13, marginTop: 4 }}>
              {tr('Vous êtes à jour ! Vos alertes et confirmations s\'afficheront ici.')}
            </Text>
          </View>
        ) : (
          <View style={{ gap: 10, marginTop: 12 }}>
            {notifs.map((n) => {
              const isUnread = !n.is_read && !n.lue;

              return (
                <TouchableOpacity
                  key={n.id}
                  style={[
                    styles.notifCard,
                    { backgroundColor: theme.card, borderColor: theme.border },
                    isUnread && { borderColor: theme.primary, borderWidth: 1.5 },
                  ]}
                  onPress={() => handleNotifPress(n)}
                  activeOpacity={0.8}
                >
                  <View style={[styles.notifIcon, { backgroundColor: 'rgba(2, 132, 199, 0.15)' }]}>
                    <Ionicons name="notifications" size={20} color="#38bdf8" />
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={[styles.notifMessage, { color: theme.textMain }]}>
                      {tr(n.message || n.titre) || tr('Nouvelle notification')}
                    </Text>
                    <Text style={{ color: theme.textSub, fontSize: 11, marginTop: 4 }}>
                      {n.date_creation
                        ? new Date(n.date_creation).toLocaleDateString('fr-FR', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : tr('Récemment')}
                    </Text>
                  </View>

                  <TouchableOpacity onPress={() => deleteNotif(n.id)} style={{ padding: 6 }}>
                    <Ionicons name="close" size={18} color={theme.textSub} />
                  </TouchableOpacity>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  title: {
    fontSize: 18,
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
  notifCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    gap: 12,
  },
  notifIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifMessage: {
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 18,
  },
});
