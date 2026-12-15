/* Sections de l'accueil, dans l'ordre de la page. Les « cible » sont les références
   du guide de découverte, posées sur la vue qu'il met en évidence. */
import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import NearbyCard from '../../../components/NearbyCard';
import { useTheme } from '../../../context/ThemeContext';
import { useLangue, tr } from '../../../i18n';
import { CategoryIcon } from '../../../utils/categories';
import { nomPrestataire, noteAffichee } from '../../../utils/reservation';
import { NUMERO_SMS, ouvrirSms } from '../../../utils/sms';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';
import { MODULES } from './constantes';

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

/** 1. « J'ai besoin d'un artisan » : parler (décrire son problème) ou choisir un métier. */
export function CarteBesoin({ cible, onParler, onMetiers }) {
  const { theme } = useTheme();
  const { t } = useLangue();
  return (
    <View ref={cible} collapsable={false} style={[s.carte, s.besoin, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <Text style={[s.besoinTitre, { color: theme.textMain }]}>{t('accueil.besoin')}</Text>
      <Text style={[s.besoinSous, { color: theme.textMuted }]}>{tr('Dites votre problème, nous trouvons l’artisan le plus proche.')}</Text>
      <View style={s.besoinBoutons}>
        <TouchableOpacity style={[s.besoinBouton, { backgroundColor: theme.primary, borderColor: theme.primary }]} onPress={onParler} activeOpacity={0.85} accessibilityRole="button">
          <View style={s.micro}>
            <Ionicons name="mic" size={18} color={theme.primary} />
          </View>
          <Text style={[s.besoinBoutonTexte, s.blanc]}>{tr('Parler')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[s.besoinBouton, { backgroundColor: theme.surface, borderColor: theme.border }]} onPress={onMetiers} activeOpacity={0.85} accessibilityRole="button">
          <Ionicons name="grid-outline" size={20} color={theme.textMain} />
          <Text style={[s.besoinBoutonTexte, { color: theme.textMain }]}>{tr('Métiers')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

/** 2. Les autres services de l'application : une icône ronde et un mot. */
export function Modules({ cible, navigation }) {
  const { theme } = useTheme();
  return (
    <View ref={cible} collapsable={false} style={[s.carte, s.modules, { backgroundColor: theme.card, borderColor: theme.border }]}>
      {MODULES.map((m) => (
        <TouchableOpacity key={m.route} style={s.module} onPress={() => navigation.navigate(m.route)} activeOpacity={0.75} accessibilityRole="button">
          <View style={[s.moduleIcone, { backgroundColor: teinte(theme.primary, 0.2) }]}>
            <Ionicons name={m.icone} size={22} color={theme.primary} />
          </View>
          <Text style={[s.moduleTitre, { color: theme.textMain }]} numberOfLines={1}>{tr(m.titre)}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

/** 3. Services les plus proches (GPS) : distance réelle jusqu'à l'atelier. */
export function ServicesProches({ cible, a, navigation, onGps, onReserver }) {
  const { theme } = useTheme();
  const { t } = useLangue();
  let sousTitre = t('accueil.proximite.activer');
  if (a.position) sousTitre = [tr('Le bon artisan, près de chez vous'), a.position.ville].filter(Boolean).join(' · ');
  return (
    <>
      <View style={[s.entete, s.espaceHaut]} ref={cible} collapsable={false}>
        <View style={s.enteteGauche}>
          <View style={[s.pastilleIcone, { backgroundColor: teinte(theme.primary, 0.15) }]}>
            <Ionicons name="location" size={17} color={theme.primary} />
          </View>
          <View style={s.flex}>
            <Text style={[s.titreSection, { color: theme.textMain }]} numberOfLines={1}>{tr('Services à proximité')}</Text>
            <Text style={[s.sousTitre, { color: theme.textSub }]} numberOfLines={2}>{sousTitre}</Text>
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
          {a.proches.map(({ service, atelier, distanceKm: dist }) => {
            const p = service.prestataire || {};
            return (
              <NearbyCard
                key={service.id}
                title={service.nom || service.titre}
                subtitle={tr(service.categorie?.nom || '')}
                photo={service.image_url || service.image || p.photo_url}
                verifie={p.statut_verification === 'verifie'}
                distanceKm={dist}
                ville={p.ville}
                note={noteAffichee(service.note_avg || p.note_moyenne)}
                nbAvis={service.nb_notes}
                onPress={() => navigation.navigate('ServiceDetail', { id: service.id })}
                onGps={
                  atelier?.latitude && atelier?.longitude
                    ? () => onGps({ latitude: atelier.latitude, longitude: atelier.longitude, nom: atelier.nom || nomPrestataire(p), adresse: atelier.adresse, telephone: atelier.telephone })
                    : undefined
                }
                onBook={() => onReserver(service)}
              />
            );
          })}
        </View>
      )}
    </>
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
  blanc: { color: '#ffffff' },
  espaceHaut: { marginTop: 8 },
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
  carte: { borderRadius: 18, borderWidth: 1, marginBottom: 16 },
  // « J'ai besoin d'un artisan »
  besoin: { padding: 17 },
  besoinTitre: { fontSize: 19, fontWeight: '800' },
  besoinSous: { fontSize: 14, marginTop: 6 },
  besoinBoutons: { flexDirection: 'row', gap: 10, marginTop: 17 },
  besoinBouton: { flex: 1, height: 60, borderRadius: 14, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  besoinBoutonTexte: { fontSize: 16, fontWeight: '800' },
  micro: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center' },
  // Devis · Boutique · Livreur · Ateliers
  modules: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 18, paddingHorizontal: 6 },
  module: { alignItems: 'center', flex: 1 },
  moduleIcone: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
  moduleTitre: { fontSize: 12, fontWeight: '700', marginTop: 8 },
  // En-têtes de section
  entete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: ESPACE.s, marginBottom: ESPACE.m },
  enteteGauche: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  pastilleIcone: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  titreSection: { fontSize: 16, fontWeight: '800' },
  sousTitre: { fontSize: TEXTE.petit, marginTop: 2 },
  voirTout: { fontSize: TEXTE.normal, fontWeight: '700' },
  chargement: { paddingVertical: 24, alignItems: 'center' },
  proches: { gap: 12, marginBottom: 24 },
  // Catégories
  categories: { marginBottom: 24, marginHorizontal: -ESPACE.l },
  categoriesContenu: { paddingHorizontal: ESPACE.l, gap: 9 },
  colonne: { gap: 9 },
  categorie: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 11, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1, maxWidth: 220 },
  categorieNom: { fontSize: TEXTE.secondaire, fontWeight: '700' },
  // Services recommandés
  services: { gap: 12 },
  service: { flexDirection: 'row', borderRadius: 16, borderWidth: 1, overflow: 'hidden', padding: 12, gap: 12 },
  serviceImage: { width: 82, height: 82, borderRadius: RAYON.champ, overflow: 'hidden' },
  serviceCorps: { flex: 1, justifyContent: 'space-between' },
  serviceTitre: { fontSize: 14, fontWeight: '800' },
  prestataire: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 },
  prestataireNom: { fontSize: TEXTE.secondaire, flex: 1 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  noteTexte: { fontSize: TEXTE.petit, fontWeight: '700', color: ETAT.attention },
  servicePied: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  prix: { fontSize: TEXTE.normal, fontWeight: '800' },
  reserver: { paddingHorizontal: 18, height: 40, justifyContent: 'center', borderRadius: 12 },
  reserverTexte: { color: '#ffffff', fontSize: TEXTE.normal, fontWeight: '800' },
});
