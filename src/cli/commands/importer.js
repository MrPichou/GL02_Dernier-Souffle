// EF02 - Intégrer un fichier vCard dans un export
// Ici : lire les arguments, appeler src/services/import.js, afficher. Pas de logique métier.
const service = require('../../services/import');

module.exports = {
  nom: 'importer',
  resume: `Intégrer un fichier vCard dans un export`,
  aide: 'Usage : syncprospect importer <export.txt> <contacts.vcf> --commercial <code> [-o <sortie.txt>]',
  run(args) {
    throw new Error('EF02 pas encore implémenté');
    // service.xxx(...)
  },
};
