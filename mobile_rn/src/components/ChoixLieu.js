/* Choix d'un lieu sans manipuler de carte : « Ma position actuelle » (GPS réel) ou
   recherche par nom (quartier, rue, repère, commerce) avec suggestions.
   valeur : { lat, lng, adresse } | null — onChange reçoit le même format. */
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { getCurrentPosition, rechercherLieux } from '../utils/geo';
import { tr } from '../i18n';

export default function ChoixLieu({ label, valeur, onChange, placeholder, proche, autoGps = false }) {
  const { theme } = useTheme();
  const [texte, setTexte] = useState(valeur?.adresse || '');
  const [suggestions, setSuggestions] = useState([]);
  const [recherche, setRecherche] = useState(false);
  // Localisation automatique à l'ouverture : l'indicateur est actif dès le départ
  const [localisation, setLocalisation] = useState(autoGps && !valeur);
  const [erreur, setErreur] = useState('');
  const saisieManuelle = useRef(false);

  // Adresse modifiée de l'extérieur (ex. position trouvée) : on l'affiche
  useEffect(() => {
    if (!saisieManuelle.current) setTexte(valeur?.adresse || '');
  }, [valeur?.adresse]);

  const maPosition = () => {
    setLocalisation(true);
    setErreur('');
    return localiser();
  };

  // Partie asynchrone : l'état n'est modifié qu'après la réponse du GPS
  const localiser = async () => {
    const pos = await getCurrentPosition({ withAddress: true, precise: true });
    setLocalisation(false);
    if (!pos) {
      setErreur(tr('Localisation refusée ou indisponible. Autorisez le GPS.'));
      return;
    }
    saisieManuelle.current = false;
    setSuggestions([]);
    onChange({ lat: pos.lat, lng: pos.lng, adresse: pos.adresse || tr('Ma position'), gps: true, precision: pos.precision });
  };

  useEffect(() => {
    if (autoGps && !valeur) localiser();
  }, []);

  // Suggestions 600 ms après la dernière frappe (limite d'usage du service de cartes)
  useEffect(() => {
    if (!saisieManuelle.current || texte.trim().length < 3) {
      setSuggestions([]);
      return undefined;
    }
    const minuteur = setTimeout(async () => {
      setRecherche(true);
      setSuggestions(await rechercherLieux(texte, proche || valeur));
      setRecherche(false);
    }, 600);
    return () => clearTimeout(minuteur);
  }, [texte]);

  const saisir = (t) => {
    saisieManuelle.current = true;
    setTexte(t);
    // Le texte reste l'adresse affichée ; la position reste celle déjà choisie tant qu'aucune suggestion n'est prise
    onChange(valeur?.lat ? { ...valeur, adresse: t } : { adresse: t });
  };

  const choisir = (lieu) => {
    saisieManuelle.current = false;
    setSuggestions([]);
    onChange(lieu);
  };

  return (
    <View style={{ gap: 8 }}>
      {label ? <Text style={[s.label, { color: theme.textMuted }]}>{tr(label)}</Text> : null}

      <TouchableOpacity
        onPress={maPosition}
        style={[s.gps, { backgroundColor: theme.primaryGlow, borderColor: theme.primary }]}
        accessibilityRole="button"
      >
        {localisation ? <ActivityIndicator color={theme.primary} /> : <Ionicons name="locate" size={18} color={theme.primary} />}
        <Text style={{ color: theme.primary, fontWeight: '800', flex: 1 }}>{tr('Utiliser ma position actuelle')}</Text>
      </TouchableOpacity>

      <View style={[s.champ, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder }]}>
        <Ionicons name="search" size={16} color={theme.textSub} />
        <TextInput
          value={texte}
          onChangeText={saisir}
          placeholder={placeholder || tr('Ou tapez un quartier, une rue, un repère…')}
          placeholderTextColor={theme.textSub}
          style={{ flex: 1, color: theme.textMain, fontSize: 15, paddingVertical: 10 }}
        />
        {recherche ? <ActivityIndicator size="small" color={theme.textSub} /> : null}
      </View>

      {suggestions.length > 0 && (
        <View style={[s.liste, { backgroundColor: theme.card, borderColor: theme.border }]}>
          {suggestions.map((lieu, i) => (
            <TouchableOpacity
              key={`${lieu.lat},${lieu.lng},${i}`}
              onPress={() => choisir(lieu)}
              style={[s.suggestion, i > 0 && { borderTopWidth: 1, borderTopColor: theme.border }]}
            >
              <Ionicons name="location-outline" size={16} color={theme.primary} />
              <Text style={{ color: theme.textMain, flex: 1 }} numberOfLines={2}>{lieu.adresse}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {erreur ? <Text style={{ color: '#ef4444', fontSize: 12 }}>{tr(erreur)}</Text> : null}
      {valeur?.lat ? (
        <View style={s.etat}>
          <Ionicons name="checkmark-circle" size={15} color="#10b981" />
          <Text style={{ color: theme.textSub, fontSize: 12, flex: 1 }}>
            {valeur.gps
              ? tr('Position réelle enregistrée{0}', [valeur.precision ? ` (± ${Math.round(valeur.precision)} m)` : ''])
              : tr('Lieu enregistré')}
          </Text>
        </View>
      ) : (
        <Text style={{ color: theme.textSub, fontSize: 12 }}>{tr('Choisissez votre position ou un lieu dans la liste.')}</Text>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  label: { fontSize: 12, fontWeight: '700' },
  gps: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 12 },
  champ: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12 },
  liste: { borderWidth: 1, borderRadius: 12, overflow: 'hidden' },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12 },
  etat: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
