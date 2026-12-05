// EF04 - Créer un fichier vCard pour un téléphone
// Ici : lire les arguments, appeler src/services/exportation.js, afficher. Pas de logique métier.
const service = require('../../services/exportation');

module.exports = {
  nom: 'exporter',
  resume: `Créer un fichier vCard pour un téléphone`,
  aide: 'Usage : syncprospect exporter <export.txt> --domaine <nom> [--domaine <nom> ...] [-o <sortie.vcf>]',
  run(args) {
    throw new Error('EF04 pas encore implémenté');
    // service.xxx(...)
  },
};
