/* Liste des bibliothèques open source livrées dans l'application (dépendances de production,
   directes et indirectes) avec leur licence : affichée dans Profil › Informations légales ›
   Crédits et licences (les licences MIT, BSD, Apache… demandent de reproduire ces mentions).
   Usage : node scripts/licences.js   →   src/donnees/licences.json  (à relancer après un ajout de paquet) */
const fs = require('fs');
const path = require('path');

const racine = path.join(__dirname, '..');
const verrou = JSON.parse(fs.readFileSync(path.join(racine, 'package-lock.json'), 'utf8'));
const paquets = [];
for (const [chemin, info] of Object.entries(verrou.packages || {})) {
  if (!chemin || info.dev || info.devOptional) continue; // outils de développement : non livrés
  const nom = chemin.split('node_modules/').pop();
  let licence = info.license;
  if (!licence) {
    try {
      const pj = JSON.parse(fs.readFileSync(path.join(racine, chemin, 'package.json'), 'utf8'));
      licence = pj.license || (Array.isArray(pj.licenses) ? pj.licenses.map((l) => l.type).join(' / ') : '');
    } catch {
      licence = '';
    }
  }
  paquets.push({ nom, version: info.version || '', licence: licence || 'voir le paquet' });
}
const uniques = [...new Map(paquets.map((p) => [`${p.nom}@${p.version}`, p])).values()].sort((a, b) => a.nom.localeCompare(b.nom));
fs.mkdirSync(path.join(racine, 'src', 'donnees'), { recursive: true });
fs.writeFileSync(path.join(racine, 'src', 'donnees', 'licences.json'), JSON.stringify(uniques) + '\n', 'utf8');
const parLicence = uniques.reduce((acc, p) => ({ ...acc, [p.licence]: (acc[p.licence] || 0) + 1 }), {});
console.log(`${uniques.length} bibliothèques :`, parLicence);
