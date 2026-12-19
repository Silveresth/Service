// Fenêtres de réglage du compte : langue et informations légales (le thème se choisit dans l'en-tête).
import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, FlatList, Linking, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Fenetre from '../../../components/Fenetre';
import { useTheme } from '../../../context/ThemeContext';
import { useLangue, LANGUES, tr } from '../../../i18n';
import { ESPACE, ETAT, RAYON, TEXTE } from '../../../theme/mesures';
import commun from './styles';
import LICENCES from '../../../donnees/licences.json';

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
    textes: [
      'Service Market collecte et traite vos données personnelles (nom, email, téléphone, localisation) conformément au RGPD et à la loi togolaise sur la protection des données. Vos informations ne sont jamais revendues à des tiers. Elles sont utilisées uniquement pour le fonctionnement de la plateforme, la mise en relation client-prestataire, et l\'amélioration de nos services.',
      'Les questions posées à l’assistant sont transmises à un fournisseur d’intelligence artificielle (Groq ou Mistral) pour produire la réponse ; ne lui confiez pas de données sensibles. Vous pouvez supprimer votre compte à tout moment depuis votre profil.',
    ],
  },
  {
    icone: 'document-text',
    couleur: ETAT.ciel,
    titre: 'Conditions Générales d\'Utilisation',
    textes: [
      'En utilisant Service Market, vous acceptez les présentes CGU. La plateforme agit en tant qu\'intermédiaire entre clients et prestataires de services. Le paiement protégé (Flooz / T-Money / PayGate) garantit la protection des fonds jusqu\'à validation de la prestation. Tout litige peut être déclaré via l\'application et sera traité par notre équipe dans un délai de 72h.',
      'Contenus interdits : propos injurieux, haineux ou menaçants, contenus sexuels ou choquants, arnaques, faux profils, contenus illégaux ou portant atteinte à autrui. Vous pouvez signaler un message, un avis, une boutique, une personne ou une réponse de l’assistant, et bloquer une personne depuis la discussion. Notre équipe examine les signalements, retire les contenus interdits et peut fermer les comptes en cause.',
      'L’application est réservée aux personnes de 18 ans et plus. Les réponses de l’assistant sont produites par une intelligence artificielle et peuvent contenir des erreurs.',
    ],
  },
  {
    icone: 'business',
    couleur: ETAT.attention,
    titre: 'Mentions légales',
    textes: [
      'Service Market — Plateforme de services à domicile',
      'Siège social : Lomé, Togo',
      'Contact : soumdinasilvere@gmail.com',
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

// Crédits : photos du premier lancement (Wikimedia Commons, CC BY-SA 4.0), cartes, services tiers
const PHOTOS = require('../../../../assets/onboarding/credits.json');
const LICENCES_PHOTOS = { 'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/deed.fr' };
const CREDITS_SERVICES = [
  ['Cartes', 'OpenFreeMap © OpenMapTiles — données © contributeurs OpenStreetMap (licence ODbL)', 'https://www.openstreetmap.org/copyright'],
  ['Assistant', 'Groq (modèle Llama 3.3 de Meta, licence Llama 3.3 Community) ou Mistral AI', null],
  ['Paiements', 'PayGate Global (T-Money, Flooz)', null],
];

function LienCredit({ texte, url }) {
  const { theme } = useTheme();
  return (
    <Text style={[s.sectionTexte, url && { color: theme.primary }]} onPress={url ? () => Linking.openURL(url) : undefined}>
      {texte}
    </Text>
  );
}

function SectionCredits({ onLicences }) {
  const { theme } = useTheme();
  return (
    <View style={[s.section, { backgroundColor: theme.surface }]}>
      <View style={s.sectionEntete}>
        <Ionicons name="ribbon" size={18} color={ETAT.bleu} />
        <Text style={[s.sectionTitre, { color: theme.textMain }]}>{tr('Crédits et licences')}</Text>
      </View>
      <Text style={[s.sousTitre, { color: theme.textMain }]}>{tr('Photos du premier lancement (recadrées)')}</Text>
      {PHOTOS.map((p) => (
        <View key={p.fichier} style={s.credit}>
          <LienCredit texte={`« ${p.titre.replace(/^File:/, '').replace(/\.[a-z]+$/i, '')} » — ${p.auteur}`} url={p.source} />
          <LienCredit texte={`${p.licence} · Wikimedia Commons`} url={LICENCES_PHOTOS[p.licence]} />
        </View>
      ))}
      <Text style={[s.sousTitre, { color: theme.textMain }]}>{tr('Services utilisés')}</Text>
      {CREDITS_SERVICES.map(([titre, texte, url]) => (
        <View key={titre} style={s.credit}>
          <Text style={[s.sectionTexte, { color: theme.textMuted }]}>
            <Text style={s.gras}>{tr(titre)} : </Text>
            {tr(texte)}
          </Text>
          {url && <LienCredit texte={url.replace('https://', '')} url={url} />}
        </View>
      ))}
      <TouchableOpacity onPress={onLicences} style={s.lienLicences} accessibilityRole="button">
        <Ionicons name="code-slash" size={16} color={theme.primary} />
        <Text style={[s.sectionTexte, s.gras, { color: theme.primary }]}>
          {tr('Licences open source ({0} bibliothèques)', [LICENCES.length])}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

/** Bibliothèques open source livrées dans l'application (scripts/licences.js). */
function FenetreLicences({ onFermer }) {
  const { theme } = useTheme();
  return (
    <Fenetre visible titre={tr('Licences open source')} onFermer={onFermer} position="centre">
      <Text style={[s.note, { color: theme.textSub }]}>
        {tr('Service Market utilise ces logiciels libres. Leurs textes de licence complets sont disponibles sur la page de chaque projet (npmjs.com).')}
      </Text>
      <FlatList
        style={s.defilementLegal}
        data={LICENCES}
        keyExtractor={(p) => `${p.nom}@${p.version}`}
        initialNumToRender={40}
        renderItem={({ item }) => (
          <Text style={[s.ligneLicence, { color: theme.textMuted, borderBottomColor: theme.border }]} onPress={() => Linking.openURL(`https://www.npmjs.com/package/${item.nom}`)}>
            <Text style={[s.gras, { color: theme.textMain }]}>{item.nom}</Text> {item.version} — {item.licence}
          </Text>
        )}
      />
    </Fenetre>
  );
}

export function FenetreMentionsLegales({ visible, onFermer }) {
  const { theme } = useTheme();
  const [licences, setLicences] = useState(false);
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
          <SectionCredits onLicences={() => setLicences(true)} />
        </View>
      </ScrollView>
      {licences && <FenetreLicences onFermer={() => setLicences(false)} />}
    </Fenetre>
  );
}

const s = StyleSheet.create({
  options: { gap: ESPACE.s, marginTop: ESPACE.s + 2 },
  optionActive: { borderWidth: 2 },
  note: { fontSize: TEXTE.petit, marginTop: ESPACE.s + 2, lineHeight: 16 },
  defilementLegal: { maxHeight: 420 },
  sections: { gap: 14, paddingVertical: 6 },
  section: { borderRadius: RAYON.carte, padding: 14 },
  sectionEntete: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.s, marginBottom: ESPACE.s },
  sectionTitre: { fontWeight: '800', fontSize: 14 },
  sectionTexte: { fontSize: TEXTE.secondaire, lineHeight: 18 },
  sousTitre: { fontWeight: '700', fontSize: TEXTE.secondaire, marginTop: ESPACE.s, marginBottom: ESPACE.xs },
  credit: { marginBottom: ESPACE.s },
  gras: { fontWeight: '700' },
  lienLicences: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.s, marginTop: ESPACE.s },
  ligneLicence: { fontSize: TEXTE.petit, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth },
});
