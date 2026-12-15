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
import useTempsReel from '../../hooks/useTempsReel';

export default function NotificationsScreen({ navigation }) {
  const { theme } = useTheme();
  const { refreshUnread, ajusterNonLus } = useAuth();
  const insets = useSafeAreaInsets();

  const [notifs, setNotifs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchNotifications = useCallback(
    () =>
      api
        .get('/notifications/')
        .then((res) => setNotifs(Array.isArray(res.data) ? res.data : res.data?.results || []))
        .catch((err) => console.warn('[Notifications] Fetch error:', err))
        .finally(() => {
          setLoading(false);
          setRefreshing(false);
        }),
    []
  );
  const rafraichir = () => {
    setRefreshing(true);
    fetchNotifications();
  };

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  // Temps réel : une nouvelle notification s'affiche aussitôt dans la liste
  useTempsReel(fetchNotifications, { filtre: (d) => d?.type === 'notification' || d?.type === 'ws_reconnecte' });

  const estLue = (n) => n.is_read || n.lue;

  // Affichage immédiat, requête ensuite ; en cas d'échec, la liste et le badge sont relus
  const resynchroniser = () => {
    fetchNotifications();
    refreshUnread();
  };

  const markAllRead = () => {
    if (!notifs.some((n) => !estLue(n))) return;
    setNotifs((prev) => prev.map((n) => ({ ...n, lue: true, is_read: true })));
    ajusterNonLus(() => 0);
    api.post('/notifications/lire_tout/').catch(resynchroniser);
  };

  const handleNotifPress = (notif) => {
    if (!estLue(notif)) {
      setNotifs((prev) => prev.map((n) => (n.id === notif.id ? { ...n, lue: true, is_read: true } : n)));
      ajusterNonLus((n) => n - 1);
      api.patch(`/notifications/${notif.id}/`, { lue: true }).catch(resynchroniser);
    }

    const type = (notif.type || notif.type_notif || '').toLowerCase();
    if (type.includes('reservation') || type.includes('devis') || type.includes('mission')) {
      navigation.navigate('Reservations');
    } else if (type.includes('message') || type.includes('chat')) {
      navigation.navigate('Chat');
    } else {
      navigation.navigate('Compte');
    }
  };

  const deleteNotif = (id) => {
    const cible = notifs.find((n) => n.id === id);
    setNotifs((prev) => prev.filter((n) => n.id !== id));
    if (cible && !estLue(cible)) ajusterNonLus((n) => n - 1);
    api.delete(`/notifications/${id}/`).catch(resynchroniser);
  };

  const unreadCount = notifs.filter((n) => !estLue(n)).length;

  return (
    <View style={[styles.ecran, { backgroundColor: theme.bg }]}>
      <Header
        title={tr('Notifications')}
        showBack={true}
        navigation={navigation}
        onRefresh={rafraichir}
      />

      <ScrollView
        contentContainerStyle={[styles.contenu, { paddingBottom: insets.bottom + 90 }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={rafraichir}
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
              <Text style={[styles.lien, { color: theme.primary }]}>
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
            <Text style={[styles.videTexte, { color: theme.textMuted }]}>
              {tr('Vous êtes à jour ! Vos alertes et confirmations s\'afficheront ici.')}
            </Text>
          </View>
        ) : (
          <View style={styles.liste}>
            {notifs.map((n) => {
              const isUnread = !n.is_read && !n.lue;

              return (
                <TouchableOpacity
                  key={n.id}
                  style={[
                    styles.notifCard,
                    { backgroundColor: theme.card, borderColor: theme.border },
                    isUnread && [styles.nonLue, { borderColor: theme.primary }],
                  ]}
                  onPress={() => handleNotifPress(n)}
                  activeOpacity={0.8}
                >
                  <View style={[styles.notifIcon, styles.iconeFond]}>
                    <Ionicons name="notifications" size={20} color="#0284c7" />
                  </View>

                  <View style={styles.flex}>
                    <Text style={[styles.notifMessage, { color: theme.textMain }]}>
                      {tr(n.message || n.titre) || tr('Nouvelle notification')}
                    </Text>
                    <Text style={[styles.date, { color: theme.textSub }]}>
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

                  <TouchableOpacity onPress={() => deleteNotif(n.id)} style={styles.supprimer}>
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
  ecran: { flex: 1 },
  flex: { flex: 1 },
  contenu: { padding: 16 },
  lien: { fontWeight: '700', fontSize: 13 },
  videTexte: { fontSize: 13, marginTop: 4 },
  liste: { gap: 10, marginTop: 12 },
  nonLue: { borderWidth: 1.5 },
  iconeFond: { backgroundColor: 'rgba(2, 132, 199, 0.15)' },
  date: { fontSize: 11, marginTop: 4 },
  supprimer: { padding: 6 },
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
