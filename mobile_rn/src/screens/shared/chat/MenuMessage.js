/* Menus de la conversation : message (appui long : répondre, copier, signaler, supprimer)
   et correspondant (bouton « ⋮ » : signaler, bloquer). */
import React from 'react';
import { View, Text, TouchableOpacity, Modal, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { ETAT, RAYON, TEXTE } from '../../../theme/mesures';
import { tr } from '../../../i18n';

function Option({ icone, texte, couleur, onPress }) {
  return (
    <TouchableOpacity style={s.option} onPress={onPress} accessibilityRole="button">
      <Ionicons name={icone} size={20} color={couleur} />
      <Text style={[s.optionTexte, { color: couleur }]}>{texte}</Text>
    </TouchableOpacity>
  );
}

function Menu({ visible, onFermer, children }) {
  const { theme } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onFermer}>
      <Pressable style={s.voile} onPress={onFermer}>
        <View style={[s.carte, { backgroundColor: theme.card, borderColor: theme.border }]}>{children}</View>
      </Pressable>
    </Modal>
  );
}

/** menu : { message, supprimable, signalable } (calculé à l'ouverture) ou null. */
export default function MenuMessage({ menu, onFermer, onRepondre, onCopier, onSignaler, onSupprimer }) {
  const { theme } = useTheme();
  const m = menu?.message;
  const agir = (action) => () => {
    onFermer();
    action(m);
  };
  return (
    <Menu visible={!!menu} onFermer={onFermer}>
      {!m?.supprime && <Option icone="arrow-undo-outline" texte={tr('Répondre')} couleur={theme.textMain} onPress={agir(onRepondre)} />}
      {!!m?.contenu && !m?.supprime && (
        <Option icone="copy-outline" texte={tr('Copier')} couleur={theme.textMain} onPress={agir(onCopier)} />
      )}
      {menu?.signalable && <Option icone="flag-outline" texte={tr('Signaler ce message')} couleur={ETAT.danger} onPress={agir(onSignaler)} />}
      {menu?.supprimable && (
        <Option icone="trash-outline" texte={tr('Supprimer pour tout le monde')} couleur={ETAT.danger} onPress={agir(onSupprimer)} />
      )}
    </Menu>
  );
}

/** blocage : résultat de useBlocage. */
export function MenuCorrespondant({ visible, onFermer, blocage, onSignaler }) {
  const { theme } = useTheme();
  const agir = (action) => () => {
    onFermer();
    action();
  };
  return (
    <Menu visible={visible} onFermer={onFermer}>
      <Option icone="flag-outline" texte={tr('Signaler cette personne')} couleur={theme.textMain} onPress={agir(onSignaler)} />
      {blocage.bloque ? (
        <Option icone="lock-open-outline" texte={tr('Débloquer')} couleur={theme.textMain} onPress={agir(blocage.debloquer)} />
      ) : (
        <Option icone="ban-outline" texte={tr('Bloquer')} couleur={ETAT.danger} onPress={agir(blocage.bloquer)} />
      )}
    </Menu>
  );
}

const s = StyleSheet.create({
  voile: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 40 },
  carte: { borderRadius: RAYON.carte, borderWidth: 1, paddingVertical: 6 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingHorizontal: 18 },
  optionTexte: { fontSize: TEXTE.corps, fontWeight: '600' },
});
