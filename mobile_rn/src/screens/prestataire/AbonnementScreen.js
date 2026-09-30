/* Abonnement prestataire : plan actuel et solde, choix d'une formule, activation ou
   paiement. Les blocs sont dans abonnement/ (actions dans useAbonnement). */
import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Header from '../../components/Header';
import { useTheme } from '../../context/ThemeContext';
import { ESPACE, ETAT, TEXTE } from '../../theme/mesures';
import { tr } from '../../i18n';
import useAbonnement from './abonnement/useAbonnement';
import { FORMULES } from './abonnement/constantes';
import { PlanActuel, Banniere } from './abonnement/Blocs';
import CarteFormule from '../../components/CarteFormule';
import { FenetrePaiementAbonnement, FenetreRecharge } from './abonnement/FenetresPaiement';

export default function AbonnementScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const a = useAbonnement();
  const [recharge, setRecharge] = useState(false);

  if (a.chargement) {
    return (
      <View style={[s.ecran, { backgroundColor: theme.bg }]}>
        <Header title={tr('Abonnement Prestataire')} showBack navigation={navigation} />
        <View style={[s.ecran, s.centre]}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      </View>
    );
  }

  return (
    <View style={[s.ecran, { backgroundColor: theme.bg }]}>
      <Header title={tr('Abonnement Prestataire')} showBack navigation={navigation} />
      <ScrollView contentContainerStyle={[s.contenu, { paddingBottom: insets.bottom + 90 }]}>
        <PlanActuel profil={a.profil} actuel={a.actuel} solde={a.solde} onRecharger={() => setRecharge(true)} />
        <Banniere />

        {FORMULES.map((f) => (
          <CarteFormule
            key={f.id}
            formule={f}
            style={s.formule}
            choisie={a.choisi === f.id}
            active={a.actuel === f.id}
            sousTitre={a.reactivationGratuite(f.id) && a.actuel !== f.id ? tr('Déjà payé — réactivation gratuite') : null}
            onChoisir={() => a.setChoisi(f.id)}
          />
        ))}

        <TouchableOpacity style={s.action} onPress={a.souscrire} activeOpacity={0.85} disabled={a.envoi}>
          <LinearGradient colors={[ETAT.succes, '#059669']} style={s.actionFond} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
            {a.envoi ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <>
                <Text style={s.actionTexte}>{a.libelleAction}</Text>
                <Ionicons name="arrow-forward" size={18} color="#ffffff" />
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>

        {/* Paiement direct Mobile Money même si le solde suffit */}
        {a.mobileMoneyPossible && (
          <TouchableOpacity style={s.lien} onPress={() => a.setPaiementOuvert(true)}>
            <Text style={[s.lienTexte, { color: theme.primary }]}>{tr('Payer plutôt par Mobile Money')}</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      {a.paiementOuvert && (
        <FenetrePaiementAbonnement plan={a.choisi} envoi={a.envoi} onFermer={() => a.setPaiementOuvert(false)} onPayer={a.payerMobileMoney} />
      )}
      {recharge && <FenetreRecharge envoi={a.envoi} onFermer={() => setRecharge(false)} onRecharger={a.rechargerSolde} />}
    </View>
  );
}

const s = StyleSheet.create({
  ecran: { flex: 1 },
  centre: { alignItems: 'center', justifyContent: 'center' },
  contenu: { padding: ESPACE.l },
  formule: { marginBottom: 14 },
  action: { borderRadius: ESPACE.xl, overflow: 'hidden', marginTop: ESPACE.s + 2 },
  actionFond: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: ESPACE.l - 1, gap: ESPACE.s },
  actionTexte: { color: '#ffffff', fontSize: 16, fontWeight: '800' },
  lien: { alignItems: 'center', marginTop: 14 },
  lienTexte: { fontWeight: '700', fontSize: TEXTE.normal },
});
