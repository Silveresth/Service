// Les quatre étapes de l'inscription. i = useInscription.
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import BoutonMaPosition from '../../../components/BoutonMaPosition';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';
import { tr } from '../../../i18n';

function Champ({ libelle, enfants, ...props }) {
  const { theme } = useTheme();
  return (
    <View style={s.champGroupe}>
      <Text style={[s.libelle, { color: theme.textMuted }]}>{libelle}</Text>
      <TextInput
        style={[s.champ, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
        placeholderTextColor={theme.textSub}
        {...props}
      />
      {enfants}
    </View>
  );
}

function ChampMotDePasse({ libelle, ...props }) {
  const { theme } = useTheme();
  const [visible, setVisible] = useState(false);
  return (
    <View style={s.champGroupe}>
      <Text style={[s.libelle, { color: theme.textMuted }]}>{libelle}</Text>
      <View style={[s.motDePasse, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder }]}>
        <TextInput style={[s.motDePasseSaisie, { color: theme.textMain }]} placeholderTextColor={theme.textSub} secureTextEntry={!visible} {...props} />
        <TouchableOpacity onPress={() => setVisible(!visible)} style={s.oeil}>
          <Ionicons name={visible ? 'eye-off-outline' : 'eye-outline'} size={19} color={theme.textSub} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const PROFILS = [
  { id: 'client', icone: 'person', couleur: ETAT.succes, titre: 'Client / Particulier', texte: 'Je cherche des artisans et services de qualité à domicile.' },
  { id: 'prestataire', icone: 'construct', couleur: ETAT.ciel, titre: 'Artisan / Prestataire', texte: 'Je propose mes compétences, reçois des clients et développe mon atelier.' },
];

export function EtapeProfil({ i }) {
  const { theme } = useTheme();
  return (
    <View>
      <View style={s.profils}>
        {PROFILS.map((p) => {
          const choisi = i.typeCompte === p.id;
          // Client choisi : couleur principale du thème (comme avant) ; artisan : bleu ciel
          const accent = p.id === 'client' ? theme.primary : p.couleur;
          return (
            <TouchableOpacity
              key={p.id}
              style={[s.profil, { backgroundColor: theme.card, borderColor: choisi ? accent : theme.border }, choisi && s.profilChoisi]}
              onPress={() => i.setTypeCompte(p.id)}
              activeOpacity={0.8}
            >
              <View style={[s.profilIcone, { backgroundColor: teinte(p.couleur, 0.15) }]}>
                <Ionicons name={p.icone} size={28} color={p.couleur} />
              </View>
              <View style={s.flex}>
                <Text style={[s.profilTitre, { color: theme.textMain }]}>{tr(p.titre)}</Text>
                <Text style={[s.profilTexte, { color: theme.textMuted }]}>{tr(p.texte)}</Text>
              </View>
              {choisi && <Ionicons name="checkmark-circle" size={22} color={accent} />}
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={s.separateur}>
        <View style={[s.trait, { backgroundColor: theme.border }]} />
        <Text style={[s.separateurTexte, { color: theme.textSub }]}>{tr('OU VIA GOOGLE')}</Text>
        <View style={[s.trait, { backgroundColor: theme.border }]} />
      </View>

      <TouchableOpacity
        style={[s.google, { backgroundColor: theme.surface, borderColor: theme.border }]}
        onPress={i.inscrireGoogle}
        disabled={i.chargementGoogle}
        activeOpacity={0.8}
      >
        {i.chargementGoogle ? (
          <ActivityIndicator size="small" color={theme.primary} />
        ) : (
          <>
            <Ionicons name="logo-google" size={18} color="#ea4335" style={s.googleIcone} />
            <Text style={[s.googleTexte, { color: theme.textMain }]}>
              {tr('S\'inscrire avec Google (')}
              {i.typeCompte === 'prestataire' ? tr('Prestataire') : tr('Client')})
            </Text>
          </>
        )}
      </TouchableOpacity>
    </View>
  );
}

export function EtapeIdentite({ i }) {
  return (
    <View style={s.formulaire}>
      <Champ libelle={tr('Prénom')} placeholder={tr('Ex: Koffi')} value={i.form.prenom} onChangeText={i.majNom('prenom')} />
      <Champ libelle={tr('Nom de famille')} placeholder={tr('Ex: Mensah')} value={i.form.nom} onChangeText={i.majNom('nom')} />
      <Champ libelle={tr('Nom d\'utilisateur')} placeholder={tr('koffimensah')} value={i.form.username} onChangeText={i.maj('username')} autoCapitalize="none" />
    </View>
  );
}

export function EtapeCoordonnees({ i }) {
  const { theme } = useTheme();
  return (
    <View style={s.formulaire}>
      <Champ libelle={tr('Numéro de téléphone')} placeholder={tr('Ex: +228 90 00 00 00')} value={i.form.telephone} onChangeText={i.maj('telephone')} keyboardType="phone-pad" />
      <Champ
        libelle={tr('Adresse Email')}
        placeholder={tr('Ex: koffi.mensah@gmail.com')}
        value={i.form.email}
        onChangeText={i.maj('email')}
        keyboardType="email-address"
        autoCapitalize="none"
      />
      <Champ
        libelle={tr('Ville / Quartier')}
        placeholder={tr('Ex: Lomé, Tokoin')}
        value={i.form.adresse}
        onChangeText={i.maj('adresse')}
        enfants={<BoutonMaPosition onPosition={(pos) => i.maj('adresse')(pos.adresse || pos.ville || i.form.adresse)} />}
      />

      {i.typeCompte === 'prestataire' && i.categories.length > 0 && (
        <View style={s.champGroupe}>
          <Text style={[s.libelle, { color: theme.textMuted }]}>{tr('Spécialité / Métier')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.specialites} contentContainerStyle={s.specialitesContenu}>
            {i.categories.map((cat) => {
              const choisie = i.form.specialite === String(cat.id);
              return (
                <TouchableOpacity
                  key={cat.id}
                  style={[s.specialite, choisie ? [s.specialiteChoisie, { borderColor: theme.primary }] : { backgroundColor: theme.card, borderColor: theme.border }]}
                  onPress={() => i.maj('specialite')(String(cat.id))}
                >
                  <Text style={[s.specialiteTexte, choisie ? [s.gras, { color: theme.primary }] : { color: theme.textMain }]}>{tr(cat.nom)}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

export function EtapeSecurite({ i }) {
  return (
    <View style={s.formulaire}>
      <ChampMotDePasse libelle={tr('Mot de passe')} placeholder={tr('Minimum 8 caractères')} value={i.form.password} onChangeText={i.maj('password')} />
      <ChampMotDePasse
        libelle={tr('Confirmer le mot de passe')}
        placeholder={tr('Répétez le mot de passe')}
        value={i.form.confirm_password}
        onChangeText={i.maj('confirm_password')}
      />
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  gras: { fontWeight: '700' },
  formulaire: { gap: ESPACE.l, marginBottom: 24 },
  champGroupe: { gap: 6 },
  libelle: { fontSize: TEXTE.normal, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  champ: { borderWidth: 1.5, borderRadius: RAYON.carte, paddingHorizontal: 14, height: 50, fontSize: TEXTE.corps },
  motDePasse: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: RAYON.carte, paddingHorizontal: 14, height: 50 },
  motDePasseSaisie: { flex: 1, fontSize: TEXTE.corps },
  oeil: { padding: 6 },
  profils: { gap: 14, marginBottom: 24 },
  profil: { flexDirection: 'row', alignItems: 'center', padding: 18, borderRadius: ESPACE.xl, borderWidth: 1, gap: 14 },
  profilChoisi: { borderWidth: 2 },
  profilIcone: { width: 54, height: 54, borderRadius: RAYON.carte, alignItems: 'center', justifyContent: 'center' },
  profilTitre: { fontSize: 16, fontWeight: '700', marginBottom: ESPACE.xs },
  profilTexte: { fontSize: TEXTE.normal, lineHeight: 18 },
  separateur: { flexDirection: 'row', alignItems: 'center', marginVertical: 18 },
  trait: { flex: 1, height: 1 },
  separateurTexte: { marginHorizontal: ESPACE.m, fontSize: TEXTE.petit, fontWeight: '700', letterSpacing: 0.8 },
  google: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 50, borderRadius: 25, borderWidth: 1.5, paddingHorizontal: ESPACE.l, marginBottom: ESPACE.s },
  googleIcone: { marginRight: ESPACE.s },
  googleTexte: { fontSize: 14, fontWeight: '700' },
  specialites: { marginTop: 6 },
  specialitesContenu: { gap: ESPACE.s },
  specialite: { paddingHorizontal: ESPACE.l, paddingVertical: ESPACE.s + 2, borderRadius: RAYON.carte, borderWidth: 1 },
  specialiteChoisie: { backgroundColor: teinte(ETAT.succes, 0.15) },
  specialiteTexte: { fontSize: 14, fontWeight: '600' },
});
