/* Bouton « Lire la page » : lit à voix haute tout le texte de l'écran où il se trouve. */
import React, { useContext, useEffect, useRef, useState } from 'react';
import { TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NavigationRouteContext } from '@react-navigation/native';
import { useTheme } from '../context/ThemeContext';
import { tr, langueCourante } from '../i18n';
import { textesDeLaPage, MESSAGE_VIDE } from '../services/lecturePage';
import { lirePage, lireTexte, arreterLecture } from '../services/voix';

export default function BoutonLecturePage({ style }) {
  const { theme } = useTheme();
  const route = useContext(NavigationRouteContext);
  const bouton = useRef(null);
  const [enLecture, setEnLecture] = useState(false);

  // Lecture arrêtée en quittant la page
  useEffect(() => () => enLecture && arreterLecture(), [enLecture]);

  const lire = () => {
    if (enLecture) {
      arreterLecture();
      setEnLecture(false);
      return;
    }
    const blocs = route ? textesDeLaPage(bouton.current, route.key) : [];
    setEnLecture(true);
    if (!blocs.length) lireTexte(MESSAGE_VIDE(), langueCourante(), () => setEnLecture(false));
    else lirePage(blocs, langueCourante(), () => setEnLecture(false));
  };

  return (
    <TouchableOpacity
      ref={bouton}
      style={[
        s.bouton,
        { backgroundColor: enLecture ? theme.primary : theme.surface, borderColor: theme.border },
        style,
      ]}
      onPress={lire}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={enLecture ? tr('Arrêter la lecture') : tr('Lire la page à voix haute')}
    >
      <Ionicons name={enLecture ? 'stop' : 'volume-high-outline'} size={20} color={enLecture ? '#ffffff' : theme.textMain} />
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  bouton: { width: 38, height: 38, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
