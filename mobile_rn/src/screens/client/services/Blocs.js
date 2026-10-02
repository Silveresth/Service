// Blocs de la liste des services : recherche et vue, catégories, compteur, carte en grille. l = useServices.
import React from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, Dimensions, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';
import { nomPrestataire, noteAffichee } from '../../../utils/reservation';
import { tr } from '../../../i18n';

const { width: LARGEUR_ECRAN } = Dimensions.get('window');

function BoutonVue({ actif, icone, libelle, onPress }) {
  const { theme } = useTheme();
  return (
    <TouchableOpacity
      style={[s.vue, actif && { backgroundColor: theme.primary }]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: actif }}
      accessibilityLabel={libelle}
    >
      <Ionicons name={icone} size={16} color={actif ? '#ffffff' : theme.textSub} />
    </TouchableOpacity>
  );
}

export function Recherche({ l, vue, onVue }) {
  const { theme } = useTheme();
  return (
    <View style={s.recherche}>
      <View style={[s.champ, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder }]}>
        <Ionicons name="search" size={18} color={theme.textSub} style={s.loupe} />
        <TextInput
          style={[s.saisie, { color: theme.textMain }]}
          placeholder={tr('Rechercher un service, artisan...')}
          placeholderTextColor={theme.textSub}
          value={l.recherche}
          onChangeText={l.setRecherche}
        />
        {!!l.recherche && (
          <TouchableOpacity onPress={() => l.setRecherche('')}>
            <Ionicons name="close-circle" size={18} color={theme.textSub} />
          </TouchableOpacity>
        )}
      </View>
      <View style={[s.vues, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <BoutonVue actif={vue === 'proximite'} icone="navigate" libelle={tr('Afficher les services à proximité')} onPress={() => onVue('proximite')} />
        <BoutonVue actif={vue === 'grid'} icone="grid" libelle={tr('Afficher sous forme de cartes')} onPress={() => onVue('grid')} />
      </View>
    </View>
  );
}

function Puce({ choisie, texte, onPress }) {
  const { theme } = useTheme();
  return (
    <TouchableOpacity
      style={[s.puce, choisie ? { backgroundColor: theme.primary, borderColor: theme.primary } : { backgroundColor: theme.card, borderColor: theme.border }]}
      onPress={onPress}
    >
      <Text style={[s.puceTexte, choisie ? s.puceTexteChoisie : { color: theme.textMain }]}>{texte}</Text>
    </TouchableOpacity>
  );
}

export function Categories({ l }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.categories} contentContainerStyle={s.categoriesContenu}>
      <Puce choisie={l.categorie === 'all'} texte={tr('Tous')} onPress={() => l.setCategorie('all')} />
      {l.categories.map((c) => (
        <Puce key={c.id} choisie={String(l.categorie) === String(c.id)} texte={tr(c.nom)} onPress={() => l.setCategorie(c.id)} />
      ))}
    </ScrollView>
  );
}

