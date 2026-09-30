/* Bouton « Écouter » : lit à voix haute les textes affichés, dans la langue choisie. */
import React, { useEffect, useState } from 'react';
import { Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLangue } from '../i18n';
import { lireCles, arreterLecture } from '../services/voix';

export default function BoutonEcouter({ cles, couleur = '#ffffff', fond = 'rgba(0,0,0,0.35)', compact = false }) {
  const { langue, t } = useLangue();
  // Texte en cours de lecture : si le texte ou la langue change, le bouton repasse de lui-même sur « Écouter »
  const cle = `${langue}|${cles.join('|')}`;
  const [lectureDe, setLectureDe] = useState(null);
  const enLecture = lectureDe === cle;

  // Arrêt quand le texte change (page suivante) ou que le bouton disparaît
  useEffect(() => () => arreterLecture(), [cle]);

  const basculer = () => {
    if (enLecture) {
      arreterLecture();
      setLectureDe(null);
      return;
    }
    setLectureDe(cle);
    lireCles(cles, langue, t, () => setLectureDe(null));
  };

  return (
    <TouchableOpacity
      onPress={basculer}
      style={[s.bouton, { backgroundColor: fond }, compact && s.compact]}
      accessibilityRole="button"
      accessibilityLabel={enLecture ? t('commun.arreter') : t('commun.ecouter')}
      hitSlop={8}
    >
      <Ionicons name={enLecture ? 'stop' : 'volume-high'} size={16} color={couleur} />
      {!compact && <Text style={[s.texte, { color: couleur }]}>{enLecture ? t('commun.arreter') : t('commun.ecouter')}</Text>}
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  bouton: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 18, alignSelf: 'flex-start' },
  compact: { paddingHorizontal: 8 },
  texte: { fontWeight: '800', fontSize: 13 },
});
