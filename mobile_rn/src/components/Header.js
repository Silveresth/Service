import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { tr } from '../i18n';
import BoutonLecturePage from './BoutonLecturePage';
import BoutonTheme from './BoutonTheme';

export default function Header({
  title,
  showBack = false,
  onBack,
  rightAction,
  onRefresh,
  navigation,
  refCloche,
}) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { unreadCount } = useAuth();
  const handleBack = () => {
    if (onBack) {
      onBack();
    } else if (navigation?.canGoBack?.()) {
      navigation.goBack();
    }
  };

  const handleNotifications = () => {
    if (navigation) {
      navigation.navigate('Notifications');
    }
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.headerBg,
          paddingTop: insets.top + 8,
          borderBottomColor: theme.border,
        },
      ]}
    >
      {/* Left side */}
      <View style={styles.leftContainer}>
        {showBack ? (
          <TouchableOpacity
            style={[styles.iconButton, { backgroundColor: theme.card, borderColor: theme.border }]}
            onPress={handleBack}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={20} color={theme.textMain} />
          </TouchableOpacity>
        ) : (
          <View style={styles.brandContainer}>
            <View style={styles.brandBadge}>
              <Text style={styles.brandBadgeText}>{tr('Service')}</Text>
            </View>
            <Text style={[styles.brandText, { color: theme.textMain }]}>
              {tr('Market')}<Text style={{ color: theme.primary }}>.</Text>
            </Text>
          </View>
        )}
      </View>

      {/* Center Title (when showBack) */}
      {showBack && title && (
        <View style={styles.centerContainer}>
          <Text
            style={[styles.titleText, { color: theme.textMain }]}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {tr(title)}
          </Text>
        </View>
      )}

      {/* Right side */}
      <View style={styles.rightContainer}>
        {/* Lire la page à voix haute (toutes les pages) */}
        <BoutonLecturePage style={styles.lecture} />
        <BoutonTheme style={styles.lecture} />
        {rightAction ? (
          rightAction
        ) : (
          <View style={styles.rightButtons}>
            {/* Refresh button */}
            {onRefresh && (
              <TouchableOpacity
                style={[styles.iconButton, { backgroundColor: theme.card, borderColor: theme.border }]}
                onPress={onRefresh}
                activeOpacity={0.7}
              >
                <Ionicons name="refresh" size={18} color={theme.textMain} />
              </TouchableOpacity>
            )}

            {/* Notification button */}
            <TouchableOpacity
              ref={refCloche}
              collapsable={false}
              style={[styles.iconButton, { backgroundColor: theme.card, borderColor: theme.border }]}
              onPress={handleNotifications}
              activeOpacity={0.7}
              accessibilityLabel={unreadCount > 0 ? tr('{0} notification(s) non lue(s)', [unreadCount]) : tr('Notifications')}
            >
              <Ionicons name="notifications-outline" size={19} color={theme.textMain} />
              {unreadCount > 0 && (
                <View style={[styles.badgeCount, { borderColor: theme.headerBg }]}>
                  <Text style={styles.badgeCountText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  lecture: { marginRight: 8 },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    zIndex: 100,
  },
  leftContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandBadge: {
    backgroundColor: '#10b981',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  brandBadgeText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  brandText: {
    fontSize: 17,
    fontWeight: '800',
  },
  centerContainer: {
    flex: 1,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  titleText: {
    fontSize: 16,
    fontWeight: '700',
  },
  rightContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rightButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  badgeCount: {
    position: 'absolute',
    top: -6,
    right: -6,
    minWidth: 19,
    height: 19,
    paddingHorizontal: 4,
    borderRadius: 10,
    backgroundColor: '#ef4444',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeCountText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
  },
});
