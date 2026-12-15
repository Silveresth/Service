/* Briques d'interface communes aux modules Devis, Matériaux et Courses :
   mêmes marges, mêmes cartes, mêmes boutons partout. */
import React from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator, RefreshControl } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Header from './Header';
import { useTheme } from '../context/ThemeContext';
import { tr } from '../i18n';
import { useAppuiUnique } from '../utils/unSeul';

/** Message d'erreur lisible à partir d'une erreur axios. */
export function erreurApi(err, defaut = 'Une erreur est survenue. Réessayez.') {
  return tr(messageErreur(err, defaut));
}

function messageErreur(err, defaut) {
  const d = err?.response?.data;
  if (!err?.response) return 'Pas de connexion internet.';
  if (typeof d?.error === 'string') return d.error;
  if (typeof d?.detail === 'string') return d.detail;
  if (d && typeof d === 'object') {
    const premier = Object.values(d)[0];
    if (Array.isArray(premier) && typeof premier[0] === 'string') return premier[0];
  }
  return defaut;
}

export const fcfa = (n) => `${Number(n || 0).toLocaleString('fr-FR')} FCFA`;

/** Écran standard : en-tête avec retour + contenu défilant. */
export function Ecran({ navigation, titre, children, onRefresh, refreshing = false, bas }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.ecran, { backgroundColor: theme.bg }]}>
      <Header navigation={navigation} title={tr(titre)} showBack />
      <ScrollView
        contentContainerStyle={[s.contenu, { paddingBottom: insets.bottom + (bas ? 110 : 40) }]}
        keyboardShouldPersistTaps="handled"
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} /> : undefined}
      >
        {children}
      </ScrollView>
      {bas ? (
        <View style={[s.bas, { backgroundColor: theme.card, borderColor: theme.border, paddingBottom: insets.bottom + 12 }]}>{bas}</View>
      ) : null}
    </View>
  );
}

export function Carte({ children, style, onPress }) {
  const { theme } = useTheme();
  const Conteneur = onPress ? TouchableOpacity : View;
  return (
    <Conteneur onPress={onPress} activeOpacity={0.8} style={[s.carte, { backgroundColor: theme.card, borderColor: theme.border }, style]}>
      {children}
    </Conteneur>
  );
}

export function Titre({ children, sous }) {
  const { theme } = useTheme();
  return (
    <View style={s.titreBloc}>
      <Text style={[s.titre, { color: theme.textMain }]}>{children}</Text>
      {sous ? <Text style={[s.sous, { color: theme.textSub }]}>{tr(sous)}</Text> : null}
    </View>
  );
}

export function Bouton({ titre, onPress, icone, variante = 'plein', chargement = false, desactive = false, style }) {
  const { theme } = useTheme();
  const plein = variante === 'plein';
  const danger = variante === 'danger';
  const fond = plein ? theme.primary : danger ? 'rgba(239,68,68,0.12)' : theme.surface;
  const couleur = plein ? '#ffffff' : danger ? '#ef4444' : theme.textMain;
  // Un second appui pendant que l'action (promesse) tourne est ignoré
  const appui = useAppuiUnique(onPress);
  return (
    <TouchableOpacity
      onPress={appui}
      disabled={desactive || chargement}
      accessibilityRole="button"
      style={[s.bouton, { backgroundColor: fond }, desactive && s.desactive, style]}
      activeOpacity={0.8}
    >
      {chargement ? (
        <ActivityIndicator color={couleur} />
      ) : (
        <>
          {icone ? <Ionicons name={icone} size={18} color={couleur} /> : null}
          <Text style={[s.boutonTexte, { color: couleur }]}>{tr(titre)}</Text>
        </>
      )}
    </TouchableOpacity>
  );
}

/** Choix parmi quelques options (puces). */
export function Puces({ options, valeur, onChange }) {
  const { theme } = useTheme();
  return (
    <View style={s.puces}>
      {options.map((o) => {
        const actif = o.valeur === valeur;
        return (
          <TouchableOpacity
            key={String(o.valeur)}
            onPress={() => onChange(o.valeur)}
            style={[s.puce, { borderColor: actif ? theme.primary : theme.border, backgroundColor: actif ? theme.primaryGlow : theme.surface }]}
          >
            {o.icone ? <Ionicons name={o.icone} size={15} color={actif ? theme.primary : theme.textSub} /> : null}
            <Text style={[s.puceTexte, { color: actif ? theme.primary : theme.textMain }]}>{tr(o.label)}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export function Champ({ label, style, ...props }) {
  const { theme } = useTheme();
  return (
    <View style={s.champBloc}>
      {label ? <Text style={[s.label, { color: theme.textMuted }]}>{tr(label)}</Text> : null}
      <TextInput
        placeholderTextColor={theme.textSub}
        style={[s.champ, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }, props.multiline && s.zone, style]}
        {...props}
      />
    </View>
  );
}

export function Vide({ icone = 'file-tray-outline', texte, action }) {
  const { theme } = useTheme();
  return (
    <View style={s.vide}>
      <Ionicons name={icone} size={44} color={theme.textSub} />
      <Text style={[s.videTexte, { color: theme.textMuted }]}>{tr(texte)}</Text>
      {action}
    </View>
  );
}

export function Chargement() {
  const { theme } = useTheme();
  return <ActivityIndicator style={s.chargement} color={theme.primary} />;
}

const COULEURS_STATUT = {
  vert: ['rgba(16,185,129,0.14)', '#10b981'],
  orange: ['rgba(245,158,11,0.14)', '#d97706'],
  rouge: ['rgba(239,68,68,0.14)', '#ef4444'],
  gris: ['rgba(100,116,139,0.14)', '#64748b'],
  bleu: ['rgba(2,132,199,0.14)', '#0284c7'],
};

export function Statut({ texte, couleur = 'gris' }) {
  const [fond, c] = COULEURS_STATUT[couleur] || COULEURS_STATUT.gris;
  return (
    <View style={[s.statut, { backgroundColor: fond }]}>
      <Text style={[s.statutTexte, { color: c }]}>{tr(texte)}</Text>
    </View>
  );
}

export function Ligne({ icone, children }) {
  const { theme } = useTheme();
  return (
    <View style={s.ligne}>
      {icone ? <Ionicons name={icone} size={15} color={theme.textSub} /> : null}
      <Text style={[s.ligneTexte, { color: theme.textMuted }]}>{children}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  ecran: { flex: 1 },
  contenu: { padding: 16, gap: 12 },
  titreBloc: { marginTop: 4 },
  desactive: { opacity: 0.5 },
  puceTexte: { fontWeight: '700', fontSize: 13 },
  champBloc: { gap: 6 },
  zone: { minHeight: 80, textAlignVertical: 'top' },
  videTexte: { textAlign: 'center', fontSize: 14 },
  chargement: { marginTop: 40 },
  statutTexte: { fontWeight: '800', fontSize: 11 },
  ligneTexte: { fontSize: 13, flex: 1 },
  carte: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 8 },
  titre: { fontSize: 16, fontWeight: '800' },
  sous: { fontSize: 12, marginTop: 2 },
  bouton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 14 },
  boutonTexte: { fontWeight: '800', fontSize: 15 },
  puces: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  puce: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 20, paddingVertical: 8, paddingHorizontal: 12 },
  label: { fontSize: 12, fontWeight: '700' },
  champ: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
  vide: { alignItems: 'center', gap: 10, paddingVertical: 40, paddingHorizontal: 20 },
  statut: { alignSelf: 'flex-start', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bas: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: 1, paddingHorizontal: 16, paddingTop: 12 },
});
