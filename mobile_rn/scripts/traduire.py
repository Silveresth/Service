"""Traduction automatique des textes de l'application en éwé et en kabiyè.

Modèle : NLLB-200 (Meta, « No Language Left Behind »), qui couvre l'éwé (ewe_Latn)
et le kabiyè (kbp_Latn). Source : l'anglais (src/i18n/en.js), la langue la mieux
couverte par le modèle. Les fichiers produits (src/i18n/ee.js, src/i18n/kbp.js)
sont des PREMIÈRES VERSIONS à faire relire par des locuteurs natifs.

Installation :  pip install torch --index-url https://download.pytorch.org/whl/cpu
                pip install "transformers<5" sentencepiece
Lancement :     python scripts/traduire.py            (depuis mobile_rn/)
Options :       --garder         conserve les traductions déjà relues (clés présentes)
                --ct2 <dossier>  version allégée (CTranslate2, int8, 600 Mo au lieu de 2,4 Go) :
                                 pip install ctranslate2, puis télécharger
                                 JustFrederik/nllb-200-distilled-600M-ct2-int8 dans <dossier>
"""
import json
import os
import re
import sys

from transformers import AutoTokenizer

RACINE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'i18n')
MODELE = 'facebook/nllb-200-distilled-600M'
CIBLES = {'ee': 'ewe_Latn', 'kbp': 'kbp_Latn'}
# Noms propres et termes à ne jamais traduire
PROTEGES = ['Service Market', 'Flooz', 'T-Money', 'TMoney', 'Mobile Money', 'Mix by Yas', 'PayGate', 'Google', 'GPS', 'Togo',
            'Wikimedia Commons', 'Email', 'WhatsApp', 'SMS', 'PDF', 'FCFA', 'zémidjan', 'Lomé']
LIGNE_SIMPLE = re.compile(r"^\s*'([^']+)':\s*'((?:[^'\\]|\\.)*)',\s*$")
LIGNE_DOUBLE = re.compile(r"^\s*'([^']+)':\s*(\"(?:[^\"\\]|\\.)*\"),\s*$")


def lire_dictionnaire(chemin):
    entrees = {}
    for ligne in open(chemin, encoding='utf-8'):
        m = LIGNE_SIMPLE.match(ligne)
        if m:
            entrees[m.group(1)] = m.group(2).replace("\\'", "'")
            continue
        m = LIGNE_DOUBLE.match(ligne)
        if m:
            entrees[m.group(1)] = json.loads(m.group(2))
    return entrees


def proteger(texte):
    """Remplace variables et noms propres par des marqueurs numériques que le modèle recopie."""
    table = {}
    for i, var in enumerate(re.findall(r'\{\w+\}', texte)):
        marque = str(701 + i * 11)
        table[marque] = var
        texte = texte.replace(var, marque, 1)
    for j, nom in enumerate(PROTEGES):
        if nom in texte:
            marque = f'Z{j}Q'
            table[marque] = nom
            texte = texte.replace(nom, marque)
    return texte, table


def restaurer(texte, table):
    for marque, original in table.items():
        texte = texte.replace(marque, original)
    return texte


def traducteur(dossier_ct2, source='eng_Latn', faisceau=4):
    """Renvoie une fonction (textes, langue) -> traductions, selon le moteur disponible."""
    if dossier_ct2:
        import ctranslate2
        tok = AutoTokenizer.from_pretrained(dossier_ct2, src_lang=source)
        moteur = ctranslate2.Translator(dossier_ct2, device='cpu', compute_type='int8')

        def traduire(textes, langue):
            sources = [tok.convert_ids_to_tokens(tok.encode(t)) for t in textes]
            res = moteur.translate_batch(sources, target_prefix=[[langue]] * len(textes), beam_size=faisceau,
                                         max_decoding_length=200, no_repeat_ngram_size=3, repetition_penalty=1.2)
            return [tok.decode(tok.convert_tokens_to_ids(r.hypotheses[0][1:]), skip_special_tokens=True) for r in res]
        return traduire

    from transformers import AutoModelForSeq2SeqLM
    tok = AutoTokenizer.from_pretrained(MODELE, src_lang=source)
    modele = AutoModelForSeq2SeqLM.from_pretrained(MODELE)

    def traduire(textes, langue):
        entree = tok(textes, return_tensors='pt', padding=True)
        sortie = modele.generate(**entree, forced_bos_token_id=tok.convert_tokens_to_ids(langue), max_new_tokens=200,
                                 num_beams=4, no_repeat_ngram_size=3, repetition_penalty=1.2)
        return tok.batch_decode(sortie, skip_special_tokens=True)
    return traduire


def main():
    garder = '--garder' in sys.argv
    dossier_ct2 = sys.argv[sys.argv.index('--ct2') + 1] if '--ct2' in sys.argv else None
    source = lire_dictionnaire(os.path.join(RACINE, 'en.js'))
    print(f'{len(source)} textes à traduire, chargement du modèle…')
    traduire = traducteur(dossier_ct2)
    ecartes = []

    for code, langue_nllb in CIBLES.items():
        chemin = os.path.join(RACINE, f'{code}.js')
        existants = lire_dictionnaire(chemin) if garder and os.path.exists(chemin) else {}
        resultat = {}
        cles = [k for k in source if k not in existants]
        for debut in range(0, len(cles), 8):
            lot = cles[debut:debut + 8]
            proteges = [proteger(source[k]) for k in lot]
            traductions = traduire([p[0] for p in proteges], langue_nllb)
            for k, (_, table), texte in zip(lot, proteges, traductions):
                texte = restaurer(texte.strip(), table)
                variables_ok = all(v in texte for v in re.findall(r'\{\w+\}', source[k]))
                # Sortie aberrante (boucle, texte bien plus long que l'original, variable perdue) :
                # la clé est omise et l'application affichera le texte français.
                if texte and variables_ok and len(texte) <= 2.2 * len(source[k]) + 12:
                    resultat[k] = texte
                else:
                    ecartes.append((code, k))
            print(f'  {code}: {min(debut + 8, len(cles))}/{len(cles)}')
        resultat.update(existants)
        with open(chemin, 'w', encoding='utf-8', newline='\n') as f:
            f.write(f'// {langue_nllb} — généré automatiquement par scripts/traduire.py (NLLB-200, Meta).\n')
            f.write("// Première version à faire relire par des locuteurs natifs. Clé absente = texte français.\n")
            f.write('export default {\n')
            for k in source:
                if k in resultat:
                    f.write(f"  {json.dumps(k, ensure_ascii=False).replace(chr(34), chr(39))}: {json.dumps(resultat[k], ensure_ascii=False)},\n")
            f.write('};\n')
        print(f'{chemin} écrit ({len(resultat)} textes)')
    if ecartes:
        print('Traductions écartées (texte français conservé) :', ', '.join(f'{c}:{k}' for c, k in ecartes))


if __name__ == '__main__':
    main()
