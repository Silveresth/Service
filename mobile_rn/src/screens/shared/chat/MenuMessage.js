// Menu d'un message (appui long) : répondre, copier, supprimer pour tout le monde.
import React from 'react';
import { View, Text, TouchableOpacity, Modal, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { ETAT, RAYON, TEXTE } from '../../../theme/mesures';
import { tr } from '../../../i18n';

function Option({ icone, texte, couleur, onPress }) {
  return (
    <TouchableOpacity style={s.option} onPress={onPress}>
      <Ionicons name={icone} size={20} color={couleur} />
      <Text style={[s.optionTexte, { color: couleur }]}>{texte}</Text>
    </TouchableOpacity>
  );
}

/** menu : { message, supprimable } (calculé à l'ouverture) ou null. */
export default function MenuMessage({ menu, onFermer, onRepondre, onCopier, onSupprimer }) {
  const { theme } = useTheme();
  const m = menu?.message;
  const agir = (action) => () => {
    onFermer();
    action(m);
  };
  return (
    <Modal visible={!!menu} transparent animationType="fade" onRequestClose={onFermer}>
      <Pressable style={s.voile} onPress={onFermer}>
        <View style={[s.carte, { backgroundColor: theme.card, borderColor: theme.border }]}>
          {!m?.supprime && <Option icone="arrow-undo-outline" texte={tr('Répondre')} couleur={theme.textMain} onPress={agir(onRepondre)} />}
          {!!m?.contenu && !m?.supprime && (
            <Option icone="copy-outline" texte={tr('Copier')} couleur={theme.textMain} onPress={agir(onCopier)} />
          )}
          {menu?.supprimable && (
            <Option icone="trash-outline" texte={tr('Supprimer pour tout le monde')} couleur={ETAT.danger} onPress={agir(onSupprimer)} />
          )}
        </View>
      </Pressable>
    </Modal>
  );
}

const s = StyleSheet.create({
  voile: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 40 },
  carte: { borderRadius: RAYON.carte, borderWidth: 1, paddingVertical: 6 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingHorizontal: 18 },
  optionTexte: { fontSize: TEXTE.corps, fontWeight: '600' },
});
