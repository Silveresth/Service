// Autour de la liste des réservations : filtres par statut, erreur, liste vide, visiteur.
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';
import { TABS, dansFiltre } from './constantes';
import commun from './styles';
import { tr } from '../../../i18n';

export function Filtres({ reservations, actif, onChoisir }) {
  const { theme } = useTheme();
  return (
    <View style={s.filtres}>
      {TABS.map((tab) => {
        const choisi = actif === tab.id;
        const nombre = tab.id === 'TOUT' ? 0 : reservations.filter((r) => dansFiltre(tab.id, r)).length;
        return (
          <TouchableOpacity
            key={tab.id}
            style={[
              s.filtre,
              { backgroundColor: choisi ? theme.primary : theme.card, borderColor: choisi ? theme.primary : theme.border },
            ]}
            onPress={() => onChoisir(tab.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: choisi }}
          >
            <Ionicons name={tab.icone} size={24} color={choisi ? '#ffffff' : theme.primary} />
            <Text style={[s.filtreTexte, choisi ? s.filtreTexteChoisi : { color: theme.textMain }]}>{tr(tab.label)}</Text>
            {nombre > 0 && (
              <View style={[s.compteur, choisi ? s.compteurChoisi : s.compteurNormal]}>
                <Text style={[s.compteurTexte, choisi ? s.compteurTexteChoisi : s.compteurTexteNormal]}>{nombre}</Text>
              </View>
            )}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export function BandeauErreur({ message, onReessayer }) {
  return (
    <View style={s.erreur}>
      <Ionicons name="cloud-offline" size={18} color={ETAT.danger} />
      <Text style={s.erreurTexte}>{tr(message)}</Text>
      <TouchableOpacity style={s.reessayer} onPress={onReessayer}>
        <Text style={s.reessayerTexte}>{tr('Réessayer')}</Text>
      </TouchableOpacity>
    </View>
  );
}

export function ListeVide({ filtre, isClient, onChercher }) {
  const { theme } = useTheme();
  const tout = filtre === 'TOUT';
  return (
    <View style={[commun.vide, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <Ionicons name="file-tray-outline" size={48} color={theme.textSub} />
      <Text style={[commun.videTitre, { color: theme.textMain }]}>
        {tr('Aucune demande')} {tout ? '' : `« ${tr(TABS.find((t) => t.id === filtre)?.label || '')} »`}
      </Text>
      <Text style={[commun.videTexte, { color: theme.textMuted }]}>
        {tout ? tr('Touchez le bouton pour trouver un artisan.') : tr('Touchez « Toutes » pour voir toutes vos demandes.')}
      </Text>
      {tout && isClient && (
        <TouchableOpacity style={[commun.boutonPrincipal, s.espaceHaut, { backgroundColor: theme.primary }]} onPress={onChercher}>
          <Ionicons name="search" size={24} color="#ffffff" />
          <Text style={commun.boutonPrincipalTexte}>{tr('Trouver un artisan')}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

export function ConnexionRequise({ onConnexion }) {
  const { theme } = useTheme();
  return (
    <View style={[commun.vide, s.marge, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <Ionicons name="lock-closed" size={44} color={theme.textSub} />
      <Text style={[commun.videTitre, { color: theme.textMain }]}>{tr('Connexion requise')}</Text>
      <Text style={[commun.videTexte, { color: theme.textMuted }]}>{tr('Vous devez être connecté pour accéder à vos réservations.')}</Text>
      <TouchableOpacity style={[commun.boutonPrincipal, s.espaceHaut, { backgroundColor: theme.primary }]} onPress={onConnexion}>
        <Text style={commun.boutonPrincipalTexte}>{tr('Se connecter')}</Text>
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  filtres: { flexDirection: 'row', gap: ESPACE.s, marginBottom: ESPACE.l },
  filtre: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 72, paddingHorizontal: 6, borderRadius: RAYON.carte, borderWidth: 2 },
  filtreTexte: { fontSize: TEXTE.normal, fontWeight: '700' },
  filtreTexteChoisi: { color: '#ffffff', fontWeight: '800' },
  compteur: { position: 'absolute', top: 6, right: 6, borderRadius: RAYON.moyen, paddingHorizontal: 7, paddingVertical: 1 },
  compteurChoisi: { backgroundColor: 'rgba(255,255,255,0.25)' },
  compteurNormal: { backgroundColor: teinte(ETAT.succes, 0.2) },
  compteurTexte: { fontSize: TEXTE.mini, fontWeight: '800' },
  compteurTexteChoisi: { color: '#ffffff' },
  compteurTexteNormal: { color: ETAT.succes },
  erreur: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ESPACE.s + 2,
    padding: ESPACE.m,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: teinte(ETAT.danger, 0.25),
    backgroundColor: teinte(ETAT.danger, 0.1),
    marginBottom: 14,
  },
  erreurTexte: { color: ETAT.danger, fontSize: TEXTE.normal, fontWeight: '700', flex: 1 },
  reessayer: { backgroundColor: ETAT.danger, borderRadius: RAYON.champ, paddingHorizontal: ESPACE.m, minHeight: 44, justifyContent: 'center' },
  reessayerTexte: { color: '#ffffff', fontWeight: '800', fontSize: TEXTE.secondaire },
  espaceHaut: { marginTop: ESPACE.l },
  marge: { margin: ESPACE.l },
});
