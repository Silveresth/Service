import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { tr } from '../i18n';
import BoutonLecturePage from './BoutonLecturePage';

const LOGO = require('../../assets/favicon.png');

/**
 * En-tête commun : logo « Service Market » (ou retour + titre sur les pages secondaires),
 * lecture de la page à voix haute et notifications. Pas de bouton d'actualisation : les
 * pages se rechargent en tirant la liste vers le bas.
 */
export default function Header({ title, showBack = false, onBack, rightAction, navigation, refCloche }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { unreadCount } = useAuth();
  const handleBack = () => {
    if (onBack) onBack();
    else if (navigation?.canGoBack?.()) navigation.goBack();
  };
  const rond = [styles.rond, { backgroundColor: theme.surface }];

  return (
    <View style={[styles.container, { backgroundColor: theme.headerBg, paddingTop: insets.top + 6, borderBottomColor: theme.card }]}>
      <View style={styles.gauche}>
        {showBack ? (
          <>
            <TouchableOpacity style={rond} onPress={handleBack} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={tr('Retour')}>
              <Ionicons name="arrow-back" size={20} color={theme.textMain} />
            </TouchableOpacity>
            {!!title && (
              <Text style={[styles.titre, { color: theme.textMain }]} numberOfLines={1}>
                {tr(title)}
              </Text>
            )}
          </>
        ) : (
          <>
            <Image source={LOGO} style={styles.logo} contentFit="contain" />
            <Text style={[styles.marque, { color: theme.textMain }]} numberOfLines={1}>
              {tr('Service')} <Text style={{ color: theme.primary }}>{tr('Market')}</Text>
            </Text>
          </>
        )}
      </View>

      <View style={styles.droite}>
        {/* Lire la page à voix haute (toutes les pages) */}
        <BoutonLecturePage style={styles.rond} />
        {rightAction || (
          <>
            <TouchableOpacity
              ref={refCloche}
              collapsable={false}
              style={rond}
              onPress={() => navigation?.navigate('Notifications')}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={unreadCount > 0 ? tr('{0} notification(s) non lue(s)', [unreadCount]) : tr('Notifications')}
            >
              <Ionicons name="notifications-outline" size={20} color={theme.textMain} />
              {unreadCount > 0 && (
                <View style={[styles.pastille, { borderColor: theme.headerBg }]}>
                  <Text style={styles.pastilleTexte}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
                </View>
              )}
            </TouchableOpacity>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 8,
    borderBottomWidth: 1,
    zIndex: 100,
  },
  gauche: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, marginRight: 8 },
  logo: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#ffffff' },
  marque: { fontSize: 17, fontWeight: '800', flexShrink: 1 },
  titre: { fontSize: 16, fontWeight: '800', flexShrink: 1, marginLeft: 6 },
  droite: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  rond: { width: 44, height: 44, borderRadius: 22, borderWidth: 0, alignItems: 'center', justifyContent: 'center' },
  pastille: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 4,
    borderRadius: 10,
    backgroundColor: '#e53935',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pastilleTexte: { color: '#ffffff', fontSize: 11, fontWeight: '800' },
});
