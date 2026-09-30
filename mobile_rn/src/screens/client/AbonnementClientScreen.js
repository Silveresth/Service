/* Abonnement client : plan Gratuit ou Formule Plus (réduction possible avec une
   récompense de fidélité), paiement Mobile Money. */
import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Header from '../../components/Header';
import Fenetre from '../../components/Fenetre';
import CarteFormule from '../../components/CarteFormule';
import ChoixReseau from '../../components/ChoixReseau';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { ESPACE, ETAT, RAYON, TEXTE } from '../../theme/mesures';
import api from '../../api/axios';
import { tr } from '../../i18n';

const PRIX_FORMULE_PLUS = 1500; // FCFA / 30 jours (identique au serveur)

const FORMULES = [
  {
    id: 'free',
    titre: 'Formule Standard',
    sous: 'Idéal pour les besoins ponctuels',
    prix: '0 FCFA',
    couleur: null,
    avantagesDiscrets: true,
    avantages: ['Limite stricte de 2 réservations par jour', 'Messagerie intégrée'],
  },
  {
    id: 'drive',
    titre: 'Formule Plus',
    sous: 'Valable 30 jours',
    prix: '1 500 F / mois',
    couleur: ETAT.attention,
    badge: 'recommande',
    avantages: [
      'Jusqu\'à 10 réservations de services par jour',
      'Recherche « Trouver vite » prioritaire',
      'Garantie satisfaction intervention',
      'Réductions exclusives sur les devis',
    ],
  },
];

