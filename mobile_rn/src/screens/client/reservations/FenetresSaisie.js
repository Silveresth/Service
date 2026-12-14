/* Fenêtres de saisie des réservations : paiement Mobile Money (client), déclaration
   d'un litige (client) et prix final (artisan). L'écran ne les monte qu'une fois
   ouvertes : chaque formulaire repart donc de zéro. */
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import Fenetre from '../../../components/Fenetre';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';
import { fmtMontant, getClientName } from '../../../utils/reservation';
import { LITIGE_MOTIFS } from './constantes';
import commun from './styles';
import { tr } from '../../../i18n';
import { useAppuiUnique } from '../../../utils/unSeul';

function Pied({ onAnnuler, onValider, envoi, couleur, texte }) {
  const { theme } = useTheme();
  const valider = useAppuiUnique(onValider);
  return (
    <View style={commun.piedFenetre}>
      <TouchableOpacity style={[commun.boutonSecondaire, { borderColor: theme.border }]} onPress={onAnnuler}>
        <Text style={[commun.boutonSecondaireTexte, { color: theme.textMuted }]}>{tr('Annuler')}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[commun.boutonPrincipal, commun.flex, { backgroundColor: couleur }]} onPress={valider} disabled={envoi}>
        {envoi ? <ActivityIndicator color="#ffffff" /> : <Text style={commun.boutonPrincipalTexte}>{texte}</Text>}
      </TouchableOpacity>
    </View>
  );
}

/** Pastille à choisir (méthode de paiement, motif de litige). */
function Choix({ choisi, couleur, texte, onPress, style }) {
  const { theme } = useTheme();
  return (
    <TouchableOpacity
      style={[
        style,
        choisi ? { borderColor: couleur, backgroundColor: teinte(couleur, 0.1) } : { borderColor: theme.border, backgroundColor: theme.surface },
      ]}
      onPress={onPress}
    >
      <Text style={[s.choixTexte, { color: choisi ? couleur : theme.textMain }]}>{texte}</Text>
    </TouchableOpacity>
  );
}

/** onPayer(telephone, methode) renvoie null si c'est parti, sinon le message d'erreur. */
export function FenetrePaiement({ reservation, onFermer, onPayer }) {
  const { theme } = useTheme();
  const [telephone, setTelephone] = useState('');
  const [methode, setMethode] = useState('tmoney');
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState('');
  const methodes = [
    { val: 'tmoney', label: tr('TMoney') },
    { val: 'flooz', label: tr('Flooz') },
  ];

  const payer = async () => {
    setEnvoi(true);
    setErreur('');
    const probleme = await onPayer(telephone, methode);
    setEnvoi(false);
    if (probleme) setErreur(probleme);
    else onFermer();
  };

  return (
    <Fenetre visible titre={tr('Paiement du service')} onFermer={onFermer} position="centre">
      <View style={[s.recap, { backgroundColor: theme.surface }]}>
        <Text style={[commun.texteNormal, { color: theme.textMuted }]}>{reservation.service?.nom || tr('Service')}</Text>
        <Text style={s.recapMontant}>{fmtMontant(reservation.montant)}</Text>
      </View>

      <Text style={[commun.libelleChamp, { color: theme.textMuted }]}>{tr('MÉTHODE')}</Text>
      <View style={s.methodes}>
        {methodes.map((m) => (
          <Choix key={m.val} style={s.methode} choisi={methode === m.val} couleur={ETAT.ciel} texte={m.label} onPress={() => setMethode(m.val)} />
        ))}
      </View>

      <Text style={[commun.libelleChamp, { color: theme.textMuted }]}>{tr('NUMÉRO DE TÉLÉPHONE')}</Text>
      <View style={[s.telephone, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder }]}>
        <Text style={[s.indicatif, { color: theme.textSub }]}>+228</Text>
        <TextInput
          style={[s.telephoneChamp, { color: theme.textMain }]}
          keyboardType="phone-pad"
          placeholder="90 00 00 00"
          placeholderTextColor={theme.textSub}
          value={telephone}
          onChangeText={setTelephone}
        />
      </View>
      {!!erreur && <Text style={commun.erreurChamp}>{tr(erreur)}</Text>}

      <Pied onAnnuler={onFermer} onValider={payer} envoi={envoi} couleur={ETAT.succes} texte={tr('Payer maintenant')} />
    </Fenetre>
  );
}

