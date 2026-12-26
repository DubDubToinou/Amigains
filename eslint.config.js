const expo = require('eslint-config-expo/flat');

module.exports = [
  ...expo,
  { ignores: ['dist/*', '.expo/*'] },
  // Faux positif : cette énumération est réexportée à travers plusieurs fichiers que la règle ne suit pas.
  { files: ['src/lib/notify.ts'], rules: { 'import/namespace': 'off' } },
];
