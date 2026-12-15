/* Haut de l'écran Compte : photo (modifiable), nom, e-mail et rôle ;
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
  const couleurRole = isPrestataire ? ETAT.ciel : ETAT.succes;
  return (
    <>
      <View style={[s.carte, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <TouchableOpacity style={s.avatar} onPress={user ? onPhoto : undefined} disabled={!user || envoiPhoto}>
          {envoiPhoto ? (
            <ActivityIndicator color="#ffffff" />
          ) : user?.photo_profil ? (
            <Image source={{ uri: getMediaUrl(user.photo_profil) }} style={s.photo} />
          ) : (
            <Ionicons name="person" size={32} color="#ffffff" />
          )}
          {!!user && (
            <View style={s.badgePhoto}>
              <Ionicons name="camera" size={11} color="#ffffff" />
            </View>
          )}
        </TouchableOpacity>

        <View style={s.identite}>
          <Text style={[s.nom, { color: theme.textMain }]}>{nomAffiche(user)}</Text>
          <Text style={[s.email, { color: theme.textMuted }]}>{user?.email || tr('Non connecté')}</Text>
          <View style={[s.role, { backgroundColor: teinte(couleurRole, 0.15) }]}>
            <Text style={[s.roleTexte, { color: couleurRole }]}>
              {isPrestataire ? tr('ARTISAN PRESTATAIRE') : tr('CLIENT PARTICULIER')}
            </Text>
          </View>
        </View>
      </View>

      {!user && (
        <TouchableOpacity style={s.connexion} onPress={onConnexion}>
          <LinearGradient colors={[ETAT.bleu, '#4f46e5']} style={s.connexionFond}>
            <Ionicons name="log-in-outline" size={20} color="#ffffff" />
            <Text style={s.connexionTexte}>{tr('Se connecter ou s\'inscrire')}</Text>
          </LinearGradient>
        </TouchableOpacity>
      )}
    </>
  );
}

const s = StyleSheet.create({
  carte: { flexDirection: 'row', alignItems: 'center', padding: ESPACE.l, borderRadius: 22, borderWidth: 1, gap: 14 },
  avatar: { width: 56, height: 56, borderRadius: RAYON.grand, backgroundColor: ETAT.bleu, alignItems: 'center', justifyContent: 'center' },
  photo: { width: '100%', height: '100%', borderRadius: 999 },
  badgePhoto: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: ETAT.succes,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  identite: { flex: 1 },
  nom: { fontSize: TEXTE.titre, fontWeight: '800' },
  email: { fontSize: TEXTE.normal, marginTop: 2 },
  role: { alignSelf: 'flex-start', paddingHorizontal: ESPACE.s, paddingVertical: 3, borderRadius: RAYON.petit, marginTop: 6 },
  roleTexte: { fontSize: TEXTE.petit, fontWeight: '800' },
  connexion: { borderRadius: 18, overflow: 'hidden', marginTop: 14 },
  connexionFond: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, gap: ESPACE.s },
  connexionTexte: { color: '#ffffff', fontWeight: '800', fontSize: TEXTE.corps },
});
