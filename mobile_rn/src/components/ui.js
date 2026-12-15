/* Briques d'interface communes aux modules Devis, Matériaux et Courses :
   mêmes marges, mêmes cartes, mêmes boutons partout. */
import React from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator, RefreshControl, Linking } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Header from './Header';
import { useTheme } from '../context/ThemeContext';
import { tr } from '../i18n';
import { useAppuiUnique } from '../utils/unSeul';
import { ETAT, RAYON, TEXTE, TOUCHE } from '../theme/mesures';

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
          {icone ? <Ionicons name={icone} size={24} color={couleur} /> : null}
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
            {o.icone ? <Ionicons name={o.icone} size={20} color={actif ? theme.primary : theme.textSub} /> : null}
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
      <Ionicons name={icone} size={56} color={theme.textSub} />
      <Text style={[s.videTexte, { color: theme.textMuted }]}>{tr(texte)}</Text>
      {action}
    </View>
  );
}

export function Chargement() {
  const { theme } = useTheme();
  return <ActivityIndicator style={s.chargement} color={theme.primary} />;
}

// [fond, texte, icône] : couleurs foncées (lisibles) et une icône pour comprendre sans lire
const COULEURS_STATUT = {
  vert: ['rgba(4,120,87,0.12)', '#047857', 'checkmark-circle'],
  orange: ['rgba(217,119,6,0.14)', '#b45309', 'time'],
  rouge: ['rgba(220,38,38,0.12)', '#dc2626', 'close-circle'],
  gris: ['rgba(100,116,139,0.14)', '#475569', 'remove-circle'],
  bleu: ['rgba(3,105,161,0.12)', '#0369a1', 'arrow-forward-circle'],
};

export function Statut({ texte, couleur = 'gris' }) {
  const [fond, c, icone] = COULEURS_STATUT[couleur] || COULEURS_STATUT.gris;
  return (
    <View style={[s.statut, { backgroundColor: fond }]}>
      <Ionicons name={icone} size={20} color={c} />
      <Text style={[s.statutTexte, { color: c }]}>{tr(texte)}</Text>
    </View>
  );
}

export function Ligne({ icone, children }) {
  const { theme } = useTheme();
  return (
    <View style={s.ligne}>
      {icone ? <Ionicons name={icone} size={22} color={theme.textSub} /> : null}
      <Text style={[s.ligneTexte, { color: theme.textMuted }]}>{children}</Text>
    </View>
  );
}

/** Grande carte à toucher : icône, titre, sous-titre ; coche verte quand elle est choisie. */
export function GrandChoix({ icone, titre, sous, choisi, onPress, couleur, role = 'radio' }) {
  const { theme } = useTheme();
  const c = couleur || theme.primary;
  return (
    <TouchableOpacity
      style={[s.choix, { backgroundColor: choisi ? theme.primaryGlow : theme.card, borderColor: choisi ? theme.primary : theme.border }]}
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole={role}
      accessibilityState={{ checked: !!choisi }}
      accessibilityLabel={sous ? `${titre}. ${sous}` : titre}
    >
      <View style={[s.choixIcone, { backgroundColor: `${c}1f` }]}>
        <Ionicons name={icone} size={32} color={c} />
      </View>
      <View style={s.flex}>
        <Text style={[s.choixTitre, { color: theme.textMain }]}>{titre}</Text>
        {!!sous && <Text style={[s.choixSous, { color: theme.textMuted }]}>{sous}</Text>}
      </View>
      <Ionicons name={choisi ? 'checkmark-circle' : 'ellipse-outline'} size={34} color={choisi ? theme.primary : theme.border} />
    </TouchableOpacity>
  );
}

/** Numéro de l'aide humaine (appel), remplaçable par EXPO_PUBLIC_NUMERO_AIDE. */
export const NUMERO_AIDE = process.env.EXPO_PUBLIC_NUMERO_AIDE || '+22893354922';

/**
 * Grande tuile carrée : une icône (ou une image) très visible et un mot court dessous.
 * Utilisée pour les choix principaux (métiers, services), lisible sans savoir lire.
 */
