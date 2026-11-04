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
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- localisation automatique, une fois à l'ouverture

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
  }, [texte]); // eslint-disable-line react-hooks/exhaustive-deps -- recherche relancée par la saisie seulement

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
    <View style={s.pile}>
      {label ? <Text style={[s.label, { color: theme.textMuted }]}>{tr(label)}</Text> : null}

      <TouchableOpacity
        onPress={maPosition}
        style={[s.gps, { backgroundColor: theme.primaryGlow, borderColor: theme.primary }]}
        accessibilityRole="button"
      >
        {localisation ? <ActivityIndicator color={theme.primary} /> : <Ionicons name="locate" size={26} color={theme.primary} />}
        <Text style={[s.maPosition, { color: theme.primary }]}>{tr('Utiliser ma position actuelle')}</Text>
      </TouchableOpacity>

      <View style={[s.champ, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder }]}>
        <Ionicons name="search" size={24} color={theme.textSub} />
        <TextInput
          value={texte}
          onChangeText={saisir}
          placeholder={placeholder || tr('Ou tapez un quartier, une rue, un repère…')}
          placeholderTextColor={theme.textSub}
          style={[s.saisie, { color: theme.textMain }]}
        />
        {recherche ? <ActivityIndicator size="small" color={theme.textSub} /> : null}
      </View>

      {suggestions.length > 0 && (
        <View style={[s.liste, { backgroundColor: theme.card, borderColor: theme.border }]}>
          {suggestions.map((lieu, i) => (
            <TouchableOpacity
              key={`${lieu.lat},${lieu.lng},${i}`}
              onPress={() => choisir(lieu)}
              style={[s.suggestion, i > 0 && [s.separee, { borderTopColor: theme.border }]]}
            >
              <Ionicons name="location-outline" size={24} color={theme.primary} />
              <Text style={[s.flex, s.suggestionTexte, { color: theme.textMain }]} numberOfLines={2}>{lieu.adresse}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {erreur ? <Text style={s.erreur}>{tr(erreur)}</Text> : null}
      {valeur?.lat ? (
        <View style={s.etat}>
          <Ionicons name="checkmark-circle" size={22} color="#059669" />
          <Text style={[s.petit, s.flex, { color: theme.textSub }]}>
            {valeur.gps
              ? tr('Position réelle enregistrée{0}', [valeur.precision ? ` (± ${Math.round(valeur.precision)} m)` : ''])
              : tr('Lieu enregistré')}
          </Text>
        </View>
      ) : (
        <Text style={[s.petit, { color: theme.textSub }]}>{tr('Choisissez votre position ou un lieu dans la liste.')}</Text>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  pile: { gap: 10 },
  maPosition: { fontWeight: '800', flex: 1, fontSize: 18 },
  saisie: { flex: 1, fontSize: 18, paddingVertical: 12 },
  separee: { borderTopWidth: 1 },
  erreur: { color: '#ef4444', fontSize: 16, fontWeight: '700' },
  petit: { fontSize: 15 },
  label: { fontSize: 18, fontWeight: '800' },
  gps: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 2, borderRadius: 16, minHeight: 58, paddingHorizontal: 14 },
  champ: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 2, borderRadius: 16, minHeight: 58, paddingHorizontal: 14 },
  liste: { borderWidth: 1.5, borderRadius: 16, overflow: 'hidden' },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, padding: 12 },
  suggestionTexte: { fontSize: 17 },
  etat: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
