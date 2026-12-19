from django.urls import path
from rest_framework.routers import DefaultRouter
from .views import (
    AuthViewSet, CompteViewSet, ServiceViewSet, ReservationViewSet,
    PrestataireViewSet, AtelierViewSet, CategorieViewSet, AdminViewSet,
    EvaluationViewSet, NotificationViewSet, initier_paiement, initier_paiement_abonnement, initier_recharge_solde, paygate_callback, verifier_paiement, SmartMatchViewSet,
    mes_points_fidelite, prestataire_profil, rapport_pdf_admin, ajouter_points, chatbot_view, DemandeRetraitViewSet,
    SignalementViewSet, FavoriViewSet, FCMViewSet, appliquer_code_promo, PaiementViewSet,
    DevisViewSet, sms_entrant, download_apk, BlocageViewSet, SignalementContenuViewSet
)
from .views_split.formules import (
    offres_publiques, ma_formule, souscrire_formule, dossier_entreprise, echanger_recompense,
)

router = DefaultRouter()
router.register('auth',          AuthViewSet,         basename='auth')
router.register('comptes',       CompteViewSet,       basename='compte')
router.register('services',      ServiceViewSet,      basename='service')
router.register('reservations',  ReservationViewSet,  basename='reservation')
router.register('prestataires',  PrestataireViewSet,  basename='prestataire')
router.register('ateliers',      AtelierViewSet,      basename='atelier')
router.register('categories',    CategorieViewSet,    basename='categorie')
router.register('evaluations',   EvaluationViewSet,   basename='evaluation')
router.register('notifications', NotificationViewSet, basename='notification')
router.register('smart-match',   SmartMatchViewSet,   basename='smartmatch')
router.register('retraits',      DemandeRetraitViewSet, basename='retrait')
router.register('signalements',  SignalementViewSet,  basename='signalement')
router.register('signalements-contenu', SignalementContenuViewSet, basename='signalement-contenu')
router.register('blocages',      BlocageViewSet,      basename='blocage')
router.register('favoris',       FavoriViewSet,       basename='favori')
router.register('fcm',           FCMViewSet,          basename='fcm')
router.register('admin',         AdminViewSet,        basename='admin')
router.register('paiements',     PaiementViewSet,     basename='paiement')
router.register('devis',         DevisViewSet,        basename='devis')

urlpatterns = router.urls + [
    path('paiement/initier/',       initier_paiement,     name='paiement-initier'),
    path('paiement/abonnement/initier/', initier_paiement_abonnement, name='paiement-abonnement-initier'),
    path('paiement/recharge/initier/', initier_recharge_solde, name='paiement-recharge-initier'),
    path('paiement/callback/',      paygate_callback,     name='paiement-callback'),
    path('paiement/statut/',        verifier_paiement,    name='paiement-statut'),
    path('offres/',                 offres_publiques,     name='offres'),
    path('formule/',                ma_formule,           name='formule'),
    path('formule/souscrire/',      souscrire_formule,    name='formule-souscrire'),
    path('formule/entreprise/',     dossier_entreprise,   name='formule-entreprise'),
    path('fidelite/echanger/',      echanger_recompense,  name='fidelite-echanger'),
    path('fidelite/mes-points/',    mes_points_fidelite,  name='fidelite-points'),
    path('fidelite/ajouter-points/', ajouter_points,      name='fidelite-ajouter-points'),
    path('fidelite/appliquer-code/', appliquer_code_promo, name='fidelite-appliquer-code'),
    path('admin/rapport-pdf/',      rapport_pdf_admin,    name='admin-rapport-pdf'),
    path('prestataire/profil/',      prestataire_profil,   name='prestataire-profil'),
    path('chatbot/',                chatbot_view,         name='chatbot'),
    path('sms/entrant/',            sms_entrant,          name='sms-entrant'),
    path('download-apk/',           download_apk,         name='download-apk'),
]
