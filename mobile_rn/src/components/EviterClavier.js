/* Garde les champs de saisie visibles au-dessus du clavier, sur Android comme sur iOS.
   Android affiche l'application bord à bord (SDK 54+) : la fenêtre ne se redimensionne plus
   d'elle-même quand le clavier s'ouvre, d'où ce décalage par marge.
   Utilisé une fois à la racine de l'application, et dans chaque fenêtre (Modal), qui est
   une fenêtre Android à part. */
import React from 'react';
import { KeyboardAvoidingView, StyleSheet } from 'react-native';

export default function EviterClavier({ children, style }) {
  return (
    <KeyboardAvoidingView behavior="padding" style={[s.flex, style]}>
      {children}
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
});
