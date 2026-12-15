// Mode « Recherche guidée » : critères puis liste des artisans. g = useRechercheGuidee.
import React from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import RangeSlider from '../../../components/RangeSlider';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';
import { formatDistance } from '../../../utils/geo';
import commun from './styles';
import { tr } from '../../../i18n';

const DISTANCES = [5, 10, 25, 50];

function Criteres({ g, categories, dicter }) {
  const { theme } = useTheme();
  const carte = [commun.carte, { backgroundColor: theme.card, borderColor: theme.border }];
  return (
    <>
      <View style={carte}>
        <Text style={[commun.titreCarte, { color: theme.textMain }]}>{tr('Décrivez votre besoin en quelques mots')}</Text>
        <TextInput
          style={[s.texteLibre, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
          placeholder={tr('Ex: Réparation chauffe-eau électrique à Agoè, besoin aujourd\'hui...')}
          placeholderTextColor={theme.textSub}
          multiline
          numberOfLines={3}
          value={g.texte}
          onChangeText={g.setTexte}
          autoFocus={dicter}
        />
      </View>

      <View style={[carte, commun.carteSuivante]}>
        <Text style={[commun.titreCarte, { color: theme.textMain }]}>{tr('Ou sélectionnez une catégorie')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.defilement} contentContainerStyle={s.puces}>
          {categories.map((c) => {
            const choisie = String(g.categorie) === String(c.id);
            return (
              <TouchableOpacity
                key={c.id}
                style={[s.puce, choisie ? { backgroundColor: theme.primary, borderColor: theme.primary } : { backgroundColor: theme.surface, borderColor: theme.border }]}
                onPress={() => g.setCategorie(choisie ? '' : c.id)}
              >
                <Text style={[s.puceTexte, choisie ? s.puceTexteChoisie : { color: theme.textMain }]}>{tr(c.nom)}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <View style={[carte, commun.carteSuivante]}>
        <Text style={[commun.titreCarte, { color: theme.textMain }]}>{tr('Rayon maximal de recherche')}</Text>
        <RangeSlider value={g.distanceMax} onChange={g.setDistanceMax} min={1} max={100} unit="km" />
        <View style={s.distances}>
          {DISTANCES.map((d) => {
            const choisie = g.distanceMax === d;
            return (
              <TouchableOpacity
                key={d}
                style={[s.distance, { backgroundColor: theme.surface, borderColor: choisie ? theme.primary : theme.border }]}
                onPress={() => g.setDistanceMax(d)}
              >
                <Text style={[s.distanceTexte, { color: choisie ? theme.primary : theme.textSub }]}>
                  {d} {tr('km')}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Priorité à la note (paramètre mieux_note du serveur) */}
      <TouchableOpacity style={[carte, commun.carteSuivante, s.case]} onPress={() => g.setMieuxNote((v) => !v)} activeOpacity={0.8}>
        <Ionicons name={g.mieuxNote ? 'checkbox' : 'square-outline'} size={20} color={g.mieuxNote ? theme.primary : theme.textSub} />
        <View style={commun.flex}>
          <Text style={[commun.titreCarte, { color: theme.textMain }]}>{tr('Privilégier les mieux notés')}</Text>
          <Text style={[commun.sousTexte, { color: theme.textSub }]}>{tr('La note compte davantage que la distance dans le classement.')}</Text>
        </View>
      </TouchableOpacity>

      <TouchableOpacity style={[commun.boutonPlein, s.chercher, { backgroundColor: theme.primary }]} onPress={g.chercher} disabled={g.chargement} activeOpacity={0.85}>
        {g.chargement ? (
          <ActivityIndicator color="#ffffff" />
        ) : (
          <View style={s.chercherContenu}>
            <Ionicons name="sparkles" size={18} color="#ffffff" />
            <Text style={[commun.boutonPleinTexte, s.chercherTexte]}>{tr('Trouver les artisans correspondants')}</Text>
          </View>
        )}
      </TouchableOpacity>
    </>
  );
}

/** Ce que le serveur a compris de la description libre. */
const resumeFiltres = (f) =>
  [
    f.categories?.length ? f.categories.join(', ') : null,
    f.budget_max ? `${tr('budget')} ≤ ${Number(f.budget_max).toLocaleString('fr-FR')} F` : null,
    f.distance_max ? `≤ ${f.distance_max} km` : null,
    f.mieux_note ? tr('mieux notés') : null,
    f.disponibilite ? tr('disponibles maintenant') : null,
  ]
    .filter(Boolean)
    .join(' · ') || tr('recherche générale');

function CarteArtisan({ item, onReserver }) {
  const { theme } = useTheme();
  // Format serveur (top_matches) : service_id, nom, prestataire (nom), similarity, distance, note_moyenne
  const score = Math.min(100, Math.max(0, Math.round((item.similarity || 0) * 100)));
  const artisan = typeof item.prestataire === 'string' ? item.prestataire : tr('Artisan Expert');
  const prix = typeof item.prix === 'number' ? tr('{0} FCFA', [item.prix.toLocaleString('fr-FR')]) : item.prix || tr('Sur devis');
  return (
    <View style={[s.artisan, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={s.artisanHaut}>
        <View style={commun.flex}>
          <Text style={[s.artisanService, { color: theme.textMain }]} numberOfLines={1}>
            {item.nom || item.titre || item.specialite || tr('Service sur-mesure')}
          </Text>
          <Text style={[s.artisanDetail, { color: theme.textMuted }]}>
            {artisan}
            {item.distance != null ? ` • ${formatDistance(Number(item.distance))}` : ''}
            {item.note_moyenne > 0 ? ` • ★ ${Number(item.note_moyenne).toFixed(1)}` : ''}
          </Text>
        </View>
        <View style={[s.score, { backgroundColor: theme.surface }]}>
          <Text style={[s.scoreTexte, { color: theme.primary }]}>{score}%</Text>
        </View>
      </View>
      <View style={[s.artisanBas, { borderTopColor: theme.border }]}>
        <Text style={[s.prix, { color: theme.primary }]}>{prix}</Text>
        <TouchableOpacity style={[s.reserver, { backgroundColor: theme.primary }]} onPress={onReserver}>
          <Text style={[commun.boutonPleinTexte, s.reserverTexte]}>{tr('Réserver')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function Resultats({ g, navigation }) {
  const { theme } = useTheme();
  const liste = g.resultats;
  const pluriel = liste.length > 1 ? tr('s') : '';
  return (
    <View style={s.resultats}>
      <Text style={[commun.resultatTitre, { color: theme.textMain }]}>
        {liste.length} {tr('Artisan')}{pluriel} {tr('trouvé')}{pluriel}
      </Text>
      {!!g.filtresCompris && (
        <Text style={[commun.sousTexte, s.compris, { color: theme.textSub }]}>
          {tr('Compris :')} {resumeFiltres(g.filtresCompris)}
        </Text>
      )}
      {g.horsRayon && liste.length > 0 && (
        <View style={[commun.carte, s.horsRayon]}>
          <Text style={s.horsRayonTexte}>{tr('Aucun artisan dans le rayon choisi : voici les plus proches disponibles.')}</Text>
        </View>
      )}
      {liste.length === 0 ? (
        <View style={[commun.carte, s.vide, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Ionicons name="search-outline" size={40} color={theme.textSub} />
          <Text style={[commun.titreCarte, s.videTitre, { color: theme.textMain }]}>{tr('Aucun artisan correspondant')}</Text>
          <Text style={[s.videTexte, { color: theme.textMuted }]}>{g.message || tr('Élargissez le rayon ou choisissez une autre catégorie.')}</Text>
        </View>
      ) : (
        <View style={s.liste}>
          {liste.map((item, idx) => (
            <CarteArtisan
              key={item.service_id || idx}
              item={item}
              onReserver={() => navigation.navigate('BookingWizard', { serviceId: item.service_id })}
            />
          ))}
        </View>
      )}
    </View>
  );
}

export default function RechercheGuidee({ g, categories, navigation, dicter }) {
  return (
    <View style={commun.espaceHaut}>
      <Criteres g={g} categories={categories} dicter={dicter} />
      {g.resultats && <Resultats g={g} navigation={navigation} />}
    </View>
  );
}

const s = StyleSheet.create({
  texteLibre: { borderWidth: 1.5, borderRadius: RAYON.champ, padding: ESPACE.m, fontSize: TEXTE.normal, marginTop: ESPACE.s + 2, textAlignVertical: 'top', height: 76 },
  defilement: { marginTop: ESPACE.s + 2 },
  puces: { gap: ESPACE.s },
  puce: { paddingHorizontal: 14, paddingVertical: ESPACE.s, borderRadius: RAYON.champ, borderWidth: 1 },
  puceTexte: { fontSize: TEXTE.secondaire, fontWeight: '600' },
  puceTexteChoisie: { color: '#ffffff', fontWeight: '800' },
  distances: { flexDirection: 'row', gap: ESPACE.s, marginTop: ESPACE.s + 2 },
  distance: { flex: 1, paddingVertical: 9, borderRadius: RAYON.moyen, borderWidth: 1, alignItems: 'center' },
  distanceTexte: { fontSize: TEXTE.secondaire, fontWeight: '600' },
  case: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.s + 2 },
  chercher: { marginTop: ESPACE.xl, paddingVertical: 14 },
  chercherContenu: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.s },
  chercherTexte: { fontSize: TEXTE.corps },
  resultats: { marginTop: 24 },
  compris: { marginTop: ESPACE.xs },
  horsRayon: { backgroundColor: teinte(ETAT.attention, 0.1), borderColor: teinte(ETAT.attention, 0.3), marginTop: ESPACE.s + 2 },
  horsRayonTexte: { color: ETAT.attention, fontSize: TEXTE.secondaire, fontWeight: '700' },
  vide: { alignItems: 'center', padding: 24, marginTop: ESPACE.s + 2 },
  videTitre: { marginTop: ESPACE.s + 2 },
  videTexte: { fontSize: TEXTE.normal, marginTop: ESPACE.xs, textAlign: 'center' },
  liste: { gap: ESPACE.m, marginTop: ESPACE.m },
  artisan: { borderRadius: RAYON.carte, borderWidth: 1, padding: 14 },
  artisanHaut: { flexDirection: 'row', alignItems: 'flex-start', gap: ESPACE.m },
  artisanService: { fontSize: 14, fontWeight: '700' },
  artisanDetail: { fontSize: TEXTE.normal, marginTop: 2 },
  score: { paddingHorizontal: ESPACE.s, paddingVertical: ESPACE.xs, borderRadius: RAYON.petit },
  scoreTexte: { fontSize: TEXTE.petit, fontWeight: '800' },
  artisanBas: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, marginTop: ESPACE.s + 2, paddingTop: ESPACE.s },
  prix: { fontSize: TEXTE.normal, fontWeight: '800' },
  reserver: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: RAYON.petit },
  reserverTexte: { fontSize: TEXTE.secondaire },
});
