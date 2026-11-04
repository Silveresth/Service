// Informations personnelles : lecture (téléphone, quartier) ou modification.
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { useAuth } from '../../../context/AuthContext';
import { useNotification } from '../../../context/NotificationContext';
import BoutonMaPosition from '../../../components/BoutonMaPosition';
import api from '../../../api/axios';
import { ESPACE, RAYON, TEXTE } from '../../../theme/mesures';
import { apiError } from '../../../utils/reservation';
import { CHAMPS_PROFIL, formulaireDepuis } from './constantes';
import commun from './styles';
import { tr } from '../../../i18n';

function Info({ libelle, valeur }) {
  const { theme } = useTheme();
  return (
    <View style={commun.enteteCarte}>
      <Text style={[s.infoLibelle, { color: theme.textMuted }]}>{libelle}</Text>
      <Text style={[s.infoValeur, { color: theme.textMain }]}>{valeur}</Text>
    </View>
  );
}

export default function InfosPersonnelles() {
  const { theme } = useTheme();
  const { user, updateUser } = useAuth();
  const { showToast } = useNotification();
  const [modification, setModification] = useState(false);
  const [form, setForm] = useState(() => formulaireDepuis(user));
  const [envoi, setEnvoi] = useState(false);

  // Le formulaire repart des informations du compte à chaque ouverture
  const basculer = () => {
    if (!modification) setForm(formulaireDepuis(user));
    setModification(!modification);
  };

  const enregistrer = async () => {
    setEnvoi(true);
    try {
      // /auth/me/ est en lecture seule : la mise à jour passe par /comptes/me/
      const res = await api.patch('/comptes/me/', form);
      updateUser(res.data);
      showToast(tr('Votre profil a été mis à jour.'), 'success');
      setModification(false);
    } catch (err) {
      showToast(apiError(err, tr('Erreur lors de la mise à jour.')), 'error');
    } finally {
      setEnvoi(false);
    }
  };

  const couleursChamp = { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain };

  return (
    <View style={[commun.carte, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={commun.enteteCarte}>
        <Text style={[commun.titreCarte, { color: theme.textMain }]}>{tr('Mes informations')}</Text>
        <TouchableOpacity onPress={basculer} style={s.modifier} accessibilityRole="button">
          <Ionicons name={modification ? 'close' : 'pencil'} size={22} color={theme.primary} />
          <Text style={[commun.lien, { color: theme.primary }]}>{modification ? tr('Annuler') : tr('Modifier')}</Text>
        </TouchableOpacity>
      </View>

      {modification ? (
        <View style={s.contenu}>
          {CHAMPS_PROFIL.map((c) => (
            <View key={c.cle}>
              <Text style={[s.libelle, { color: theme.textMuted }]}>{tr(c.label)}</Text>
              <TextInput
                style={[s.champ, couleursChamp]}
                value={form[c.cle]}
                onChangeText={(val) => setForm((f) => ({ ...f, [c.cle]: val }))}
                keyboardType={c.keyboardType}
                autoCapitalize={c.autoCapitalize}
              />
              {c.position && (
                <BoutonMaPosition onPosition={(pos) => setForm((f) => ({ ...f, adresse: pos.adresse || pos.ville || f.adresse }))} />
              )}
            </View>
          ))}
          <TouchableOpacity style={s.enregistrer} onPress={enregistrer} disabled={envoi}>
            <LinearGradient colors={['#047857', '#065f46']} style={s.enregistrerFond}>
              {envoi ? <ActivityIndicator color="#ffffff" /> : <Text style={s.enregistrerTexte}>{tr('Enregistrer')}</Text>}
            </LinearGradient>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={s.contenu}>
          <Info libelle={tr('Téléphone')} valeur={user.telephone || tr('Non renseigné')} />
          <Info libelle={tr('Ville / Quartier')} valeur={user.adresse || tr('Lomé, Togo')} />
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  contenu: { gap: 14, marginTop: ESPACE.m, marginBottom: ESPACE.s },
  modifier: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 48 },
  infoLibelle: { fontSize: TEXTE.corps },
  infoValeur: { fontWeight: '800', fontSize: TEXTE.corps },
  libelle: { fontSize: TEXTE.corps, fontWeight: '800', marginBottom: 6 },
  champ: { borderWidth: 2, borderRadius: RAYON.carte, paddingHorizontal: ESPACE.m + 2, minHeight: 58, fontSize: TEXTE.corps },
  enregistrer: { borderRadius: RAYON.carte, overflow: 'hidden', marginTop: ESPACE.s + 2 },
  enregistrerFond: { minHeight: 60, alignItems: 'center', justifyContent: 'center' },
  enregistrerTexte: { color: '#ffffff', fontWeight: '900', fontSize: 19 },
});
