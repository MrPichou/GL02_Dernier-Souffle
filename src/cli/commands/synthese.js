// EF06 - Graphique par domaine
// Ici : lire les arguments, appeler src/services/synthese.js, afficher. Pas de logique métier.
const service = require('../../services/synthese');

module.exports = {
  nom: 'synthese',
  resume: `Graphique par domaine`,
  aide: 'Usage : syncprospect synthese <export.txt> [-o <sortie.html>]',
  run(args) {
    throw new Error('EF06 pas encore implémenté');
    // service.xxx(...)
  },
};
