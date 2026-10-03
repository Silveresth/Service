"""Enregistre en éwé et en kabiyè TOUS les textes traduits des écrans, pour que le
bouton « Lire la page » lise la page entière dans la langue choisie, avec la même
voix que le guide (MMS-TTS de Meta — licence CC BY-NC 4.0, voir generer_voix.py).

Les fichiers sont servis par le serveur (service/static/voix/<langue>/<empreinte>.mp3)
et gardés sur le téléphone après la première écoute : l'application ne grossit pas.
La liste des enregistrements disponibles est embarquée : src/i18n/voix/disponibles.json.

Usage : python scripts/generer_voix_textes.py --mms <dossier contenant ewe/ et kbp/> [--langue ee|kbp] [--limite N]
        (une langue par processus pour aller deux fois plus vite ; la liste est refaite à chaque passage)
        (reprend là où il s'était arrêté : les fichiers déjà présents ne sont pas refaits)
"""
import json
import os
import re
import sys
import time

import numpy as np
import soundfile as sf
import torch
from transformers import AutoTokenizer, VitsModel

ICI = os.path.dirname(os.path.abspath(__file__))
I18N = os.path.join(ICI, '..', 'src', 'i18n')
SORTIE = os.path.join(ICI, '..', '..', 'service_market', 'service', 'static', 'voix')
LANGUES = {'ee': 'ewe', 'kbp': 'kbp'}



def verifier_licence():
    """Voix MMS-TTS de Meta : licence CC BY-NC 4.0 (usage NON commercial). Ces fichiers ne doivent
    pas être publiés dans l'application commerciale : uniquement pour une démonstration interne."""
    if '--accepter-licence-non-commerciale' not in sys.argv:
        sys.exit("Refusé : voix MMS-TTS sous licence CC BY-NC 4.0 (non commerciale), interdites dans l'application "
                 "publiée. Utilisez des enregistrements de locuteurs natifs (scripts/voix_natives.py). "
                 "Démonstration interne uniquement : ajoutez --accepter-licence-non-commerciale.")

def empreinte(texte):
    """FNV-1a 32 bits sur les points de code (même calcul que src/services/voix.js)."""
    h = 0x811C9DC5
    for caractere in texte:
        h ^= ord(caractere)
        h = (h * 0x01000193) & 0xFFFFFFFF
    return f'{h:08x}'


def lire(code):
    contenu = open(os.path.join(I18N, 'textes', f'{code}.js'), encoding='utf-8').read()
    return json.loads(re.search(r'export default (\{.*\});', contenu, re.S).group(1))


def main():
    dossier_mms = sys.argv[sys.argv.index('--mms') + 1]
    limite = int(sys.argv[sys.argv.index('--limite') + 1]) if '--limite' in sys.argv else None
    choisie = sys.argv[sys.argv.index('--langue') + 1] if '--langue' in sys.argv else None
    torch.set_num_threads(4 if choisie else 8)
    for code, modele in LANGUES.items():
        if choisie and code != choisie:
            continue
        textes = lire(code)
        dossier = os.path.join(SORTIE, code)
        os.makedirs(dossier, exist_ok=True)
        tokenizer = AutoTokenizer.from_pretrained(os.path.join(dossier_mms, modele))
        model = VitsModel.from_pretrained(os.path.join(dossier_mms, modele)).eval()
        faits = []
        debut = time.time()
        for n, (francais, traduit) in enumerate(list(textes.items())[:limite]):
            nom = empreinte(francais)
            chemin = os.path.join(dossier, f'{nom}.mp3')
            if not os.path.exists(chemin):
                entree = tokenizer(traduit, return_tensors='pt')
                if entree['input_ids'].shape[1] < 2:
                    continue
                torch.manual_seed(0)  # même voix d'un texte à l'autre
                with torch.no_grad():
                    onde = model(**entree).waveform[0].numpy()
                onde = onde / max(1e-6, float(np.abs(onde).max())) * 0.9
                # Parole : mono 16 kHz, compression forte (fichiers de quelques Ko)
                sf.write(chemin, onde, model.config.sampling_rate, format='MP3', subtype='MPEG_LAYER_III',
                         compression_level=0.8)
            faits.append(nom)
            if n % 50 == 0:
                print(f'{code} {n}/{len(textes)} ({time.time() - debut:.0f} s)', flush=True)
        print(f'{code} : {len(faits)} enregistrements', flush=True)
    ecrire_liste()


def ecrire_liste():
    """Liste des enregistrements présents (lue par l'application pour ne demander que ceux qui existent)."""
    disponibles = {}
    for code in LANGUES:
        dossier = os.path.join(SORTIE, code)
        noms = [f[:-4] for f in os.listdir(dossier) if f.endswith('.mp3')] if os.path.isdir(dossier) else []
        valides = {empreinte(k) for k in lire(code)}
        disponibles[code] = sorted(n for n in noms if n in valides)
    with open(os.path.join(I18N, 'voix', 'disponibles.json'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump(disponibles, f, separators=(',', ':'))


if __name__ == '__main__':
    verifier_licence()
    main()
