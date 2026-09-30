// Signalement d'un prestataire (motif + justification). Montée à l'ouverture : formulaire neuf.
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Fenetre from '../../../components/Fenetre';
import api from '../../../api/axios';
import { useTheme } from '../../../context/ThemeContext';
import { useNotification } from '../../../context/NotificationContext';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';
import { tr } from '../../../i18n';

// Valeurs envoyées telles quelles au serveur (affichées traduites)
const MOTIFS = ['Tarif abusif', 'Comportement inapproprié', 'Travail non conforme', 'Faux profil / arnaque', 'Autre'];

export default function FenetreSignalement({ prestataireId, onFermer }) {
  const { theme } = useTheme();
  const { showToast } = useNotification();
  const [motif, setMotif] = useState(MOTIFS[0]);
  const [justification, setJustification] = useState('');
  const [envoi, setEnvoi] = useState(false);

  const envoyer = async () => {
    if (!justification.trim()) {
      showToast(tr('Veuillez fournir une justification'), 'warning');
      return;
    }
    setEnvoi(true);
    try {
      await api.post('/signalements/', { prestataire: prestataireId, motif, justification: justification.trim() });
      showToast(tr('Signalement transmis à notre équipe.'), 'success');
      onFermer();
    } catch (err) {
      showToast(err.response?.data?.error || tr('Erreur lors du signalement.'), 'error');
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <Fenetre visible titre={tr('Signaler ce prestataire')} onFermer={onFermer} position="centre">
      <Text style={[s.intro, { color: theme.textMuted }]}>{tr('Aidez-nous à garantir des prestations irréprochables au Togo.')}</Text>
      <View style={s.motifs}>
        {MOTIFS.map((m) => {
          const choisi = motif === m;
          return (
            <TouchableOpacity
              key={m}
              onPress={() => setMotif(m)}
              style={[s.motif, choisi ? s.motifChoisi : { borderColor: theme.border, backgroundColor: theme.surface }]}
            >
              <Text style={[s.motifTexte, { color: choisi ? ETAT.danger : theme.textMain }]}>{tr(m)}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <TextInput
        style={[s.champ, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
        placeholder={tr('Expliquez la situation...')}
        placeholderTextColor={theme.textSub}
        multiline
        numberOfLines={4}
        value={justification}
        onChangeText={setJustification}
      />
      <TouchableOpacity style={s.envoyer} onPress={envoyer} disabled={envoi}>
        <LinearGradient colors={[ETAT.danger, '#b91c1c']} style={s.envoyerFond}>
          {envoi ? <ActivityIndicator color="#ffffff" /> : <Text style={s.envoyerTexte}>{tr('Envoyer le signalement')}</Text>}
        </LinearGradient>
      </TouchableOpacity>
    </Fenetre>
  );
}

const s = StyleSheet.create({
  intro: { fontSize: TEXTE.normal, marginBottom: ESPACE.m },
  motifs: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACE.s, marginBottom: ESPACE.m },
  motif: { paddingHorizontal: ESPACE.m, paddingVertical: 7, borderRadius: RAYON.moyen, borderWidth: 1.5 },
  motifChoisi: { borderColor: ETAT.danger, backgroundColor: teinte(ETAT.danger, 0.12) },
  motifTexte: { fontSize: TEXTE.secondaire, fontWeight: '700' },
  champ: { borderWidth: 1.5, borderRadius: RAYON.carte, padding: 14, fontSize: 14, textAlignVertical: 'top', height: 100, marginBottom: ESPACE.l },
  envoyer: { borderRadius: RAYON.carte, overflow: 'hidden' },
  envoyerFond: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, gap: ESPACE.s },
  envoyerTexte: { color: '#ffffff', fontWeight: '800' },
});
