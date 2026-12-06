// EF05 - Rechercher un prospect
// Ici : lire les arguments, appeler src/services/recherche.js, afficher. Pas de logique métier.
const service = require('../../services/recherche');
const { chargerExport, lireArguments } = require('../fichiers');

module.exports = {
  nom: 'chercher',
  resume: `Rechercher un prospect`,
  aide: `Usage : syncprospect chercher <export.txt> <texte> [--domaine <nom>]
Cherche le texte dans le nom, le prénom ou l'entreprise (sans tenir compte des majuscules ni des accents, une partie du mot suffit).`,
  run(args) {
    const { entrees: [fichier, texte], valeurs } = lireArguments(args, 2, ['--domaine']);
    const registre = chargerExport(fichier); // vérifie l'export (EF01) avant tout

    const resultats = service.chercher(registre, texte, valeurs['--domaine']);
    if (resultats.length === 0) return console.log('Aucun prospect trouvé');
    for (const r of resultats) console.log(service.formaterResultat(r));
  },
};
