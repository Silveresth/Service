/* Haut de l'écran « Moi » : photo (modifiable), nom, téléphone et rôle en un mot ;
   invitation à se connecter pour un visiteur. */
import React from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';
import { getMediaUrl } from '../../../utils/reservation';
import { tr } from '../../../i18n';

const nomAffiche = (user) => (user ? `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.username : tr('Visiteur'));

export default function EnTeteCompte({ user, isPrestataire, envoiPhoto, onPhoto, onConnexion }) {
  const { theme } = useTheme();
  const couleurRole = isPrestataire ? ETAT.bleu : '#047857';
  return (
    <>
      <View style={[s.carte, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <TouchableOpacity
          style={s.avatar}
          onPress={user ? onPhoto : undefined}
          disabled={!user || envoiPhoto}
          accessibilityRole="button"
          accessibilityLabel={tr('Changer ma photo')}
        >
          {envoiPhoto ? (
            <ActivityIndicator color="#ffffff" />
          ) : user?.photo_profil ? (
            <Image source={{ uri: getMediaUrl(user.photo_profil) }} style={s.photo} />
          ) : (
            <Ionicons name="person" size={44} color="#ffffff" />
          )}
          {!!user && (
            <View style={s.badgePhoto}>
              <Ionicons name="camera" size={16} color="#ffffff" />
            </View>
          )}
        </TouchableOpacity>

        <View style={s.identite}>
          <Text style={[s.nom, { color: theme.textMain }]}>{nomAffiche(user)}</Text>
          <Text style={[s.email, { color: theme.textMuted }]}>{user ? user.telephone || user.email || '' : tr('Non connecté')}</Text>
          {!!user && (
            <View style={[s.role, { backgroundColor: teinte(couleurRole, 0.15) }]}>
              <Ionicons name={isPrestataire ? 'construct' : 'person'} size={18} color={couleurRole} />
              <Text style={[s.roleTexte, { color: couleurRole }]}>{isPrestataire ? tr('Artisan') : tr('Client')}</Text>
            </View>
          )}
        </View>
      </View>

      {!user && (
        <TouchableOpacity style={s.connexion} onPress={onConnexion} accessibilityRole="button">
          <LinearGradient colors={[theme.primary, theme.primaryHover]} style={s.connexionFond}>
            <Ionicons name="log-in" size={26} color="#ffffff" />
            <Text style={s.connexionTexte}>{tr('Entrer ou créer un compte')}</Text>
          </LinearGradient>
        </TouchableOpacity>
      )}
    </>
  );
}

const s = StyleSheet.create({
  carte: { flexDirection: 'row', alignItems: 'center', padding: ESPACE.l, borderRadius: 22, borderWidth: 1, gap: 14 },
  avatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: ETAT.bleu, alignItems: 'center', justifyContent: 'center' },
  photo: { width: '100%', height: '100%', borderRadius: 999 },
  badgePhoto: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#047857',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  identite: { flex: 1 },
  nom: { fontSize: 24, fontWeight: '900' },
  email: { fontSize: TEXTE.corps, marginTop: 2 },
  role: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: ESPACE.m, paddingVertical: 5, borderRadius: RAYON.moyen, marginTop: 8 },
  roleTexte: { fontSize: TEXTE.normal, fontWeight: '800' },
  connexion: { borderRadius: 18, overflow: 'hidden', marginTop: 14 },
  connexionFond: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 64, gap: ESPACE.s + 2 },
  connexionTexte: { color: '#ffffff', fontWeight: '900', fontSize: 19 },
});
