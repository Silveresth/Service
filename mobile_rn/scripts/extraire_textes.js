/* global __dirname */
/* Rassemble tous les textes à traduire dans scripts/textes_a_traduire.json :
   - les textes des écrans passés à tr('…') ;
   - les libellés des constantes (statuts, jours, catégories de produits…) ;
   - les messages d'erreur renvoyés par le serveur ;
   - les noms des catégories de métiers.
   Usage : node scripts/extraire_textes.js   (puis python scripts/traduire_textes.py) */
const fs = require('fs');
const path = require('path');
const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;

const RACINE = path.join(__dirname, '..');
const SERVEUR = path.join(RACINE, '..', 'service_market');
const textes = new Set();
const ajouter = (t) => {
  const s = (t || '').replace(/\s+/g, ' ').trim();
  if (s && /[A-Za-zÀ-ÿ]/.test(s) && s.length < 400) textes.add(s);
};

// Texte d'interface probable (constantes de module) : pas un identifiant, une route, une icône ou une URL
const ressembleUnTexte = (s) =>
  /[A-Za-zÀ-ÿ]/.test(s) &&
  !/^[a-z0-9_\-./:#@?=&]+$/.test(s) && // identifiants, icônes, URLs
  !/^[A-Z][a-z]+[A-Z]\w*$/.test(s) && // noms de routes (DemandeDevis)
  !/^(https?:|\/|rgba?\(|hsla?\()/.test(s) &&
  !/^\s*[<©]/.test(s) && !/<a\s/.test(s) && // balises HTML des pages de carte, mentions de sources
  !/^[A-Z_]+$/.test(s);

function lister(dossier) {
  return fs.readdirSync(dossier, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dossier, e.name);
    if (e.isDirectory()) return e.name === 'i18n' ? [] : lister(p);
    return e.name.endsWith('.js') ? [p] : [];
  });
}

for (const f of [path.join(RACINE, 'App.js'), ...lister(path.join(RACINE, 'src'))]) {
  const ast = parser.parse(fs.readFileSync(f, 'utf8'), { sourceType: 'module', plugins: ['jsx'] });
  traverse(ast, {
    CallExpression(p) {
      if (p.node.callee.name !== 'tr') return;
      const a = p.node.arguments[0];
      if (a?.type === 'StringLiteral') ajouter(a.value);
    },
    StringLiteral(p) {
      // Constantes de module (tableaux de libellés, objets de statuts…) et listes de
      // libellés dans les écrans ([['Statut', valeur], …], motifs de signalement…)
      const dansUnTableau = p.parentPath.isArrayExpression();
      if ((p.getFunctionParent() && !dansUnTableau) || p.parentPath.isImportDeclaration() || p.parentPath.isExportAllDeclaration()) return;
      if (p.parentPath.isObjectProperty() && p.parentPath.node.key === p.node) return;
      if (p.parentPath.isCallExpression() && p.parentPath.node.callee.name === 'require') return;
      if (ressembleUnTexte(p.node.value)) ajouter(p.node.value);
    },
  });
}

// Messages du serveur affichés tels quels dans l'application
function listerPy(dossier) {
  return fs.readdirSync(dossier, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dossier, e.name);
    if (e.isDirectory()) return ['migrations', '__pycache__', 'management'].includes(e.name) ? [] : listerPy(p);
    return e.name.endsWith('.py') && !e.name.startsWith('test') ? [p] : [];
  });
}
// (\\. : apostrophe ou guillemet échappé à l'intérieur du texte)
const MOTIFS_SERVEUR = [
  /^MESSAGE_\w+ = (['"])((?:\\.|(?!\1).)+)\1/gm, // constantes (moderation.py)
  /['"](?:error|detail|message)['"]\s*:\s*(['"])((?:\\.|(?!\1).)+)\1/g,
  /(?:PermissionDenied|ValidationError|NotFound)\(\s*(['"])((?:\\.|(?!\1).)+)\1/g,
];
for (const f of [...listerPy(path.join(SERVEUR, 'service')), ...listerPy(path.join(SERVEUR, 'commerce'))]) {
  const src = fs.readFileSync(f, 'utf8');
  for (const motif of MOTIFS_SERVEUR) {
    for (const m of src.matchAll(motif)) {
      const avant = src[m.index + m[0].indexOf(m[1]) - 1];
      if (avant === 'f') continue; // f-string : contenu variable
      ajouter(m[2].replace(/\\(['"])/g, '$1'));
    }
  }
}

// Rappels automatiques et programme de fidélité : textes envoyés par le serveur
for (const fichier of ['relances.py', 'fidelite.py']) {
  const src = fs.readFileSync(path.join(SERVEUR, 'service', fichier), 'utf8').replace(/"""[\s\S]*?"""/g, '');
  for (const m of src.matchAll(/(['"])((?:\\.|(?!\1).){4,})\1/g)) {
    // Phrases, et pour la fidélité aussi les noms de niveaux (« Argent », « Platine »…)
    const phrase = /\s/.test(m[2]) || fichier === 'fidelite.py';
    if (phrase && /^[A-ZÀ-Ý-]/.test(m[2]) && !/^[A-Z_]+$/.test(m[2])) ajouter(m[2].replace(/\\(['"])/g, '$1'));
  }
}

// Catégories de métiers (base de données)
const seed = fs.readFileSync(path.join(SERVEUR, 'service', 'management', 'commands', 'seed_categories.py'), 'utf8');
for (const m of seed.matchAll(/"nom":\s*"([^"]+)"/g)) ajouter(m[1]);

const liste = [...textes].sort((a, b) => a.localeCompare(b, 'fr'));
fs.writeFileSync(path.join(__dirname, 'textes_a_traduire.json'), JSON.stringify(liste, null, 1), 'utf8');
console.log(`${liste.length} textes à traduire`);
