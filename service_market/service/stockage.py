"""Noms de fichiers des documents sensibles (pièces d'identité, selfies…).

Le nom d'origine (« recto.jpg », « IMG_2024… ») est remplacé par un nom aléatoire
impossible à deviner : l'adresse d'un document ne peut pas être reconstituée.
"""
import os
import uuid

from django.utils.deconstruct import deconstructible


@deconstructible
class NomAleatoire:
    def __init__(self, dossier):
        self.dossier = dossier

    def __call__(self, instance, nom_fichier):
        extension = os.path.splitext(nom_fichier)[1].lower()[:5] or '.jpg'
        return f'{self.dossier}/{uuid.uuid4().hex}{extension}'

    def __eq__(self, autre):
        return isinstance(autre, NomAleatoire) and autre.dossier == self.dossier


# ── Stockage des documents sensibles (pièces d'identité, selfies, RCCM, permis…) ──────────────
# Sur Cloudinary, ils sont envoyés en type « authenticated » dans le dossier « prive/ » : une adresse
# sans signature ne donne rien, et seules les réponses de l'API (propriétaire, administrateur) contiennent
# l'adresse signée. Les documents déjà en ligne (envoyés avant, en type public) restent lisibles.
DOSSIER_PRIVE = 'prive/'


def _stockage_documents_cloudinary():
    import cloudinary
    import cloudinary.uploader
    import cloudinary.utils
    from cloudinary_storage.storage import MediaCloudinaryStorage

    class StockageDocuments(MediaCloudinaryStorage):
        def _save(self, name, content):
            if not name.startswith(DOSSIER_PRIVE):
                name = DOSSIER_PRIVE + name
            return super()._save(name, content)

        def _upload(self, name, content):
            options = {'use_filename': True, 'resource_type': 'image', 'type': 'authenticated', 'tags': self.TAG}
            dossier = os.path.dirname(name)
            if dossier:
                options['folder'] = dossier
            return cloudinary.uploader.upload(content, **options)

        def url(self, name):
            if DOSSIER_PRIVE in name:
                return cloudinary.utils.cloudinary_url(name, type='authenticated', sign_url=True,
                                                       resource_type='image', secure=True)[0]
            return super().url(name)

        def delete(self, name):
            if DOSSIER_PRIVE in name:
                reponse = cloudinary.uploader.destroy(name, type='authenticated', invalidate=True, resource_type='image')
                return reponse.get('result') == 'ok'
            return super().delete(name)

    return StockageDocuments()


def stockage_documents():
    """Stockage des documents sensibles : Cloudinary privé en production, disque local sinon."""
    from django.conf import settings
    from django.core.files.storage import default_storage
    reglages = getattr(settings, 'CLOUDINARY_STORAGE', {}) or {}
    if reglages.get('CLOUD_NAME') and reglages.get('API_KEY'):
        return _stockage_documents_cloudinary()
    return default_storage
