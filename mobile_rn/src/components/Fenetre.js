/* Fenêtre réutilisable : en bas de l'écran (feuille) ou au centre, avec titre et
   bouton de fermeture. Remplace les dizaines de Modal redessinées à la main. */
import React from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { ESPACE, RAYON, TEXTE, teinte } from '../theme/mesures';
import { tr } from '../i18n';
import EviterClavier from './EviterClavier';

/** couleur : accent facultatif (titre et bordure), par ex. rouge pour un litige. */
export default function Fenetre({ visible, titre, sousTitre, couleur, onFermer, position = 'bas', children }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const enBas = position === 'bas';
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onFermer}>
      <EviterClavier>
      <View style={[s.voile, enBas ? s.voileBas : s.voileCentre]}>
        <View
          style={[
            enBas ? s.feuille : s.carte,
            { backgroundColor: theme.card, borderColor: couleur ? teinte(couleur, 0.3) : theme.border },
            enBas && { paddingBottom: insets.bottom + ESPACE.l },
          ]}
        >
          <View style={s.entete}>
            <View style={s.titres}>
              <Text style={[s.titre, { color: couleur || theme.textMain }]}>{tr(titre)}</Text>
              {!!sousTitre && <Text style={[s.sousTitre, { color: theme.textSub }]}>{sousTitre}</Text>}
            </View>
            <TouchableOpacity onPress={onFermer} hitSlop={10} accessibilityRole="button" accessibilityLabel={tr('Fermer')}>
              <Ionicons name="close" size={22} color={theme.textSub} />
            </TouchableOpacity>
          </View>
          {children}
        </View>
      </View>
      </EviterClavier>
    </Modal>
  );
}

const s = StyleSheet.create({
  voile: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)' },
  voileBas: { justifyContent: 'flex-end' },
  voileCentre: { justifyContent: 'center', padding: ESPACE.xl },
  feuille: { borderTopLeftRadius: RAYON.fenetre, borderTopRightRadius: RAYON.fenetre, borderWidth: 1, padding: ESPACE.xl, maxHeight: '88%' },
  carte: { borderRadius: 22, borderWidth: 1, padding: ESPACE.xl },
  entete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: ESPACE.s + 2 },
  titres: { flex: 1 },
  titre: { fontSize: TEXTE.titre, fontWeight: '800' },
  sousTitre: { fontSize: TEXTE.secondaire },
});
