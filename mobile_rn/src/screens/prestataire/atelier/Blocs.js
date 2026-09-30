// Blocs de l'écran Atelier : bannière, champ, pastilles de choix, emplacement sur la carte, interrupteur.
import React from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, Switch, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import InteractiveMap from '../../../components/InteractiveMap';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';
import { tr } from '../../../i18n';

export function Banniere() {
  const { theme } = useTheme();
  return (
    <View style={[s.banniere, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={s.banniereIcone}>
        <Ionicons name="storefront" size={26} color={ETAT.violet} />
      </View>
      <View style={s.flex}>
        <Text style={[s.banniereTitre, { color: theme.textMain }]}>{tr('Vitrine & Géolocalisation')}</Text>
        <Text style={[s.banniereTexte, { color: theme.textMuted }]}>
          {tr('Positionnez votre atelier sur la carte interactive pour que les clients des alentours vous trouvent facilement.')}
        </Text>
      </View>
    </View>
  );
}

export function Champ({ libelle, ...props }) {
  const { theme } = useTheme();
  return (
    <View style={s.section}>
      <Text style={[s.libelle, { color: theme.textSub }]}>{libelle}</Text>
      <TextInput
        style={[s.champ, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
        placeholderTextColor={theme.textSub}
        {...props}
      />
    </View>
  );
}

/**
 * Pastilles à choisir. estChoisi(option) ; libelle(option) ; compact : pastilles plus petites (jours) ;
 * couleur : couleur de la pastille choisie (couleur principale du thème par défaut).
 */
export function Pastilles({ titre, titreSection, options, estChoisi, onChoisir, libelle = (o) => tr(o), compact, couleur }) {
  const { theme } = useTheme();
  const fond = couleur || theme.primary;
  return (
    <View style={s.section}>
      {titreSection ? (
        <Text style={[s.titreSection, { color: theme.textMain }]}>{titreSection}</Text>
      ) : (
        <Text style={[s.libelle, s.espaceBas, { color: theme.textSub }]}>{titre}</Text>
      )}
      <View style={s.pastilles}>
        {options.map((o) => {
          const choisi = estChoisi(o);
          return (
            <TouchableOpacity
              key={o}
              style={[compact ? s.jour : s.pastille, choisi ? { backgroundColor: fond, borderColor: fond } : { backgroundColor: theme.surface, borderColor: theme.border }]}
              onPress={() => onChoisir(o)}
            >
              <Text style={[s.pastilleTexte, choisi ? s.pastilleTexteChoisie : { color: theme.textSub }]}>{libelle(o)}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

/** a = useAtelier. */
export function Emplacement({ a }) {
  const { theme } = useTheme();
  return (
    <View style={s.section}>
      <View style={s.enteteCarte}>
        <Text style={[s.titreSection, s.sansMarge, { color: theme.textMain }]}>{tr('Emplacement sur la carte GPS')}</Text>
        <TouchableOpacity style={[s.gps, { backgroundColor: theme.primary }]} onPress={a.utiliserMaPosition} disabled={a.localisation}>
          {a.localisation ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <>
              <Ionicons name="locate" size={16} color="#ffffff" />
              <Text style={s.gpsTexte}>{tr('Utiliser ma position actuelle')}</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
      <Text style={[s.aide, { color: theme.textMuted }]}>{tr('Appuyez n\'importe où sur la carte pour déplacer l\'emplacement précis de votre atelier.')}</Text>
      <View style={[s.carte, { borderColor: theme.border }]}>
        <InteractiveMap
          center={{ lat: a.latitude, lng: a.longitude }}
          zoom={15}
          selectable
          onLocationSelect={(loc) => a.appliquerPosition(loc.lat, loc.lng)}
          markers={[{ lat: a.latitude, lng: a.longitude, title: a.nom || tr('Votre atelier'), snippet: a.adresse || a.ville }]}
          height={260}
        />
      </View>
      <View style={[s.coordonnees, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Ionicons name="pin" size={16} color={ETAT.succes} />
        <Text style={[s.petit, { color: theme.textMuted }]}>
          {tr('Coordonnées :')} {a.latitude.toFixed(5)}, {a.longitude.toFixed(5)}
        </Text>
      </View>
    </View>
  );
}

export function InterrupteurActif({ valeur, onChange }) {
  const { theme } = useTheme();
  return (
    <View style={[s.interrupteur, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={s.flex}>
        <Text style={[s.interrupteurTitre, { color: theme.textMain }]}>{tr('Atelier actif et visible')}</Text>
        <Text style={[s.petit, s.espaceHaut, { color: theme.textMuted }]}>{tr('Désactivez si votre atelier est temporairement fermé aux clients')}</Text>
      </View>
      <Switch value={valeur} onValueChange={onChange} trackColor={{ false: theme.border, true: ETAT.succes }} thumbColor="#ffffff" />
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  petit: { fontSize: TEXTE.secondaire },
  espaceHaut: { marginTop: 2 },
  espaceBas: { marginBottom: ESPACE.s },
  sansMarge: { marginBottom: 0 },
  banniere: { flexDirection: 'row', alignItems: 'center', padding: ESPACE.l, borderRadius: ESPACE.xl, borderWidth: 1, gap: 14, marginBottom: ESPACE.xl },
  banniereIcone: { width: 48, height: 48, borderRadius: RAYON.carte, backgroundColor: teinte(ETAT.violet, 0.15), alignItems: 'center', justifyContent: 'center' },
  banniereTitre: { fontSize: 16, fontWeight: '800' },
  banniereTexte: { fontSize: TEXTE.secondaire, marginTop: 2, lineHeight: 16 },
  section: { marginBottom: ESPACE.l },
  titreSection: { fontSize: TEXTE.corps, fontWeight: '800', marginBottom: ESPACE.s },
  libelle: { fontSize: TEXTE.normal, fontWeight: '700', marginBottom: 6 },
  champ: { height: 48, borderRadius: 14, borderWidth: 1.5, paddingHorizontal: 14, fontSize: 14 },
  pastilles: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACE.s },
  pastille: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 14, borderWidth: 1 },
  jour: { paddingHorizontal: ESPACE.m, paddingVertical: ESPACE.s, borderRadius: RAYON.champ, borderWidth: 1 },
  pastilleTexte: { fontSize: TEXTE.normal, fontWeight: '600' },
  pastilleTexteChoisie: { color: '#ffffff', fontWeight: '800' },
  enteteCarte: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: ESPACE.s },
  gps: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: ESPACE.m, paddingVertical: 6, borderRadius: RAYON.champ },
  gpsTexte: { color: '#ffffff', fontSize: TEXTE.secondaire, fontWeight: '800' },
  aide: { fontSize: TEXTE.secondaire, marginBottom: ESPACE.s + 2 },
  carte: { height: 260, borderRadius: 18, overflow: 'hidden', borderWidth: 1 },
  coordonnees: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.s, padding: ESPACE.s + 2, borderRadius: RAYON.champ, borderWidth: 1, marginTop: ESPACE.s },
  interrupteur: { flexDirection: 'row', alignItems: 'center', padding: ESPACE.l, borderRadius: 18, borderWidth: 1, marginBottom: 24, marginTop: ESPACE.s },
  interrupteurTitre: { fontSize: 14, fontWeight: '800' },
});
