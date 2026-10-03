"""Génère les enregistrements éwé et kabiyè lus par le bouton « Écouter ».

Les téléphones n'ont pas de voix de synthèse dans ces langues : on pré-enregistre
les textes courts (premier lancement, guide, accueil) avec les voix MMS-TTS de Meta
(facebook/mms-tts-ewe, facebook/mms-tts-kbp, licence CC BY-NC 4.0 : usage non
commercial, à remplacer par des voix enregistrées par des locuteurs natifs avant
une exploitation commerciale).

Prérequis : pip install transformers torch soundfile
Usage :     python scripts/generer_voix.py --mms <dossier contenant ewe/ et kbp/>
Produit :   assets/voix/<langue>/<clé>.mp3 et src/i18n/voix/index.js
"""
import json
import os
import re
import sys

import numpy as np
import soundfile as sf
import torch
from transformers import AutoTokenizer, VitsModel

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
I18N = os.path.join(RACINE, 'src', 'i18n')
SORTIE = os.path.join(RACINE, 'assets', 'voix')
LANGUES = {'ee': 'ewe', 'kbp': 'kbp'}
# Textes lus à voix haute (clés ou préfixes de clés)
A_LIRE = ('onboarding.', 'guide.', 'accueil.besoin', 'module.', 'rapide.explication')
EXCLUS = {'onboarding.photo', 'guide.etape', 'guide.revoir'}



def verifier_licence():
    """Voix MMS-TTS de Meta : licence CC BY-NC 4.0 (usage NON commercial). Ces fichiers ne doivent
    pas être publiés dans l'application commerciale : uniquement pour une démonstration interne."""
    if '--accepter-licence-non-commerciale' not in sys.argv:
        sys.exit("Refusé : voix MMS-TTS sous licence CC BY-NC 4.0 (non commerciale), interdites dans l'application "
                 "publiée. Utilisez des enregistrements de locuteurs natifs (scripts/voix_natives.py). "
                 "Démonstration interne uniquement : ajoutez --accepter-licence-non-commerciale.")

def lire_dictionnaire(chemin):
    with open(chemin, encoding='utf-8') as f:
        return dict(re.findall(r"^\s*'([^']+)':\s*\"((?:[^\"\\]|\\.)*)\",?\s*$", f.read(), re.M))


def nom_fichier(cle):
    return cle.replace('.', '_') + '.mp3'


def main():
    dossier_mms = sys.argv[sys.argv.index('--mms') + 1]
    index = {}
    for code, modele in LANGUES.items():
        textes = lire_dictionnaire(os.path.join(I18N, f'{code}.js'))
        cles = [k for k in textes if k.startswith(A_LIRE) and k not in EXCLUS]
        tokenizer = AutoTokenizer.from_pretrained(os.path.join(dossier_mms, modele))
        model = VitsModel.from_pretrained(os.path.join(dossier_mms, modele)).eval()
        torch.manual_seed(0)  # voix identique d'une génération à l'autre
        os.makedirs(os.path.join(SORTIE, code), exist_ok=True)
        index[code] = []
        for cle in cles:
            texte = json.loads(f'"{textes[cle]}"')
            entree = tokenizer(texte, return_tensors='pt')
            if entree['input_ids'].shape[1] == 0:
                continue
            with torch.no_grad():
                onde = model(**entree).waveform[0].numpy()
            onde = onde / max(1e-6, float(np.abs(onde).max())) * 0.9
            sf.write(os.path.join(SORTIE, code, nom_fichier(cle)), onde, model.config.sampling_rate,
                     format='MP3', subtype='MPEG_LAYER_III')
            index[code].append(cle)
        print(f'{code} : {len(index[code])} enregistrements')

    with open(os.path.join(I18N, 'voix', 'index.js'), 'w', encoding='utf-8', newline='\n') as f:
        f.write('// Généré par scripts/generer_voix.py (voix MMS-TTS de Meta, à remplacer par des voix natives).\n')
        f.write('export default {\n')
        for code, cles in index.items():
            f.write(f'  {code}: {{\n')
            for cle in cles:
                f.write(f"    '{cle}': require('../../../assets/voix/{code}/{nom_fichier(cle)}'),\n")
            f.write('  },\n')
        f.write('};\n')


if __name__ == '__main__':
    verifier_licence()
    main()
