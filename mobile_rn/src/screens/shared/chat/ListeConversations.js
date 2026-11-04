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
      accessibilityRole="button"
      accessibilityLabel={`${nom}, ${r.service?.nom || ''}`}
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
            <Ionicons name={cfg.icon} size={18} color={cfg.color} />
            <Text style={[s.statutTexte, { color: cfg.color }]}>{tr(cfg.label)}</Text>
          </View>
        </View>
        {!autorise && <Text style={[s.date, s.espace, s.attente]}>{tr('Chat disponible après confirmation')}</Text>}
      </View>
      <Ionicons name="chevron-forward" size={26} color={theme.textSub} />
    </TouchableOpacity>
  );
}

export function Vide({ icone, titre, texte, bouton, onBouton, style }) {
  const { theme } = useTheme();
  return (
    <View style={[s.vide, style, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <Ionicons name={icone} size={56} color={theme.textSub} />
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
  titre: { fontSize: 28, fontWeight: '900' },
  liste: { gap: 12 },
  ligne: { flexDirection: 'row', alignItems: 'center', padding: 14, minHeight: 92, borderRadius: RAYON.grand, borderWidth: 1.5, gap: ESPACE.m },
  attenue: { opacity: 0.7 },
  avatar: { width: 60, height: 60, borderRadius: 30, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  initiales: { fontWeight: '900', fontSize: 22 },
  enLigne: { width: 16, height: 16, borderRadius: 8, backgroundColor: ETAT.succes, position: 'absolute', bottom: -1, right: -1, borderWidth: 2 },
  entre: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  espace: { marginTop: 4 },
  nom: { fontSize: 19, fontWeight: '900', flex: 1, marginRight: ESPACE.s },
  date: { fontSize: TEXTE.normal },
  attente: { color: '#b45309', fontWeight: '700' },
  service: { fontSize: TEXTE.normal, flexShrink: 1 },
  statut: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  statutTexte: { fontSize: TEXTE.petit, fontWeight: '800' },
  vide: { borderRadius: RAYON.grand, borderWidth: 1, padding: 30, alignItems: 'center', marginTop: ESPACE.xl },
  videTitre: { fontSize: 21, fontWeight: '900', marginTop: ESPACE.s + 2 },
  videTexte: { fontSize: TEXTE.corps, lineHeight: 25, textAlign: 'center', marginTop: ESPACE.xs },
  bouton: { paddingHorizontal: ESPACE.xl, minHeight: 58, justifyContent: 'center', borderRadius: RAYON.carte, marginTop: ESPACE.l },
  boutonTexte: { color: '#ffffff', fontWeight: '900', fontSize: TEXTE.corps },
});
