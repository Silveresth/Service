/* Mes prestations (prestataire) : ajout, recherche, filtre de visibilité, et pour chaque
   prestation : afficher / masquer, modifier, supprimer. */
import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator, RefreshControl, TextInput } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Header from '../../components/Header';
import SkeletonList from '../../components/Skeleton';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../theme/mesures';
import api from '../../api/axios';
import { tr } from '../../i18n';
import { unSeul } from '../../utils/unSeul';

function BoutonAction({ icone, texte, couleur, fond, onPress, chargement }) {
  const { theme } = useTheme();
  return (
    <TouchableOpacity style={[s.action, { backgroundColor: fond }]} onPress={onPress} disabled={chargement}>
      {chargement ? (
        <ActivityIndicator size="small" color={theme.primary} />
      ) : (
        <>
          <Ionicons name={icone} size={16} color={couleur} />
          <Text style={[s.actionTexte, { color: couleur }]}>{texte}</Text>
        </>
      )}
    </TouchableOpacity>
  );
}

function CarteService({ service: svc, basculement, onBasculer, onModifier, onSupprimer }) {
  const { theme } = useTheme();
  const masque = svc.disponibilite === false;
  const image = svc.image_url || svc.image;
  const prix = typeof svc.prix === 'number' ? tr('{0} FCFA', [svc.prix.toLocaleString('fr-FR')]) : svc.prix || tr('Sur devis');
  return (
    <View style={[s.carte, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={s.haut}>
        <View style={s.image}>
          {image ? (
            <Image source={{ uri: image }} style={s.plein} />
          ) : (
            <View style={[s.plein, s.centre, { backgroundColor: theme.surface }]}>
              <Ionicons name="construct" size={22} color={theme.textSub} />
            </View>
          )}
        </View>
        <View style={s.flex}>
          <Text style={[s.titre, { color: theme.textMain }]} numberOfLines={1}>{svc.nom || tr(svc.titre)}</Text>
          <Text style={[s.categorie, { color: theme.textMuted }]}>{svc.categorie?.nom || tr('Général')}</Text>
          <Text style={[s.prix, { color: theme.primary }]}>{prix}</Text>
          <Text style={[s.etat, { color: masque ? ETAT.attention : ETAT.succes }]}>{masque ? tr('● Masqué') : tr('● Visible')}</Text>
        </View>
      </View>
      <View style={[s.actions, { borderTopColor: theme.border }]}>
        <BoutonAction
          icone={masque ? 'eye-outline' : 'eye-off-outline'}
          texte={masque ? tr('Afficher') : tr('Masquer')}
          couleur={theme.textMain}
          fond={theme.surface}
          onPress={onBasculer}
          chargement={basculement}
        />
        <BoutonAction icone="create-outline" texte={tr('Modifier')} couleur={theme.textMain} fond={theme.surface} onPress={onModifier} />
        <BoutonAction icone="trash-outline" texte={tr('Supprimer')} couleur={ETAT.danger} fond={teinte(ETAT.danger, 0.15)} onPress={onSupprimer} />
      </View>
    </View>
  );
}

export default function MesServicesScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { showToast, showConfirm } = useNotification();

  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [filterDispo, setFilterDispo] = useState('all'); // all | active | hidden
  const [togglingId, setTogglingId] = useState(null);

  // Endpoint dédié : uniquement les services du prestataire connecté
  const fetchMyServices = useCallback(
    () =>
      api
        .get('/services/mes_services/')
        .then((res) => setServices(Array.isArray(res.data) ? res.data : res.data?.results || []))
        .catch((err) => {
          console.warn('[MesServices] Fetch error:', err?.message);
          setServices([]);
        })
        .finally(() => {
          setLoading(false);
          setRefreshing(false);
        }),
    [user?.id] // eslint-disable-line react-hooks/exhaustive-deps -- relire quand le compte change
  );
  const rafraichir = () => {
    setRefreshing(true);
    fetchMyServices();
  };

  useEffect(() => {
    fetchMyServices();
  }, [fetchMyServices]);

  // Recharger au retour sur l'écran (après ajout / modification d'un service)
  useEffect(() => navigation.addListener('focus', () => fetchMyServices()), [navigation, fetchMyServices]);

  const toggleDisponibilite = (svc) => unSeul(`service-${svc.id}`, async () => {
    setTogglingId(svc.id);
    try {
      const res = await api.patch(`/services/${svc.id}/`, { disponibilite: !svc.disponibilite });
      setServices((prev) => prev.map((x) => (x.id === svc.id ? { ...x, disponibilite: res.data.disponibilite } : x)));
      showToast(res.data.disponibilite ? tr('Service visible par les clients') : tr('Service masqué'), 'info');
    } catch {
      showToast(tr('Impossible de changer la visibilité.'), 'error');
    } finally {
      setTogglingId(null);
    }
  });

  const handleDeleteService = (serviceId) => unSeul(`service-${serviceId}`, async () => {
    if (!(await showConfirm(tr('Voulez-vous vraiment supprimer cette prestation ?'), tr('Suppression')))) return;
    try {
      await api.delete(`/services/${serviceId}/`);
      showToast(tr('Service supprimé avec succès'), 'info');
      setServices((prev) => prev.filter((x) => x.id !== serviceId));
    } catch {
      showToast(tr('Impossible de supprimer ce service'), 'error');
    }
  });

  const totalActifs = services.filter((x) => x.disponibilite !== false).length;
  const totalMasques = services.filter((x) => x.disponibilite === false).length;
  const q = search.trim().toLowerCase();
  const filtered = services.filter((x) => {
    if (filterDispo === 'active' && x.disponibilite === false) return false;
    if (filterDispo === 'hidden' && x.disponibilite !== false) return false;
    if (q && !(x.nom?.toLowerCase().includes(q) || x.categorie?.nom?.toLowerCase().includes(q))) return false;
    return true;
  });
  const filtres = [
    { id: 'all', label: tr('Tous ({0})', [services.length]) },
    { id: 'active', label: tr('Actifs ({0})', [totalActifs]) },
    { id: 'hidden', label: tr('Masqués ({0})', [totalMasques]) },
  ];

  return (
    <View style={[s.ecran, { backgroundColor: theme.bg }]}>
      <Header title={tr('Mes Prestations')} showBack navigation={navigation} onRefresh={rafraichir} />

      <ScrollView
        contentContainerStyle={[s.contenu, { paddingBottom: insets.bottom + 90 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={rafraichir} tintColor={theme.primary} />}
      >
        <TouchableOpacity style={s.ajouter} onPress={() => navigation.navigate('AjouterService')} activeOpacity={0.85}>
          <LinearGradient colors={[ETAT.succes, '#059669']} style={s.ajouterFond} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
            <Ionicons name="add-circle" size={20} color="#ffffff" />
            <Text style={s.ajouterTexte}>{tr('Ajouter une nouvelle prestation')}</Text>
          </LinearGradient>
        </TouchableOpacity>

        {/* Recherche & filtres de visibilité */}
        {services.length > 0 && (
          <>
            <View style={[s.recherche, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder }]}>
              <Ionicons name="search" size={16} color={theme.textSub} />
              <TextInput
                style={[s.saisie, { color: theme.textMain }]}
                placeholder={tr('Rechercher un service ou une catégorie…')}
                placeholderTextColor={theme.textSub}
                value={search}
                onChangeText={setSearch}
              />
            </View>
            <View style={s.filtres}>
              {filtres.map((f) => {
                const choisi = filterDispo === f.id;
                return (
                  <TouchableOpacity
                    key={f.id}
                    style={[s.filtre, choisi ? { backgroundColor: theme.primary, borderColor: theme.primary } : { backgroundColor: theme.card, borderColor: theme.border }]}
                    onPress={() => setFilterDispo(f.id)}
                  >
                    <Text style={[s.filtreTexte, choisi ? s.blanc : { color: theme.textMain }]}>{f.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}

        {loading ? (
          <SkeletonList count={4} lines={2} avatar />
        ) : filtered.length === 0 ? (
          <View style={[s.vide, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Ionicons name="construct-outline" size={44} color={theme.textSub} />
            <Text style={[s.videTitre, { color: theme.textMain }]}>{services.length === 0 ? tr('Aucun service publié') : tr('Aucun service ne correspond')}</Text>
            <Text style={[s.videTexte, { color: theme.textMuted }]}>
              {services.length === 0 ? tr('Commencez à proposer vos compétences aux clients togolais dès maintenant.') : tr('Modifiez la recherche ou le filtre.')}
            </Text>
          </View>
        ) : (
          <View style={s.liste}>
            {filtered.map((svc) => (
              <CarteService
                key={svc.id}
                service={svc}
                basculement={togglingId === svc.id}
                onBasculer={() => toggleDisponibilite(svc)}
                onModifier={() => navigation.navigate('AjouterService', { serviceId: svc.id, service: svc })}
                onSupprimer={() => handleDeleteService(svc.id)}
              />
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  ecran: { flex: 1 },
  flex: { flex: 1 },
  centre: { alignItems: 'center', justifyContent: 'center' },
  plein: { width: '100%', height: '100%' },
  contenu: { padding: ESPACE.l },
  recherche: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.s, borderWidth: 1.5, borderRadius: RAYON.champ, paddingHorizontal: ESPACE.m, marginBottom: ESPACE.s + 2 },
  saisie: { flex: 1, fontSize: 14, height: 42 },
  filtres: { flexDirection: 'row', gap: ESPACE.s, marginBottom: 14 },
  filtre: { flex: 1, alignItems: 'center', paddingVertical: ESPACE.s, borderRadius: RAYON.moyen, borderWidth: 1 },
  filtreTexte: { fontSize: TEXTE.secondaire, fontWeight: '700' },
  blanc: { color: '#ffffff' },
  ajouter: { borderRadius: 18, overflow: 'hidden', marginBottom: ESPACE.l },
  ajouterFond: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, gap: ESPACE.s },
  ajouterTexte: { color: '#ffffff', fontSize: TEXTE.corps, fontWeight: '800' },
  vide: { borderRadius: 22, borderWidth: 1, padding: 30, alignItems: 'center', marginTop: ESPACE.xl },
  videTitre: { fontSize: TEXTE.titre, fontWeight: '800', marginTop: ESPACE.s + 2 },
  videTexte: { fontSize: TEXTE.normal, textAlign: 'center', marginTop: ESPACE.xs },
  liste: { gap: 14 },
  carte: { borderRadius: ESPACE.xl, borderWidth: 1, padding: 14 },
  haut: { flexDirection: 'row', gap: ESPACE.m, alignItems: 'center' },
  image: { width: 64, height: 64, borderRadius: 14, overflow: 'hidden' },
  titre: { fontSize: TEXTE.corps, fontWeight: '700' },
  categorie: { fontSize: TEXTE.secondaire, marginTop: 2 },
  prix: { fontSize: 14, fontWeight: '800', marginTop: ESPACE.xs },
  etat: { fontSize: TEXTE.petit, fontWeight: '800', marginTop: ESPACE.xs },
  actions: { flexDirection: 'row', gap: ESPACE.s + 2, marginTop: ESPACE.m, paddingTop: ESPACE.s + 2, borderTopWidth: 1 },
  action: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: ESPACE.s, borderRadius: RAYON.moyen, gap: 6 },
  actionTexte: { fontWeight: '700', fontSize: TEXTE.normal },
});
