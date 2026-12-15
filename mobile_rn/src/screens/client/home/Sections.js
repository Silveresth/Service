/* Sections de l'accueil, dans l'ordre de la page. Les « cible » sont les références
   du guide de découverte, posées sur la vue qu'il met en évidence. */
import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, Dimensions, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import NearbyCard from '../../../components/NearbyCard';
import BoutonEcouter from '../../../components/BoutonEcouter';
import { useTheme } from '../../../context/ThemeContext';
import { useLangue, tr } from '../../../i18n';
import { CategoryIcon } from '../../../utils/categories';
import { nomPrestataire, noteAffichee } from '../../../utils/reservation';
import { NUMERO_SMS, ouvrirSms } from '../../../utils/sms';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';
import { MODULES } from './constantes';

const { width: LARGEUR_ECRAN } = Dimensions.get('window');

export function BandeauHorsLigne() {
  const { t } = useLangue();
  return (
    <View style={s.horsLigneZone}>
      <View style={s.horsLigne}>
        <Ionicons name="cloud-offline-outline" size={14} color={ETAT.attention} />
        <Text style={s.horsLigneTexte}>{t('accueil.hors_ligne')}</Text>
        {NUMERO_SMS ? (
          <TouchableOpacity onPress={() => ouvrirSms('ARTISAN ')} style={s.sms}>
            <Ionicons name="chatbox-ellipses-outline" size={13} color="#ffffff" />
            <Text style={s.smsTexte}>{t('accueil.par_sms')}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

function VoirTout({ texte, onPress }) {
  const { theme } = useTheme();
  return (
    <TouchableOpacity onPress={onPress}>
      <Text style={[s.voirTout, { color: theme.primary }]}>{texte}</Text>
    </TouchableOpacity>
  );
}

/** 1. Artisans les plus proches (GPS), en tête de page. */
export function ArtisansProches({ cible, a, navigation, onGps, onReserver }) {
  const { theme } = useTheme();
  const { t } = useLangue();
  let sousTitre = t('accueil.proximite.activer');
  if (a.position) sousTitre = a.position.ville ? `${t('accueil.proximite.autour')} · ${a.position.ville}` : t('accueil.proximite.autour');
  return (
    <>
      <View style={s.entete} ref={cible} collapsable={false}>
        <View style={s.enteteGauche}>
          <View style={[s.pastilleIcone, { backgroundColor: theme.surface }]}>
            <Ionicons name="location" size={16} color={theme.primary} />
          </View>
          <View>
            <Text style={[s.titreSection, { color: theme.textMain }]}>{t('accueil.proximite')}</Text>
            <Text style={[s.sousTitre, { color: theme.textSub }]}>{sousTitre}</Text>
          </View>
        </View>
        <VoirTout texte={t('commun.voir_tout')} onPress={() => navigation.navigate('Services')} />
      </View>

      {a.chargement ? (
        <View style={s.chargement}>
          <ActivityIndicator size="small" color={theme.primary} />
        </View>
      ) : (
        <View style={s.proches}>
          {a.proches.map((artisan) => {
            const at = artisan.atelier;
            return (
              <NearbyCard
                key={artisan.id}
                title={tr(artisan.nom)}
                subtitle={tr(artisan.metier)}
                photo={artisan.photo}
                verifie={artisan.verifie}
                distanceKm={artisan.distanceKm}
                ville={artisan.ville}
                note={artisan.note}
                nbAvis={artisan.nbAvis}
                onPress={() => navigation.navigate('ServiceDetail', { id: artisan.serviceId })}
                onGps={
                  at?.latitude && at?.longitude
                    ? () => onGps({ latitude: at.latitude, longitude: at.longitude, nom: at.nom || artisan.nom, adresse: at.adresse, telephone: at.telephone })
                    : undefined
                }
                onBook={() => onReserver(artisan.service)}
              />
            );
          })}
        </View>
      )}
    </>
  );
}

/** 2. Aucun ne convient ? Le bouton principal, juste sous la liste. */
export function BoutonBesoin({ cible, onPress }) {
  const { theme } = useTheme();
  const { t } = useLangue();
  return (
    <>
      <TouchableOpacity
        ref={cible}
        collapsable={false}
        style={[s.besoin, { backgroundColor: theme.primary }]}
        onPress={onPress}
        activeOpacity={0.85}
        accessibilityRole="button"
      >
        <View style={s.besoinIcone}>
          <Ionicons name="construct" size={28} color="#ffffff" />
        </View>
        <View style={s.flex}>
          <Text style={s.besoinTitre}>{t('accueil.besoin')}</Text>
          <Text style={s.besoinSous}>{t('accueil.besoin.sous')}</Text>
        </View>
        <Ionicons name="arrow-forward-circle" size={30} color="#ffffff" />
      </TouchableOpacity>
      <View style={s.ecouter}>
        <BoutonEcouter cles={['accueil.besoin', 'accueil.besoin.sous', 'guide.modules.texte']} couleur={theme.primary} fond={theme.surface} />
      </View>
    </>
  );
}

/** 3. Les autres services de l'application. */
export function Modules({ cible, navigation }) {
  const { theme } = useTheme();
  const { t } = useLangue();
  return (
    <View style={s.modules} ref={cible} collapsable={false}>
      {MODULES.map((m) => (
        <TouchableOpacity
          key={m.route}
          style={[s.module, { backgroundColor: theme.card, borderColor: theme.border }]}
          onPress={() => navigation.navigate(m.route)}
          activeOpacity={0.75}
          accessibilityRole="button"
        >
          <View style={[s.moduleIcone, { backgroundColor: m.fond }]}>
            <Ionicons name={m.icone} size={20} color={m.couleur} />
          </View>
          <View style={s.flex}>
            <Text style={[s.moduleTitre, { color: theme.textMain }]} numberOfLines={1}>{m.texte ? tr(m.titre) : t(m.titre)}</Text>
            <Text style={[s.moduleSous, { color: theme.textSub }]} numberOfLines={2}>{m.texte ? tr(m.sous) : t(m.sous)}</Text>
          </View>
        </TouchableOpacity>
      ))}
    </View>
  );
}

/** 4. Catégories : pastilles compactes sur deux lignes, défilement horizontal. */
export function Categories({ cible, colonnes, navigation }) {
  const { theme } = useTheme();
  const { t } = useLangue();
  return (
    <>
      <View style={s.entete} ref={cible} collapsable={false}>
        <Text style={[s.titreSection, { color: theme.textMain }]}>{t('accueil.categories')}</Text>
        <VoirTout texte={t('commun.voir_tout')} onPress={() => navigation.navigate('Secteurs')} />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.categories} contentContainerStyle={s.categoriesContenu}>
        {colonnes.map((colonne, idx) => (
          <View key={idx} style={s.colonne}>
            {colonne.map((cat) => (
              <TouchableOpacity
                key={cat.id}
                style={[s.categorie, { backgroundColor: theme.card, borderColor: theme.border }]}
                onPress={() => navigation.navigate('Services', { categoryId: cat.id, categoryName: cat.nom })}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={tr(cat.nom)}
              >
                <CategoryIcon nom={cat.nom} size={16} color={theme.primary} />
                <Text style={[s.categorieNom, { color: theme.textMain }]} numberOfLines={1}>{tr(cat.nom)}</Text>
              </TouchableOpacity>
            ))}
          </View>
        ))}
      </ScrollView>
    </>
  );
}

function CarteService({ service, onOuvrir, onReserver }) {
  const { theme } = useTheme();
  const { t } = useLangue();
  const note = noteAffichee(service.note_avg || service.prestataire?.note_moyenne);
  const image = service.image_url || service.image;
  const prix = typeof service.prix === 'number' ? tr('{0} FCFA', [Number(service.prix).toLocaleString('fr-FR')]) : service.prix || tr('Sur devis');
  return (
    <TouchableOpacity style={[s.service, { backgroundColor: theme.card, borderColor: theme.border }]} onPress={onOuvrir} activeOpacity={0.8}>
      <View style={s.serviceImage}>
        {image ? (
          <Image source={{ uri: image }} style={s.plein} />
        ) : (
          <View style={[s.plein, s.centre, { backgroundColor: theme.surface }]}>
            <Ionicons name="construct-outline" size={28} color={theme.textSub} />
          </View>
        )}
      </View>
      <View style={s.serviceCorps}>
        <Text style={[s.serviceTitre, { color: theme.textMain }]} numberOfLines={1}>{service.nom || tr(service.titre)}</Text>
        <View style={s.prestataire}>
          <Ionicons name="person-circle-outline" size={14} color={theme.textSub} />
          <Text style={[s.prestataireNom, { color: theme.textMuted }]} numberOfLines={1}>{nomPrestataire(service.prestataire)}</Text>
          <View style={s.note}>
            <Ionicons name="star" size={11} color={ETAT.attention} />
            <Text style={s.noteTexte}>{note || tr('Nouveau')}</Text>
          </View>
        </View>
        <View style={s.servicePied}>
          <Text style={[s.prix, { color: theme.primary }]}>{prix}</Text>
          <TouchableOpacity style={[s.reserver, { backgroundColor: theme.primary }]} onPress={onReserver}>
            <Text style={s.reserverTexte}>{t('commun.reserver')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );
}

/** 5. Services recommandés (six premiers du catalogue). */
export function ServicesRecommandes({ services, navigation, onReserver }) {
  const { theme } = useTheme();
  const { t } = useLangue();
  return (
    <>
      <View style={[s.entete, s.espaceHaut]}>
        <Text style={[s.titreSection, { color: theme.textMain }]}>{t('accueil.recommandes')}</Text>
        <VoirTout texte={t('accueil.catalogue')} onPress={() => navigation.navigate('Services')} />
      </View>
      <View style={s.services}>
        {services.slice(0, 6).map((service) => (
          <CarteService
            key={service.id}
            service={service}
            onOuvrir={() => navigation.navigate('ServiceDetail', { id: service.id })}
            onReserver={() => onReserver(service)}
          />
        ))}
      </View>
    </>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  centre: { alignItems: 'center', justifyContent: 'center' },
  plein: { width: '100%', height: '100%' },
  espaceHaut: { marginTop: 14 },
  horsLigneZone: { paddingHorizontal: ESPACE.l, paddingTop: ESPACE.s },
  horsLigne: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: teinte(ETAT.attention, 0.12),
    paddingVertical: 6,
    paddingHorizontal: ESPACE.m,
    borderRadius: ESPACE.xl,
    gap: 6,
  },
  horsLigneTexte: { color: '#d97706', fontSize: TEXTE.secondaire, fontWeight: '700' },
  sms: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.xs, backgroundColor: '#d97706', borderRadius: RAYON.champ, paddingHorizontal: ESPACE.s, paddingVertical: 3, marginLeft: ESPACE.xs },
  smsTexte: { color: '#ffffff', fontSize: TEXTE.petit, fontWeight: '800' },
  entete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: ESPACE.m },
  enteteGauche: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.s },
  pastilleIcone: { width: 28, height: 28, borderRadius: RAYON.petit, alignItems: 'center', justifyContent: 'center' },
  titreSection: { fontSize: 16, fontWeight: '800' },
  sousTitre: { fontSize: TEXTE.petit, marginTop: 1 },
  voirTout: { fontSize: TEXTE.normal, fontWeight: '700' },
  chargement: { paddingVertical: 24, alignItems: 'center' },
  proches: { gap: ESPACE.s + 2, marginBottom: 14 },
  besoin: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: ESPACE.l,
    paddingHorizontal: 18,
    borderRadius: ESPACE.xl,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  besoinIcone: { width: 52, height: 52, borderRadius: RAYON.carte, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  besoinTitre: { color: '#ffffff', fontSize: 19, fontWeight: '900' },
  besoinSous: { color: 'rgba(255,255,255,0.88)', fontSize: TEXTE.secondaire, marginTop: 3 },
  ecouter: { alignItems: 'flex-end', marginTop: -6, marginBottom: 14 },
  modules: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACE.s + 2, marginBottom: 22 },
  module: { width: (LARGEUR_ECRAN - 42) / 2, flexDirection: 'row', alignItems: 'center', padding: ESPACE.m, borderRadius: 14, borderWidth: 1, gap: ESPACE.s + 2 },
  moduleIcone: { width: 36, height: 36, borderRadius: RAYON.moyen, alignItems: 'center', justifyContent: 'center' },
  moduleTitre: { fontSize: TEXTE.secondaire, fontWeight: '700', flex: 1 },
  moduleSous: { fontSize: TEXTE.mini },
  categories: { marginBottom: 18, marginHorizontal: -ESPACE.l },
  categoriesContenu: { paddingHorizontal: ESPACE.l, gap: ESPACE.s },
  colonne: { gap: ESPACE.s },
  categorie: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: ESPACE.s, paddingHorizontal: ESPACE.m, borderRadius: ESPACE.xl, borderWidth: 1, maxWidth: 190 },
  categorieNom: { fontSize: TEXTE.secondaire, fontWeight: '700' },
  services: { gap: ESPACE.m },
  service: { flexDirection: 'row', borderRadius: RAYON.carte, borderWidth: 1, overflow: 'hidden', padding: ESPACE.s + 2, gap: ESPACE.m },
  serviceImage: { width: 80, height: 80, borderRadius: RAYON.champ, overflow: 'hidden' },
  serviceCorps: { flex: 1, justifyContent: 'space-between' },
  serviceTitre: { fontSize: 14, fontWeight: '800' },
  prestataire: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  prestataireNom: { fontSize: TEXTE.secondaire, flex: 1 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  noteTexte: { fontSize: TEXTE.petit, fontWeight: '700', color: ETAT.attention },
  servicePied: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  prix: { fontSize: TEXTE.normal, fontWeight: '800' },
  reserver: { paddingHorizontal: ESPACE.m, paddingVertical: 6, borderRadius: RAYON.petit },
  reserverTexte: { color: '#ffffff', fontSize: TEXTE.petit, fontWeight: '800' },
});
