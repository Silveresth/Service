/* Fenêtres de « Ma formule » : paiement Mobile Money, recharge du portefeuille et dossier
   entreprise. Montées à l'ouverture : chaque saisie repart du numéro du compte. */
import React, { useState } from 'react';
import { Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import Fenetre from '../../../components/Fenetre';
import { useTheme } from '../../../context/ThemeContext';
import { useAuth } from '../../../context/AuthContext';
import { ESPACE, ETAT, RAYON, TEXTE } from '../../../theme/mesures';
import { NOM_PLAN } from './constantes';
import ChoixReseau from '../../../components/ChoixReseau';
import { tr } from '../../../i18n';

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
export function FenetrePaiementAbonnement({ plan, duree, montant, envoi, onFermer, onPayer }) {
  const { theme } = useTheme();
  const { user } = useAuth();
  const [telephone, setTelephone] = useState(user?.telephone || '');
  const [reseau, setReseau] = useState('FLOOZ');
  const prix = Number(montant || 0).toLocaleString('fr-FR');
  const payer = async () => {
    if (await onPayer(telephone, reseau)) onFermer();
  };
  return (
    <Fenetre visible titre={tr('Paiement de la formule')} onFermer={onFermer}>
      <Text style={[s.resume, { color: theme.textMuted }]}>
        {tr('Formule sélectionnée :')}{' '}
        <Text style={[s.gras, { color: theme.primary }]}>
          {tr(NOM_PLAN[plan])} — {prix} {tr('FCFA')} {duree === 'semaine' ? tr('pour 7 jours') : tr('pour 30 jours')}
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
    <Fenetre visible titre={tr('Recharger mon portefeuille')} onFermer={onFermer}>
      <Champ libelle={tr('Montant (FCFA) *')} placeholder={tr('Ex: 5000')} keyboardType="numeric" value={montant} onChangeText={setMontant} />
      <Text style={[s.libelle, { color: theme.textMain }]}>{tr('Réseau Mobile Money *')}</Text>
      <ChoixReseau valeur={reseau} onChoisir={setReseau} ordre={['FLOOZ', 'TMONEY']} />
      <Champ libelle={tr('Numéro de téléphone *')} placeholder={tr('Ex: 90 00 00 00')} keyboardType="phone-pad" value={telephone} onChangeText={setTelephone} />
      <Valider texte={tr('Recharger')} couleur={ETAT.succes} envoi={envoi} onPress={valider} />
    </Fenetre>
  );
}

/** Dossier entreprise : raison sociale, RCCM, NIF et photo du RCCM. onEnvoyer(FormData) → true si envoyé. */
export function FenetreEntreprise({ etat, envoi, onFermer, onEnvoyer }) {
  const { theme } = useTheme();
  const [raison, setRaison] = useState(etat?.raison_sociale || '');
  const [rccm, setRccm] = useState('');
  const [nif, setNif] = useState('');
  const [photo, setPhoto] = useState(null);
  const choisirPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (!res.canceled && res.assets?.[0]) setPhoto(res.assets[0]);
  };
  const envoyer = async () => {
    const fd = new FormData();
    fd.append('raison_sociale', raison.trim());
    fd.append('rccm', rccm.trim());
    fd.append('nif', nif.trim());
    if (photo) fd.append('document_rccm', { uri: photo.uri, name: 'rccm.jpg', type: photo.mimeType || 'image/jpeg' });
    if (await onEnvoyer(fd)) onFermer();
  };
  return (
    <Fenetre visible titre={tr('Vérifier mon entreprise')} onFermer={onFermer}>
      <Text style={[s.resume, { color: theme.textMuted }]}>
        {tr('La formule Entreprise est réservée aux sociétés enregistrées. Un administrateur vérifie votre RCCM et votre NIF, en général sous 48 heures.')}
      </Text>
      <Champ libelle={tr('Raison sociale *')} placeholder={tr('Ex : BTP Construction Lomé SARL')} value={raison} onChangeText={setRaison} />
      <Champ libelle={tr('Numéro RCCM *')} placeholder={tr('Ex : TG-LOM-2024-B-1234')} autoCapitalize="characters" value={rccm} onChangeText={setRccm} />
      <Champ libelle={tr('NIF *')} placeholder={tr('Numéro d’identification fiscale')} keyboardType="number-pad" value={nif} onChangeText={setNif} />
      <TouchableOpacity style={[s.photo, { borderColor: theme.inputBorder, backgroundColor: theme.inputBg }]} onPress={choisirPhoto}>
        {photo ? (
          <Image source={{ uri: photo.uri }} style={s.apercu} contentFit="cover" />
        ) : (
          <Text style={[s.gras, { color: theme.primary }]}>{tr('Ajouter une photo du RCCM *')}</Text>
        )}
      </TouchableOpacity>
      <Valider texte={tr('Envoyer le dossier')} couleur="#7c3aed" envoi={envoi} onPress={envoyer} />
    </Fenetre>
  );
}

const s = StyleSheet.create({
  photo: { borderWidth: 1.5, borderStyle: 'dashed', borderRadius: RAYON.champ, height: 120, alignItems: 'center', justifyContent: 'center', marginBottom: ESPACE.l, overflow: 'hidden' },
  apercu: { width: '100%', height: '100%' },
  gras: { fontWeight: '800' },
  resume: { fontSize: TEXTE.normal, marginBottom: 14 },
  libelle: { fontSize: TEXTE.normal, fontWeight: '700', marginBottom: 6 },
  champ: { borderWidth: 1.5, borderRadius: RAYON.champ, paddingHorizontal: 14, height: 46, fontSize: 14, marginBottom: ESPACE.l },
  valider: { paddingVertical: 14, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: ESPACE.xs },
  validerTexte: { color: '#ffffff', fontWeight: '800', fontSize: TEXTE.corps },
});
