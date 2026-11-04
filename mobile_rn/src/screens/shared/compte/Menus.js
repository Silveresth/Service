/* Menus de l'écran Compte : bascule client / artisan, activités (devis, boutique,
   courses), réglages et raccourcis. */
import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, Switch, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { useNotification } from '../../../context/NotificationContext';
import { useLangue, LANGUES, tr } from '../../../i18n';
import { useVisite } from '../../../components/Visite';
import Fenetre from '../../../components/Fenetre';
import { ChoixThemes } from '../../../components/BoutonTheme';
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
      icone={<Ionicons name={isPrestataire ? 'person' : 'construct'} size={26} color={ETAT.bleu} />}
      fond="rgba(2, 132, 199, 0.15)"
      titre={isPrestataire ? tr('Je cherche aussi un artisan') : tr('Je suis aussi artisan')}
      sous={isPrestataire ? tr('Passer côté client') : tr('Passer côté artisan pour trouver des clients')}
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

// Apparence : clair ou sombre
function LigneTheme() {
  const { theme } = useTheme();
  const [ouvert, setOuvert] = useState(false);
  return (
    <>
      <LigneMenu icone="contrast" couleur={ETAT.violet} titre={tr('Apparence')} sous={tr(theme.label)} onPress={() => setOuvert(true)} />
      {ouvert && (
        <Fenetre visible titre={tr('Apparence')} onFermer={() => setOuvert(false)} position="centre">
          <ChoixThemes onChoisi={() => setOuvert(false)} />
        </Fenetre>
      )}
    </>
  );
}

/** Langue : grande carte en haut de « Moi » (le réglage le plus utile pour beaucoup). */
export function CarteLangue({ onPress }) {
  const { theme } = useTheme();
  const { t, langue } = useLangue();
  return (
    <TouchableOpacity
      style={[s.langue, { backgroundColor: theme.card, borderColor: theme.primary }]}
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="button"
    >
      <View style={[s.langueIcone, { backgroundColor: theme.primaryGlow }]}>
        <Ionicons name="language" size={32} color={theme.primary} />
      </View>
      <View style={commun.flex}>
        <Text style={[s.langueTitre, { color: theme.textMuted }]}>{t('langue.titre')}</Text>
        <Text style={[s.langueNom, { color: theme.textMain }]}>{LANGUES.find((l) => l.code === langue)?.nom}</Text>
      </View>
      <View style={[s.changer, { backgroundColor: theme.primary }]}>
        <Text style={s.changerTexte}>{tr('Changer')}</Text>
      </View>
    </TouchableOpacity>
  );
}

/** Numéro pas encore vérifié : carte bien visible en haut de « Moi ». Sans email, c'est
    le seul moyen de recevoir un code si le mot de passe est oublié. */
export function CarteVerifierNumero({ user, telephone }) {
  const { theme } = useTheme();
  if (!user || user.telephone_verifie || !user.telephone) return null;
  const occupe = telephone.occupe && !telephone.fenetre;
  return (
    <View style={[s.verifier, { backgroundColor: theme.card, borderColor: ETAT.attention }]}>
      <View style={s.verifierHaut}>
        <Ionicons name="shield-checkmark" size={34} color="#b45309" />
        <View style={commun.flex}>
          <Text style={[s.verifierTitre, { color: theme.textMain }]}>{tr('Protégez votre compte')}</Text>
          <Text style={[s.verifierTexte, { color: theme.textMuted }]}>
            {tr('Si vous oubliez votre mot de passe, un code arrivera sur votre téléphone.')}
          </Text>
        </View>
      </View>
      <TouchableOpacity
        style={s.verifierBouton}
        onPress={telephone.envoyer}
        disabled={telephone.occupe}
        accessibilityRole="button"
      >
        {occupe ? <ActivityIndicator color="#ffffff" /> : <Ionicons name="logo-whatsapp" size={26} color="#ffffff" />}
        <Text style={s.verifierBoutonTexte}>{tr('Vérifier mon numéro')}</Text>
      </TouchableOpacity>
    </View>
  );
}

/** ouvrir(nom) affiche une fenêtre : favoris, avis, transactions, legal, suppression. */
export function MenuReglages({ user, isPrestataire, navigation, ouvrir, telephone }) {
  const { theme } = useTheme();
  const { t } = useLangue();
  const visite = useVisite();
  return (
    <View style={[commun.carte, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <LigneTheme />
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
          <LigneMenu icone="heart" couleur={ETAT.danger} titre={tr('Mes artisans préférés')} onPress={() => ouvrir('favoris')} />
          <LigneMenu
            icone="star"
            couleur={ETAT.attention}
            titre={isPrestataire ? tr('Avis reçus') : tr('Mes avis')}
            onPress={() => ouvrir('avis')}
          />
          <LigneMenu icone="receipt" couleur="#047857" titre={tr('Mes paiements')} onPress={() => ouvrir('transactions')} />
        </>
      )}
      <LigneMenu
        icone="notifications"
        couleur={ETAT.ciel}
        titre={tr('Notifications')}
        onPress={() => navigation.navigate('Notifications')}
      />
      {user && <LigneBiometrie user={user} />}
      <LigneMenu
        icone="shield-checkmark"
        couleur={ETAT.succes}
        titre={tr('Règles et vie privée')}
        onPress={() => ouvrir('legal')}
      />
      {user && (
        <LigneMenu
          icone="trash-outline"
          couleur={ETAT.danger}
          titre={tr('Supprimer mon compte')}
          sous={tr('Tout effacer, pour toujours')}
          onPress={() => ouvrir('suppression')}
        />
      )}
    </View>
  );
}

export function BoutonDeconnexion({ onPress }) {
  return (
    <TouchableOpacity style={s.deconnexion} onPress={onPress} accessibilityRole="button">
      <Ionicons name="log-out-outline" size={28} color={ETAT.danger} />
      <Text style={s.deconnexionTexte}>{tr('Se déconnecter')}</Text>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  bascule: { paddingHorizontal: 14, borderRadius: 22, borderWidth: 1.5, marginTop: 14 },
  verifier: { borderWidth: 2, borderRadius: 22, padding: 14, marginTop: 14, gap: 12 },
  verifierHaut: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  verifierTitre: { fontSize: 19, fontWeight: '900' },
  verifierTexte: { fontSize: TEXTE.normal, lineHeight: 22, marginTop: 2 },
  verifierBouton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 58, borderRadius: 18, backgroundColor: '#b45309' },
  verifierBoutonTexte: { color: '#ffffff', fontWeight: '900', fontSize: TEXTE.corps },
  langue: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 22, borderWidth: 2, marginTop: 14 },
  langueIcone: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  langueTitre: { fontSize: TEXTE.normal, fontWeight: '700' },
  langueNom: { fontSize: 21, fontWeight: '900', marginTop: 2 },
  changer: { minHeight: 48, paddingHorizontal: 16, borderRadius: 24, justifyContent: 'center' },
  changerTexte: { color: '#ffffff', fontWeight: '900', fontSize: TEXTE.normal },
  deconnexion: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 62,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    gap: ESPACE.s,
    marginTop: ESPACE.xl,
  },
  deconnexionTexte: { color: ETAT.danger, fontWeight: '800', fontSize: TEXTE.corps },
});
