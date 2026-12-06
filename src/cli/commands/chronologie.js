// EF07 - Chronologie des contacts
// Ici : lire les arguments, appeler src/services/chronologie.js, afficher. Pas de logique métier.
const fs = require('fs');
const service = require('../../services/chronologie');
const { chargerExport, lireArguments, verifierSortie } = require('../fichiers');

module.exports = {
  nom: 'chronologie',
  resume: `Chronologie des contacts`,
  aide: 'Usage : syncprospect chronologie <export.txt> <texte> [--domaine <nom>] [-o <sortie.html>]\n'
    + 'Affiche la liste des contacts du plus ancien au plus récent et crée une frise (chronologie.html par défaut).',
  run(args) {
    const { entrees: [entree, texte], valeurs } = lireArguments(args, 2, ['--domaine', '-o']);
    const sortie = valeurs['-o'] || 'chronologie.html';
    verifierSortie(sortie); // ENF03 : jamais d'écrasement

    const registre = chargerExport(entree); // EF01 d'abord
    const resultat = service.chronologie(registre, texte, { domaine: valeurs['--domaine'] });
    if (!resultat) {
      console.log('Aucun prospect trouvé');
      return;
    }
    for (const contact of resultat.contacts) console.log(service.ligneContact(contact));
    for (const prospect of resultat.sansContact) console.log(service.ligneSansContact(prospect));
    console.log(service.resume(resultat));
    try {
      fs.writeFileSync(sortie, resultat.html, { encoding: 'utf8', flag: 'wx' });
    } catch (e) {
      if (e.code === 'EEXIST') throw new Error(`le fichier de sortie existe déjà : ${sortie}`);
      throw e;
    }
    console.log(`Frise créée : ${sortie}`);
  },
};
