// Les deux étapes de l'inscription. i = useInscription.
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { CategoryIcon } from '../../../utils/categories';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';
import { tr } from '../../../i18n';

function Champ({ libelle, icone, droite, ...props }) {
  const { theme } = useTheme();
  return (
    <View style={s.champGroupe}>
      <Text style={[s.libelle, { color: theme.textMain }]}>{libelle}</Text>
      <View style={[s.champ, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder }]}>
        <Ionicons name={icone} size={26} color={theme.primary} style={s.champIcone} />
        <TextInput style={[s.saisie, { color: theme.textMain }]} placeholderTextColor={theme.textSub} {...props} />
        {droite}
      </View>
    </View>
  );
}

const PROFILS = [
  { id: 'client', icone: 'search', couleur: ETAT.succes, titre: 'Je cherche un artisan', texte: 'Pour faire réparer ou construire chez moi' },
  { id: 'prestataire', icone: 'construct', couleur: ETAT.bleu, titre: 'Je suis artisan', texte: 'Pour trouver des clients' },
];

/** Étape 1 : deux grandes cartes. Un appui suffit pour passer à la suite. */
export function EtapeProfil({ i }) {
  const { theme } = useTheme();
  return (
    <View>
      <View style={s.profils}>
        {PROFILS.map((p) => (
          <TouchableOpacity
            key={p.id}
            style={[s.profil, { backgroundColor: theme.card, borderColor: p.couleur }]}
            onPress={() => i.choisirProfil(p.id)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={`${tr(p.titre)}. ${tr(p.texte)}`}
          >
            <View style={[s.profilIcone, { backgroundColor: teinte(p.couleur, 0.15) }]}>
              <Ionicons name={p.icone} size={44} color={p.couleur} />
            </View>
            <View style={s.flex}>
              <Text style={[s.profilTitre, { color: theme.textMain }]}>{tr(p.titre)}</Text>
              <Text style={[s.profilTexte, { color: theme.textMuted }]}>{tr(p.texte)}</Text>
            </View>
            <Ionicons name="arrow-forward-circle" size={36} color={p.couleur} />
          </TouchableOpacity>
        ))}
      </View>

      <View style={s.separateur}>
        <View style={[s.trait, { backgroundColor: theme.border }]} />
        <Text style={[s.separateurTexte, { color: theme.textMuted }]}>{tr('OU')}</Text>
        <View style={[s.trait, { backgroundColor: theme.border }]} />
      </View>

      <TouchableOpacity
        style={[s.google, { backgroundColor: theme.card, borderColor: theme.border }]}
        onPress={i.inscrireGoogle}
        disabled={i.chargementGoogle}
        activeOpacity={0.8}
        accessibilityRole="button"
      >
        {i.chargementGoogle ? (
          <ActivityIndicator size="small" color={theme.primary} />
        ) : (
          <>
            <Ionicons name="logo-google" size={24} color="#ea4335" style={s.googleIcone} />
            <Text style={[s.googleTexte, { color: theme.textMain }]}>{tr('Continuer avec Google')}</Text>
          </>
        )}
      </TouchableOpacity>
    </View>
  );
}

// Métiers affichés avant « Voir tous les métiers »
const NB_METIERS_VISIBLES = 8;

/** Choix du métier de l'artisan : grandes pastilles avec l'icône du métier. */
function ChoixMetier({ i }) {
  const { theme } = useTheme();
  const [tous, setTous] = useState(false);
  const choisie = i.categories.find((c) => String(c.id) === i.form.specialite);
  let visibles = tous ? i.categories : i.categories.slice(0, NB_METIERS_VISIBLES);
  // Le métier choisi reste visible même s'il est plus loin dans la liste
  if (choisie && !visibles.includes(choisie)) visibles = [...visibles, choisie];
  return (
    <View style={s.champGroupe}>
      <Text style={[s.libelle, { color: theme.textMain }]}>{tr('Votre métier')}</Text>
      <View style={s.metiers}>
        {visibles.map((cat) => {
          const choisi = i.form.specialite === String(cat.id);
          const couleurTexte = choisi ? '#ffffff' : theme.textMain;
          return (
            <TouchableOpacity
              key={cat.id}
              style={[s.metier, { backgroundColor: choisi ? theme.primary : theme.card, borderColor: choisi ? theme.primary : theme.border }]}
              onPress={() => i.maj('specialite')(String(cat.id))}
              accessibilityRole="radio"
              accessibilityState={{ checked: choisi }}
            >
              <CategoryIcon nom={cat.nom} size={26} color={choisi ? '#ffffff' : theme.primary} />
              <Text style={[s.metierTexte, { color: couleurTexte }]} numberOfLines={2}>
                {tr(cat.nom)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
      {!tous && i.categories.length > NB_METIERS_VISIBLES && (
        <TouchableOpacity onPress={() => setTous(true)} style={[s.voirTous, { borderColor: theme.primary }]} accessibilityRole="button">
          <Ionicons name="apps" size={22} color={theme.primary} />
          <Text style={[s.voirTousTexte, { color: theme.primary }]}>{tr('Voir tous les métiers')}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

/** Étape 2 : seulement l'essentiel. */
export function EtapeInformations({ i }) {
  const { theme } = useTheme();
  const [visible, setVisible] = useState(true); // mot de passe visible : pas de 2e saisie à faire
  const [avecEmail, setAvecEmail] = useState(!!i.form.email);
  return (
    <View style={s.formulaire}>
      <Champ
        libelle={tr('Votre nom')}
        icone="person"
        placeholder={tr('Ex : Koffi Mensah')}
        value={i.form.nom}
        onChangeText={i.maj('nom')}
        autoComplete="name"
        autoCapitalize="words"
      />
      <Champ
        libelle={tr('Votre numéro de téléphone')}
        icone="call"
        placeholder={tr('Ex : 90 00 00 00')}
        value={i.form.telephone}
        onChangeText={i.maj('telephone')}
        keyboardType="phone-pad"
        autoComplete="tel"
      />
      <Champ
        libelle={tr('Choisissez un mot de passe')}
        icone="lock-closed"
        placeholder={tr('8 caractères, avec une lettre')}
        value={i.form.password}
        onChangeText={i.maj('password')}
        secureTextEntry={!visible}
        autoComplete="new-password"
        autoCapitalize="none"
        droite={
          <TouchableOpacity
            onPress={() => setVisible(!visible)}
            style={s.oeil}
            accessibilityRole="button"
            accessibilityLabel={visible ? tr('Cacher le mot de passe') : tr('Voir le mot de passe')}
          >
            <Ionicons name={visible ? 'eye-off' : 'eye'} size={28} color={theme.textMuted} />
          </TouchableOpacity>
        }
      />
      <Text style={[s.aide, { color: theme.textMuted }]}>{tr('Retenez bien ce numéro et ce mot de passe : ils servent à entrer dans l’application.')}</Text>
      {i.typeCompte === 'prestataire' && i.categories.length > 0 && <ChoixMetier i={i} />}

      {avecEmail ? (
        <Champ
          libelle={tr('Email (facultatif)')}
          icone="mail"
          placeholder={tr('Ex : koffi@gmail.com')}
          value={i.form.email}
          onChangeText={i.maj('email')}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
        />
      ) : (
        <TouchableOpacity onPress={() => setAvecEmail(true)} style={s.ajoutEmail} accessibilityRole="button">
          <Ionicons name="add-circle" size={24} color={theme.primary} />
          <Text style={[s.ajoutEmailTexte, { color: theme.primary }]}>{tr('Ajouter un email (facultatif)')}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  formulaire: { gap: 20, marginBottom: 8 },
  champGroupe: { gap: 8 },
  libelle: { fontSize: TEXTE.corps, fontWeight: '800' },
  champ: { flexDirection: 'row', alignItems: 'center', borderWidth: 2, borderRadius: 16, paddingHorizontal: ESPACE.m + 2, minHeight: 62 },
  champIcone: { marginRight: ESPACE.m },
  saisie: { flex: 1, fontSize: 20, paddingVertical: 12 },
  oeil: { padding: 8 },
  aide: { fontSize: TEXTE.normal, lineHeight: 22, marginTop: -8 },
  ajoutEmail: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 },
  ajoutEmailTexte: { fontSize: TEXTE.corps, fontWeight: '700' },
  profils: { gap: 16 },
  profil: { flexDirection: 'row', alignItems: 'center', padding: 18, minHeight: 120, borderRadius: RAYON.grand, borderWidth: 2.5, gap: 14 },
  profilIcone: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center' },
  profilTitre: { fontSize: 21, fontWeight: '900', marginBottom: 4 },
  profilTexte: { fontSize: TEXTE.normal, lineHeight: 22 },
  separateur: { flexDirection: 'row', alignItems: 'center', marginVertical: 22 },
  trait: { flex: 1, height: 1 },
  separateurTexte: { marginHorizontal: ESPACE.m, fontSize: TEXTE.normal, fontWeight: '800' },
  google: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 58, borderRadius: 16, borderWidth: 1.5, paddingHorizontal: ESPACE.l },
  googleIcone: { marginRight: ESPACE.s + 2 },
  googleTexte: { fontSize: TEXTE.corps, fontWeight: '700' },
  metiers: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  metier: { width: '46%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60, paddingHorizontal: 12, borderRadius: 14, borderWidth: 2 },
  metierTexte: { flex: 1, fontSize: TEXTE.normal, fontWeight: '700' },
  voirTous: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 52, borderRadius: 14, borderWidth: 2, marginTop: 4 },
  voirTousTexte: { fontSize: TEXTE.corps, fontWeight: '800' },
});
