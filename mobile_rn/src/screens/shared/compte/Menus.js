/* Menus de l'écran Compte : bascule client / artisan, activités (devis, boutique,
   courses), réglages et raccourcis. */
import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, Switch, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { useNotification } from '../../../context/NotificationContext';
import { useLangue, LANGUES, tr } from '../../../i18n';
import { useVisite } from '../../../components/Visite';
import { capaciteBiometrique, compteBiometrique, activerBiometrie, desactiverBiometrie } from '../../../services/biometrie';
import { ESPACE, ETAT, TEXTE } from '../../../theme/mesures';
import { apiError } from '../../../utils/reservation';
import { ACTIVITES_CLIENT, ACTIVITES_PRESTATAIRE } from './constantes';
import { ETAPES_CLIENT } from '../../client/home/constantes';
import { ETAPES_PRESTATAIRE } from '../../prestataire/dashboard/constantes';
import LigneMenu from './LigneMenu';
import commun from './styles';

export function CarteBascule({ isPrestataire, onPress }) {
  const { theme } = useTheme();
  return (
    <LigneMenu
      style={[s.bascule, { backgroundColor: theme.card, borderColor: theme.border }]}
      icone={<Ionicons name="swap-horizontal" size={20} color={ETAT.ciel} />}
      fond="rgba(2, 132, 199, 0.15)"
      titre={isPrestataire ? tr('Basculer en mode Client') : tr('Basculer en mode Artisan')}
      sous={isPrestataire ? tr('Commander des prestations') : tr('Gérer mes devis et services')}
      onPress={onPress}
    />
  );
}

export function MenuActivites({ isPrestataire, navigation }) {
  const { theme } = useTheme();
  return (
    <View style={[commun.carte, { backgroundColor: theme.card, borderColor: theme.border }]}>
      {(isPrestataire ? ACTIVITES_PRESTATAIRE : ACTIVITES_CLIENT).map((a) => (
        <LigneMenu
          key={a.route}
          icone={a.icone}
          couleur={a.couleur}
          fond={a.fond}
          titre={tr(a.titre)}
          sous={tr(a.sous)}
          onPress={() => navigation.navigate(a.route)}
        />
      ))}
    </View>
  );
}

// Connexion par empreinte digitale ou visage (réglage propre à ce téléphone)
function LigneBiometrie({ user }) {
  const { theme } = useTheme();
  const { showToast } = useNotification();
  const [capacite, setCapacite] = useState(null);
  const [active, setActive] = useState(false);
  const [occupe, setOccupe] = useState(false);

  useEffect(() => {
    (async () => {
      const [cap, compte] = await Promise.all([capaciteBiometrique(), compteBiometrique()]);
      setCapacite(cap);
      setActive(!!compte && compte.id === user?.id);
    })();
  }, [user?.id]);

  const basculer = async (activer) => {
    setOccupe(true);
    try {
      if (activer) {
        const res = await activerBiometrie(user);
        if (res.ok) {
          setActive(true);
          showToast(tr('Connexion par {0} activée.', [tr(capacite.libelle)]), 'success');
        }
      } else {
        await desactiverBiometrie();
        setActive(false);
        showToast(tr('Connexion biométrique désactivée.'), 'info');
      }
    } catch (e) {
      showToast(apiError(e, tr('Impossible de modifier ce réglage.')), 'error');
    } finally {
      setOccupe(false);
    }
  };

  if (!capacite?.disponible) return null;
  return (
    <LigneMenu
      icone={capacite.icone}
      couleur={ETAT.bleu}
      titre={`${tr('Connexion par')} ${tr(capacite.libelle)}`}
      sous={active ? tr('Activée sur ce téléphone') : tr('Se connecter sans mot de passe')}
      droite={
        occupe ? (
          <ActivityIndicator size="small" color={theme.primary} />
        ) : (
          <Switch
            value={active}
            onValueChange={basculer}
            trackColor={{ false: theme.border, true: theme.primary }}
            thumbColor="#ffffff"
            accessibilityLabel={tr('Connexion par {0}', [tr(capacite.libelle)])}
          />
        )
      }
    />
  );
}

