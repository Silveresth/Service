/* Fenêtres de paiement : abonnement par Mobile Money et recharge du solde.
   Montées à l'ouverture : chaque saisie repart du numéro du compte. */
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import Fenetre from '../../../components/Fenetre';
import { useTheme } from '../../../context/ThemeContext';
import { useAuth } from '../../../context/AuthContext';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';
import { PLAN_COST, RESEAUX } from './constantes';
import { tr } from '../../../i18n';

function ChoixReseau({ valeur, onChoisir, ordre }) {
  const { theme } = useTheme();
  const reseaux = ordre.map((id) => RESEAUX.find((r) => r.id === id));
  return (
    <View style={s.reseaux}>
      {reseaux.map((r) => {
        const choisi = valeur === r.id;
        return (
          <TouchableOpacity
            key={r.id}
            style={[s.reseau, choisi ? { borderColor: theme.primary, backgroundColor: teinte(ETAT.bleu, 0.1) } : { borderColor: theme.border, backgroundColor: theme.surface }]}
            onPress={() => onChoisir(r.id)}
          >
            <Text style={[s.reseauTexte, { color: choisi ? theme.primary : theme.textMain }]}>{tr(r.label)}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function Champ({ libelle, ...props }) {
  const { theme } = useTheme();
  return (
    <>
      <Text style={[s.libelle, { color: theme.textMain }]}>{libelle}</Text>
      <TextInput
        style={[s.champ, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
        placeholderTextColor={theme.textSub}
        {...props}
      />
    </>
  );
}

function Valider({ texte, couleur, envoi, onPress }) {
  return (
    <TouchableOpacity style={[s.valider, { backgroundColor: couleur }]} onPress={onPress} disabled={envoi}>
      {envoi ? <ActivityIndicator color="#ffffff" /> : <Text style={s.validerTexte}>{texte}</Text>}
    </TouchableOpacity>
  );
}

/** onPayer(telephone, reseau) renvoie true si la demande est partie. */
export function FenetrePaiementAbonnement({ plan, envoi, onFermer, onPayer }) {
  const { theme } = useTheme();
  const { user } = useAuth();
  const [telephone, setTelephone] = useState(user?.telephone || '');
  const [reseau, setReseau] = useState('FLOOZ');
  const prix = PLAN_COST[plan]?.toLocaleString('fr-FR');
  const payer = async () => {
    if (await onPayer(telephone, reseau)) onFermer();
  };
  return (
    <Fenetre visible titre={tr('Paiement Abonnement')} onFermer={onFermer}>
      <Text style={[s.resume, { color: theme.textMuted }]}>
        {tr('Formule sélectionnée :')}{' '}
        <Text style={[s.gras, { color: theme.primary }]}>
          {plan.toUpperCase()} ({prix} {tr('FCFA/mois)')}
        </Text>
      </Text>
      <Text style={[s.libelle, { color: theme.textMain }]}>{tr('Réseau Mobile Money *')}</Text>
      <ChoixReseau valeur={reseau} onChoisir={setReseau} ordre={['TMONEY', 'FLOOZ']} />
      <Champ libelle={tr('Numéro de téléphone payeur *')} placeholder={tr('Ex: 90 00 00 00')} keyboardType="phone-pad" value={telephone} onChangeText={setTelephone} />
      <Valider texte={`${tr('Payer')} ${prix} ${tr('FCFA')}`} couleur={theme.primary} envoi={envoi} onPress={payer} />
    </Fenetre>
  );
}

/** onRecharger(montant, telephone, reseau) renvoie true si la demande est partie. */
export function FenetreRecharge({ envoi, onFermer, onRecharger }) {
  const { user } = useAuth();
  const [montant, setMontant] = useState('');
  const [telephone, setTelephone] = useState(user?.telephone || '');
  const [reseau, setReseau] = useState('FLOOZ');
  const { theme } = useTheme();
  const valider = async () => {
    if (await onRecharger(montant, telephone, reseau)) onFermer();
  };
  return (
    <Fenetre visible titre={tr('Recharger mon solde')} onFermer={onFermer}>
      <Champ libelle={tr('Montant (FCFA) *')} placeholder={tr('Ex: 5000')} keyboardType="numeric" value={montant} onChangeText={setMontant} />
      <Text style={[s.libelle, { color: theme.textMain }]}>{tr('Réseau Mobile Money *')}</Text>
      <ChoixReseau valeur={reseau} onChoisir={setReseau} ordre={['FLOOZ', 'TMONEY']} />
      <Champ libelle={tr('Numéro de téléphone *')} placeholder={tr('Ex: 90 00 00 00')} keyboardType="phone-pad" value={telephone} onChangeText={setTelephone} />
      <Valider texte={tr('Recharger')} couleur={ETAT.succes} envoi={envoi} onPress={valider} />
    </Fenetre>
  );
}

const s = StyleSheet.create({
  gras: { fontWeight: '800' },
  resume: { fontSize: TEXTE.normal, marginBottom: 14 },
  libelle: { fontSize: TEXTE.normal, fontWeight: '700', marginBottom: 6 },
  reseaux: { flexDirection: 'row', gap: ESPACE.s + 2, marginTop: 6, marginBottom: 14 },
  reseau: { flex: 1, paddingVertical: ESPACE.m, borderRadius: RAYON.champ, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  reseauTexte: { fontWeight: '800' },
  champ: { borderWidth: 1.5, borderRadius: RAYON.champ, paddingHorizontal: 14, height: 46, fontSize: 14, marginBottom: ESPACE.l },
  valider: { paddingVertical: 14, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: ESPACE.xs },
  validerTexte: { color: '#ffffff', fontWeight: '800', fontSize: TEXTE.corps },
});
