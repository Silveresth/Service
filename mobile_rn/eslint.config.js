// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require("eslint-config-expo/flat");
const reactNative = require('eslint-plugin-react-native');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ["dist/*"],
  },
  {
    // Garde-fous de lisibilité (avertissements) : pas de fichier fourre-tout, et les
    // styles fixes vont dans StyleSheet.create (le thème pour les couleurs, theme/mesures
    // pour les espacements). Les styles qui dépendent du thème ou d'un état restent permis.
    files: ['src/**/*.js'],
    ignores: ['src/i18n/**'],
    plugins: { 'react-native': reactNative },
    rules: {
      'max-lines': ['warn', { max: 400, skipBlankLines: true, skipComments: true }],
      'react-native/no-inline-styles': 'warn',
      'react-native/no-unused-styles': 'warn',
    },
  },
]);
