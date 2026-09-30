import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Modal,
  TextInput,
  Dimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Header from '../../components/Header';
import { SkeletonBlock, SkeletonCard } from '../../components/Skeleton';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import api from '../../api/axios';
import GPSNavigationModal from '../../components/GPSNavigationModal';
import ReservationRapide from '../../components/ReservationRapide';
import { nomPrestataire, noteAffichee } from '../../utils/reservation';

import { tr } from '../../i18n';
const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function ServiceDetailScreen({ navigation, route }) {
  const [serviceRapide, setServiceRapide] = useState(null);
  const { id } = route.params || {};
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { showToast } = useNotification();

  const [service, setService] = useState(null);
  const [evaluations, setEvaluations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [liked, setLiked] = useState(false);
  const [activeTab, setActiveTab] = useState('description'); // 'description' | 'prestataire' | 'avis'
  const [atelier, setAtelier] = useState(null);
  const [gpsDestination, setGpsDestination] = useState(null);

  // Reporting modal
  const [showReport, setShowReport] = useState(false);
  const [reportMotif, setReportMotif] = useState('Tarif abusif');
  const [reportJustification, setReportJustification] = useState('');
  const [reportLoading, setReportLoading] = useState(false);

  // (loading vaut true au départ ; pour un autre service, voir enChargement plus bas)
  useEffect(() => {
    if (!id) return;
    Promise.all([
      api.get(`/services/${id}/`),
      api.get(`/evaluations/?service=${id}`).catch(() => ({ data: [] })),
    ])
      .then(([sRes, eRes]) => {
        setService(sRes.data);
        const evals = eRes.data?.results || eRes.data || [];
        setEvaluations(Array.isArray(evals) ? evals : []);
      })
      .catch((err) => console.warn('[ServiceDetail] Fetch error:', err))
      .finally(() => setLoading(false));
  }, [id]);

  // Check favorite status
  useEffect(() => {
    if (!user || !service?.prestataire?.id) return;
    api.get('/favoris/')
      .then((res) => {
        const list = res.data || [];
        const isFav = list.some((f) => f.prestataire === service.prestataire.id);
        setLiked(isFav);
      })
      .catch(() => {});
  }, [service, user]);

  // Load provider atelier
  useEffect(() => {
    if (!service?.prestataire?.id) return;
    api.get('/ateliers/', { params: { prestataire: service.prestataire.id } })
      .then((res) => {
        const list = res.data?.results || res.data || [];
        const match = list.find((a) => a.est_actif && a.prestataire?.id === service.prestataire.id);
        if (match) setAtelier(match);
      })
      .catch(() => {});
  }, [service]);

  const toggleFavorite = async () => {
    if (!user) {
      showToast(tr('Connectez-vous pour ajouter aux favoris'), 'info');
      navigation.navigate('Login');
      return;
    }
    try {
      const res = await api.post('/favoris/toggle/', { prestataire: service.prestataire.id });
      if (res.data?.status === 'added') {
        setLiked(true);
        showToast(tr('Ajouté aux favoris'), 'success');
      } else {
        setLiked(false);
        showToast(tr('Retiré des favoris'), 'info');
      }
    } catch (err) {
      console.warn('[ServiceDetail] Fav error:', err);
    }
  };

  const handleSendReport = async () => {
    if (!reportJustification.trim()) {
      showToast(tr('Veuillez fournir une justification'), 'warning');
      return;
    }
    setReportLoading(true);
    try {
      await api.post('/signalements/', {
        prestataire: service.prestataire.id,
        motif: reportMotif,
        justification: reportJustification.trim(),
      });
      setShowReport(false);
      setReportJustification('');
      showToast(tr('Signalement transmis à notre équipe.'), 'success');
    } catch (err) {
      showToast(err.response?.data?.error || tr('Erreur lors du signalement.'), 'error');
    } finally {
      setReportLoading(false);
    }
  };

  // Chargement : premier affichage, ou service affiché différent de celui demandé
  const enChargement = loading || (!!service && String(service.id) !== String(id));
  if (enChargement) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg }}>
        <Header title={tr('Service')} showBack navigation={navigation} />
        <View style={{ padding: 16, gap: 14 }}>
          <SkeletonBlock height={220} radius={18} />
          <SkeletonBlock width="70%" height={20} />
          <SkeletonBlock width="40%" height={14} />
          <SkeletonCard lines={3} avatar />
          <SkeletonCard lines={2} />
        </View>
      </View>
    );
  }

  if (!service) {
    return (
      <View style={[styles.centerLoading, { backgroundColor: theme.bg }]}>
        <Ionicons name="alert-circle-outline" size={44} color={theme.textSub} style={{ marginBottom: 12 }} />
        <Text style={[styles.errorTitle, { color: theme.textMain }]}>{tr('Service introuvable')}</Text>
        <TouchableOpacity
          style={[styles.backBtn, { backgroundColor: theme.primary, marginTop: 16 }]}
          onPress={() => navigation.goBack()}
        >
          <Text style={{ color: '#ffffff', fontWeight: '700' }}>{tr('Retour')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const avgNote = evaluations.length
    ? (evaluations.reduce((acc, curr) => acc + curr.note, 0) / evaluations.length).toFixed(1)
    : noteAffichee(service.note_avg || service.prestataire?.note_moyenne);

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header
        title={service.nom || service.titre}
        showBack={true}
        navigation={navigation}
        rightAction={
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity
              style={[styles.topActionBtn, { backgroundColor: theme.card, borderColor: theme.border }]}
              onPress={toggleFavorite}
            >
              <Ionicons
                name={liked ? 'heart' : 'heart-outline'}
                size={20}
                color={liked ? '#ef4444' : theme.textMain}
              />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.topActionBtn, { backgroundColor: theme.card, borderColor: theme.border }]}
              onPress={() => setShowReport(true)}
            >
              <Ionicons name="flag-outline" size={18} color={theme.textSub} />
            </TouchableOpacity>
          </View>
        }
      />

      <ScrollView contentContainerStyle={{ paddingBottom: 110 }}>
        {/* Hero Image */}
        <View style={styles.imageBanner}>
          {service.image_url || service.image ? (
            <Image source={{ uri: service.image_url || service.image }} style={styles.bannerImage} contentFit="cover" />
          ) : (
            <View style={[styles.bannerPlaceholder, { backgroundColor: theme.surface }]}>
              <Ionicons name="construct" size={54} color={theme.textSub} />
            </View>
          )}

          {/* Price overlay banner */}
          <LinearGradient
            colors={['transparent', 'rgba(0,0,0,0.85)']}
            style={styles.imageGradientOverlay}
          >
            <View>
              <Text style={styles.overlayCategory}>{service.categorie?.nom || tr('Prestation')}</Text>
              <Text style={styles.overlayTitle}>{service.nom || tr(service.titre)}</Text>
            </View>
            <View style={styles.overlayPriceBadge}>
              <Text style={styles.overlayPrice}>
                {typeof service.prix === 'number' ? tr('{0} FCFA', [Number(service.prix).toLocaleString('fr-FR')]) : (service.prix || tr('Sur devis'))}
              </Text>
            </View>
          </LinearGradient>
        </View>


        {/* Tab Selector */}
        <View style={[styles.tabBar, { borderBottomColor: theme.border }]}>
          <TouchableOpacity
            style={[styles.tabItem, activeTab === 'description' && { borderBottomColor: theme.primary, borderBottomWidth: 2 }]}
            onPress={() => setActiveTab('description')}
          >
            <Text style={[styles.tabText, { color: activeTab === 'description' ? theme.primary : theme.textMuted }]}>
              {tr('Description')}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabItem, activeTab === 'prestataire' && { borderBottomColor: theme.primary, borderBottomWidth: 2 }]}
            onPress={() => setActiveTab('prestataire')}
          >
            <Text style={[styles.tabText, { color: activeTab === 'prestataire' ? theme.primary : theme.textMuted }]}>
              {tr('Prestataire')}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabItem, activeTab === 'avis' && { borderBottomColor: theme.primary, borderBottomWidth: 2 }]}
            onPress={() => setActiveTab('avis')}
          >
            <Text style={[styles.tabText, { color: activeTab === 'avis' ? theme.primary : theme.textMuted }]}>
              {tr('Avis (')}{evaluations.length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Tab 1: Description */}
        {activeTab === 'description' && (
          <View style={styles.tabContent}>
            <View style={[styles.infoCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.cardTitle, { color: theme.textMain }]}>{tr('À propos de cette prestation')}</Text>
              <Text style={[styles.bodyText, { color: theme.textMuted, marginTop: 8 }]}>
                {service.description || tr('Aucune description détaillée n\'est disponible pour ce service.')}
              </Text>

              <View style={styles.featuresList}>
                <View style={styles.featureRow}>
                  <Ionicons name="checkmark-circle" size={18} color="#10b981" />
                  <Text style={[styles.featureText, { color: theme.textMain }]}>{tr('Intervention garantie et sécurisée')}</Text>
                </View>
                <View style={styles.featureRow}>
                  <Ionicons name="checkmark-circle" size={18} color="#10b981" />
                  <Text style={[styles.featureText, { color: theme.textMain }]}>{tr('Paiement après validation du devis')}</Text>
                </View>
                <View style={styles.featureRow}>
                  <Ionicons name="checkmark-circle" size={18} color="#10b981" />
                  <Text style={[styles.featureText, { color: theme.textMain }]}>{tr('Matériel professionnel adapté')}</Text>
                </View>
              </View>
            </View>
          </View>
        )}

        {/* Tab 2: Prestataire */}
        {activeTab === 'prestataire' && (
          <View style={styles.tabContent}>
            <View style={[styles.infoCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <View style={styles.providerCardHeader}>
                <View style={styles.providerAvatarBox}>
                  <Ionicons name="person" size={28} color="#ffffff" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.providerCardName, { color: theme.textMain }]}>
                    {nomPrestataire(service.prestataire)}
                  </Text>
                  {service.prestataire?.statut_verification === 'verifie' ? (
                    <View style={styles.verifiedRow}>
                      <Ionicons name="shield-checkmark" size={16} color="#10b981" />
                      <Text style={{ color: '#10b981', fontSize: 12, fontWeight: '700' }}>{tr('Identité vérifiée')}</Text>
                    </View>
                  ) : (
                    <Text style={{ color: theme.textSub, fontSize: 12, marginTop: 2 }}>
                      {service.prestataire?.specialite || tr('Artisan')}
                    </Text>
                  )}
                </View>
                <View style={styles.ratingBadge}>
                  <Ionicons name="star" size={14} color="#f59e0b" />
                  <Text style={{ color: '#f59e0b', fontWeight: '800', fontSize: 13 }}>{avgNote || tr('Nouveau')}</Text>
                </View>
              </View>

              <Text style={[styles.bodyText, { color: theme.textMuted, marginTop: 14 }]}>
                {[
                  service.prestataire?.specialite,
                  service.prestataire?.annees_experience ? `${service.prestataire.annees_experience} an(s) d'expérience` : null,
                  service.prestataire?.ville,
                  service.prestataire?.reservations_count ? `${service.prestataire.reservations_count} réservation(s)` : null,
                ].filter(Boolean).join(' · ') || tr('Informations non renseignées par le prestataire.')}
              </Text>

              {atelier && (
                <View style={[styles.atelierBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                  <Ionicons name="storefront" size={22} color={theme.primary} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.atelierTitle, { color: theme.textMain }]}>{tr(atelier.nom)}</Text>
                    <Text style={{ color: theme.textMuted, fontSize: 12 }}>{atelier.adresse}</Text>
                  </View>
                  {!!atelier.latitude && !!atelier.longitude && (
                    <TouchableOpacity
                      onPress={() =>
                        setGpsDestination({
                          latitude: atelier.latitude,
                          longitude: atelier.longitude,
                          nom: atelier.nom,
                          adresse: atelier.adresse,
                          telephone: atelier.telephone,
                        })
                      }
                    >
                      <Ionicons name="navigate-circle" size={30} color="#10b981" />
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>
          </View>
        )}

        {/* Tab 3: Avis */}
        {activeTab === 'avis' && (
          <View style={styles.tabContent}>
            <View style={[styles.ratingSummaryCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.ratingHuge, { color: theme.textMain }]}>{avgNote || '—'}</Text>
              <View style={{ flexDirection: 'row', gap: 4, marginVertical: 6 }}>
                {[1, 2, 3, 4, 5].map((s) => (
                  <Ionicons key={s} name={avgNote && s <= Math.round(avgNote) ? 'star' : 'star-outline'} size={18} color="#f59e0b" />
                ))}
              </View>
              <Text style={{ color: theme.textMuted, fontSize: 13 }}>{tr('Basé sur')} {evaluations.length} {tr('avis vérifiés')}</Text>
            </View>

            {evaluations.length === 0 ? (
              <View style={{ alignItems: 'center', paddingVertical: 24 }}>
                <Text style={{ color: theme.textMuted, fontSize: 14 }}>{tr('Aucun avis pour l\'instant.')}</Text>
              </View>
            ) : (
              <View style={{ gap: 10, marginTop: 12 }}>
                {evaluations.map((ev, idx) => (
                  <View key={idx} style={[styles.reviewCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
                    <View style={styles.reviewHeader}>
                      <Text style={[styles.reviewerName, { color: theme.textMain }]}>
                        {ev.client_nom || ev.client || tr('Client')}
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 2 }}>
                        {[...Array(Number(ev.note) || 0)].map((_, i) => (
                          <Ionicons key={i} name="star" size={12} color="#f59e0b" />
                        ))}
                      </View>
                    </View>
                    <Text style={[styles.reviewComment, { color: theme.textMuted }]}>{ev.commentaire}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* Fixed Bottom Action Bar */}
      <View
        style={[
          styles.bottomActionBar,
          {
            backgroundColor: theme.headerBg,
            borderTopColor: theme.border,
            paddingBottom: insets.bottom + 10,
          },
        ]}
      >
        <TouchableOpacity
          style={[styles.chatBtn, { backgroundColor: theme.card, borderColor: theme.border }]}
          onPress={() => {
            if (!user) {
              showToast(tr('Connectez-vous pour échanger avec l’artisan'), 'info');
              navigation.navigate('Login');
              return;
            }
            navigation.navigate('Chat', { prestataireId: service.prestataire?.id });
          }}
        >
          <Ionicons name="chatbubbles-outline" size={20} color={theme.textMain} />
          <Text style={[styles.chatBtnText, { color: theme.textMain }]}>{tr('Message')}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.bookMainBtn}
          onPress={() => {
            if (!user) {
              showToast(tr('Connectez-vous pour réserver cette prestation'), 'info');
              navigation.navigate('Login');
              return;
            }
            setServiceRapide(service);
          }}
          activeOpacity={0.85}
        >
          <LinearGradient
            colors={['#10b981', '#059669']}
            style={styles.bookGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <Ionicons name="calendar-outline" size={18} color="#ffffff" />
            <Text style={styles.bookMainBtnText}>{tr('Réserver ce service')}</Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>

      {/* Signalement Modal */}
      <Modal visible={showReport} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.reportModal, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={[styles.modalTitle, { color: theme.textMain }]}>{tr('Signaler ce prestataire')}</Text>
              <TouchableOpacity onPress={() => setShowReport(false)}>
                <Ionicons name="close" size={22} color={theme.textSub} />
              </TouchableOpacity>
            </View>

            <Text style={{ color: theme.textMuted, fontSize: 13, marginBottom: 12 }}>
              {tr('Aidez-nous à garantir des prestations irréprochables au Togo.')}
            </Text>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
              {['Tarif abusif', 'Comportement inapproprié', 'Travail non conforme', 'Faux profil / arnaque', 'Autre'].map((m) => (
                <TouchableOpacity
                  key={m}
                  onPress={() => setReportMotif(m)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 7,
                    borderRadius: 10,
                    borderWidth: 1.5,
                    borderColor: reportMotif === m ? '#ef4444' : theme.border,
                    backgroundColor: reportMotif === m ? 'rgba(239,68,68,0.12)' : theme.surface,
                  }}
                >
                  <Text style={{ color: reportMotif === m ? '#ef4444' : theme.textMain, fontSize: 12, fontWeight: '700' }}>{tr(m)}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <TextInput
              style={[
                styles.reportInput,
                { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
              ]}
              placeholder={tr('Expliquez la situation...')}
              placeholderTextColor={theme.textSub}
              multiline
              numberOfLines={4}
              value={reportJustification}
              onChangeText={setReportJustification}
            />

            <TouchableOpacity
              style={styles.reportSendBtn}
              onPress={handleSendReport}
              disabled={reportLoading}
            >
              <LinearGradient colors={['#ef4444', '#b91c1c']} style={styles.bookGradient}>
                {reportLoading ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={{ color: '#ffffff', fontWeight: '800' }}>{tr('Envoyer le signalement')}</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      <GPSNavigationModal destination={gpsDestination} onClose={() => setGpsDestination(null)} />
      <ReservationRapide service={serviceRapide} onClose={() => setServiceRapide(null)} navigation={navigation} />
    </View>
  );
}

const styles = StyleSheet.create({
  centerLoading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  backBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 14,
  },
  topActionBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageBanner: {
    height: 230,
    position: 'relative',
    overflow: 'hidden',
  },
  bannerImage: {
    width: '100%',
    height: '100%',
  },
  bannerPlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageGradientOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 16,
    paddingTop: 40,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  overlayCategory: {
    color: '#34d399',
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  overlayTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
    marginTop: 2,
    maxWidth: SCREEN_WIDTH * 0.6,
  },
  overlayPriceBadge: {
    backgroundColor: '#10b981',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  overlayPrice: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    paddingHorizontal: 16,
  },
  tabItem: {
    flex: 1,
    paddingVertical: 14,
    alignItems: 'center',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '700',
  },
  tabContent: {
    padding: 16,
  },
  infoCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 22,
  },
  featuresList: {
    marginTop: 16,
    gap: 10,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  featureText: {
    fontSize: 13,
    fontWeight: '600',
  },
  providerCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  providerAvatarBox: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#0284c7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  providerCardName: {
    fontSize: 16,
    fontWeight: '800',
  },
  verifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
  },
  atelierBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
    marginTop: 16,
  },
  atelierTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  ratingSummaryCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    alignItems: 'center',
  },
  ratingHuge: {
    fontSize: 40,
    fontWeight: '900',
  },
  reviewCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  reviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  reviewerName: {
    fontSize: 13,
    fontWeight: '700',
  },
  reviewComment: {
    fontSize: 13,
    lineHeight: 18,
  },
  bottomActionBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 12,
  },
  chatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 16,
    borderWidth: 1,
    gap: 6,
  },
  chatBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  bookMainBtn: {
    flex: 1,
    borderRadius: 16,
    overflow: 'hidden',
  },
  bookGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 8,
  },
  bookMainBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    padding: 20,
  },
  reportModal: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  reportInput: {
    borderWidth: 1.5,
    borderRadius: 16,
    padding: 14,
    fontSize: 14,
    textAlignVertical: 'top',
    height: 100,
    marginBottom: 16,
  },
  reportSendBtn: {
    borderRadius: 16,
    overflow: 'hidden',
  },
});
