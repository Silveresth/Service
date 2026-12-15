// Étapes 1 à 3 de l'assistant : type et date, problème, lieu. a = useAssistantReservation.
import React from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import InteractiveMap from '../../../components/InteractiveMap';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';
import { Carte, Champ, commun } from './composants';
import { tr } from '../../../i18n';

function ChoixType({ actif, icone, titre, sous, onPress }) {
  const { theme } = useTheme();
  return (
    <TouchableOpacity
      style={[s.type, { backgroundColor: theme.surface, borderColor: actif ? theme.primary : theme.border }, actif && commun.choisi]}
      onPress={onPress}
    >
      <Ionicons name={icone} size={22} color={actif ? theme.primary : theme.textSub} />
      <Text style={[s.typeTitre, { color: actif ? theme.primary : theme.textMain }]}>{titre}</Text>
      <Text style={[s.typeSous, { color: theme.textSub }]}>{sous}</Text>
    </TouchableOpacity>
  );
}

export function EtapePlanning({ a }) {
  return (
    <View style={commun.pile}>
      <Carte titre={tr('Type d\'intervention')}>
        <View style={[commun.rangee, s.espaceHaut]}>
          <ChoixType
            actif={a.typeDemande === 'urgente'}
            icone="flash"
            titre={tr('Dépannage Urgent')}
            sous={tr('Artisan disponible immédiatement')}
            onPress={() => a.setTypeDemande('urgente')}
          />
          <ChoixType
            actif={a.typeDemande === 'planifiee'}
            icone="calendar"
            titre={tr('Sur Rendez-vous')}
            sous={tr('Planifiez la date & l\'heure')}
            onPress={() => a.setTypeDemande('planifiee')}
          />
        </View>
      </Carte>

      {/* Date et heure : uniquement pour une demande planifiée */}
      {a.typeDemande === 'planifiee' && (
        <Carte titre={tr('Date et Heure souhaitées')}>
          <View style={[commun.rangee, s.espaceHaut]}>
            <Champ style={s.date} libelle={tr('Date (AAAA-MM-JJ)')} value={a.date} onChangeText={a.setDate} placeholder="2026-09-25" />
            <Champ style={s.heure} libelle={tr('Heure')} value={a.heure} onChangeText={a.setHeure} placeholder="09:00" />
          </View>
        </Carte>
      )}
    </View>
  );
}

