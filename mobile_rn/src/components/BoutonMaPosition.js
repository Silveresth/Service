/* « Utiliser ma position actuelle » : remplit une adresse à partir du GPS réel. */
import React, { useState } from 'react';
import { Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useNotification } from '../context/NotificationContext';
import { getCurrentPosition } from '../utils/geo';
import { tr } from '../i18n';

/** onPosition({ lat, lng, adresse, ville, precision }) est appelé avec la position trouvée. */
export default function BoutonMaPosition({ onPosition, style }) {
  const { theme } = useTheme();
  const { showToast } = useNotification();
  const [recherche, setRecherche] = useState(false);

  const localiser = async () => {
    setRecherche(true);
    const pos = await getCurrentPosition({ withAddress: true, precise: true });
    setRecherche(false);
    if (!pos) {
      showToast(tr('Localisation refusée ou indisponible. Autorisez le GPS.'), 'warning');
      return;
    }
    onPosition(pos);
  };

  return (
    <TouchableOpacity
      onPress={localiser}
      disabled={recherche}
      accessibilityRole="button"
      style={[
        { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, marginTop: 8 },
        { backgroundColor: theme.primaryGlow, borderColor: theme.primary },
        style,
      ]}
    >
      {recherche ? <ActivityIndicator color={theme.primary} /> : <Ionicons name="locate" size={18} color={theme.primary} />}
      <Text style={{ color: theme.primary, fontWeight: '800' }}>{tr('Utiliser ma position actuelle')}</Text>
    </TouchableOpacity>
  );
}
