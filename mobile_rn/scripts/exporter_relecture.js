/* global __dirname */
// Exporte tous les textes de l'application dans un tableau à faire relire par des locuteurs natifs.
// Usage (depuis mobile_rn/) : node scripts/exporter_relecture.js  →  traductions_a_relire.csv
// Première partie : textes du guide et du premier lancement (clés) ; seconde : textes des écrans.
const fs = require('fs');
const path = require('path');

const I18N = path.join(__dirname, '..', 'src', 'i18n');
const charger = (fichier) => {
  const source = fs.readFileSync(path.join(I18N, fichier), 'utf8');
  return new Function(source.replace('export default', 'return'))();
};
const [fr, en, ee, kbp] = ['fr', 'en', 'ee', 'kbp'].map((c) => charger(`${c}.js`));
const [tEn, tEe, tKbp] = ['en', 'ee', 'kbp'].map((c) => charger(`textes/${c}.js`));
const textes = JSON.parse(fs.readFileSync(path.join(__dirname, 'textes_a_traduire.json'), 'utf8'));

const cellule = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
const lignes = [['Clé', 'Français', 'English', 'Éwé (à relire)', 'Kabiyè (à relire)'].map(cellule).join(';')];
for (const cle of Object.keys(fr)) lignes.push([cle, fr[cle], en[cle], ee[cle], kbp[cle]].map(cellule).join(';'));
for (const t of textes) lignes.push(['écran', t, tEn[t], tEe[t], tKbp[t]].map(cellule).join(';'));
// BOM pour qu'Excel lise correctement les caractères éwé et kabiyè (ɖ, ƒ, ŋ, ɩ, ʋ…)
fs.writeFileSync(path.join(__dirname, '..', 'traductions_a_relire.csv'), '﻿' + lignes.join('\r\n'), 'utf8');
console.log(`${lignes.length - 1} textes exportés dans traductions_a_relire.csv`);
