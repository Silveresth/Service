// Les trois questions de l'assistant : le problème, le lieu, le moment. a = useAssistantReservation.
import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import InteractiveMap from '../../../components/InteractiveMap';
import { useTheme } from '../../../context/ThemeContext';
import { ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';
import { GrandChoix, Champ, TuileMedia, commun } from './composants';
import { CRENEAUX, MAX_PHOTOS } from './constantes';
import { tr } from '../../../i18n';

/* ── 1. Le problème ───────────────────────────────────────────────────── */

function Medias({ m }) {
  const { theme } = useTheme();
  let texteVoix = tr('Parler');
  if (m.enregistre) texteVoix = tr('Arrêter ({0}s)', [m.secondes]);
  else if (m.voix) texteVoix = tr('Voix enregistrée ({0}s)', [m.voix.duree]);
  return (
    <>
      <Text style={[commun.sousTitre, { color: theme.textMain }]}>{tr('Montrez ou dites-le')}</Text>
      <View style={commun.rangee}>
        <TuileMedia icone="camera" texte={tr('Photo')} onPress={m.prendrePhoto} actif={m.photos.length > 0} />
        <TuileMedia icone="videocam" texte={m.video ? tr('Vidéo ajoutée') : tr('Vidéo')} couleur={ETAT.info} onPress={() => m.choisirVideo(true)} actif={!!m.video} />
        <TuileMedia
          icone={m.enregistre ? 'stop-circle' : 'mic'}
          texte={texteVoix}
          couleur={m.enregistre ? ETAT.danger : ETAT.violet}
          onPress={m.basculerVoix}
          actif={m.enregistre || !!m.voix}
        />
      </View>
      <TouchableOpacity onPress={m.choisirPhotos} style={s.lien} accessibilityRole="button">
        <Ionicons name="images" size={24} color={theme.primary} />
        <Text style={[s.lienTexte, { color: theme.primary }]}>{tr('Prendre une photo déjà dans le téléphone')}</Text>
      </TouchableOpacity>

      {m.photos.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.vignettes}>
          {m.photos.map((p, idx) => (
            <View key={idx} style={s.vignette}>
              <Image source={{ uri: p.uri }} style={s.plein} />
              <TouchableOpacity style={s.retirer} onPress={() => m.retirerPhoto(idx)} accessibilityLabel={tr('Enlever la photo')} hitSlop={8}>
                <Ionicons name="close" size={20} color="#ffffff" />
              </TouchableOpacity>
            </View>
          ))}
          {m.photos.length < MAX_PHOTOS && (
            <TouchableOpacity style={[s.vignette, s.ajout, { borderColor: theme.border }]} onPress={m.prendrePhoto} accessibilityLabel={tr('Ajouter une photo')}>
              <Ionicons name="add" size={36} color={theme.textMuted} />
            </TouchableOpacity>
          )}
        </ScrollView>
      )}
      {(!!m.video || !!m.voix) && !m.enregistre && (
        <View style={s.retraits}>
          {!!m.video && (
            <TouchableOpacity onPress={m.retirerVideo} style={s.retrait} accessibilityRole="button">
              <Ionicons name="trash" size={20} color={ETAT.danger} />
              <Text style={s.retraitTexte}>{tr('Enlever la vidéo')}</Text>
            </TouchableOpacity>
          )}
          {!!m.voix && (
            <TouchableOpacity onPress={m.supprimerVoix} style={s.retrait} accessibilityRole="button">
              <Ionicons name="trash" size={20} color={ETAT.danger} />
              <Text style={s.retraitTexte}>{tr('Enlever la voix')}</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </>
  );
}

export function EtapeProbleme({ a }) {
  const { theme } = useTheme();
  return (
    <View style={commun.pile}>
      <Text style={[commun.aide, { color: theme.textMuted }]}>{tr('Touchez ce qui ne va pas. Vous pouvez en toucher plusieurs.')}</Text>
      {a.optionsProblemes.map((p) => (
        <GrandChoix key={p} icone="build" titre={tr(p)} choisi={a.problemes.includes(p)} onPress={() => a.basculerProbleme(p)} role="checkbox" />
      ))}

      <Medias m={a.medias} />

      <Champ
        style={s.espace}
        libelle={tr('Écrire (si vous voulez)')}
        placeholder={tr('Ex : le robinet de la cuisine coule')}
        multiline
        value={a.description}
        onChangeText={a.setDescription}
      />
    </View>
  );
}

/* ── 2. Le lieu ───────────────────────────────────────────────────────── */

export function EtapeLieu({ a }) {
  const { theme } = useTheme();
  const chezMoi = !a.seDeplacer;
  return (
    <View style={commun.pile}>
      <GrandChoix
        icone="home"
        titre={tr('Chez moi')}
        sous={tr('L’artisan vient chez vous')}
        choisi={chezMoi}
        onPress={() => a.setSeDeplacer(false)}
      />
      <GrandChoix
        icone="storefront"
        titre={tr('Je vais à l’atelier')}
        sous={tr('Vous allez voir l’artisan')}
        couleur={ETAT.bleu}
        choisi={!chezMoi}
        onPress={() => a.setSeDeplacer(true)}
      />

      {chezMoi ? (
        <>
          <TouchableOpacity
            style={[s.gps, { backgroundColor: theme.primary }]}
            onPress={a.utiliserMaPosition}
            disabled={a.gpsEnCours}
            activeOpacity={0.85}
            accessibilityRole="button"
          >
            {a.gpsEnCours ? <ActivityIndicator color="#ffffff" /> : <Ionicons name="locate" size={28} color="#ffffff" />}
            <Text style={s.gpsTexte}>{a.gpsEnCours ? tr('Recherche de votre position…') : tr('Trouver ma position')}</Text>
          </TouchableOpacity>

          {!!a.lieu && (
            <View style={[s.trouve, { backgroundColor: teinte(ETAT.succes, 0.12), borderColor: ETAT.succes }]}>
              <Ionicons name="checkmark-circle" size={28} color={ETAT.succes} />
              <Text style={[s.trouveTexte, { color: theme.textMain }]}>{a.lieu}</Text>
            </View>
          )}

          <InteractiveMap center={a.coords} zoom={15} selectable onLocationSelect={a.choisirSurCarte} height={190} />
          <Text style={[commun.aide, { color: theme.textMuted }]}>{tr('Vous pouvez aussi toucher la carte à l’endroit exact.')}</Text>

          <Champ libelle={tr('Votre quartier')} placeholder={tr('Ex : Tokoin, près de la pharmacie')} value={a.lieu} onChangeText={a.setLieu} />
          <Champ
            libelle={tr('Comment trouver la maison (si vous voulez)')}
            placeholder={tr('Ex : portail noir, maison blanche')}
            value={a.precisions}
            onChangeText={a.setPrecisions}
          />
        </>
      ) : (
        <View style={[s.trouve, { backgroundColor: teinte(ETAT.bleu, 0.1), borderColor: ETAT.bleu }]}>
          <Ionicons name="information-circle" size={28} color={ETAT.bleu} />
          <Text style={[s.trouveTexte, { color: theme.textMain }]}>{tr('L’artisan vous donnera l’adresse de son atelier quand il aura accepté.')}</Text>
        </View>
      )}
    </View>
  );
}

/* ── 3. Le moment ─────────────────────────────────────────────────────── */

const JOURS = [
  { id: 'maintenant', icone: 'flash', titre: 'Maintenant', sous: 'C’est urgent', couleur: ETAT.danger },
  { id: 'aujourdhui', icone: 'today', titre: 'Aujourd’hui', sous: 'Plus tard dans la journée' },
  { id: 'demain', icone: 'calendar', titre: 'Demain' },
  { id: 'autre', icone: 'calendar-number', titre: 'Un autre jour', couleur: ETAT.bleu },
];

// Les 7 jours suivant demain, pour « Un autre jour »
function joursSuivants() {
  const liste = [];
  for (let i = 2; i <= 8; i += 1) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    liste.push({
      valeur: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
      nom: d.toLocaleDateString('fr-FR', { weekday: 'long' }),
      numero: d.getDate(),
    });
  }
  return liste;
}

export function EtapeQuand({ a }) {
  const { theme } = useTheme();
  const maintenant = new Date();
  return (
    <View style={commun.pile}>
      {JOURS.map((j) => (
        <GrandChoix
          key={j.id}
          icone={j.icone}
          titre={tr(j.titre)}
          sous={j.sous ? tr(j.sous) : undefined}
          couleur={j.couleur}
          choisi={a.quand === j.id}
          onPress={() => a.choisirQuand(j.id)}
        />
      ))}

      {a.quand === 'autre' && (
        <>
          <Text style={[commun.sousTitre, { color: theme.textMain }]}>{tr('Quel jour ?')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.jours}>
            {joursSuivants().map((j) => {
              const choisi = a.date === j.valeur;
              return (
                <TouchableOpacity
                  key={j.valeur}
                  onPress={() => a.setDate(j.valeur)}
                  style={[s.jour, { backgroundColor: choisi ? theme.primary : theme.card, borderColor: choisi ? theme.primary : theme.border }]}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: choisi }}
                >
                  <Text style={[s.jourNom, choisi ? s.blanc : { color: theme.textMuted }]}>{tr(j.nom)}</Text>
                  <Text style={[s.jourNumero, choisi ? s.blanc : { color: theme.textMain }]}>{j.numero}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </>
      )}

      {a.quand !== 'maintenant' && (
        <>
          <Text style={[commun.sousTitre, { color: theme.textMain }]}>{tr('À quel moment ?')}</Text>
          <View style={s.creneaux}>
            {CRENEAUX.map((c) => {
              // Aujourd'hui : les moments déjà passés ne sont pas proposés
              const passe = a.quand === 'aujourdhui' && Number(c.heure.slice(0, 2)) <= maintenant.getHours();
              const choisi = a.heure === c.heure;
              return (
                <TouchableOpacity
                  key={c.heure}
                  disabled={passe}
                  onPress={() => a.setHeure(c.heure)}
                  style={[
                    s.creneau,
                    { backgroundColor: choisi ? theme.primary : theme.card, borderColor: choisi ? theme.primary : theme.border },
                    passe && s.passe,
                  ]}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: choisi, disabled: passe }}
                >
                  <Ionicons name={c.icone} size={30} color={choisi ? '#ffffff' : ETAT.attention} />
                  <Text style={[s.creneauTexte, choisi ? s.blanc : { color: theme.textMain }]}>{tr(c.libelle)}</Text>
                  <Text style={[s.creneauHeure, choisi ? s.blanc : { color: theme.textMuted }]}>{c.heure.replace(':00', 'h')}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  espace: { marginTop: 10 },
  blanc: { color: '#ffffff' },
  plein: { width: '100%', height: '100%' },
  lien: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 },
  lienTexte: { fontSize: TEXTE.normal, fontWeight: '700', flex: 1 },
  vignettes: { gap: 10 },
  vignette: { width: 92, height: 92, borderRadius: RAYON.champ, overflow: 'hidden' },
  ajout: { borderWidth: 2, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  retirer: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  retraits: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  retrait: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  retraitTexte: { color: ETAT.danger, fontSize: TEXTE.normal, fontWeight: '700' },
  gps: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 62, borderRadius: 18, marginTop: 6 },
  gpsTexte: { color: '#ffffff', fontSize: 19, fontWeight: '900' },
  trouve: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: RAYON.carte, borderWidth: 2 },
  trouveTexte: { flex: 1, fontSize: TEXTE.corps, fontWeight: '700', lineHeight: 24 },
  jours: { gap: 10 },
  jour: { width: 84, minHeight: 84, borderRadius: RAYON.carte, borderWidth: 2, alignItems: 'center', justifyContent: 'center', gap: 2 },
  jourNom: { fontSize: TEXTE.normal, fontWeight: '700', textTransform: 'capitalize' },
  jourNumero: { fontSize: 28, fontWeight: '900' },
  creneaux: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  creneau: { width: '47%', flexGrow: 1, minHeight: 100, borderRadius: RAYON.grand, borderWidth: 2, alignItems: 'center', justifyContent: 'center', gap: 2 },
  passe: { opacity: 0.35 },
  creneauTexte: { fontSize: TEXTE.corps, fontWeight: '800' },
  creneauHeure: { fontSize: TEXTE.normal, fontWeight: '600' },
});
