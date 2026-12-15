import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Header from '../../components/Header';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import api from '../../api/axios';
import { isCash } from '../../utils/reservation';

import { ESPACE, ETAT, TEXTE, teinte } from '../../theme/mesures';
import { tr } from '../../i18n';
import { unSeul } from '../../utils/unSeul';
const CRITERIA = [
  'Ponctualité irréprochable',
  'Travail propre et soigné',
  'Artisan courtois & poli',
  'Bon rapport qualité/prix',
  'Excellente communication',
];

export default function EvaluerScreen({ navigation, route }) {
  const { reservationId } = route.params || {};
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { showToast } = useNotification();

  const [note, setNote] = useState(5);
  const [commentaire, setCommentaire] = useState('');
  const [selectedTags, setSelectedTags] = useState([]);
  const [loading, setLoading] = useState(false);
  const [reservation, setReservation] = useState(null);
  const [montantPaye, setMontantPaye] = useState('');

  // Paiement en espèces : le client confirme le montant réellement payé
  useEffect(() => {
    if (!reservationId) return;
    api
      .get(`/reservations/${reservationId}/`)
      .then((res) => {
        setReservation(res.data);
        if (Number(res.data?.montant) > 0) setMontantPaye(String(Math.round(Number(res.data.montant))));
      })
      .catch(() => {});
  }, [reservationId]);
  const especes = isCash(reservation?.moyen_paiement);

  // Security guard: Prestataire cannot evaluate his own service
  if (user?.type_compte === 'prestataire') {
    return (
      <View style={[styles.ecran, { backgroundColor: theme.bg }]}>
        <Header title={tr('Évaluation')} showBack={true} navigation={navigation} />
        <View style={styles.garde}>
          <View style={styles.guardIconBox}>
            <Ionicons name="shield-outline" size={40} color="#ef4444" />
          </View>
          <Text style={[styles.guardTitle, { color: theme.textMain }]}>{tr('Action non autorisée')}</Text>
          <Text style={[styles.gardeTexte, { color: theme.textMuted }]}>
            {tr('En tant que prestataire de services, vous ne pouvez pas déposer d\'évaluation sur vos propres interventions. Seul le client bénéficiaire peut attribuer une note.')}
          </Text>
          <TouchableOpacity
            style={[styles.returnBtn, { backgroundColor: theme.primary }]}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.blancGras}>{tr('Retour')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const toggleTag = (tag) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = () => unSeul(`evaluer-${reservationId}`, async () => {
    if (!reservationId) {
      showToast(tr('Aucune réservation sélectionnée.'), 'error');
      return;
    }

    setLoading(true);
    try {
      const fullComment = [
        selectedTags.length > 0 ? `Points forts : ${selectedTags.join(', ')}` : '',
        commentaire.trim(),
      ]
        .filter(Boolean)
        .join('\n\n');

      // Le backend n'accepte les évaluations que via l'action de la réservation
      // (POST /evaluations/ est volontairement refusé).
      const res = await api.post(`/reservations/${reservationId}/evaluer/`, {
        note,
        commentaire: fullComment,
        ...(especes && /^\d+$/.test(montantPaye.replace(/\s/g, '')) ? { montant_paye: montantPaye.replace(/\s/g, '') } : {}),
      });

      const points = res.data?.points_gagnes;
      showToast(
        points != null
          ? tr('Merci ! Votre avis {0}/5 a été publié. +{1} points fidélité', [note, points])
          : tr('Merci ! Votre avis {0}/5 a été publié.', [note]),
        'success'
      );
      navigation.goBack();
    } catch (err) {
      console.warn('[Evaluer] Error:', err);
      showToast(err.response?.data?.error || tr('Erreur lors de l\'envoi de votre évaluation.'), 'error');
    } finally {
      setLoading(false);
    }
  });

  return (
    <View style={[styles.ecran, { backgroundColor: theme.bg }]}>
      <Header
        title={tr('Donner votre avis')}
        showBack={true}
        navigation={navigation}
      />

      <ScrollView contentContainerStyle={[styles.contenu, { paddingBottom: insets.bottom + 90 }]}>
        {/* Rating card */}
        <View style={[styles.ratingCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={[styles.ratingCardTitle, { color: theme.textMain }]}>
            {tr('Quelle note attribuez-vous à cette prestation ?')}
          </Text>

          <View style={styles.starsRow}>
            {[1, 2, 3, 4, 5].map((s) => (
              <TouchableOpacity key={s} onPress={() => setNote(s)} activeOpacity={0.7}>
                <Ionicons
                  name={s <= note ? 'star' : 'star-outline'}
                  size={36}
                  color="#f59e0b"
                />
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.noteLabel, { color: theme.primary }]}>
            {note === 5 && tr('Prestation Exceptionnelle')}
            {note === 4 && tr('Très bien')}
            {note === 3 && tr('Satisfaisant')}
            {note === 2 && tr('Décevant')}
            {note === 1 && tr('Insatisfaisant')}
          </Text>
        </View>

        {/* Quality Badges */}
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={[styles.cardSectionTitle, { color: theme.textMain }]}>{tr('Points forts constatés')}</Text>
          <View style={styles.tagsContainer}>
            {CRITERIA.map((crit) => {
              const isSelected = selectedTags.includes(crit);
              return (
                <TouchableOpacity
                  key={crit}
                  style={[
                    styles.tagChip,
                    isSelected ? { backgroundColor: theme.primary, borderColor: theme.primary } : { backgroundColor: theme.surface, borderColor: theme.border },
                  ]}
                  onPress={() => toggleTag(crit)}
                >
                  <Text
                    style={[styles.tagText, isSelected ? styles.tagTextChoisi : { color: theme.textMain }]}
                  >
                    {tr(crit)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Detailed Comment */}
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={[styles.cardSectionTitle, { color: theme.textMain }]}>{tr('Votre commentaire client')}</Text>
          <TextInput
            style={[
              styles.commentInput,
              { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
            ]}
            placeholder={tr('Partagez votre expérience avec la communauté...')}
            placeholderTextColor={theme.textSub}
            multiline
            numberOfLines={5}
            value={commentaire}
            onChangeText={setCommentaire}
          />
        </View>

        {especes && (
          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.cardSectionTitle, { color: theme.textMain }]}>{tr('Montant payé en espèces')}</Text>
            <Text style={[styles.explication, { color: theme.textMuted }]}>
              {tr('Confirmez le montant que vous avez réellement remis à l’artisan. Cette information reste confidentielle et garantit la protection de votre prestation par Service Market.')}
            </Text>
            <View style={[styles.montantRow, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder }]}>
              <TextInput
                style={[styles.montant, { color: theme.textMain }]}
                keyboardType="number-pad"
                value={montantPaye}
                onChangeText={(v) => setMontantPaye(v.replace(/[^\d]/g, ''))}
                placeholder={tr('Ex : 15000')}
                placeholderTextColor={theme.textSub}
                accessibilityLabel={tr('Montant payé en espèces, en francs CFA')}
              />
              <Text style={[styles.devise, { color: theme.textSub }]}>{tr('FCFA')}</Text>
            </View>
          </View>
        )}

        {/* Submit Button */}
        <TouchableOpacity
          style={[styles.submitBtn, { backgroundColor: theme.primary }]}
          onPress={handleSubmit}
          disabled={loading}
          activeOpacity={0.85}
        >
          {loading ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <View style={styles.ligneBouton}>
              <Ionicons name="send" size={16} color="#ffffff" />
              <Text style={styles.submitBtnText}>{tr('Publier mon évaluation')}</Text>
            </View>
          )}
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  ecran: { flex: 1 },
  garde: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  gardeTexte: { textAlign: 'center', fontSize: TEXTE.normal, marginTop: 6, lineHeight: 18 },
  blancGras: { color: '#ffffff', fontWeight: '800' },
  contenu: { padding: ESPACE.l },
  tagTextChoisi: { color: '#ffffff', fontWeight: '700' },
  explication: { fontSize: TEXTE.secondaire, marginBottom: ESPACE.s + 2, lineHeight: 17 },
  montant: { flex: 1, fontSize: 16, fontWeight: '700', height: 46 },
  devise: { fontWeight: '700' },
  ligneBouton: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.s },
  guardIconBox: {
    backgroundColor: teinte(ETAT.danger, 0.12),
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  guardTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  returnBtn: {
    marginTop: ESPACE.xl,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  ratingCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    alignItems: 'center',
  },
  ratingCardTitle: {
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
  },
  starsRow: {
    flexDirection: 'row',
    gap: 8,
    marginVertical: 16,
  },
  noteLabel: {
    fontSize: 15,
    fontWeight: '800',
  },
  card: {
    marginTop: 14,
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
  },
  cardSectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 10,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  tagText: {
    fontSize: 12,
    fontWeight: '600',
  },
  montantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 12,
    gap: 8,
  },
  commentInput: {
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 12,
    fontSize: 13,
    textAlignVertical: 'top',
    height: 110,
  },
  submitBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 14,
    marginTop: 20,
  },
  submitBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
});