/** ouvrir(nom) affiche une fenêtre : langue, favoris, avis, transactions, bloques, legal (le thème est dans l'en-tête). */
export function MenuReglages({ user, isPrestataire, navigation, ouvrir, telephone }) {
  const { theme } = useTheme();
  const { t, langue } = useLangue();
  const visite = useVisite();
  return (
    <View style={[commun.carte, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <LigneMenu
        icone="language"
        couleur={ETAT.succes}
        titre={t('langue.titre')}
        sous={LANGUES.find((l) => l.code === langue)?.nom}
        onPress={() => ouvrir('langue')}
      />
      <LigneMenu
        icone="compass-outline"
        couleur={ETAT.bleu}
        titre={t('guide.revoir')}
        onPress={() => {
          // Retour à l'accueil, puis guide lancé tout de suite (il attend l'affichage des éléments)
          navigation.navigate('MainTabs', { screen: isPrestataire ? 'DashboardTab' : 'HomeTab' });
          visite.demarrer(isPrestataire ? 'prestataire' : 'client', isPrestataire ? ETAPES_PRESTATAIRE : ETAPES_CLIENT);
        }}
      />
      {user && (
        <>
          <LigneMenu icone="heart" couleur={ETAT.danger} titre={tr('Mes Favoris')} sous={tr('Artisans enregistrés')} onPress={() => ouvrir('favoris')} />
          <LigneMenu
            icone="star"
            couleur={ETAT.attention}
            titre={isPrestataire ? tr('Avis reçus') : tr('Mes avis')}
            sous={tr('Évaluations des prestations')}
            onPress={() => ouvrir('avis')}
          />
          <LigneMenu icone="ban-outline" couleur={ETAT.danger} titre={tr('Personnes bloquées')} sous={tr('Voir et débloquer')} onPress={() => ouvrir('bloques')} />
          <LigneMenu icone="receipt" couleur={ETAT.succes} titre={tr('Mes transactions')} sous={tr('Historique des paiements')} onPress={() => ouvrir('transactions')} />
        </>
      )}
      <LigneMenu
        icone="notifications"
        couleur={ETAT.ciel}
        titre={tr('Notifications')}
        sous={tr('Alertes et messages récents')}
        onPress={() => navigation.navigate('Notifications')}
      />
      {user && <LigneBiometrie user={user} />}
      {user && !user.telephone_verifie && !!user.telephone && (
        <LigneMenu
          icone={
            telephone.occupe && !telephone.fenetre ? (
              <ActivityIndicator size="small" color={ETAT.attention} />
            ) : (
              <Ionicons name="shield-checkmark-outline" size={18} color={ETAT.attention} />
            )
          }
          couleur={ETAT.attention}
          titre={tr('Vérifier mon numéro')}
          sous={`${tr('Recevez un code sur WhatsApp au')} ${user.telephone}`}
          onPress={telephone.envoyer}
          disabled={telephone.occupe}
        />
      )}
      <LigneMenu
        icone="shield-checkmark"
        couleur={ETAT.succes}
        titre={tr('Informations Légales & CGU')}
        sous={tr('Confidentialité, mentions & conformité')}
        onPress={() => ouvrir('legal')}
      />
      {user && (
        <LigneMenu
          icone="trash-outline"
          couleur={ETAT.danger}
          titre={tr('Supprimer mon compte')}
          sous={tr('Effacer définitivement mes données')}
          onPress={() => ouvrir('suppression')}
        />
      )}
    </View>
  );
}

export function BoutonDeconnexion({ onPress }) {
  return (
    <TouchableOpacity style={s.deconnexion} onPress={onPress}>
      <Ionicons name="log-out-outline" size={20} color={ETAT.danger} />
      <Text style={s.deconnexionTexte}>{tr('Se déconnecter')}</Text>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  bascule: { padding: 14, borderRadius: 18, borderWidth: 1, marginTop: 14 },
  deconnexion: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    gap: ESPACE.s,
    marginTop: ESPACE.xl,
  },
  deconnexionTexte: { color: ETAT.danger, fontWeight: '800', fontSize: TEXTE.corps },
});
