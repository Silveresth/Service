/* Fenêtres de listes du compte : favoris, avis et transactions. L'écran ne les monte
   qu'une fois ouvertes : chaque liste est donc chargée à l'ouverture. */
import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import Fenetre from '../../../components/Fenetre';
import { Puces } from '../../../components/ui';
import api from '../../../api/axios';
import { useTheme } from '../../../context/ThemeContext';
import { useNotification } from '../../../context/NotificationContext';
import { telechargerReleve } from '../../../services/releve';
import { ESPACE, ETAT, TEXTE } from '../../../theme/mesures';
import { extractList, getMediaUrl } from '../../../utils/reservation';
import EtatListe from './EtatListe';
import commun from './styles';
import { tr } from '../../../i18n';

/** Charge `url` au montage de la fenêtre. */
function useListe(url) {
  const [liste, setListe] = useState([]);
  const [chargement, setChargement] = useState(true);
  useEffect(() => {
    let actif = true;
    api
      .get(url)
      .then((res) => actif && setListe(extractList(res.data)))
      .catch(() => actif && setListe([]))
      .finally(() => actif && setChargement(false));
    return () => {
      actif = false;
    };
  }, [url]);
  return { liste, setListe, chargement };
}

export function FenetreFavoris({ visible, onFermer }) {
  const { theme } = useTheme();
  const { showToast } = useNotification();
  const { liste, setListe, chargement } = useListe('/favoris/');

  const retirer = async (prestataireId) => {
    try {
      await api.post('/favoris/toggle/', { prestataire: prestataireId });
      setListe((prev) => prev.filter((f) => f.prestataire !== prestataireId));
      showToast(tr('Artisan retiré des favoris.'), 'info');
    } catch {
      showToast(tr('Impossible de retirer ce favori.'), 'error');
    }
  };

  return (
    <Fenetre visible={visible} titre={tr('Mes Favoris')} onFermer={onFermer} position="centre">
      <EtatListe chargement={chargement} vide={liste.length === 0} icone="heart-outline" texte={tr('Aucun artisan favori')}>
        <ScrollView style={[commun.liste, s.listeCourte]}>
          {liste.map((fav) => {
            const p = fav.prestataire_details || {};
            const nom = `${p.user?.first_name || ''} ${p.user?.last_name || ''}`.trim() || p.user?.username || 'Artisan favori';
            return (
              <View key={fav.id} style={[commun.ligneListe, { borderBottomColor: theme.border }]}>
                {p.photo_url ? (
                  <Image source={{ uri: getMediaUrl(p.photo_url) }} style={s.photo} />
                ) : (
                  <Ionicons name="person-circle" size={32} color={theme.primary} />
                )}
                <View style={commun.flex}>
                  <Text style={[s.gras, { color: theme.textMain }]}>{tr(nom)}</Text>
                  {!!p.specialite && <Text style={[commun.texteSecondaire, { color: theme.textMuted }]}>{tr(p.specialite)}</Text>}
                </View>
                <TouchableOpacity onPress={() => retirer(fav.prestataire)}>
                  <Ionicons name="heart-dislike" size={20} color={ETAT.danger} />
                </TouchableOpacity>
              </View>
            );
          })}
        </ScrollView>
      </EtatListe>
    </Fenetre>
  );
}

export function FenetreAvis({ visible, onFermer, isPrestataire }) {
  const { theme } = useTheme();
  const { liste, chargement } = useListe('/evaluations/mes_evaluations/');
  return (
    <Fenetre visible={visible} titre={isPrestataire ? tr('Avis reçus') : tr('Mes avis')} onFermer={onFermer} position="centre">
      <EtatListe chargement={chargement} vide={liste.length === 0} icone="star-outline" texte={tr('Aucune évaluation pour le moment')}>
        <ScrollView style={commun.liste}>
          {liste.map((rev) => (
            <View key={rev.id} style={[commun.ligneListe, s.enHaut, { borderBottomColor: theme.border }]}>
              <View style={commun.flex}>
                <Text style={[s.gras, { color: theme.textMain }]}>
                  {rev.service_nom || tr('Prestation')} — {isPrestataire ? rev.client : rev.prestataire}
                </Text>
                <Text style={s.etoiles}>
                  {'★'.repeat(rev.note || 0)}
                  {'☆'.repeat(Math.max(0, 5 - (rev.note || 0)))}
                </Text>
                {!!rev.commentaire && <Text style={[commun.texteSecondaire, s.espaceHaut, { color: theme.textMuted }]}>{rev.commentaire}</Text>}
                <Text style={[s.date, s.espaceHaut, { color: theme.textSub }]}>
                  {rev.date_eval ? new Date(rev.date_eval).toLocaleDateString('fr-FR') : ''}
                </Text>
              </View>
            </View>
          ))}
        </ScrollView>
      </EtatListe>
    </Fenetre>
  );
}

