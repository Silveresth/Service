from django.db import connection
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_http_methods


@require_http_methods(['GET', 'HEAD'])
def index(request):
    return JsonResponse({'service': 'Service Market API'})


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
