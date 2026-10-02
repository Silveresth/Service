/* Programme de fidélité (clients) : points, niveau, bons de livraison à échanger, à venir. */
import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { Ecran, Carte, Titre, Bouton, Vide, Chargement, Statut, Ligne, erreurApi } from '../../components/ui';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import { ESPACE, TEXTE } from '../../theme/mesures';
import api from '../../api/axios';
import { tr } from '../../i18n';

export default function FideliteScreen({ navigation }) {
  const { theme } = useTheme();
  const { showToast, showConfirm } = useNotification();
  const [donnees, setDonnees] = useState(null);
  const [erreur, setErreur] = useState('');
  const [rafraichir, setRafraichir] = useState(false);
  const [echange, setEchange] = useState(null); // code de la récompense en cours d'échange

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

  const echanger = async (r) => {
    if (!(await showConfirm(tr('Échanger {0} points contre « {1} » ?', [r.cout, tr(r.titre)]), tr('Échanger')))) return;
    setEchange(r.code);
    try {
      const res = await api.post('/fidelite/echanger/', { recompense: r.code });
      setDonnees(res.data);
      showToast(tr('Bon ajouté : il sera déduit de votre prochaine livraison.'), 'success');
    } catch (err) {
      showToast(erreurApi(err), 'error');
    } finally {
      setEchange(null);
    }
  };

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
    <Ecran
      navigation={navigation}
      titre={tr('Mes récompenses')}
      onRefresh={() => {
        setRafraichir(true);
        charger();
      }}
      refreshing={rafraichir}
    >
      {/* Solde et niveau */}
      <Carte style={s.solde}>
        <Ionicons name="gift" size={34} color={donnees.niveau_color} />
        <Text style={[s.points, { color: theme.textMain }]}>{donnees.points}</Text>
        <Text style={[s.gras, { color: theme.textMuted }]}>{tr('points disponibles')}</Text>
        <Statut texte={tr('Niveau {0}', [tr(donnees.niveau_label)])} couleur="orange" />
        <View style={[s.piste, { backgroundColor: theme.surface }]}>
          <View style={[s.progression, { width: `${donnees.progress_pct}%`, backgroundColor: donnees.niveau_color }]} />
        </View>
        <Text style={[s.petit, { color: theme.textSub }]}>
          {donnees.next_level_points
            ? tr('{0} points gagnés — niveau suivant à {1}', [donnees.points_gagnes, donnees.next_level_points])
            : tr('{0} points gagnés — niveau maximum', [donnees.points_gagnes])}
        </Text>
      </Carte>

      {/* Bons de livraison déjà gagnés */}
      {donnees.credit_livraison > 0 && (
        <Carte style={s.ligne}>
          <Ionicons name="bicycle" size={22} color={theme.primary} />
          <Text style={[s.flex, s.titre, { color: theme.textMain }]}>
            {tr('{0} FCFA de bons de livraison, déduits automatiquement de vos prochaines livraisons.', [donnees.credit_livraison.toLocaleString('fr-FR')])}
          </Text>
        </Carte>
      )}

      {/* Récompenses */}
      <Titre sous={tr('Échangez vos points contre des bons de livraison')}>{tr('Récompenses')}</Titre>
      {donnees.recompenses.map((r) => (
        <Carte key={r.code} style={!r.disponible && s.attenue}>
          <View style={s.ligne}>
            <Ionicons name={r.credit >= 2500 ? 'diamond' : 'pricetag'} size={22} color={theme.primary} />
            <View style={s.flex}>
              <Text style={[s.titre, { color: theme.textMain }]}>{tr(r.titre)}</Text>
              <Text style={[s.petit, { color: theme.textSub }]}>{tr('{0} points', [r.cout])}</Text>
            </View>
          </View>
          {r.disponible ? (
            <Bouton titre={tr('Échanger')} chargement={echange === r.code} style={s.bouton} onPress={() => echanger(r)} />
          ) : (
            <Ligne icone="lock-closed-outline">{tr('Encore {0} points', [r.cout - donnees.points])}</Ligne>
          )}
        </Carte>
      ))}

      {/* À venir */}
      <Titre>{tr('Bientôt')}</Titre>
      {donnees.a_venir.map((texte) => (
        <Carte key={texte} style={s.ligne}>
          <Ionicons name="time-outline" size={20} color={theme.textSub} />
          <Text style={[s.flex, { color: theme.textMuted }]}>{tr(texte)}</Text>
          <Statut texte={tr('Bientôt')} couleur="bleu" />
        </Carte>
      ))}

      {/* Comment gagner des points */}
      <Titre>{tr('Comment gagner des points')}</Titre>
      <Carte>
        {donnees.comment_gagner.map((g) => (
          <View key={g.action} style={s.gain}>
            <Text style={[s.flex, { color: theme.textMuted }]}>{tr(g.action)}</Text>
            <Text style={[s.gainPoints, { color: theme.primary }]}>+{g.points}</Text>
          </View>
        ))}
      </Carte>
    </Ecran>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  gras: { fontWeight: '700' },
  petit: { fontSize: TEXTE.secondaire },
  solde: { alignItems: 'center', gap: ESPACE.xs },
  points: { fontSize: 34, fontWeight: '900' },
  piste: { height: 8, alignSelf: 'stretch', borderRadius: 4, marginTop: ESPACE.s + 2, overflow: 'hidden' },
  progression: { height: '100%' },
  attenue: { opacity: 0.6 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.s + 2 },
  titre: { fontWeight: '800' },
  bouton: { paddingVertical: ESPACE.s + 2 },
  gain: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: ESPACE.xs },
  gainPoints: { fontWeight: '900' },
});
