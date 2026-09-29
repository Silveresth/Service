/* Programme de fidélité (clients) : points, niveau, récompenses à utiliser et à venir. */
import React, { useCallback, useState } from 'react';
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { Ecran, Carte, Titre, Bouton, Vide, Chargement, Statut, Ligne, erreurApi } from '../../components/ui';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/axios';
import { tr } from '../../i18n';

export default function FideliteScreen({ navigation }) {
  const { theme } = useTheme();
  const { user } = useAuth();
  const [donnees, setDonnees] = useState(null);
  const [erreur, setErreur] = useState('');
  const [rafraichir, setRafraichir] = useState(false);
  const formuleActive = user?.client_abonnement?.type_abonnement === 'drive';

  const charger = useCallback(async () => {
    try {
      const r = await api.get('/fidelite/mes-points/');
      setDonnees(r.data);
      setErreur('');
    } catch (err) {
      setErreur(erreurApi(err));
    } finally {
      setRafraichir(false);
    }
  }, []);

  useFocusEffect(useCallback(() => void charger(), [charger]));

  if (erreur && !donnees) {
    return (
      <Ecran navigation={navigation} titre={tr('Mes récompenses')}>
        <Vide icone="gift-outline" texte={tr(erreur)} />
      </Ecran>
    );
  }
  if (!donnees) {
    return (
      <Ecran navigation={navigation} titre={tr('Mes récompenses')}>
        <Chargement />
      </Ecran>
    );
  }

  return (
    <Ecran navigation={navigation} titre={tr('Mes récompenses')} onRefresh={() => { setRafraichir(true); charger(); }} refreshing={rafraichir}>
      {/* Solde et niveau */}
      <Carte style={{ alignItems: 'center', gap: 4 }}>
        <Ionicons name="gift" size={34} color={donnees.niveau_color} />
        <Text style={{ color: theme.textMain, fontSize: 34, fontWeight: '900' }}>{donnees.points}</Text>
        <Text style={{ color: theme.textMuted, fontWeight: '700' }}>{tr('points disponibles')}</Text>
        <Statut texte={tr('Niveau {0}', [tr(donnees.niveau_label)])} couleur="orange" />
        <View style={{ height: 8, alignSelf: 'stretch', borderRadius: 4, backgroundColor: theme.surface, marginTop: 10, overflow: 'hidden' }}>
          <View style={{ width: `${donnees.progress_pct}%`, height: '100%', backgroundColor: donnees.niveau_color }} />
        </View>
        <Text style={{ color: theme.textSub, fontSize: 12 }}>
          {donnees.next_level_points
            ? tr('{0} points gagnés — niveau suivant à {1}', [donnees.points_gagnes, donnees.next_level_points])
            : tr('{0} points gagnés — niveau maximum', [donnees.points_gagnes])}
        </Text>
      </Carte>

      {/* Récompenses */}
      <Titre sous={tr('Échangez vos points contre une réduction')}>{tr('Récompenses')}</Titre>
      {donnees.recompenses.map((r) => (
        <Carte key={r.code} style={{ opacity: r.disponible ? 1 : 0.6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Ionicons name={r.reduction === 100 ? 'diamond' : 'pricetag'} size={22} color={theme.primary} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.textMain, fontWeight: '800' }}>{tr(r.titre)}</Text>
              <Text style={{ color: theme.textSub, fontSize: 12 }}>{tr('{0} points', [r.cout])}</Text>
            </View>
          </View>
          {r.disponible ? (
            <Bouton
              titre={formuleActive ? tr('Formule Plus déjà active') : tr('Utiliser')}
              desactive={formuleActive}
              style={{ paddingVertical: 10 }}
              onPress={() => navigation.navigate('AbonnementClient', { recompense: r })}
            />
          ) : (
            <Ligne icone="lock-closed-outline">{tr('Encore {0} points', [r.cout - donnees.points])}</Ligne>
          )}
        </Carte>
      ))}

      {/* À venir */}
      <Titre>{tr('Bientôt')}</Titre>
      {donnees.a_venir.map((texte) => (
        <Carte key={texte} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Ionicons name="time-outline" size={20} color={theme.textSub} />
          <Text style={{ color: theme.textMuted, flex: 1 }}>{tr(texte)}</Text>
          <Statut texte={tr('Bientôt')} couleur="bleu" />
        </Carte>
      ))}

      {/* Comment gagner des points */}
      <Titre>{tr('Comment gagner des points')}</Titre>
      <Carte>
        {donnees.comment_gagner.map((g) => (
          <View key={g.action} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
            <Text style={{ color: theme.textMuted, flex: 1 }}>{tr(g.action)}</Text>
            <Text style={{ color: theme.primary, fontWeight: '900' }}>+{g.points}</Text>
          </View>
        ))}
      </Carte>
    </Ecran>
  );
}