export function Compteur({ l, vue }) {
  const { theme } = useTheme();
  const n = l.filtres.length;
  let tri = tr('Activez la localisation pour trier par distance');
  if (l.position) tri = l.position.ville ? tr('Triés par distance · autour de vous à {0}', [l.position.ville]) : tr('Triés par distance depuis votre position');
  return (
    <>
      <View style={s.compteur}>
        <Text style={[s.compteurTexte, { color: theme.textMain }]}>
          {l.chargement ? tr('Chargement…') : tr('{0} prestation{1}', [n, n > 1 ? 's' : ''])}
        </Text>
        {(l.recherche || l.categorie !== 'all') && (
          <TouchableOpacity style={s.effacer} onPress={l.effacerFiltres}>
            <Ionicons name="close-circle" size={14} color={ETAT.danger} />
            <Text style={s.effacerTexte}>{tr('Effacer filtres')}</Text>
          </TouchableOpacity>
        )}
      </View>
      {vue === 'proximite' && !l.chargement && (
        <View style={s.tri}>
          <Ionicons name="location" size={13} color={theme.primary} />
          <Text style={[s.triTexte, { color: theme.textSub }]} numberOfLines={1}>{tri}</Text>
          {!l.position && (
            <TouchableOpacity onPress={l.localiser}>
              <Text style={[s.activer, { color: theme.primary }]}>{tr('Activer')}</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </>
  );
}

// Formules payantes : bordure et badge de couleur
const PLANS = {
  entreprise: { couleur: '#7c3aed', badge: 'ENTREPRISE' },
  pro: { couleur: ETAT.succes, badge: 'PRO' },
};

export function CarteGrille({ service: svc, onPress }) {
  const { theme } = useTheme();
  const plan = PLANS[svc.prestataire?.type_abonnement];
  const note = noteAffichee(svc.note_avg || svc.prestataire?.note_moyenne);
  const image = svc.image_url || svc.image;
  const prix = typeof svc.prix === 'number' ? tr('{0} F', [Number(svc.prix).toLocaleString('fr-FR')]) : svc.prix || tr('Devis');
  return (
    <TouchableOpacity style={[s.carte, { backgroundColor: theme.card, borderColor: plan?.couleur || theme.border }]} onPress={onPress} activeOpacity={0.8}>
      <View style={s.image}>
        {image ? (
          <Image source={{ uri: image }} style={s.plein} />
        ) : (
          <View style={[s.plein, s.centre, { backgroundColor: theme.surface }]}>
            <Ionicons name="construct-outline" size={24} color={theme.textSub} />
          </View>
        )}
        {plan && (
          <View style={[s.badge, { backgroundColor: plan.couleur }]}>
            <Text style={s.badgeTexte}>{plan.badge === 'PRO' ? tr('PRO') : tr('ENTREPRISE')}</Text>
          </View>
        )}
      </View>
      <Text style={[s.titre, { color: theme.textMain }]} numberOfLines={1}>{svc.nom || tr(svc.titre)}</Text>
      <Text style={[s.artisan, { color: theme.textMuted }]} numberOfLines={1}>{nomPrestataire(svc.prestataire)}</Text>
      <View style={[s.pied, { borderTopColor: theme.border }]}>
        <Text style={[s.prix, { color: theme.primary }]}>{prix}</Text>
        <View style={s.note}>
          <Ionicons name="star" size={11} color={ETAT.attention} />
          <Text style={s.noteTexte}>{note || tr('Nouveau')}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  centre: { alignItems: 'center', justifyContent: 'center' },
  plein: { width: '100%', height: '100%' },
  recherche: { flexDirection: 'row', gap: ESPACE.s + 2, alignItems: 'center', marginBottom: 14 },
  champ: { flex: 1, flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: 14, paddingHorizontal: ESPACE.m, height: 46 },
  loupe: { marginRight: ESPACE.s },
  saisie: { flex: 1, fontSize: 14 },
  vues: { flexDirection: 'row', borderRadius: RAYON.champ, borderWidth: 1, overflow: 'hidden' },
  vue: { paddingHorizontal: ESPACE.s + 2, paddingVertical: ESPACE.s + 2 },
  categories: { marginBottom: ESPACE.l },
  categoriesContenu: { gap: ESPACE.s },
  puce: { paddingHorizontal: 14, paddingVertical: ESPACE.s, borderRadius: 18, borderWidth: 1 },
  puceTexte: { fontSize: TEXTE.normal, fontWeight: '600' },
  puceTexteChoisie: { color: '#ffffff', fontWeight: '800' },
  compteur: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  compteurTexte: { fontSize: TEXTE.corps, fontWeight: '800' },
  effacer: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.xs, backgroundColor: teinte(ETAT.danger, 0.12), paddingHorizontal: ESPACE.s + 2, paddingVertical: ESPACE.xs, borderRadius: RAYON.champ },
  effacerTexte: { color: ETAT.danger, fontSize: TEXTE.petit, fontWeight: '700' },
  tri: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -6, marginBottom: ESPACE.m },
  triTexte: { fontSize: TEXTE.secondaire, flex: 1 },
  activer: { fontSize: TEXTE.secondaire, fontWeight: '800' },
  carte: { width: (LARGEUR_ECRAN - 44) / 2, borderRadius: 18, borderWidth: 1, padding: ESPACE.m },
  image: { height: 90, borderRadius: RAYON.champ, overflow: 'hidden', marginBottom: ESPACE.s },
  badge: { position: 'absolute', top: 6, right: 6, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  badgeTexte: { color: '#ffffff', fontSize: 9, fontWeight: '800' },
  titre: { fontSize: 14, fontWeight: '700', marginBottom: 2 },
  artisan: { fontSize: TEXTE.secondaire, marginBottom: ESPACE.s },
  pied: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, paddingTop: ESPACE.s },
  prix: { fontSize: TEXTE.normal, fontWeight: '800' },
  note: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  noteTexte: { color: ETAT.attention, fontSize: TEXTE.petit, fontWeight: '700' },
});
