/* « Ma formule » : pour tout compte qui vend (services, boutique) ou livre. Formule actuelle
   et portefeuille, fonctionnement des commissions, choix Essentiel / Pro / Entreprise (durée
   au mois ou à la semaine), paiement par le portefeuille ou Mobile Money, dossier entreprise.
   Les prix et règles viennent du serveur (abonnement/useAbonnement). */
import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Header from '../../components/Header';
import { Puces } from '../../components/ui';
import { useTheme } from '../../context/ThemeContext';
import { ESPACE, ETAT, TEXTE } from '../../theme/mesures';
import { tr } from '../../i18n';
import useAbonnement from './abonnement/useAbonnement';
import { DUREES, carteFormule } from './abonnement/constantes';
import { PlanActuel, CommentCaMarche, EtatEntreprise } from './abonnement/Blocs';
import CarteFormule from '../../components/CarteFormule';
import { FenetrePaiementAbonnement, FenetreRecharge, FenetreEntreprise } from './abonnement/FenetresPaiement';

export default function AbonnementScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const a = useAbonnement();
  const fermer = () => a.setFenetre(null);

  if (a.chargement) {
    return (
      <View style={[s.ecran, { backgroundColor: theme.bg }]}>
        <Header title={tr('Ma formule')} showBack navigation={navigation} />
        <View style={[s.ecran, s.centre]}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      </View>
    );
  }

  return (
    <View style={[s.ecran, { backgroundColor: theme.bg }]}>
      <Header title={tr('Ma formule')} showBack navigation={navigation} />
      <ScrollView contentContainerStyle={[s.contenu, { paddingBottom: insets.bottom + 90 }]}>
        <PlanActuel etat={a.etat} seuil={a.offre.seuil_portefeuille} onRecharger={() => a.setFenetre('recharge')} />
        <EtatEntreprise etat={a.etat} onOuvrir={() => a.setFenetre('entreprise')} />
        <CommentCaMarche offre={a.offre} />

        {a.offre.formules.map((f) => (
          <CarteFormule
            key={f.code}
            formule={carteFormule(f)}
            style={s.formule}
            choisie={a.choisi === f.code}
            active={a.actuel === f.code}
            onChoisir={() => a.choisir(f.code)}
          />
        ))}

        {/* Pro : au mois ou à la semaine (petits paiements, comme les forfaits internet) */}
        {!!a.formule?.prix?.semaine && a.choisi !== a.actuel && (
          <View style={s.durees}>
            <Puces options={DUREES.map((d) => ({ ...d, label: tr(d.label) }))} valeur={a.duree} onChange={a.setDuree} />
          </View>
        )}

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

        {/* Paiement direct Mobile Money même si le portefeuille suffit */}
        {a.mobileMoneyPossible && (
          <TouchableOpacity style={s.lien} onPress={() => a.setFenetre('paiement')}>
            <Text style={[s.lienTexte, { color: theme.primary }]}>{tr('Payer plutôt par Mobile Money')}</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      {a.fenetre === 'paiement' && (
        <FenetrePaiementAbonnement plan={a.choisi} duree={a.duree} montant={a.prix} envoi={a.envoi} onFermer={fermer} onPayer={a.payerMobileMoney} />
      )}
      {a.fenetre === 'recharge' && <FenetreRecharge envoi={a.envoi} onFermer={fermer} onRecharger={a.rechargerSolde} />}
      {a.fenetre === 'entreprise' && <FenetreEntreprise etat={a.etat} envoi={a.envoi} onFermer={fermer} onEnvoyer={a.envoyerEntreprise} />}
    </View>
  );
}

const s = StyleSheet.create({
  ecran: { flex: 1 },
  centre: { alignItems: 'center', justifyContent: 'center' },
  contenu: { padding: ESPACE.l },
  formule: { marginBottom: 14 },
  durees: { marginBottom: ESPACE.s },
  action: { borderRadius: ESPACE.xl, overflow: 'hidden', marginTop: ESPACE.s + 2 },
  actionFond: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: ESPACE.l - 1, gap: ESPACE.s },
  actionTexte: { color: '#ffffff', fontSize: 16, fontWeight: '800' },
  lien: { alignItems: 'center', marginTop: 14 },
  lienTexte: { fontWeight: '700', fontSize: TEXTE.normal },
});
