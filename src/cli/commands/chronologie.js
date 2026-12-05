// EF07 - Chronologie des contacts
// Ici : lire les arguments, appeler src/services/chronologie.js, afficher. Pas de logique métier.
const service = require('../../services/chronologie');

module.exports = {
  nom: 'chronologie',
  resume: `Chronologie des contacts`,
  aide: 'Usage : syncprospect chronologie <export.txt> <texte> [--domaine <nom>] [-o <sortie.html>]',
  run(args) {
    throw new Error('EF07 pas encore implémenté');
    // service.xxx(...)
  },
};
