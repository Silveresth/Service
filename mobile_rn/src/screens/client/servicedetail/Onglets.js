// Image du service, barre d'onglets et contenu des trois onglets (description, prestataire, avis).
import React from 'react';
import { View, Text, TouchableOpacity, Dimensions, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';
import { nomPrestataire } from '../../../utils/reservation';
import { tr } from '../../../i18n';

const { width: LARGEUR_ECRAN } = Dimensions.get('window');

export function ImageService({ service }) {
  const { theme } = useTheme();
  const image = service.image_url || service.image;
  const prix = typeof service.prix === 'number' ? tr('{0} FCFA', [Number(service.prix).toLocaleString('fr-FR')]) : service.prix || tr('Sur devis');
  return (
    <View style={s.image}>
      {image ? (
        <Image source={{ uri: image }} style={s.plein} contentFit="cover" />
      ) : (
        <View style={[s.plein, s.centre, { backgroundColor: theme.surface }]}>
          <Ionicons name="construct" size={54} color={theme.textSub} />
        </View>
      )}
      <LinearGradient colors={['transparent', 'rgba(0,0,0,0.85)']} style={s.voile}>
        <View>
          <Text style={s.categorie}>{service.categorie?.nom || tr('Prestation')}</Text>
          <Text style={s.titre}>{service.nom || tr(service.titre)}</Text>
        </View>
        <View style={s.prix}>
          <Text style={s.prixTexte}>{prix}</Text>
        </View>
      </LinearGradient>
    </View>
  );
}

export function BarreOnglets({ actif, onChoisir, nbAvis }) {
  const { theme } = useTheme();
  const onglets = [
    { id: 'description', libelle: tr('Description') },
    { id: 'prestataire', libelle: tr('Prestataire') },
    { id: 'avis', libelle: `${tr('Avis (')}${nbAvis})` },
  ];
  return (
    <View style={[s.onglets, { borderBottomColor: theme.border }]}>
      {onglets.map((o) => {
        const choisi = actif === o.id;
        return (
          <TouchableOpacity key={o.id} style={[s.onglet, choisi && [s.ongletActif, { borderBottomColor: theme.primary }]]} onPress={() => onChoisir(o.id)}>
            <Text style={[s.ongletTexte, { color: choisi ? theme.primary : theme.textMuted }]}>{o.libelle}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function Carte({ children, style }) {
  const { theme } = useTheme();
  return <View style={[s.carte, style, { backgroundColor: theme.card, borderColor: theme.border }]}>{children}</View>;
}

const GARANTIES = ['Intervention garantie et sécurisée', 'Paiement après validation du devis', 'Matériel professionnel adapté'];

export function OngletDescription({ service }) {
  const { theme } = useTheme();
  return (
    <Carte>
      <Text style={[s.titreCarte, { color: theme.textMain }]}>{tr('À propos de cette prestation')}</Text>
      <Text style={[s.corps, s.espace8, { color: theme.textMuted }]}>
        {service.description || tr('Aucune description détaillée n\'est disponible pour ce service.')}
      </Text>
      <View style={s.garanties}>
        {GARANTIES.map((g) => (
          <View key={g} style={s.garantie}>
            <Ionicons name="checkmark-circle" size={18} color={ETAT.succes} />
            <Text style={[s.garantieTexte, { color: theme.textMain }]}>{tr(g)}</Text>
          </View>
        ))}
      </View>
    </Carte>
  );
}

export function OngletPrestataire({ service, note, atelier, onGps }) {
  const { theme } = useTheme();
  const p = service.prestataire || {};
  const infos = [
    p.specialite,
    p.annees_experience ? tr('{0} an(s) d\'expérience', [p.annees_experience]) : null,
    p.ville,
    p.reservations_count ? tr('{0} réservation(s)', [p.reservations_count]) : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Carte>
      <View style={s.prestataire}>
        <View style={s.avatar}>
          <Ionicons name="person" size={28} color="#ffffff" />
        </View>
        <View style={s.flex}>
          <Text style={[s.titreCarte, { color: theme.textMain }]}>{nomPrestataire(p)}</Text>
          {p.statut_verification === 'verifie' ? (
            <View style={s.verifie}>
              <Ionicons name="shield-checkmark" size={16} color={ETAT.succes} />
              <Text style={s.verifieTexte}>{tr('Identité vérifiée')}</Text>
            </View>
          ) : (
            <Text style={[s.petit, s.espace2, { color: theme.textSub }]}>{p.specialite || tr('Artisan')}</Text>
          )}
        </View>
        <View style={s.note}>
          <Ionicons name="star" size={14} color={ETAT.attention} />
          <Text style={s.noteTexte}>{note || tr('Nouveau')}</Text>
        </View>
      </View>

      <Text style={[s.corps, s.espace14, { color: theme.textMuted }]}>{infos || tr('Informations non renseignées par le prestataire.')}</Text>

      {atelier && (
        <View style={[s.atelier, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Ionicons name="storefront" size={22} color={theme.primary} />
          <View style={s.flex}>
            <Text style={[s.atelierNom, { color: theme.textMain }]}>{tr(atelier.nom)}</Text>
            <Text style={[s.petit, { color: theme.textMuted }]}>{atelier.adresse}</Text>
          </View>
          {!!atelier.latitude && !!atelier.longitude && (
            <TouchableOpacity
              onPress={() => onGps({ latitude: atelier.latitude, longitude: atelier.longitude, nom: atelier.nom, adresse: atelier.adresse, telephone: atelier.telephone })}
            >
              <Ionicons name="navigate-circle" size={30} color={ETAT.succes} />
            </TouchableOpacity>
          )}
        </View>
      )}
    </Carte>
  );
}

const ETOILES = [1, 2, 3, 4, 5];

/** onSignaler(avis) : absent si l'on ne peut pas signaler. */
export function OngletAvis({ avis, note, onSignaler }) {
  const { theme } = useTheme();
  return (
    <>
      <Carte style={s.resume}>
        <Text style={[s.noteGeante, { color: theme.textMain }]}>{note || '—'}</Text>
        <View style={s.etoiles}>
          {ETOILES.map((e) => (
            <Ionicons key={e} name={note && e <= Math.round(note) ? 'star' : 'star-outline'} size={18} color={ETAT.attention} />
          ))}
        </View>
        <Text style={[s.petitNormal, { color: theme.textMuted }]}>
          {tr('Basé sur')} {avis.length} {tr('avis vérifiés')}
        </Text>
      </Carte>

      {avis.length === 0 ? (
        <View style={s.vide}>
          <Text style={[s.corpsCourt, { color: theme.textMuted }]}>{tr('Aucun avis pour l\'instant.')}</Text>
        </View>
      ) : (
        <View style={s.listeAvis}>
          {avis.map((a, idx) => (
            <View key={idx} style={[s.avis, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <View style={s.avisEntete}>
                <Text style={[s.avisAuteur, { color: theme.textMain }]}>{a.client_nom || a.client || tr('Client')}</Text>
                <View style={s.petitesEtoiles}>
                  {[...Array(Number(a.note) || 0)].map((_, i) => (
                    <Ionicons key={i} name="star" size={12} color={ETAT.attention} />
                  ))}
                </View>
              </View>
              <Text style={[s.avisTexte, { color: theme.textMuted }]}>{a.commentaire}</Text>
              {onSignaler && !!a.id && (
                <TouchableOpacity style={s.avisSignaler} onPress={() => onSignaler(a)} hitSlop={8} accessibilityRole="button" accessibilityLabel={tr('Signaler cet avis')}>
                  <Ionicons name="flag-outline" size={13} color={theme.textSub} />
                  <Text style={[s.petitNormal, { color: theme.textSub }]}>{tr('Signaler')}</Text>
                </TouchableOpacity>
              )}
            </View>
          ))}
        </View>
      )}
    </>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  centre: { alignItems: 'center', justifyContent: 'center' },
  avisSignaler: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-end', gap: 4, marginTop: 6 },
  plein: { width: '100%', height: '100%' },
  espace2: { marginTop: 2 },
  espace8: { marginTop: ESPACE.s },
  espace14: { marginTop: 14 },
  petit: { fontSize: TEXTE.secondaire },
  petitNormal: { fontSize: TEXTE.normal },
  image: { height: 230, overflow: 'hidden' },
  voile: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: ESPACE.l,
    paddingTop: 40,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  categorie: { color: '#34d399', fontSize: TEXTE.secondaire, fontWeight: '800', textTransform: 'uppercase' },
  titre: { color: '#ffffff', fontSize: 18, fontWeight: '800', marginTop: 2, maxWidth: LARGEUR_ECRAN * 0.6 },
  prix: { backgroundColor: ETAT.succes, paddingHorizontal: ESPACE.m, paddingVertical: 6, borderRadius: RAYON.champ },
  prixTexte: { color: '#ffffff', fontSize: 14, fontWeight: '800' },
  onglets: { flexDirection: 'row', borderBottomWidth: 1, paddingHorizontal: ESPACE.l },
  onglet: { flex: 1, paddingVertical: 14, alignItems: 'center' },
  ongletActif: { borderBottomWidth: 2 },
  ongletTexte: { fontSize: 14, fontWeight: '700' },
  carte: { borderRadius: ESPACE.xl, borderWidth: 1, padding: 18 },
  titreCarte: { fontSize: 16, fontWeight: '800' },
  corps: { fontSize: 14, lineHeight: 22 },
  corpsCourt: { fontSize: 14 },
  garanties: { marginTop: ESPACE.l, gap: ESPACE.s + 2 },
  garantie: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.s + 2 },
  garantieTexte: { fontSize: TEXTE.normal, fontWeight: '600' },
  prestataire: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.m },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: ETAT.bleu, alignItems: 'center', justifyContent: 'center' },
  verifie: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.xs, marginTop: 2 },
  verifieTexte: { color: ETAT.succes, fontSize: TEXTE.secondaire, fontWeight: '700' },
  note: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.xs, paddingHorizontal: ESPACE.s, paddingVertical: ESPACE.xs, borderRadius: RAYON.moyen, backgroundColor: teinte(ETAT.attention, 0.15) },
  noteTexte: { color: ETAT.attention, fontWeight: '800', fontSize: TEXTE.normal },
  atelier: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: RAYON.carte, borderWidth: 1, gap: ESPACE.m, marginTop: ESPACE.l },
  atelierNom: { fontSize: 14, fontWeight: '700' },
  resume: { alignItems: 'center', padding: ESPACE.xl },
  noteGeante: { fontSize: 40, fontWeight: '900' },
  etoiles: { flexDirection: 'row', gap: ESPACE.xs, marginVertical: 6 },
  vide: { alignItems: 'center', paddingVertical: 24 },
  listeAvis: { gap: ESPACE.s + 2, marginTop: ESPACE.m },
  avis: { borderRadius: RAYON.carte, borderWidth: 1, padding: 14 },
  avisEntete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  avisAuteur: { fontSize: TEXTE.normal, fontWeight: '700' },
  petitesEtoiles: { flexDirection: 'row', gap: 2 },
  avisTexte: { fontSize: TEXTE.normal, lineHeight: 18 },
});
