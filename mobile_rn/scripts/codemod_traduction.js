/* global __dirname */
/* Entoure de tr(…) tous les textes affichés des écrans (texte JSX, libellés,
   placeholders, messages des toasts…), sans toucher à la mise en forme du code.
   Idempotent : un texte déjà traduit (tr / t) n'est pas repris.

   Usage : node scripts/codemod_traduction.js [fichier…]   (par défaut : App.js et tout src/) */
const fs = require('fs');
const path = require('path');
const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;

const RACINE = path.join(__dirname, '..');
const DOSSIER_I18N = path.join(RACINE, 'src', 'i18n');

// Attributs JSX et propriétés d'objet qui portent du texte affiché
const NOMS_TEXTE = new Set([
  'placeholder', 'title', 'titre', 'texte', 'sous', 'label', 'libelle', 'accessibilityLabel', 'accessibilityHint',
  'message', 'subtitle', 'text', 'confirmText', 'cancelText', 'headerTitle', 'tabBarLabel', 'snippet', 'description',
]);
// Valeurs dynamiques à traduire à l'affichage ({cfg.label}, {cat.nom}…) : traduites seulement si connues
const NOMS_DYNAMIQUES = new Set([
  'label', 'titre', 'title', 'texte', 'sous', 'libelle', 'nom', 'statut_label', 'categorie_nom', 'categorie_label',
  'unite_label', 'specialite', 'metier', 'type_lieu', 'moyen_transport',
]);
// Variables d'état affichées : messages d'erreur / de succès, libellés courts (m, k d'une liste de motifs…)
const DYNAMIQUES_MOTIF = /^(\w*(Error|Erreur|Msg|Message|Label|Texte|Titre)|error|erreur|m|k|right|motif|text|name)$/;
// Setters d'état dont l'argument est un message affiché (setPayError('…'), setSuccessMsg('…'))
const SETTERS_MESSAGE = /^set\w*(Error|Erreur|Msg|Message)$/;
// Fonctions dont les arguments texte sont affichés : nom → indices des arguments
const APPELS = {
  showToast: [0], showAlert: [0, 1], showConfirm: [0, 1], setChatError: [0], setError: [0], setErreur: [0],
  setErrorMsg: [0], setMessage: [0], erreurApi: [1], apiError: [1], alert: [0, 1],
};

const aDesLettres = (s) => /[A-Za-zÀ-ÿ]/.test(s);
const guillemets = (s) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;
const normaliser = (s) => s.split('\n').map((l) => l.trim()).filter(Boolean).join(' ');

function dejaTraduit(p) {
  const parent = p.parentPath;
  return parent?.isCallExpression() && ['tr', 't'].includes(parent.node.callee.name);
}

function dansUneFonction(p) {
  return !!p.getFunctionParent();
}