export function EtapeProbleme({ a }) {
  const { theme } = useTheme();
  return (
    <View style={commun.pile}>
      <Carte titre={tr('Sélectionnez le(s) problème(s) rencontré(s) :')}>
        <View style={s.problemes}>
          {a.optionsProblemes.map((p) => {
            const choisi = a.problemes.includes(p);
            return (
              <TouchableOpacity
                key={p}
                style={[s.probleme, { backgroundColor: theme.surface, borderColor: choisi ? theme.primary : theme.border }, choisi && s.problemeChoisi]}
                onPress={() => a.basculerProbleme(p)}
              >
                <Ionicons name={choisi ? 'checkbox' : 'square-outline'} size={16} color={choisi ? theme.primary : theme.textSub} />
                <Text style={[s.problemeTexte, choisi ? [s.gras, { color: theme.primary }] : { color: theme.textMain }]}>{tr(p)}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </Carte>

      <Carte titre={tr('Description détaillée')}>
        <TextInput
          style={[s.zoneTexte, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
          placeholder={tr('Décrivez précisément ce qui ne va pas (symptômes, pièces, marque)...')}
          placeholderTextColor={theme.textSub}
          multiline
          numberOfLines={4}
          value={a.description}
          onChangeText={a.setDescription}
        />
      </Carte>
    </View>
  );
}

export function EtapeLieu({ a }) {
  const { theme } = useTheme();
  return (
    <View style={commun.pile}>
      <Carte titre={tr('Lieu de la prestation')}>
        {!a.seDeplacer ? (
          <>
            <TouchableOpacity
              style={[s.gps, { backgroundColor: theme.surface, borderColor: theme.border }]}
              onPress={a.utiliserMaPosition}
              disabled={a.gpsEnCours}
              activeOpacity={0.8}
            >
              <Ionicons name="navigate" size={18} color={theme.primary} />
              <Text style={[s.gpsTexte, { color: theme.primary }]}>
                {a.gpsEnCours ? tr('Localisation en cours...') : tr('Utiliser ma position actuelle')}
              </Text>
            </TouchableOpacity>

            {/* Carte : touchez ou déplacez le marqueur pour choisir le lieu exact */}
            <InteractiveMap center={a.coords} zoom={15} selectable onLocationSelect={a.choisirSurCarte} height={200} style={s.carte} />
            <Text style={[s.aide, { color: theme.textSub }]}>
              {tr('Touchez la carte ou déplacez le marqueur pour préciser le lieu d\'intervention')}
            </Text>

            <Champ
              style={s.espaceChamp}
              libelle={tr('Adresse / Quartier *')}
              placeholder={tr('Ex: Tokoin Ramco, en face de la pharmacie')}
              value={a.lieu}
              onChangeText={a.setLieu}
            />
          </>
        ) : (
          <View style={s.info}>
            <Ionicons name="information-circle" size={18} color={ETAT.succes} />
            <Text style={s.infoTexte}>{tr('Le prestataire vous communiquera son adresse après confirmation.')}</Text>
          </View>
        )}

        <Champ
          style={s.espaceHaut}
          libelle={tr('Précisions de repérage (Porte, étage, point de repère)')}
          placeholder={tr('Ex: Maison blanche à portail noir')}
          value={a.precisions}
          onChangeText={a.setPrecisions}
        />

        <TouchableOpacity style={[s.case, { borderTopColor: theme.border }]} onPress={() => a.setSeDeplacer(!a.seDeplacer)} activeOpacity={0.8}>
          <Ionicons name={a.seDeplacer ? 'checkbox' : 'square-outline'} size={20} color={a.seDeplacer ? theme.primary : theme.textSub} />
          <Text style={[s.caseTexte, { color: theme.textMain }]}>{tr('Je me déplace directement à l\'atelier de l\'artisan')}</Text>
        </TouchableOpacity>
      </Carte>
    </View>
  );
}

const s = StyleSheet.create({
  espaceHaut: { marginTop: ESPACE.m },
  espaceChamp: { marginTop: 14 },
  gras: { fontWeight: '800' },
  type: { flex: 1, padding: 14, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', gap: ESPACE.xs },
  typeTitre: { fontSize: TEXTE.normal, fontWeight: '800', marginTop: ESPACE.xs },
  typeSous: { fontSize: TEXTE.mini, textAlign: 'center' },
  date: { flex: 1.5 },
  heure: { flex: 1 },
  problemes: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACE.s, marginTop: ESPACE.m },
  probleme: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: ESPACE.m, paddingVertical: ESPACE.s, borderRadius: RAYON.champ, borderWidth: 1, gap: 6 },
  problemeChoisi: { backgroundColor: 'rgba(2, 132, 199, 0.1)' },
  problemeTexte: { fontSize: TEXTE.secondaire, fontWeight: '600' },
  zoneTexte: { borderWidth: 1.5, borderRadius: 14, padding: ESPACE.m, fontSize: TEXTE.normal, marginTop: ESPACE.s + 2, textAlignVertical: 'top', height: 100 },
  gps: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: RAYON.champ,
    borderWidth: 1,
    gap: ESPACE.s,
    marginTop: ESPACE.s + 2,
  },
  gpsTexte: { fontSize: TEXTE.normal, fontWeight: '700' },
  carte: { marginTop: ESPACE.m },
  aide: { fontSize: TEXTE.petit, textAlign: 'center', marginTop: 6 },
  info: { flexDirection: 'row', alignItems: 'center', padding: ESPACE.m, borderRadius: RAYON.champ, gap: ESPACE.s, marginTop: ESPACE.m, backgroundColor: teinte(ETAT.succes, 0.1) },
  infoTexte: { color: ETAT.succes, fontSize: TEXTE.secondaire, fontWeight: '600', flex: 1 },
  case: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.s + 2, marginTop: 14, paddingTop: ESPACE.m, borderTopWidth: 1 },
  caseTexte: { fontSize: TEXTE.normal, flex: 1 },
});
