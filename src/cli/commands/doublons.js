// EF03 - Traiter les doublons d'un export
// Ici : lire les arguments, appeler src/services/doublons.js, afficher. Pas de logique métier.
const service = require('../../services/doublons');

module.exports = {
  nom: 'doublons',
  resume: `Traiter les doublons d'un export`,
  aide: 'Usage : syncprospect doublons <export.txt> [-o <sortie.txt>]',
  run(args) {
    throw new Error('EF03 pas encore implémenté');
    // service.xxx(...)
  },
};