/** onDeclarer(motif, description) renvoie null si c'est enregistré, sinon le message d'erreur. */
export function FenetreLitige({ onFermer, onDeclarer }) {
  const { theme } = useTheme();
  const [motif, setMotif] = useState('');
  const [description, setDescription] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState('');

  const declarer = async () => {
    setEnvoi(true);
    setErreur('');
    const probleme = await onDeclarer(motif, description);
    setEnvoi(false);
    if (probleme) setErreur(probleme);
    else onFermer();
  };

  return (
    <Fenetre visible titre={tr('Déclarer un litige')} couleur="#f87171" onFermer={onFermer} position="centre">
      <Text style={[s.explication, { color: theme.textMuted }]}>
        {tr('L’argent de cette réservation restera bloqué. L\'administration interviendra pour résoudre le conflit.')}
      </Text>

      <Text style={[commun.libelleChamp, { color: theme.textMuted }]}>{tr('MOTIF DU LITIGE')}</Text>
      <View style={s.motifs}>
        {LITIGE_MOTIFS.map((m) => (
          <Choix key={m} style={s.motif} choisi={motif === m} couleur={ETAT.danger} texte={tr(m)} onPress={() => setMotif(m)} />
        ))}
      </View>

      <Text style={[commun.libelleChamp, { color: theme.textMuted }]}>{tr('DESCRIPTION DU PROBLÈME')}</Text>
      <TextInput
        style={[s.zoneTexte, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
        placeholder={tr('Détaillez le problème rencontré avec le prestataire...')}
        placeholderTextColor={theme.textSub}
        multiline
        value={description}
        onChangeText={setDescription}
      />
      {!!erreur && <Text style={commun.erreurChamp}>{tr(erreur)}</Text>}

      <Pied onAnnuler={onFermer} onValider={declarer} envoi={envoi} couleur="#dc2626" texte={tr('Déclarer le litige')} />
    </Fenetre>
  );
}

/** onFixer(saisie) renvoie true si le prix est enregistré. */
export function FenetrePrix({ reservation, envoi, onFermer, onFixer }) {
  const { theme } = useTheme();
  const [saisie, setSaisie] = useState(Number(reservation.montant) > 0 ? String(reservation.montant) : '');
  const fixer = async () => {
    if (await onFixer(saisie)) onFermer();
  };
  return (
    <Fenetre visible titre={tr('Fixer le prix final')} onFermer={onFermer} position="centre">
      <Text style={[commun.texteSecondaire, s.pour, { color: theme.textMuted }]}>
        {tr('Pour')} {getClientName(reservation)} — {reservation.service?.nom || tr('service')}
      </Text>
      <Text style={[commun.libelleChamp, { color: theme.textMuted }]}>{tr('MONTANT FINAL (FCFA)')}</Text>
      <TextInput
        style={[commun.champ, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
        keyboardType="numeric"
        placeholder={tr('Ex : 15000')}
        placeholderTextColor={theme.textSub}
        value={saisie}
        onChangeText={setSaisie}
      />
      <Pied onAnnuler={onFermer} onValider={fixer} envoi={envoi} couleur={ETAT.succes} texte={tr('Envoyer le prix')} />
    </Fenetre>
  );
}

const s = StyleSheet.create({
  recap: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: ESPACE.m, borderRadius: RAYON.champ, marginBottom: 14 },
  recapMontant: { color: ETAT.ciel, fontWeight: '800', fontSize: 14 },
  methodes: { flexDirection: 'row', gap: ESPACE.s + 2, marginBottom: 14 },
  methode: { flex: 1, alignItems: 'center', paddingVertical: ESPACE.s + 2, borderRadius: RAYON.moyen, borderWidth: 1.5 },
  choixTexte: { fontWeight: '700', fontSize: TEXTE.secondaire },
  telephone: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: RAYON.champ },
  indicatif: { fontSize: 14, paddingHorizontal: ESPACE.m },
  telephoneChamp: { flex: 1, fontSize: 14, height: 44 },
  explication: { fontSize: TEXTE.secondaire, lineHeight: 17, marginBottom: 14 },
  motifs: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACE.s, marginBottom: 14 },
  motif: { paddingHorizontal: ESPACE.m, paddingVertical: ESPACE.s, borderRadius: RAYON.moyen, borderWidth: 1.5 },
  zoneTexte: { borderWidth: 1.5, borderRadius: RAYON.champ, padding: ESPACE.m, fontSize: TEXTE.normal, height: 100, textAlignVertical: 'top' },
  pour: { marginBottom: ESPACE.m },
});
