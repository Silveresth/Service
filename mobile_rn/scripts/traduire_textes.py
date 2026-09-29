"""Traduit tous les textes des écrans (scripts/textes_a_traduire.json, produit par
extraire_textes.js) en anglais, éwé et kabiyè avec NLLB-200.

Français → anglais, puis anglais → éwé / kabiyè (l'anglais est la langue la mieux
couverte par le modèle pour ces deux langues). Résultat : src/i18n/textes/{en,ee,kbp}.js,
dictionnaires « texte français → traduction » lus par tr() dans l'application.

Usage : python scripts/traduire_textes.py --ct2 <dossier NLLB ct2> [--garder]
        --garder : conserve les traductions existantes (relues) et ne traduit que les nouveaux textes.
"""
import json
import os
import re
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from traduire import proteger, restaurer, traducteur  # noqa: E402

ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.join(ICI, '..', 'src', 'i18n', 'textes')
LANGUES = {'en': 'eng_Latn', 'ee': 'ewe_Latn', 'kbp': 'kbp_Latn'}
LOT = 16


def lire(code):
    chemin = os.path.join(SORTIE, f'{code}.js')
    if not os.path.exists(chemin):
        return {}
    contenu = open(chemin, encoding='utf-8').read()
    m = re.search(r'export default (\{.*\});', contenu, re.S)
    return json.loads(m.group(1)) if m else {}


def ecrire(code, dictionnaire, modele):
    with open(os.path.join(SORTIE, f'{code}.js'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(f'// {modele} — généré par scripts/traduire_textes.py (NLLB-200). Clé = texte français.\n')
        f.write('// Traduction automatique à faire relire. Texte absent = affiché en français.\n')
        f.write('export default ')
        f.write(json.dumps(dict(sorted(dictionnaire.items())), ensure_ascii=False, indent=1))
        f.write(';\n')


def acceptable(source, texte):
    """Écarte les sorties aberrantes (boucles, variable perdue, texte démesuré)."""
    return bool(texte) and all(v in texte for v in re.findall(r'\{\w+\}', source)) and len(texte) <= 2.4 * len(source) + 15


def traduire_tout(traduire, sources, langue, deja):
    resultat = dict(deja)
    a_faire = [s for s in sources if s not in deja]
    debut = time.time()
    for i in range(0, len(a_faire), LOT):
        lot = a_faire[i:i + LOT]
        proteges = [proteger(s) for s in lot]
        for s, (_, table), t in zip(lot, proteges, traduire([p[0] for p in proteges], langue)):
            t = restaurer(t.strip(), table)
            if acceptable(s, t):
                resultat[s] = t
        fait = min(i + LOT, len(a_faire))
        print(f'  {langue} {fait}/{len(a_faire)} ({time.time() - debut:.0f} s)', flush=True)
    return resultat


def main():
    garder = '--garder' in sys.argv
    ct2 = sys.argv[sys.argv.index('--ct2') + 1] if '--ct2' in sys.argv else None
    francais = json.load(open(os.path.join(ICI, 'textes_a_traduire.json'), encoding='utf-8'))
    os.makedirs(SORTIE, exist_ok=True)

    # 1. Français → anglais : traductions relues (scripts/traductions_en.json) en priorité,
    #    le modèle ne traduit que les textes nouveaux qui n'y sont pas encore
    manuel = json.load(open(os.path.join(ICI, 'traductions_en.json'), encoding='utf-8'))
    base = {**(lire('en') if garder else {}), **{k: v for k, v in manuel.items() if k in francais}}
    if any(s not in base for s in francais):
        depuis_fr = traducteur(ct2, source='fra_Latn', faisceau=2)
        base = traduire_tout(depuis_fr, francais, 'eng_Latn', base)
    en = {k: v for k, v in base.items() if k in francais}
    ecrire('en', en, 'eng_Latn')

    # 2. Anglais → éwé / kabiyè (clé : le texte français)
    depuis_en = traducteur(ct2, source='eng_Latn', faisceau=2)
    for code in ('ee', 'kbp'):
        existants = lire(code) if garder else {}
        # Textes sans lettres à traduire (codes, unités, marques identiques) : repris tels quels
        anglais = {}  # texte anglais → textes français qui le partagent
        for k in francais:
            if k in en and k not in existants and en[k] != k:
                anglais.setdefault(en[k], []).append(k)
        traduits = traduire_tout(depuis_en, list(anglais), LANGUES[code], {})
        dictionnaire = dict(existants)
        for texte_en, t in traduits.items():
            for k in anglais[texte_en]:
                dictionnaire[k] = t
        ecrire(code, {k: v for k, v in dictionnaire.items() if k in francais}, LANGUES[code])
    print('Terminé.')


if __name__ == '__main__':
    main()
