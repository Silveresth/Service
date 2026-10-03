"""Voix éwé et kabiyè enregistrées par des locuteurs natifs (bouton « Écouter »).

Les anciennes voix de synthèse MMS-TTS (Meta, licence CC BY-NC 4.0 : usage NON commercial)
ont été retirées de l'application et du serveur. Ce script prépare et branche des
enregistrements humains, dont Service Market détient les droits (cession écrite) :

  1) python scripts/voix_natives.py liste
     → scripts/voix_a_enregistrer.csv : pour chaque langue, le fichier à produire et le texte
       à lire (à transmettre aux locuteurs). Deux familles :
         · « app »     : guide, accueil, premier lancement → mobile_rn/assets/voix/<langue>/<fichier>
         · « serveur » : textes des écrans → service_market/service/static/voix/<langue>/<fichier>
  2) déposer les MP3 reçus aux emplacements indiqués (mêmes noms de fichiers) ;
  3) python scripts/voix_natives.py indexer
     → régénère src/i18n/voix/index.js (fichiers embarqués) et src/i18n/voix/disponibles.json
       (fichiers servis), uniquement avec les enregistrements réellement présents.

Tant qu'un texte n'a pas d'enregistrement, l'application le lit en français avec la voix du téléphone.
"""
import csv
import json
import os
import re
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(ICI)
I18N = os.path.join(RACINE, 'src', 'i18n')
VOIX_APP = os.path.join(RACINE, 'assets', 'voix')
VOIX_SERVEUR = os.path.join(RACINE, '..', 'service_market', 'service', 'static', 'voix')
LANGUES = ('ee', 'kbp')
A_LIRE = ('onboarding.', 'guide.', 'accueil.besoin', 'module.', 'rapide.explication')
EXCLUS = {'onboarding.photo', 'guide.etape', 'guide.revoir'}


def dictionnaire_cles(code):
    """Dictionnaire à clés (src/i18n/<code>.js) : {clé: texte}."""
    contenu = open(os.path.join(I18N, f'{code}.js'), encoding='utf-8').read()
    entrees = {}
    for cle, simple, double in re.findall(r"^\s*'([^']+)':\s*(?:'((?:[^'\\]|\\.)*)'|\"((?:[^\"\\]|\\.)*)\"),?\s*$", contenu, re.M):
        entrees[cle] = (simple or double).replace("\\'", "'").replace('\\"', '"')
    return entrees


def dictionnaire_textes(code):
    """Dictionnaire « texte français → traduction » (src/i18n/textes/<code>.js)."""
    contenu = open(os.path.join(I18N, 'textes', f'{code}.js'), encoding='utf-8').read()
    debut, fin = contenu.index('{'), contenu.rindex('}')
    return json.loads(contenu[debut:fin + 1])


def nom_fichier_cle(cle):
    return cle.replace('.', '_') + '.mp3'


def empreinte(texte):
    """FNV-1a 32 bits (même calcul que src/services/voix.js) : nom des fichiers « serveur »."""
    h = 0x811C9DC5
    for caractere in texte:
        h ^= ord(caractere)
        h = (h * 0x01000193) & 0xFFFFFFFF
    return f'{h:08x}'


def cles_a_lire(code):
    return {c: t for c, t in dictionnaire_cles(code).items() if c.startswith(A_LIRE) and c not in EXCLUS}


def liste():
    chemin = os.path.join(ICI, 'voix_a_enregistrer.csv')
    with open(chemin, 'w', encoding='utf-8-sig', newline='') as f:
        ecrivain = csv.writer(f, delimiter=';')
        ecrivain.writerow(['langue', 'famille', 'fichier', 'texte à lire', 'texte français'])
        fr = dictionnaire_cles('fr')
        for code in LANGUES:
            for cle, texte in cles_a_lire(code).items():
                ecrivain.writerow([code, 'app', nom_fichier_cle(cle), texte, fr.get(cle, '')])
            for francais, traduit in dictionnaire_textes(code).items():
                ecrivain.writerow([code, 'serveur', empreinte(francais) + '.mp3', traduit, francais])
    print(f'Liste écrite : {chemin}')


def indexer():
    index, disponibles = {}, {}
    for code in LANGUES:
        index[code] = [c for c in cles_a_lire(code) if os.path.isfile(os.path.join(VOIX_APP, code, nom_fichier_cle(c)))]
        dossier = os.path.join(VOIX_SERVEUR, code)
        disponibles[code] = sorted(f[:-4] for f in os.listdir(dossier) if f.endswith('.mp3')) if os.path.isdir(dossier) else []
        print(f'{code} : {len(index[code])} enregistrements embarqués, {len(disponibles[code])} servis')
    with open(os.path.join(I18N, 'voix', 'index.js'), 'w', encoding='utf-8', newline='\n') as f:
        f.write('// Généré par scripts/voix_natives.py : enregistrements de locuteurs natifs embarqués dans l\'application.\n')
        f.write('// Vide tant qu\'aucun enregistrement n\'est fourni (lecture en français par la voix du téléphone).\n')
        f.write('export default {\n')
        for code, cles in index.items():
            f.write(f'  {code}: {{\n')
            for cle in cles:
                f.write(f"    '{cle}': require('../../../assets/voix/{code}/{nom_fichier_cle(cle)}'),\n")
            f.write('  },\n')
        f.write('};\n')
    with open(os.path.join(I18N, 'voix', 'disponibles.json'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump(disponibles, f, ensure_ascii=False)
        f.write('\n')


if __name__ == '__main__':
    commande = sys.argv[1] if len(sys.argv) > 1 else ''
    if commande == 'liste':
        liste()
    elif commande == 'indexer':
        indexer()
    else:
        print(__doc__)
