// EF06 - Graphique par domaine
// Ici : lire les arguments, appeler src/services/synthese.js, afficher. Pas de logique métier.
const fs = require('fs');
const service = require('../../services/synthese');
const { pageVegaLite } = require('../../formats/vegalite');
const { chargerExport, lireArguments, verifierSortie } = require('../fichiers');

module.exports = {
  nom: 'synthese',
  resume: `Graphique par domaine`,
  aide: `Usage : syncprospect synthese <export.txt> [-o <sortie.html>]
Crée un graphique en barres empilées (une barre par domaine) avec trois groupes : dernier contact il y a moins de 6 mois, contact ancien, aucun contact daté.
Le fichier de sortie vaut synthese.html par défaut ; un fichier existant n'est jamais écrasé. La page s'ouvre sans connexion Internet (les bibliothèques Vega sont dans le fichier).`,
  run(args) {
    const { entrees: [fichier], valeurs } = lireArguments(args, 1, ['-o']);
    const sortie = valeurs['-o'] || 'synthese.html';
    verifierSortie(sortie); // ENF03 : on refuse avant de travailler si le fichier existe déjà
    const registre = chargerExport(fichier); // vérifie l'export (EF01) avant tout

    if (registre.taille() === 0) return console.log('Export sans fiche : aucun graphique créé');
    const lignes = service.compterParDomaine(registre);
    const page = pageVegaLite('Prospects par domaine', service.specVegaLite(lignes));
    try {
      fs.writeFileSync(sortie, page, { encoding: 'utf8', flag: 'wx' }); // "wx" : refuse d'écraser
    } catch (e) {
      if (e.code === 'EEXIST') throw new Error(`le fichier de sortie existe déjà : ${sortie}`);
      throw e;
    }
    console.log(service.formaterTableau(lignes));
    console.log(`Graphique créé : ${sortie}`);
  },
};
