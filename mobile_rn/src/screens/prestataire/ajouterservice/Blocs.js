// Blocs du formulaire de prestation : couverture, champ, catégories, galerie, visibilité. f = useFormulaireService.
import React from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE } from '../../../theme/mesures';
import { tr } from '../../../i18n';

export function Couverture({ f }) {
  const { theme } = useTheme();
  return (
    <TouchableOpacity style={[s.couverture, { backgroundColor: theme.card, borderColor: theme.border }]} onPress={f.choisirCouverture} activeOpacity={0.8}>
      {f.couverture ? (
        <Image source={{ uri: f.couverture }} style={s.plein} />
      ) : (
        <View style={s.couvertureVide}>
          <Ionicons name="camera-outline" size={36} color={theme.textSub} />
          <Text style={[s.couvertureTexte, { color: theme.textMuted }]}>{tr('Ajouter une photo de couverture')}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

export function Libelle({ children }) {
  const { theme } = useTheme();
  return <Text style={[s.libelle, { color: theme.textMuted }]}>{children}</Text>;
}

export function Champ({ libelle, zone, ...props }) {
  const { theme } = useTheme();
  return (
    <View>
      <Libelle>{libelle}</Libelle>
      <TextInput
        style={[zone ? s.zone : s.champ, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
        placeholderTextColor={theme.textSub}
        multiline={zone}
        {...props}
      />
    </View>
  );
}

export function Categories({ f }) {
  const { theme } = useTheme();
  return (
    <View>
      <Libelle>{tr('Catégorie')}</Libelle>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.defilement} contentContainerStyle={s.rangee}>
        {f.categories.map((c) => {
          const choisie = String(f.categorie) === String(c.id);
          return (
            <TouchableOpacity
              key={c.id}
              style={[s.pastille, choisie ? { backgroundColor: theme.primary, borderColor: theme.primary } : { backgroundColor: theme.surface, borderColor: theme.border }]}
              onPress={() => f.setCategorie(c.id)}
            >
              <Text style={[s.pastilleTexte, choisie ? s.pastilleTexteChoisie : { color: theme.textMain }]}>{tr(c.nom)}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

function Vignette({ uri, nouvelle, onRetirer }) {
  return (
    <View>
      <Image source={{ uri }} style={[s.vignette, nouvelle && s.vignetteNouvelle]} />
      <TouchableOpacity style={s.retirer} onPress={onRetirer}>
        <Ionicons name="close" size={12} color="#ffffff" />
      </TouchableOpacity>
    </View>
  );
}

export function Galerie({ f }) {
  const { theme } = useTheme();
  return (
    <View style={s.espaceHaut}>
      <Libelle>{tr('Galerie de photos')}</Libelle>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.rangee}>
        {f.galerie.map((img) => (
          <Vignette key={`e-${img.id}`} uri={img.image_url || img.image} onRetirer={() => f.retirerPhotoEnLigne(img)} />
        ))}
        {f.nouvellesPhotos.map((p, idx) => (
          <Vignette key={`n-${idx}`} uri={p.uri} nouvelle onRetirer={() => f.retirerNouvellePhoto(idx)} />
        ))}
        <TouchableOpacity style={[s.vignette, s.ajouter, { borderColor: theme.border, backgroundColor: theme.card }]} onPress={f.ajouterPhotos}>
          <Ionicons name="add" size={24} color={theme.textSub} />
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

export function Visibilite({ f }) {
  const { theme } = useTheme();
  const couleur = f.visible ? ETAT.succes : ETAT.attention;
  return (
    <TouchableOpacity style={[s.visibilite, { backgroundColor: theme.card, borderColor: theme.border }]} onPress={() => f.setVisible((v) => !v)} activeOpacity={0.8}>
      <Ionicons name={f.visible ? 'eye' : 'eye-off'} size={20} color={couleur} />
      <View style={s.flex}>
        <Text style={[s.visibiliteTitre, { color: theme.textMain }]}>{f.visible ? tr('Visible par les clients') : tr('Masqué (brouillon)')}</Text>
        <Text style={[s.petit, { color: theme.textMuted }]}>{tr('Touchez pour changer la visibilité')}</Text>
      </View>
      <Ionicons name={f.visible ? 'toggle' : 'toggle-outline'} size={30} color={f.visible ? ETAT.succes : theme.textSub} />
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  plein: { width: '100%', height: '100%' },
  petit: { fontSize: TEXTE.secondaire },
  espaceHaut: { marginTop: ESPACE.l },
  couverture: { height: 160, borderRadius: ESPACE.xl, borderWidth: 1.5, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  couvertureVide: { alignItems: 'center', gap: ESPACE.s },
  couvertureTexte: { fontSize: TEXTE.normal, fontWeight: '600' },
  libelle: { fontSize: TEXTE.secondaire, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 },
  champ: { borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 14, height: 50, fontSize: TEXTE.corps },
  zone: { borderWidth: 1.5, borderRadius: 14, padding: 14, fontSize: 14, textAlignVertical: 'top', height: 100 },
  defilement: { marginTop: 6 },
  rangee: { gap: ESPACE.s },
  pastille: { paddingHorizontal: 14, paddingVertical: ESPACE.s, borderRadius: 14, borderWidth: 1 },
  pastilleTexte: { fontSize: TEXTE.normal, fontWeight: '600' },
  pastilleTexteChoisie: { color: '#ffffff', fontWeight: '800' },
  vignette: { width: 72, height: 72, borderRadius: RAYON.champ },
  vignetteNouvelle: { borderWidth: 2, borderColor: ETAT.succes },
  ajouter: { borderWidth: 1.5, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  retirer: { position: 'absolute', top: 3, right: 3, width: 20, height: 20, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  visibilite: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.m, padding: 14, borderRadius: RAYON.carte, borderWidth: 1, marginTop: ESPACE.l },
  visibiliteTitre: { fontWeight: '700', fontSize: 14 },
});
