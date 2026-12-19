/* Signalement d'un contenu à l'administration : message, utilisateur, avis, boutique ou
   réponse de l'assistant. Montée à l'ouverture : formulaire neuf à chaque fois. */
import React, { useRef, useState } from 'react';
import { Text, TextInput, View, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Fenetre from './Fenetre';
import api from '../api/axios';
import { useTheme } from '../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../theme/mesures';
import { apiError } from '../utils/reservation';
import { tr } from '../i18n';

// Valeurs envoyées telles quelles au serveur (affichées traduites)
const MOTIFS = ['Propos injurieux ou haineux', 'Harcèlement ou menaces', 'Contenu sexuel ou choquant', 'Arnaque ou faux profil', 'Information fausse ou dangereuse', 'Autre'];

const TITRES = {
  message: 'Signaler ce message',
  utilisateur: 'Signaler cette personne',
  avis: 'Signaler cet avis',
  boutique: 'Signaler cette boutique',
  assistant: 'Signaler cette réponse',
};

/** cible : { type, reference } ou { type: 'assistant', extrait } */
export default function FenetreSignaler({ cible, onFermer }) {
  const { theme } = useTheme();
  const [motif, setMotif] = useState(null);
  const [details, setDetails] = useState('');
  const [envoi, setEnvoi] = useState(false);
  // Résultat affiché ici : un message flottant serait caché derrière la fenêtre de l'assistant
  const [envoye, setEnvoye] = useState(false);
  const [erreur, setErreur] = useState('');
  const verrou = useRef(false); // verrou immédiat contre le double appui

  const envoyer = async () => {
    if (!motif || verrou.current) return;
    verrou.current = true;
    setEnvoi(true);
    setErreur('');
    try {
      await api.post('/signalements-contenu/', { ...cible, motif, details: details.trim() });
      setEnvoye(true);
    } catch (err) {
      setErreur(apiError(err, tr('Erreur lors du signalement.')));
      setEnvoi(false);
      verrou.current = false;
    }
  };

  if (envoye) {
    return (
      <Fenetre visible titre={TITRES[cible.type]} onFermer={onFermer} position="centre">
        <View style={s.merci} accessibilityLiveRegion="polite">
          <Ionicons name="checkmark-circle" size={44} color={ETAT.succes} />
          <Text style={[s.merciTexte, { color: theme.textMain }]}>{tr('Signalement transmis à notre équipe.')}</Text>
        </View>
        <TouchableOpacity style={[s.envoyer, { backgroundColor: theme.primary }]} onPress={onFermer} accessibilityRole="button">
          <Text style={s.envoyerTexte}>{tr('Fermer')}</Text>
        </TouchableOpacity>
      </Fenetre>
    );
  }

  return (
    <Fenetre visible titre={TITRES[cible.type]} onFermer={onFermer} position="centre">
      <Text style={[s.intro, { color: theme.textMuted }]}>{tr('Notre équipe examine chaque signalement. La personne concernée ne saura pas que vous l’avez signalée.')}</Text>
      <View style={s.motifs}>
        {MOTIFS.map((m) => {
          const choisi = motif === m;
          return (
            <TouchableOpacity
              key={m}
              onPress={() => setMotif(m)}
              style={[s.motif, choisi ? s.motifChoisi : { borderColor: theme.border, backgroundColor: theme.surface }]}
              accessibilityRole="radio"
              accessibilityState={{ checked: choisi }}
            >
              <Text style={[s.motifTexte, { color: choisi ? ETAT.danger : theme.textMain }]}>{tr(m)}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <TextInput
        style={[s.champ, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
        placeholder={tr('Précisions (facultatif)')}
        placeholderTextColor={theme.textSub}
        multiline
        maxLength={1000}
        value={details}
        onChangeText={setDetails}
      />
      {!!erreur && <Text style={s.erreur}>{erreur}</Text>}
      <TouchableOpacity style={[s.envoyer, (!motif || envoi) && s.attenue]} onPress={envoyer} disabled={!motif || envoi} accessibilityRole="button">
        {envoi ? <ActivityIndicator color="#ffffff" /> : <Text style={s.envoyerTexte}>{tr('Envoyer le signalement')}</Text>}
      </TouchableOpacity>
    </Fenetre>
  );
}

const s = StyleSheet.create({
  intro: { fontSize: TEXTE.normal, marginBottom: ESPACE.m },
  motifs: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACE.s, marginBottom: ESPACE.m },
  motif: { paddingHorizontal: ESPACE.m, paddingVertical: ESPACE.s + 2, borderRadius: RAYON.moyen, borderWidth: 1.5 },
  motifChoisi: { borderColor: ETAT.danger, backgroundColor: teinte(ETAT.danger, 0.12) },
  motifTexte: { fontSize: TEXTE.secondaire, fontWeight: '700' },
  champ: { borderWidth: 1.5, borderRadius: RAYON.carte, padding: 14, fontSize: 14, textAlignVertical: 'top', height: 80, marginBottom: ESPACE.l },
  envoyer: { borderRadius: RAYON.carte, backgroundColor: ETAT.danger, alignItems: 'center', paddingVertical: 14 },
  attenue: { opacity: 0.5 },
  erreur: { color: ETAT.danger, fontSize: TEXTE.normal, fontWeight: '600', marginBottom: ESPACE.m },
  merci: { alignItems: 'center', gap: ESPACE.s, marginVertical: ESPACE.l },
  merciTexte: { fontSize: TEXTE.corps, fontWeight: '700', textAlign: 'center' },
  envoyerTexte: { color: '#ffffff', fontWeight: '800' },
});
