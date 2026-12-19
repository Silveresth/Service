// Boîte de réception : une conversation par réservation active.
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import SkeletonList from '../../../components/Skeleton';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE } from '../../../theme/mesures';
import { getStatusCfg } from '../../../utils/reservation';
import { CHAT_COLORS, formatTime, getInitials, isChatAllowed } from './outils';
import { tr } from '../../../i18n';

function LigneConversation({ reservation: r, nom, couleur, onOuvrir }) {
  const { theme } = useTheme();
  const cfg = getStatusCfg(r.statut);
  const autorise = isChatAllowed(r);
  return (
    <TouchableOpacity
      style={[s.ligne, !autorise && s.attenue, { backgroundColor: theme.card, borderColor: theme.border }]}
      onPress={onOuvrir}
      activeOpacity={0.8}
    >
      <View style={[s.avatar, { backgroundColor: `${couleur}20`, borderColor: `${couleur}40` }]}>
        <Text style={[s.initiales, { color: couleur }]}>{getInitials(nom)}</Text>
        {autorise && <View style={[s.enLigne, { borderColor: theme.card }]} />}
      </View>
      <View style={s.flex}>
        <View style={s.entre}>
          <Text style={[s.nom, { color: theme.textMain }]} numberOfLines={1}>{nom}</Text>
          <Text style={[s.date, { color: theme.textSub }]}>{formatTime(r.date_res)}</Text>
        </View>
        <View style={[s.entre, s.espace]}>
          <Text style={[s.service, { color: theme.textMuted }]} numberOfLines={1}>{r.service?.nom || tr('Réservation')}</Text>
          <View style={[s.statut, { backgroundColor: `${cfg.color}18` }]}>
            <Ionicons name={cfg.icon} size={11} color={cfg.color} />
            <Text style={[s.statutTexte, { color: cfg.color }]}>{tr(cfg.label)}</Text>
          </View>
        </View>
        {!autorise && <Text style={[s.date, s.espace, s.attente]}>{tr('Chat disponible après confirmation')}</Text>}
      </View>
    </TouchableOpacity>
  );
}

export function Vide({ icone, titre, texte, bouton, onBouton, style }) {
  const { theme } = useTheme();
  return (
    <View style={[s.vide, style, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <Ionicons name={icone} size={46} color={theme.textSub} />
      <Text style={[s.videTitre, { color: theme.textMain }]}>{titre}</Text>
      <Text style={[s.videTexte, { color: theme.textMuted }]}>{texte}</Text>
      {!!bouton && (
        <TouchableOpacity style={[s.bouton, { backgroundColor: theme.primary }]} onPress={onBouton}>
          <Text style={s.boutonTexte}>{bouton}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

export default function ListeConversations({ conversations, nomDe, isPrestataire, onOuvrir, onChercher }) {
  const { theme } = useTheme();
  const { reservations, chargement } = conversations;
  return (
    <>
      <View style={s.entete}>
        <Text style={[s.titre, { color: theme.textMain }]}>{tr('Messages')}</Text>
        <View style={[s.compteur, { backgroundColor: theme.surface }]}>
          <Text style={[s.compteurTexte, { color: theme.primary }]}>
            {reservations.length} {tr('réservation(s) active(s)')}
          </Text>
        </View>
      </View>

      {chargement ? (
        <SkeletonList count={5} lines={1} avatar />
      ) : reservations.length === 0 ? (
        <Vide
          icone="chatbubbles-outline"
          titre={tr('Aucune conversation')}
          texte={tr('Vos échanges avec les prestataires apparaîtront ici après réservation.')}
          bouton={isPrestataire ? null : tr('Trouver un artisan')}
          onBouton={onChercher}
        />
      ) : (
        <View style={s.liste}>
          {reservations.map((r, idx) => (
            <LigneConversation
              key={r.id}
              reservation={r}
              nom={nomDe(r)}
              couleur={CHAT_COLORS[idx % CHAT_COLORS.length]}
              onOuvrir={() => onOuvrir(r)}
            />
          ))}
        </View>
      )}
    </>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  entete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  titre: { fontSize: TEXTE.titre, fontWeight: '800' },
  compteur: { paddingHorizontal: ESPACE.s, paddingVertical: ESPACE.xs, borderRadius: RAYON.petit },
  compteurTexte: { fontSize: TEXTE.petit, fontWeight: '800' },
  liste: { gap: ESPACE.s + 2 },
  ligne: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: RAYON.carte, borderWidth: 1, gap: ESPACE.m },
  attenue: { opacity: 0.65 },
  avatar: { width: 48, height: 48, borderRadius: 15, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  initiales: { fontWeight: '800', fontSize: TEXTE.corps },
  enLigne: { width: 11, height: 11, borderRadius: 6, backgroundColor: ETAT.succes, position: 'absolute', bottom: -2, right: -2, borderWidth: 2 },
  entre: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  espace: { marginTop: 3 },
  nom: { fontSize: 14, fontWeight: '800', flex: 1, marginRight: ESPACE.s },
  date: { fontSize: TEXTE.petit },
  attente: { color: ETAT.attention },
  service: { fontSize: TEXTE.secondaire, flex: 1, marginRight: ESPACE.s },
  statut: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  statutTexte: { fontSize: TEXTE.mini, fontWeight: '700' },
  vide: { borderRadius: RAYON.grand, borderWidth: 1, padding: 30, alignItems: 'center', marginTop: ESPACE.xl },
  videTitre: { fontSize: 16, fontWeight: '800', marginTop: ESPACE.s + 2 },
  videTexte: { fontSize: TEXTE.normal, textAlign: 'center', marginTop: ESPACE.xs },
  bouton: { paddingHorizontal: ESPACE.xl, paddingVertical: ESPACE.s + 2, borderRadius: RAYON.champ, marginTop: ESPACE.l },
  boutonTexte: { color: '#ffffff', fontWeight: '800' },
});
