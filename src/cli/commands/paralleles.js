// EF08 - Entreprises contactées par plusieurs commerciaux
// Ici : lire les arguments, appeler src/services/paralleles.js, afficher. Pas de logique métier.
const service = require('../../services/paralleles');

module.exports = {
  nom: 'paralleles',
  resume: `Entreprises contactées par plusieurs commerciaux`,
  aide: 'Usage : syncprospect paralleles <export.txt> [--jours <N>]',
  run(args) {
    throw new Error('EF08 pas encore implémenté');
    // service.xxx(...)
  },
};
