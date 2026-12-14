"""Requêtes optimisées partagées par les vues (une seule source pour les jointures,
préchargements et agrégats). Objectif : un nombre de requêtes SQL CONSTANT par réponse,
quel que soit le nombre d'éléments renvoyés (pas de requêtes « N+1 »)."""
from django.db.models import Avg, Count, Prefetch, Q

from .models import Atelier, Evaluation, Prestataire, Reservation, Service

# Statistiques publiques d'un prestataire (nombre de services, réservations, note…)
STATS_PRESTATAIRE = {
    'services_count': Count('services', distinct=True),
    'reservations_count': Count('services__reservations', distinct=True),
    'terminees': Count('services__reservations', filter=Q(services__reservations__statut='terminee'), distinct=True),
    'note_moyenne': Avg('services__reservations__evaluation__note'),
}
STATS_VIDES = {'services_count': 0, 'reservations_count': 0, 'terminees': 0, 'note_moyenne': None}


def stats_prestataires(ids):
    """{id prestataire: statistiques} pour plusieurs prestataires, en UNE requête."""
    ids = {i for i in ids if i is not None}
    if not ids:
        return {}
    stats = {pk: dict(STATS_VIDES) for pk in ids}
    for ligne in Prestataire.objects.filter(pk__in=ids).values('pk').annotate(**STATS_PRESTATAIRE):
        pk = ligne.pop('pk')
        stats[pk] = ligne
    return stats


def prestataires_annotes(queryset=None):
    """Prestataires avec leurs statistiques calculées dans la même requête."""
    queryset = Prestataire.objects.all() if queryset is None else queryset
    return (queryset.select_related('user').prefetch_related('portfolio')
            .annotate(**{f'annotated_{cle}': expr for cle, expr in STATS_PRESTATAIRE.items()}))


def services_publics(queryset=None):
    """Services avec catégorie, prestataire, galerie, portfolio et notes, en 3 requêtes."""
    queryset = Service.objects.all() if queryset is None else queryset
    return (queryset.select_related('categorie', 'prestataire__user')
            .prefetch_related('images', 'prestataire__portfolio')
            .annotate(annotated_note_avg=Avg('reservations__evaluation__note'),
                      annotated_nb_notes=Count('reservations__evaluation', distinct=True)))


def ateliers_publics(queryset=None):
    queryset = Atelier.objects.all() if queryset is None else queryset
    return queryset.select_related('prestataire__user').prefetch_related('prestataire__portfolio')


def reservations_detaillees(queryset=None):
    """Réservations prêtes pour ReservationSerializer (parties, paiement, atelier actif).
    Les messages ne sont PAS préchargés : le sérialiseur ne les utilise pas (avant : tous les
    messages de toutes les réservations étaient chargés à chaque liste)."""
    queryset = Reservation.objects.all() if queryset is None else queryset
    return (queryset.select_related('service__prestataire__user', 'client__user', 'paiement')
            .prefetch_related(Prefetch('service__prestataire__ateliers',
                                       queryset=Atelier.objects.filter(est_actif=True),
                                       to_attr='ateliers_actifs')))


def evaluations_detaillees(queryset=None):
    """Évaluations avec leur réservation (service, prestataire, client) en 2 requêtes."""
    queryset = Evaluation.objects.all() if queryset is None else queryset
    return queryset.prefetch_related(Prefetch(
        'reservation', queryset=Reservation.objects.select_related('service__prestataire__user', 'client__user')))