function transformer(fichier) {
  const src = fs.readFileSync(fichier, 'utf8');
  let ast;
  try {
    ast = parser.parse(src, { sourceType: 'module', plugins: ['jsx'] });
  } catch (e) {
    console.warn('Ignoré (analyse impossible) :', fichier, e.message);
    return 0;
  }
  const remplacements = []; // { debut, fin, gen(rendu) }

  const ajouter = (node, gen) => remplacements.push({ debut: node.start, fin: node.end, gen });

  // Littéral texte → tr('…') ; gabarit `a ${x} b` → tr('a {0} b', [x])
  function cibler(p) {
    if (!p || !p.node || dejaTraduit(p)) return;
    const n = p.node;
    if (p.isStringLiteral()) {
      if (!aDesLettres(n.value) || !n.value.trim()) return;
      ajouter(n, () => `tr(${guillemets(n.value.trim())})`);
    } else if (p.isTemplateLiteral()) {
      const texte = n.quasis.map((q, i) => q.value.cooked + (i < n.expressions.length ? `{${i}}` : '')).join('');
      if (!aDesLettres(n.quasis.map((q) => q.value.cooked).join(''))) return;
      ajouter(n, (rendu) =>
        n.expressions.length
          ? `tr(${guillemets(texte.trim())}, [${n.expressions.map((e) => rendu(e.start, e.end)).join(', ')}])`
          : `tr(${guillemets(texte.trim())})`
      );
    } else if (p.isConditionalExpression()) {
      cibler(p.get('consequent'));
      cibler(p.get('alternate'));
    } else if (p.isLogicalExpression()) {
      cibler(p.get('right'));
      if (n.operator !== '&&') cibler(p.get('left'));
    }
  }

  // {cfg.label} / {nom} → {tr(cfg.label)}
  function ciblerDynamique(p) {
    if (!p || !p.node || dejaTraduit(p)) return;
    const n = p.node;
    const nom = p.isMemberExpression() && !n.computed ? n.property.name : p.isIdentifier() ? n.name : null;
    if (nom && (NOMS_DYNAMIQUES.has(nom) || DYNAMIQUES_MOTIF.test(nom))) ajouter(n, (rendu) => `tr(${rendu(n.start, n.end)})`);
  }

  traverse(ast, {
    JSXText(p) {
      const brut = p.node.value;
      const coeur = normaliser(brut);
      if (!coeur || !aDesLettres(coeur)) return;
      const debut = brut.match(/^\s*/)[0];
      const fin = brut.match(/\s*$/)[0];
      ajouter(p.node, () => `${debut}{tr(${guillemets(coeur)})}${fin}`);
    },
    JSXExpressionContainer(p) {
      if (p.parentPath.isJSXAttribute()) return;
      const e = p.get('expression');
      cibler(e);
      ciblerDynamique(e);
      if (e.isConditionalExpression()) {
        ciblerDynamique(e.get('consequent'));
        ciblerDynamique(e.get('alternate'));
      }
      if (e.isLogicalExpression()) ciblerDynamique(e.get('right'));
    },
    JSXAttribute(p) {
      const nom = p.node.name.name;
      if (!NOMS_TEXTE.has(nom) || !p.node.value) return;
      const v = p.get('value');
      if (v.isStringLiteral()) {
        if (aDesLettres(v.node.value)) ajouter(v.node, () => `{tr(${guillemets(v.node.value.trim())})}`);
        return;
      }
      if (v.isJSXExpressionContainer()) {
        const e = v.get('expression');
        cibler(e);
        ciblerDynamique(e);
      }
    },
    CallExpression(p) {
      const c = p.node.callee;
      const nom = c.type === 'Identifier' ? c.name : c.type === 'MemberExpression' && !c.computed ? c.property.name : null;
      if (nom && SETTERS_MESSAGE.test(nom) && !Object.hasOwn(APPELS, nom)) {
        const arg = p.get('arguments.0');
        if (arg && arg.node) cibler(arg);
        return;
      }
      if (!nom || !Object.hasOwn(APPELS, nom)) return;
      if (nom === 'alert' && !(c.type === 'MemberExpression' && c.object.name === 'Alert')) return;
      APPELS[nom].forEach((i) => {
        const arg = p.get(`arguments.${i}`);
        if (arg && arg.node) cibler(arg);
      });
    },
    ObjectProperty(p) {
      if (!dansUneFonction(p)) return; // constantes de module : traduites à l'affichage
      const cle = p.node.key.name || p.node.key.value;
      if (!NOMS_TEXTE.has(cle)) return;
      // Ne pas traduire les données envoyées au serveur : api.post(…, { description: … })
      const appel = p.findParent((x) => x.isCallExpression());
      const callee = appel?.node.callee;
      if (callee?.type === 'MemberExpression' && ['post', 'patch', 'put', 'get', 'append'].includes(callee.property.name)) return;
      if (callee?.type === 'Identifier' && ['mettreEnAttente'].includes(callee.name)) return;
      cibler(p.get('value'));
    },
  });

  if (!remplacements.length) return 0;

  // Application : les remplacements imbriqués sont appliqués à l'intérieur de leur parent
  remplacements.sort((a, b) => a.debut - b.debut || b.fin - a.fin);
  const unique = remplacements.filter((r, i, t) => !t.slice(0, i).some((o) => o.debut === r.debut && o.fin === r.fin));
  function rendu(debut, fin) {
    let sortie = '';
    let curseur = debut;
    for (const r of unique) {
      if (r.debut < curseur || r.debut < debut || r.fin > fin) continue;
      if (r.debut === debut && r.fin === fin) continue;
      sortie += src.slice(curseur, r.debut) + r.gen(rendu);
      curseur = r.fin;
    }
    return sortie + src.slice(curseur, fin);
  }
  let resultat = rendu(0, src.length);

  // Import de tr
  if (!/\bimport\s*\{[^}]*\btr\b[^}]*\}\s*from\s*'[^']*i18n'/.test(resultat)) {
    let chemin = path.relative(path.dirname(fichier), DOSSIER_I18N).replace(/\\/g, '/');
    if (!chemin.startsWith('.')) chemin = `./${chemin}`;
    const existant = new RegExp(`import \\{([^}]*)\\} from '${chemin.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}';`);
    if (existant.test(resultat)) {
      resultat = resultat.replace(existant, (m, noms) => `import {${noms.replace(/\s*$/, '')}, tr } from '${chemin}';`);
    } else {
      const imports = [...resultat.matchAll(/^import [\s\S]*?from '[^']+';\s*$/gm)];
      const dernier = imports[imports.length - 1];
      const pos = dernier ? dernier.index + dernier[0].length : 0;
      resultat = `${resultat.slice(0, pos)}\nimport { tr } from '${chemin}';${resultat.slice(pos)}`;
    }
  }
  fs.writeFileSync(fichier, resultat, 'utf8');
  return unique.length;
}

function lister(dossier) {
  return fs.readdirSync(dossier, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dossier, e.name);
    if (e.isDirectory()) return p === DOSSIER_I18N ? [] : lister(p);
    return e.name.endsWith('.js') ? [p] : [];
  });
}

const fichiers = process.argv.slice(2).length
  ? process.argv.slice(2).map((f) => path.resolve(f))
  : [path.join(RACINE, 'App.js'), ...lister(path.join(RACINE, 'src'))];
let total = 0;
for (const f of fichiers) {
  const n = transformer(f);
  if (n) console.log(`${String(n).padStart(4)}  ${path.relative(RACINE, f)}`);
  total += n;
}
console.log(`${total} textes entourés de tr()`);
