from django.conf import settings
from django.db import connection
from django.http import JsonResponse
from django.shortcuts import render
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_http_methods


@require_http_methods(['GET', 'HEAD'])
def index(request):
    return JsonResponse({'service': 'Service Market API'})


def _page_publique(request, gabarit):
    return render(request, gabarit, {'contact': settings.CONTACT_EMAIL})


@require_http_methods(['GET', 'HEAD'])
def politique_confidentialite(request):
    """Politique de confidentialité : adresse déclarée dans la Play Console (publique, sans connexion)."""
    return _page_publique(request, 'public/politique_confidentialite.html')


@require_http_methods(['GET', 'HEAD'])
def suppression_compte(request):
    """Demande de suppression de compte hors de l'application : adresse déclarée dans la Play Console."""
    return _page_publique(request, 'public/suppression_compte.html')


@never_cache
@require_http_methods(['GET', 'HEAD'])
def ping(request):
    """Maintien en éveil : appelé toutes les 10 minutes par un service de tâches
    planifiées (cron-job.org…) et au démarrage du site web et de l'application,
    pour que l'hébergeur ne mette pas le serveur en veille. La requête SQL
    garde aussi la base active. Public, sans authentification ni donnée."""
    try:
        with connection.cursor() as curseur:
            curseur.execute('SELECT 1')
        base = 'ok'
    except Exception:
        base = 'indisponible'
    return JsonResponse(
        {'status': 'ok' if base == 'ok' else 'degrade', 'base': base, 'heure': timezone.now().isoformat()},
        status=200 if base == 'ok' else 503,
    )
