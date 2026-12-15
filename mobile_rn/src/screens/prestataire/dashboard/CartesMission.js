/* Cartes des réservations du prestataire, selon l'étape : nouvelle demande, en attente
   de paiement, mission en cours, historique. Déclarées hors de l'écran : elles ne sont
   plus recréées (démontées / remontées) à chaque rafraîchissement. */
import React from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';
import { fmtMontant, getClientName, getReservationMedia, getStatusCfg, isCash } from '../../../utils/reservation';
import { dateCourte } from './constantes';
import commun from './styles';
import { tr } from '../../../i18n';
import { useAppuiUnique } from '../../../utils/unSeul';

/** Bouton d'action d'une carte (plein ou léger), avec indicateur de chargement. */
function BoutonAction({ label, icone, couleur, plein = true, onPress, cle, actionEnCours, large }) {
  const charge = !!cle && actionEnCours === cle;
  const couleurTexte = plein ? '#ffffff' : couleur;
  const appui = useAppuiUnique(onPress);
  return (
    <TouchableOpacity
      style={[s.bouton, large && s.boutonLarge, plein ? { backgroundColor: couleur } : [s.boutonLeger, { backgroundColor: teinte(couleur, 0.08), borderColor: teinte(couleur, 0.25) }]]}
      onPress={appui}
      disabled={charge}
      accessibilityRole="button"
    >
      {charge ? (
        <ActivityIndicator size="small" color={couleurTexte} />
      ) : (
        <>
          {!!icone && <Ionicons name={icone} size={14} color={couleurTexte} />}
          <Text style={[s.boutonTexte, { color: couleurTexte }]}>{tr(label)}</Text>
        </>
      )}
    </TouchableOpacity>
  );
}

function Pastille({ texte, couleur, icone }) {
  return (
    <View style={[commun.pastille, s.pastille, { backgroundColor: teinte(couleur, 0.12) }]}>
      {!!icone && <Ionicons name={icone} size={12} color={couleur} />}
      <Text style={[commun.pastilleTexte, { color: couleur }]} numberOfLines={1}>{tr(texte)}</Text>
    </View>
  );
}

function EnTete({ r, pastille, couleur, droite }) {
  const { theme } = useTheme();
  return (
    <>
      <View style={commun.ligneEntre}>
        <Pastille texte={pastille} couleur={couleur} />
        {!!droite && <Text style={[s.droite, { color: theme.textSub }]}>{tr(droite)}</Text>}
      </View>
      <Text style={[s.titre, { color: theme.textMain }]}>{getClientName(r)}</Text>
    </>
  );
}

