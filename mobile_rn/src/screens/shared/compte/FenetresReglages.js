// Fenêtres de réglage du compte : thème, langue et informations légales.
import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Fenetre from '../../../components/Fenetre';
import { useTheme } from '../../../context/ThemeContext';
import { useLangue, LANGUES, tr } from '../../../i18n';
import { ESPACE, ETAT, RAYON, TEXTE } from '../../../theme/mesures';
import commun from './styles';

export function FenetreThemes({ visible, onFermer }) {
  const { theme, themeId, setTheme, themes } = useTheme();
  return (
    <Fenetre visible={visible} titre={tr('Choisir un thème')} onFermer={onFermer} position="centre">
      <View style={s.options}>
        {Object.values(themes).map((th) => {
          const actif = themeId === th.id;
          return (
            <TouchableOpacity
              key={th.id}
              style={[commun.option, { backgroundColor: theme.surface, borderColor: actif ? theme.primary : theme.border }, actif && s.optionActive]}
              onPress={() => {
                setTheme(th.id);
                onFermer();
              }}
            >
              <View style={[s.pastille, { backgroundColor: th.bg, borderColor: th.border }]}>
                <View style={[s.pastillePoint, { backgroundColor: th.primary }]} />
              </View>
              <Text style={[commun.optionLibelle, { color: theme.textMain }]}>{tr(th.label)}</Text>
              {actif && <Ionicons name="checkmark-circle" size={20} color={theme.primary} />}
            </TouchableOpacity>
          );
        })}
      </View>
    </Fenetre>
  );
}

export function FenetreLangues({ visible, onFermer }) {
  const { theme } = useTheme();
  const { t, langue, setLangue } = useLangue();
  return (
    <Fenetre visible={visible} titre={t('langue.choisir')} onFermer={onFermer} position="centre">
      <View style={s.options}>
        {LANGUES.map((l) => {
          const actif = l.code === langue;
          return (
            <TouchableOpacity
              key={l.code}
              style={[commun.option, { backgroundColor: theme.surface, borderColor: actif ? theme.primary : theme.border }, actif && s.optionActive]}
              onPress={() => {
                setLangue(l.code);
                onFermer();
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: actif }}
            >
              <Text style={[commun.optionLibelle, { color: theme.textMain }]}>{tr(l.nom)}</Text>
              {actif && <Ionicons name="checkmark-circle" size={20} color={theme.primary} />}
            </TouchableOpacity>
          );
        })}
      </View>
      {LANGUES.some((l) => l.automatique) && (
        <Text style={[s.note, { color: theme.textSub }]}>
          {tr('Éwé, kabiyè :')} {t('langue.traduction_auto')}
        </Text>
      )}
    </Fenetre>
  );
}

const SECTIONS_LEGALES = [
  {
    icone: 'shield-checkmark',
    couleur: ETAT.succes,
    titre: 'Politique de confidentialité',
    textes: ['Service Market collecte et traite vos données personnelles (nom, email, téléphone, localisation) conformément au RGPD et à la loi togolaise sur la protection des données. Vos informations ne sont jamais revendues à des tiers. Elles sont utilisées uniquement pour le fonctionnement de la plateforme, la mise en relation client-prestataire, et l\'amélioration de nos services.'],
  },
  {
    icone: 'document-text',
    couleur: ETAT.ciel,
    titre: 'Conditions Générales d\'Utilisation',
    textes: ['En utilisant Service Market, vous acceptez les présentes CGU. La plateforme agit en tant qu\'intermédiaire entre clients et prestataires de services. Le paiement protégé (Flooz / T-Money / PayGate) garantit la protection des fonds jusqu\'à validation de la prestation. Tout litige peut être déclaré via l\'application et sera traité par notre équipe dans un délai de 72h.'],
  },
  {
    icone: 'business',
    couleur: ETAT.attention,
    titre: 'Mentions légales',
    textes: [
      'Service Market — Plateforme de services à domicile',
      'Siège social : Lomé, Togo',
      'Contact : contact@servicemarket.tg',
      'Hébergement : OVH / Render — France',
      'Directeur de la publication : Service Market SARL',
    ],
  },
  {
    icone: 'lock-closed',
    couleur: ETAT.violet,
    titre: 'Sécurité & Paiements',
    textes: ['Toutes les transactions passent par un paiement protégé. Les fonds sont retenus jusqu\'à la confirmation de la prestation par le client. Les prestataires peuvent retirer leurs gains via T-Money ou Flooz. La plateforme utilise le chiffrement TLS pour toutes les communications.'],
  },
];

export function FenetreMentionsLegales({ visible, onFermer }) {
  const { theme } = useTheme();
  return (
    <Fenetre visible={visible} titre={tr('Informations Légales')} onFermer={onFermer} position="centre">
      <ScrollView style={s.defilementLegal}>
        <View style={s.sections}>
          {SECTIONS_LEGALES.map((sec) => (
            <View key={sec.titre} style={[s.section, { backgroundColor: theme.surface }]}>
              <View style={s.sectionEntete}>
                <Ionicons name={sec.icone} size={18} color={sec.couleur} />
                <Text style={[s.sectionTitre, { color: theme.textMain }]}>{tr(sec.titre)}</Text>
              </View>
              <Text style={[s.sectionTexte, { color: theme.textMuted }]}>{sec.textes.map((txt) => tr(txt)).join('\n')}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </Fenetre>
  );
}

const s = StyleSheet.create({
  options: { gap: ESPACE.s, marginTop: ESPACE.s + 2 },
  optionActive: { borderWidth: 2 },
  pastille: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  pastillePoint: { width: 12, height: 12, borderRadius: 6 },
  note: { fontSize: TEXTE.petit, marginTop: ESPACE.s + 2, lineHeight: 16 },
  defilementLegal: { maxHeight: 420 },
  sections: { gap: 14, paddingVertical: 6 },
  section: { borderRadius: RAYON.carte, padding: 14 },
  sectionEntete: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.s, marginBottom: ESPACE.s },
  sectionTitre: { fontWeight: '800', fontSize: 14 },
  sectionTexte: { fontSize: TEXTE.secondaire, lineHeight: 18 },
});