/** Paiement de la Formule Plus. onPayer(telephone, reseau). Montée à l'ouverture. */
function FenetrePaiement({ prix, recompense, envoi, onFermer, onPayer }) {
  const { theme } = useTheme();
  const { user } = useAuth();
  const [telephone, setTelephone] = useState(user?.telephone || '');
  const [reseau, setReseau] = useState('TMONEY'); // le serveur normalise la casse
  return (
    <Fenetre visible titre={tr('Formule Plus')} onFermer={onFermer}>
      <Text style={[s.resume, { color: theme.textMuted }]}>
        {tr('Formule :')} <Text style={s.formuleNom}>{tr('Formule Plus (1 500 FCFA / 30 jours)')}</Text>
      </Text>
      {recompense ? <Text style={s.recompense}>{tr('Récompense fidélité : {0}', [tr(recompense.titre)])}</Text> : null}

      <Text style={[s.libelle, { color: theme.textMain }]}>{tr('Réseau Mobile Money *')}</Text>
      <ChoixReseau valeur={reseau} onChoisir={setReseau} />

      <Text style={[s.libelle, { color: theme.textMain }]}>{tr('Numéro de téléphone payeur *')}</Text>
      <TextInput
        style={[s.champ, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
        placeholder={tr('Ex: 90 00 00 00')}
        placeholderTextColor={theme.textSub}
        keyboardType="phone-pad"
        value={telephone}
        onChangeText={setTelephone}
      />
      <TouchableOpacity style={s.payer} onPress={() => onPayer(telephone, reseau)} disabled={envoi}>
        {envoi ? <ActivityIndicator color="#ffffff" /> : <Text style={s.payerTexte}>{tr('Payer {0} FCFA', [prix.toLocaleString('fr-FR')])}</Text>}
      </TouchableOpacity>
    </Fenetre>
  );
}

export default function AbonnementClientScreen({ navigation, route }) {
  // Récompense de fidélité choisie dans « Mes récompenses » (réduction sur la Formule Plus)
  const recompense = route?.params?.recompense || null;
  const prix = Math.round((PRIX_FORMULE_PLUS * (100 - (recompense?.reduction || 0))) / 100);
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { user, updateUser, fetchProfile } = useAuth();
  const { showToast, showConfirm } = useNotification();
  const [choisi, setChoisi] = useState('drive');
  const [paiement, setPaiement] = useState(false);
  const [envoi, setEnvoi] = useState(false);

  // Statut d'abonnement à jour (un paiement Mobile Money a pu être validé entre-temps)
  useEffect(() => {
    fetchProfile();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- une fois, à l'ouverture

  // Abonnement actuel (fourni par CompteSerializer.client_abonnement)
  const abonnement = user?.client_abonnement || { type_abonnement: 'gratuit', date_expiration_abonnement: null };
  const plusActive = abonnement.type_abonnement === 'drive';
  const expiration = abonnement.date_expiration_abonnement ? new Date(abonnement.date_expiration_abonnement).toLocaleDateString('fr-FR') : null;
  const jusquau = expiration ? ` ${tr('jusqu\'au {0}', [expiration])}` : '';

  const souscrire = async (plan, telephone, reseau) => {
    setEnvoi(true);
    try {
      const donnees = { plan };
      if (plan === 'drive' && recompense) donnees.recompense = recompense.code;
      if (plan === 'drive' && prix > 0) {
        donnees.phone_number = telephone.trim();
        donnees.network = reseau;
      }
      const res = await api.post('/comptes/souscrire_abonnement_client/', donnees);
      setPaiement(false);
      if (res.data?.status === 'pending') {
        showToast(tr('Paiement initié ! Veuillez valider la transaction sur votre téléphone.'), 'success');
      } else {
        updateUser(res.data);
        showToast(
          plan === 'gratuit' ? tr('Retour au plan Gratuit effectué.') : tr('Félicitations ! Votre Formule Plus est maintenant activée pour 30 jours.'),
          'success'
        );
      }
      setTimeout(() => navigation.goBack(), 1500);
    } catch (err) {
      showToast(err.response?.data?.error || tr('Erreur de souscription.'), 'error');
    } finally {
      setEnvoi(false);
    }
  };

  const valider = async () => {
    if (choisi === 'free') {
      if (!plusActive) {
        showToast(tr('Vous êtes déjà sur le plan Gratuit.'), 'info');
        return;
      }
      if (await showConfirm(tr('Résilier votre Formule Plus et repasser en Gratuit ?'), tr('Plan Gratuit'))) souscrire('gratuit');
      return;
    }
    if (plusActive) {
      // Déjà payé pour la période en cours : pas de double paiement
      showToast(tr('Votre Formule Plus est déjà active{0}.', [jusquau]), 'info');
      return;
    }
    if (prix === 0) {
      // Formule offerte avec les points : pas de paiement
      if (await showConfirm(tr('Utiliser vos points pour activer la Formule Plus pendant 30 jours ?'), tr('Formule Plus'))) souscrire('drive');
      return;
    }
    setPaiement(true);
  };

  const payer = (telephone, reseau) => {
    if (!telephone.trim()) {
      showToast(tr('Veuillez entrer votre numéro de téléphone.'), 'warning');
      return;
    }
    souscrire('drive', telephone, reseau);
  };

  let libelleAction = tr('Souscrire avec T-Money / Flooz');
  if (choisi === 'free') libelleAction = plusActive ? tr('Repasser en Gratuit') : tr('Plan actuel');
  else if (plusActive) libelleAction = tr('Formule Plus active{0}', [jusquau]);

  return (
    <View style={[s.ecran, { backgroundColor: theme.bg }]}>
      <Header title={tr('Abonnement Client')} showBack navigation={navigation} />

      <ScrollView contentContainerStyle={[s.contenu, { paddingBottom: insets.bottom + 90 }]}>
        <LinearGradient colors={[ETAT.bleu, '#4f46e5']} style={s.banniere} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
          <View style={s.banniereIcone}>
            <Ionicons name="diamond" size={26} color="#ffffff" />
          </View>
          <Text style={s.banniereTitre}>{tr('Service Market Privilège')}</Text>
          <Text style={s.banniereTexte}>
            {tr('Plan actuel :')} {plusActive ? tr('Formule Plus') : tr('Gratuit')} — {plusActive ? '10' : '2'} {tr('réservations / jour')}
            {plusActive && expiration ? tr('Expire le {0}', [expiration]) : ''}
          </Text>
        </LinearGradient>

        {FORMULES.map((f) => (
          <CarteFormule
            key={f.id}
            formule={f}
            style={s.formule}
            choisie={choisi === f.id}
            active={f.id === 'drive' && plusActive}
            onChoisir={() => setChoisi(f.id)}
          />
        ))}

        <TouchableOpacity style={s.action} onPress={valider} activeOpacity={0.85}>
          <LinearGradient colors={[ETAT.bleu, '#4f46e5']} style={s.actionFond} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
            <Text style={s.actionTexte}>{libelleAction}</Text>
            <Ionicons name="arrow-forward" size={18} color="#ffffff" />
          </LinearGradient>
        </TouchableOpacity>
      </ScrollView>

      {paiement && <FenetrePaiement prix={prix} recompense={recompense} envoi={envoi} onFermer={() => setPaiement(false)} onPayer={payer} />}
    </View>
  );
}

const s = StyleSheet.create({
  ecran: { flex: 1 },
  contenu: { padding: ESPACE.l },
  banniere: { borderRadius: 22, padding: 18, marginBottom: ESPACE.l },
  banniereIcone: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: ESPACE.s + 2,
  },
  banniereTitre: { color: '#ffffff', fontSize: 18, fontWeight: '800' },
  banniereTexte: { color: 'rgba(255,255,255,0.85)', fontSize: TEXTE.normal, marginTop: ESPACE.xs, lineHeight: 18 },
  formule: { marginBottom: 14 },
  action: { borderRadius: ESPACE.xl, overflow: 'hidden', marginTop: ESPACE.s + 2 },
  actionFond: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: ESPACE.l - 1, gap: ESPACE.s },
  actionTexte: { color: '#ffffff', fontSize: TEXTE.corps, fontWeight: '800' },
  resume: { fontSize: TEXTE.normal, marginBottom: 14 },
  formuleNom: { color: ETAT.attention, fontWeight: '800' },
  recompense: { color: ETAT.succes, fontWeight: '800', fontSize: TEXTE.normal, marginBottom: 14 },
  libelle: { fontSize: TEXTE.normal, fontWeight: '700', marginBottom: 6 },
  champ: { borderWidth: 1.5, borderRadius: RAYON.champ, paddingHorizontal: 14, height: 46, fontSize: 14, marginBottom: ESPACE.l },
  payer: { paddingVertical: 14, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: ESPACE.xs, backgroundColor: ETAT.attention },
  payerTexte: { color: '#ffffff', fontWeight: '800', fontSize: TEXTE.corps },
});
