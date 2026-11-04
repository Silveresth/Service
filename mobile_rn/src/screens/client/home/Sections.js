/* Sections de l'accueil « facile pour tous », dans l'ordre de la page : salutation,
   grandes tuiles des métiers, bouton « Trouver vite », artisans proches, autres services.
   Une action par bloc, de grandes images et un mot court ; les « cible » sont les
   références du guide de découverte. */
import React from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import NearbyCard from '../../../components/NearbyCard';
import { Tuile } from '../../../components/ui';
import { useTheme } from '../../../context/ThemeContext';
import { useLangue, tr } from '../../../i18n';
import { CategoryIcon } from '../../../utils/categories';
import { NUMERO_SMS, ouvrirSms } from '../../../utils/sms';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';
import { MODULES } from './constantes';

// Nombre de métiers affichés en tuiles (le reste est dans « Tous les métiers »)
const NB_METIERS = 5;

export function BandeauHorsLigne() {
  const { t } = useLangue();
  return (
    <View style={s.horsLigneZone}>
      <View style={s.horsLigne}>
        <Ionicons name="cloud-offline" size={24} color="#b45309" />
        <Text style={s.horsLigneTexte}>{t('accueil.hors_ligne')}</Text>
        {NUMERO_SMS ? (
          <TouchableOpacity onPress={() => ouvrirSms('ARTISAN ')} style={s.sms} accessibilityRole="button">
            <Ionicons name="chatbox-ellipses" size={20} color="#ffffff" />
            <Text style={s.smsTexte}>{t('accueil.par_sms')}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

function TitreSection({ icone, texte, sous }) {
  const { theme } = useTheme();
  return (
    <View style={s.titreBloc}>
      {icone ? <Ionicons name={icone} size={26} color={theme.primary} /> : null}
      <View style={s.flex}>
        <Text style={[s.titreSection, { color: theme.textMain }]}>{texte}</Text>
        {sous ? <Text style={[s.sousTitre, { color: theme.textMuted }]}>{sous}</Text> : null}
      </View>
    </View>
  );
}

/** 1. Bonjour + la question de la page (lue par le bouton « Écouter » de l'en-tête). */
export function Salutation({ prenom }) {
  const { theme } = useTheme();
  const { t } = useLangue();
  return (
    <View style={s.salutation}>
      <View style={s.flex}>
        <Text style={[s.bonjour, { color: theme.textMuted }]}>
          {prenom ? tr('Bonjour {0}', [prenom]) : tr('Bonjour')} 👋
        </Text>
        <Text style={[s.question, { color: theme.textMain }]}>{t('accueil.question')}</Text>
        <Text style={[s.questionAide, { color: theme.textMuted }]}>{t('accueil.question.aide')}</Text>
      </View>
    </View>
  );
}

/** 2. Les métiers : grandes tuiles (icône + un mot), puis « Tous les métiers ». */
export function Metiers({ cible, metiers, chargement, navigation }) {
  const { theme } = useTheme();
  const { t } = useLangue();
  const affiches = metiers.slice(0, NB_METIERS);
  const tuiles = [
    ...affiches.map((cat) => (
      <Tuile
        key={cat.id}
        titre={tr(cat.nom)}
        rendreIcone={({ size, color }) => <CategoryIcon nom={cat.nom} size={size} color={color} />}
        onPress={() => navigation.navigate('Services', { categoryId: cat.id, categoryName: cat.nom })}
      />
    )),
    <Tuile key="tous" titre={t('accueil.tous_metiers')} icone="apps" couleur={ETAT.bleu} onPress={() => navigation.navigate('Secteurs')} />,
  ];
  // Tuiles rangées deux par deux
  const lignes = [];
  for (let i = 0; i < tuiles.length; i += 2) lignes.push(tuiles.slice(i, i + 2));

  return (
    <View ref={cible} collapsable={false} style={s.bloc}>
      {chargement && !metiers.length ? (
        <ActivityIndicator size="large" color={theme.primary} style={s.chargement} />
      ) : (
        lignes.map((ligne, i) => (
          <View key={i} style={s.ligneTuiles}>
            {ligne}
            {ligne.length === 1 && <View style={s.flex} />}
          </View>
        ))
      )}
    </View>
  );
}

/** 3. « Je ne sais pas quel métier » : on prévient tout de suite les artisans proches. */
export function BoutonBesoin({ cible, onPress }) {
  const { theme } = useTheme();
  const { t } = useLangue();
  return (
    <TouchableOpacity
      ref={cible}
      collapsable={false}
      style={[s.besoin, { backgroundColor: theme.primary }]}
      onPress={onPress}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={`${t('accueil.besoin')}. ${t('accueil.besoin.sous')}`}
    >
      <View style={s.besoinIcone}>
        <Ionicons name="flash" size={34} color="#ffffff" />
      </View>
      <View style={s.flex}>
        <Text style={s.besoinTitre}>{t('accueil.besoin')}</Text>
        <Text style={s.besoinSous}>{t('accueil.besoin.sous')}</Text>
      </View>
      <Ionicons name="arrow-forward-circle" size={40} color="#ffffff" />
    </TouchableOpacity>
  );
}

/** 4. Les artisans les plus proches (GPS). */
export function ArtisansProches({ cible, a, navigation, onGps, onReserver }) {
  const { theme } = useTheme();
  const { t } = useLangue();
  if (!a.chargement && !a.proches.length) return null;
  let sousTitre = t('accueil.proximite.activer');
  if (a.position) sousTitre = a.position.ville ? `${t('accueil.proximite.autour')} · ${a.position.ville}` : t('accueil.proximite.autour');
  return (
    <View ref={cible} collapsable={false} style={s.bloc}>
      <TitreSection icone="location" texte={t('accueil.proximite')} sous={sousTitre} />
      {a.chargement ? (
        <ActivityIndicator size="large" color={theme.primary} style={s.chargement} />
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
          <TouchableOpacity
            style={[s.voirTout, { borderColor: theme.border, backgroundColor: theme.card }]}
            onPress={() => navigation.navigate('Services')}
            accessibilityRole="button"
          >
            <Text style={[s.voirToutTexte, { color: theme.primary }]}>{t('accueil.voir_artisans')}</Text>
            <Ionicons name="arrow-forward" size={22} color={theme.primary} />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

/** 5. Les autres services de l'application, en grandes tuiles. */
export function Modules({ cible, navigation }) {
  const { t } = useLangue();
  const lignes = [];
  for (let i = 0; i < MODULES.length; i += 2) lignes.push(MODULES.slice(i, i + 2));
  return (
    <View ref={cible} collapsable={false} style={s.bloc}>
      <TitreSection icone="grid" texte={t('accueil.autres_services')} />
      {lignes.map((ligne, i) => (
        <View key={i} style={s.ligneTuiles}>
          {ligne.map((m) => (
            <Tuile key={m.route} titre={m.texte ? tr(m.titre) : t(m.titre)} icone={m.icone} couleur={m.couleur} onPress={() => navigation.navigate(m.route)} />
          ))}
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  bloc: { marginBottom: 26 },
  chargement: { paddingVertical: 30 },
  horsLigneZone: { paddingHorizontal: ESPACE.l, paddingTop: ESPACE.s },
  horsLigne: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    backgroundColor: teinte(ETAT.attention, 0.16),
    padding: ESPACE.m,
    borderRadius: RAYON.carte,
    gap: ESPACE.s + 2,
  },
  horsLigneTexte: { color: '#92400e', fontSize: TEXTE.normal, fontWeight: '700', flex: 1 },
  sms: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#b45309', borderRadius: RAYON.champ, paddingHorizontal: ESPACE.m, minHeight: 44 },
  smsTexte: { color: '#ffffff', fontSize: TEXTE.normal, fontWeight: '800' },
  salutation: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.m, marginBottom: 20 },
  bonjour: { fontSize: TEXTE.corps, fontWeight: '600' },
  question: { fontSize: 26, fontWeight: '900', marginTop: 2, lineHeight: 32 },
  questionAide: { fontSize: TEXTE.normal, marginTop: 6, lineHeight: 22 },
  titreBloc: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  titreSection: { fontSize: 21, fontWeight: '800' },
  sousTitre: { fontSize: TEXTE.normal, marginTop: 2 },
  ligneTuiles: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  besoin: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 20,
    paddingHorizontal: 18,
    borderRadius: RAYON.grand,
    marginBottom: 28,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  besoinIcone: { width: 60, height: 60, borderRadius: 30, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' },
  besoinTitre: { color: '#ffffff', fontSize: 21, fontWeight: '900' },
  besoinSous: { color: '#ffffff', fontSize: TEXTE.normal, marginTop: 4, lineHeight: 22 },
  proches: { gap: 12 },
  voirTout: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 56, borderRadius: RAYON.carte, borderWidth: 1.5 },
  voirToutTexte: { fontSize: TEXTE.corps, fontWeight: '800' },
});
