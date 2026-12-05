// EF05 - Rechercher un prospect
// Ici : lire les arguments, appeler src/services/recherche.js, afficher. Pas de logique métier.
const service = require('../../services/recherche');

module.exports = {
  nom: 'chercher',
  resume: `Rechercher un prospect`,
  aide: 'Usage : syncprospect chercher <export.txt> <texte> [--domaine <nom>]',
  run(args) {
    throw new Error('EF05 pas encore implémenté');
    // service.xxx(...)
  },
};
