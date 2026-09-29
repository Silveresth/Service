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