export function FenetreBloques({ visible, onFermer }) {
  const { theme } = useTheme();
  const { showToast } = useNotification();
  const { liste, setListe, chargement } = useListe('/blocages/');

  const debloquer = async (id) => {
    try {
      await api.delete(`/blocages/${id}/`);
      setListe((prev) => prev.filter((b) => b.compte.id !== id));
      showToast(tr('Personne débloquée.'), 'success');
    } catch {
      showToast(tr('Déblocage impossible.'), 'error');
    }
  };

  return (
    <Fenetre visible={visible} titre={tr('Personnes bloquées')} onFermer={onFermer} position="centre">
      <EtatListe chargement={chargement} vide={liste.length === 0} icone="ban-outline" texte={tr('Vous n’avez bloqué personne')}>
        <ScrollView style={commun.liste}>
          {liste.map(({ compte }) => (
            <View key={compte.id} style={[commun.ligneListe, { borderBottomColor: theme.border }]}>
              <Ionicons name="person-circle" size={32} color={theme.textSub} />
              <Text style={[commun.flex, s.gras, { color: theme.textMain }]}>
                {`${compte.first_name || ''} ${compte.last_name || ''}`.trim() || compte.username}
              </Text>
              <TouchableOpacity onPress={() => debloquer(compte.id)} hitSlop={8} accessibilityRole="button">
                <Text style={[s.gras, { color: theme.primary }]}>{tr('Débloquer')}</Text>
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      </EtatListe>
    </Fenetre>
  );
}

const STATUT_TRANSACTION = {
  confirme: { libelle: 'Confirmé', couleur: ETAT.succes },
  echoue: { libelle: 'Échoué', couleur: ETAT.danger },
  a_rembourser: { libelle: 'À rembourser', couleur: ETAT.attention },
  rembourse: { libelle: 'Remboursé', couleur: ETAT.bleu },
};
const PERIODES = [
  { valeur: 'semaine', label: '7 jours' },
  { valeur: 'mois', label: '30 jours' },
  { valeur: 'annee', label: '12 mois' },
  { valeur: null, label: 'Tout' },
];
const EN_ATTENTE = { libelle: 'En attente', couleur: ETAT.attention };

export function FenetreTransactions({ visible, onFermer }) {
  const { theme } = useTheme();
  const { showToast } = useNotification();
  const { liste, chargement } = useListe('/paiements/');
  const [releve, setReleve] = useState(null); // format en cours de préparation
  const [periode, setPeriode] = useState('mois');

  const telecharger = async (format) => {
    setReleve(format);
    try {
      await telechargerReleve({ periode, format });
    } catch (e) {
      showToast(e?.message || tr('Impossible de télécharger le relevé.'), 'error');
    } finally {
      setReleve(null);
    }
  };

  return (
    <Fenetre visible={visible} titre={tr('Mes transactions')} onFermer={onFermer} position="centre">
      <Puces options={PERIODES} valeur={periode} onChange={setPeriode} />
      <View style={s.formats}>
        {[['pdf', 'document-text-outline', 'Relevé PDF'], ['csv', 'grid-outline', 'Tableur (CSV)']].map(([format, icone, libelle]) => (
          <TouchableOpacity
            key={format}
            style={[commun.bouton, s.format, { borderColor: theme.border, backgroundColor: theme.surface }]}
            onPress={() => telecharger(format)}
            disabled={!!releve}
            accessibilityRole="button"
          >
            {releve === format ? <ActivityIndicator size="small" color={theme.primary} /> : <Ionicons name={icone} size={18} color={theme.primary} />}
            <Text style={[s.boutonTexte, { color: theme.textMain }]}>{tr(libelle)}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <EtatListe chargement={chargement} vide={liste.length === 0} icone="card-outline" texte={tr('Aucune transaction')}>
        <ScrollView style={commun.liste}>
          {liste.map((tx) => {
            const statut = STATUT_TRANSACTION[tx.statut] || EN_ATTENTE;
            return (
              <View key={tx.id} style={[commun.ligneListe, { borderBottomColor: theme.border }]}>
                <View style={commun.flex}>
                  <Text style={[s.montant, { color: theme.textMain }]}>
                    {Number(tx.montant_total || 0).toLocaleString('fr-FR')} {tr('FCFA')}
                  </Text>
                  <Text style={[s.date, s.espaceHaut2, { color: theme.textMuted }]}>
                    {String(tx.methode || '').toUpperCase()} · {tx.transaction_ref || '—'}
                  </Text>
                  <Text style={[s.date, { color: theme.textSub }]}>
                    {tx.date_paiement ? new Date(tx.date_paiement).toLocaleString('fr-FR') : ''}
                  </Text>
                </View>
                <Text style={[s.statut, { color: statut.couleur }]}>{tr(statut.libelle)}</Text>
              </View>
            );
          })}
        </ScrollView>
      </EtatListe>
    </Fenetre>
  );
}

const s = StyleSheet.create({
  listeCourte: { maxHeight: 300 },
  photo: { width: 32, height: 32, borderRadius: 16 },
  gras: { fontWeight: '700' },
  enHaut: { alignItems: 'flex-start' },
  etoiles: { color: ETAT.attention, marginTop: 2 },
  espaceHaut: { marginTop: 4 },
  espaceHaut2: { marginTop: 2 },
  date: { fontSize: TEXTE.petit },
  montant: { fontWeight: '800' },
  statut: { fontWeight: '800', fontSize: TEXTE.petit },
  boutonTexte: { fontWeight: '700', fontSize: TEXTE.normal },
  formats: { flexDirection: 'row', gap: ESPACE.s, marginTop: ESPACE.s },
  format: { flex: 1 },
});
