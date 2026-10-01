import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

import { tr } from '../i18n';
// Émojis et pictogrammes retirés des réponses de l'assistant (rendu sobre)
const PICTOS = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2300}-\u{23FF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu;

/** Gras (**texte**) et liens [texte](cible) à l'intérieur d'une ligne. */
function Ligne({ texte, style, lienStyle, onLien }) {
  const morceaux = [];
  const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let dernier = 0;
  let m;
  while ((m = re.exec(texte))) {
    if (m.index > dernier) morceaux.push(texte.slice(dernier, m.index));
    if (m[1]) {
      morceaux.push(
        <Text key={morceaux.length} style={styles.gras}>
          {m[1]}
        </Text>
      );
    } else {
      const cible = m[3];
      morceaux.push(
        <Text key={morceaux.length} style={lienStyle} onPress={() => onLien?.(cible)} suppressHighlighting>
          {m[2]}
        </Text>
      );
    }
    dernier = re.lastIndex;
  }
  if (dernier < texte.length) morceaux.push(texte.slice(dernier));
  return <Text style={style}>{morceaux}</Text>;
}

/**
 * Rendu propre d'un texte au format Markdown simple : paragraphes, titres,
 * listes à puces / numérotées, gras et liens internes.
 */
export default function RichText({ texte, style, lienStyle, onLien, couleurPuce }) {
  const lignes = String(texte || '')
    .replace(PICTOS, '')
    .replace(/[ \t]+\n/g, '\n')
    .split('\n');

  const blocs = [];
  lignes.forEach((brute, i) => {
    const ligne = brute.trim();
    if (!ligne) {
      if (blocs.length && blocs[blocs.length - 1].type !== 'espace') blocs.push({ type: 'espace', key: i });
      return;
    }
    const titre = ligne.match(/^#{1,4}\s+(.*)$/);
    const puce = ligne.match(/^[-*•]\s+(.*)$/);
    const numero = ligne.match(/^(\d+)[.)]\s+(.*)$/);
    if (titre) blocs.push({ type: 'titre', texte: titre[1], key: i });
    else if (puce) blocs.push({ type: 'puce', texte: puce[1], key: i });
    else if (numero) blocs.push({ type: 'numero', n: numero[1], texte: numero[2], key: i });
    else blocs.push({ type: 'para', texte: ligne, key: i });
  });

  return (
    <View>
      {blocs.map((b) => {
        if (b.type === 'espace') return <View key={b.key} style={styles.espace} />;
        if (b.type === 'titre') {
          return <Ligne key={b.key} texte={tr(b.texte)} style={[style, styles.gras]} lienStyle={lienStyle} onLien={onLien} />;
        }
        if (b.type === 'puce' || b.type === 'numero') {
          return (
            <View key={b.key} style={styles.item}>
              <Text style={[style, styles.marque, { color: couleurPuce }]}>{b.type === 'puce' ? '•' : `${b.n}.`}</Text>
              <View style={styles.flex}>
                <Ligne texte={tr(b.texte)} style={style} lienStyle={lienStyle} onLien={onLien} />
              </View>
            </View>
          );
        }
        return <Ligne key={b.key} texte={tr(b.texte)} style={style} lienStyle={lienStyle} onLien={onLien} />;
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  gras: { fontWeight: '800' },
  espace: { height: 6 },
  flex: { flex: 1 },
  item: { flexDirection: 'row', gap: 6, marginTop: 2 },
  marque: { fontWeight: '800', minWidth: 14 },
});