/** Photos, vidéo et note vocale envoyées par le client. */
function MediasClient({ r, onMedia }) {
  const { theme } = useTheme();
  const { photos, video, audio } = getReservationMedia(r);
  if (!photos.length && !video && !audio) return null;
  return (
    <View style={[commun.boiteMedias, { backgroundColor: theme.surface }]}>
      <Text style={[s.titreMedias, { color: theme.textSub }]}>{tr('FICHIERS DU CLIENT')}</Text>
      <View style={s.medias}>
        {photos.map((url) => (
          <TouchableOpacity key={url} onPress={() => onMedia({ url, type: 'image' })}>
            <Image source={{ uri: url }} style={commun.vignette} />
          </TouchableOpacity>
        ))}
        {!!video && (
          <TouchableOpacity style={[commun.vignette, commun.vignetteIcone, { backgroundColor: teinte(ETAT.attention, 0.15) }]} onPress={() => onMedia({ url: video, type: 'video' })}>
            <Ionicons name="play" size={20} color={ETAT.attention} />
          </TouchableOpacity>
        )}
        {!!audio && (
          <TouchableOpacity style={[commun.vignette, commun.vignetteIcone, { backgroundColor: teinte(ETAT.succes, 0.15) }]} onPress={() => onMedia({ url: audio, type: 'audio' })}>
            <Ionicons name="mic" size={20} color={ETAT.succes} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

function Details({ r, avecService }) {
  const { theme } = useTheme();
  return (
    <View style={s.details}>
      {avecService && !!r.service?.nom && <Text style={[commun.texteSecondaire, { color: theme.textMuted }]}>{tr(r.service.nom)}</Text>}
      {!!r.lieu && <Text style={[commun.texteSecondaire, { color: theme.textMuted }]}>{r.lieu}</Text>}
      {!avecService && !!r.moyen_paiement && <Text style={[commun.texteSecondaire, { color: theme.textMuted }]}>{r.moyen_paiement}</Text>}
      {r.client_se_deplace && <Text style={s.alerte}>{tr('Le client vient à l\'atelier')}</Text>}
    </View>
  );
}

function Carte({ children, attenuee }) {
  const { theme } = useTheme();
  return <View style={[s.carte, { backgroundColor: theme.card, borderColor: theme.border }, attenuee && s.attenuee]}>{children}</View>;
}

function Actions({ children }) {
  const { theme } = useTheme();
  return <View style={[s.actions, { borderTopColor: theme.border }]}>{children}</View>;
}

const aGps = (r) => r.latitude && r.longitude && !r.client_se_deplace;

export function CarteDemande({ r, a }) {
  const { theme } = useTheme();
  return (
    <Carte>
      <EnTete r={r} pastille={r.service?.nom || 'Prestation'} couleur={ETAT.attention} droite={r.date_debut ? dateCourte(r.date_debut) : null} />
      <Details r={r} />
      {!!r.notes && <Text style={[s.notes, { backgroundColor: theme.surface, color: theme.textMain }]}>« {r.notes} »</Text>}
      <MediasClient r={r} onMedia={a.onMedia} />
      <Actions>
        <BoutonAction label={tr('Refuser')} icone="close" couleur={ETAT.danger} plein={false} onPress={() => a.refuser(r)} cle={`refuse-${r.id}`} actionEnCours={a.actionEnCours} />
        <BoutonAction label={tr('Confirmer')} icone="checkmark-circle" couleur={ETAT.succes} onPress={() => a.confirmer(r)} cle={`confirm-${r.id}`} actionEnCours={a.actionEnCours} />
      </Actions>
    </Carte>
  );
}

export function CarteAttentePaiement({ r, a }) {
  const { theme } = useTheme();
  return (
    <Carte>
      <EnTete r={r} pastille={r.service?.nom || 'Prestation'} couleur={ETAT.info} droite={r.prix_fixe ? fmtMontant(r.montant) : 'Prix à fixer'} />
      <Text style={[commun.texteSecondaire, s.details, { color: theme.textSub }]}>
        {r.prix_fixe ? tr('En attente du paiement client…') : tr('Réservation confirmée. Fixez le prix final pour le client.')}
      </Text>
      <Actions>
        <BoutonAction label={tr('Contacter')} icone="chatbubbles" couleur={ETAT.ciel} plein={false} onPress={() => a.contacter(r)} />
        {!r.prix_fixe && <BoutonAction label={tr('Fixer le prix')} icone="pricetag" couleur={ETAT.succes} onPress={() => a.fixerPrix(r)} />}
        {aGps(r) && <BoutonAction label={tr('Intervenir (GPS)')} icone="compass" couleur={ETAT.bleu} large onPress={() => a.intervenir(r)} />}
        {r.prix_fixe && isCash(r.moyen_paiement) && (
          <BoutonAction label={tr('Terminer la mission')} icone="checkmark-circle" couleur={ETAT.succes} large onPress={() => a.terminer(r)} cle={`complete-${r.id}`} actionEnCours={a.actionEnCours} />
        )}
      </Actions>
    </Carte>
  );
}

export function CarteEnCours({ r, a }) {
  const confirmee = r.statut === 'confirmee';
  return (
    <Carte>
      <EnTete r={r} pastille={confirmee ? 'Confirmée' : 'En cours'} couleur={confirmee ? ETAT.ciel : ETAT.violet} droite={fmtMontant(r.montant)} />
      <Details r={r} avecService />
      <MediasClient r={r} onMedia={a.onMedia} />
      <Actions>
        <BoutonAction label={tr('Contacter')} icone="chatbubbles" couleur={ETAT.ciel} plein={false} onPress={() => a.contacter(r)} />
        {!r.prix_fixe && <BoutonAction label={tr('Fixer Prix')} icone="pricetag" couleur={ETAT.succes} plein={false} onPress={() => a.fixerPrix(r)} />}
        {aGps(r) && <BoutonAction label={tr('Intervenir')} icone="compass" couleur={ETAT.bleu} onPress={() => a.intervenir(r)} />}
        {/* Terminer : réservé au prestataire uniquement pour les paiements en espèces */}
        {isCash(r.moyen_paiement) && (
          <BoutonAction label={tr('Terminer')} icone="checkmark-circle" couleur={ETAT.succes} onPress={() => a.terminer(r)} cle={`complete-${r.id}`} actionEnCours={a.actionEnCours} />
        )}
      </Actions>
    </Carte>
  );
}

export function CarteHistorique({ r }) {
  const { theme } = useTheme();
  const cfg = getStatusCfg(r.statut);
  return (
    <Carte attenuee>
      <View style={commun.ligneEntre}>
        <Pastille texte={tr(cfg.label)} couleur={cfg.color} icone={cfg.icon} />
        <Text style={[s.droite, { color: theme.textSub }]}>{fmtMontant(r.montant)}</Text>
      </View>
      <Text style={[s.titre, { color: theme.textMuted }]}>{getClientName(r)}</Text>
      <Text style={[commun.texteSecondaire, { color: theme.textSub }]}>{r.service?.nom || '—'}</Text>
    </Carte>
  );
}

const s = StyleSheet.create({
  boutonLeger: { borderWidth: 1 },
  carte: { borderRadius: RAYON.carte, borderWidth: 1, padding: 14 },
  attenuee: { opacity: 0.9 },
  pastille: { maxWidth: '65%', flexDirection: 'row', gap: 4 },
  droite: { fontSize: TEXTE.secondaire, fontWeight: '700' },
  titre: { fontSize: TEXTE.corps, fontWeight: '800', marginTop: 6 },
  details: { gap: 3, marginTop: 4 },
  alerte: { color: ETAT.attention, fontSize: TEXTE.secondaire, fontWeight: '700' },
  notes: { padding: ESPACE.s + 2, borderRadius: RAYON.moyen, fontSize: TEXTE.secondaire, marginTop: 6, fontStyle: 'italic' },
  titreMedias: { fontSize: TEXTE.petit, fontWeight: '700', marginBottom: ESPACE.s },
  medias: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACE.s, marginTop: ESPACE.m, paddingTop: ESPACE.s + 2, borderTopWidth: 1 },
  bouton: { flexGrow: 1, minWidth: '45%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 9, borderRadius: RAYON.moyen },
  boutonLarge: { minWidth: '100%' },
  boutonTexte: { fontWeight: '800', fontSize: TEXTE.secondaire },
});
