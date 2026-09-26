"""Tâches d'arrière-plan légères (push FCM, emails, SMS).

Un pool borné remplace les threads créés à la volée pour chaque notification :
sous forte charge, le nombre de threads (et de connexions sortantes) reste
plafonné au lieu de croître sans limite. Pour une montée en charge importante,
remplacer par une vraie file de tâches (Celery / RQ + Redis).
"""
import logging
from concurrent.futures import ThreadPoolExecutor

from django.db import close_old_connections

logger = logging.getLogger(__name__)

_pool = ThreadPoolExecutor(max_workers=4, thread_name_prefix='sm-taches')


def _executer(fn, args, kwargs):
    try:
        fn(*args, **kwargs)
    except Exception as e:
        logger.error(f"[Tâche] {getattr(fn, '__name__', fn)} a échoué : {e}")
    finally:
        # Chaque tâche libère sa connexion base de données
        close_old_connections()


def lancer(fn, *args, **kwargs):
    """Exécute fn en arrière-plan sans bloquer la requête HTTP."""
    _pool.submit(_executer, fn, args, kwargs)