export function Tuile({ icone, rendreIcone, titre, couleur, onPress, style, accessibilityLabel }) {
  const { theme } = useTheme();
  const c = couleur || theme.primary;
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || titre}
      style={[s.tuile, { backgroundColor: theme.card, borderColor: theme.border }, style]}
    >
      <View style={[s.tuileIcone, { backgroundColor: `${c}1f` }]}>
        {rendreIcone ? rendreIcone({ size: 44, color: c }) : <Ionicons name={icone} size={44} color={c} />}
      </View>
      <Text style={[s.tuileTitre, { color: theme.textMain }]} numberOfLines={2}>
        {titre}
      </Text>
    </TouchableOpacity>
  );
}

/** Bouton « Appeler pour de l'aide » : parler à une personne, en un seul appui. */
export function BoutonAide({ style }) {
  const { theme } = useTheme();
  if (!NUMERO_AIDE) return null;
  return (
    <TouchableOpacity
      onPress={() => Linking.openURL(`tel:${NUMERO_AIDE}`).catch(() => {})}
      accessibilityRole="button"
      accessibilityLabel={tr('Appeler pour de l’aide')}
      style={[s.aide, { backgroundColor: theme.card, borderColor: ETAT.bleu }, style]}
      activeOpacity={0.8}
    >
      <View style={s.aideIcone}>
        <Ionicons name="call" size={26} color="#ffffff" />
      </View>
      <View style={s.flex}>
        <Text style={[s.aideTitre, { color: theme.textMain }]}>{tr('Besoin d’aide ?')}</Text>
        <Text style={[s.aideSous, { color: theme.textMuted }]}>{tr('Appelez-nous, on vous aide')}</Text>
      </View>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  tuile: { flex: 1, minHeight: 140, borderWidth: 1.5, borderRadius: RAYON.grand, alignItems: 'center', justifyContent: 'center', padding: 12, gap: 10 },
  tuileIcone: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center' },
  tuileTitre: { fontSize: TEXTE.corps, fontWeight: '800', textAlign: 'center' },
  aide: { flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: 2, borderRadius: RAYON.grand, padding: 14 },
  aideIcone: { width: 52, height: 52, borderRadius: 26, backgroundColor: ETAT.bleu, alignItems: 'center', justifyContent: 'center' },
  choix: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, minHeight: 84, borderRadius: RAYON.grand, borderWidth: 2 },
  choixIcone: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center' },
  choixTitre: { fontSize: 19, fontWeight: '800' },
  choixSous: { fontSize: TEXTE.normal, marginTop: 2, lineHeight: 21 },
  aideTitre: { fontSize: TEXTE.corps, fontWeight: '800' },
  aideSous: { fontSize: TEXTE.normal, marginTop: 2 },
  ecran: { flex: 1 },
  contenu: { padding: 16, gap: 12 },
  titreBloc: { marginTop: 4 },
  desactive: { opacity: 0.5 },
  puceTexte: { fontWeight: '700', fontSize: TEXTE.normal },
  champBloc: { gap: 6 },
  zone: { minHeight: 110, textAlignVertical: 'top' },
  videTexte: { textAlign: 'center', fontSize: TEXTE.corps, lineHeight: 26 },
  chargement: { marginTop: 40 },
  statutTexte: { fontWeight: '800', fontSize: TEXTE.normal },
  ligneTexte: { fontSize: TEXTE.normal, flex: 1 },
  carte: { borderWidth: 1, borderRadius: RAYON.carte, padding: 16, gap: 10 },
  titre: { fontSize: 20, fontWeight: '800' },
  sous: { fontSize: TEXTE.normal, marginTop: 4, lineHeight: 22 },
  bouton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: TOUCHE.bouton, paddingVertical: 14, paddingHorizontal: 18, borderRadius: RAYON.champ },
  boutonTexte: { fontWeight: '800', fontSize: TEXTE.corps },
  puces: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  puce: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1.5, borderRadius: 24, minHeight: TOUCHE.min, paddingVertical: 10, paddingHorizontal: 16 },
  label: { fontSize: TEXTE.normal, fontWeight: '700' },
  champ: { borderWidth: 1.5, borderRadius: RAYON.champ, paddingHorizontal: 14, minHeight: 56, paddingVertical: 12, fontSize: TEXTE.corps },
  vide: { alignItems: 'center', gap: 10, paddingVertical: 40, paddingHorizontal: 20 },
  statut: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6, flexShrink: 1 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bas: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: 1, paddingHorizontal: 16, paddingTop: 12 },
});
