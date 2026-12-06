// EF04 - Créer un fichier vCard pour un téléphone
// Ici : lire les arguments, appeler src/services/exportation.js, afficher. Pas de logique métier.
const fs = require('fs');
const service = require('../../services/exportation');
const { chargerExport, lireArguments, verifierSortie } = require('../fichiers');

/** --domaine peut être répété : on le retire des arguments avant de passer le reste à lireArguments. */
function separerDomaines(args) {
  const domaines = [], reste = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] !== '--domaine') { reste.push(args[i]); continue; }
    const valeur = args[++i];
    if (!valeur || valeur.startsWith('-')) throw new Error('option invalide ou incomplète : --domaine (voir --help)');
    domaines.push(valeur);
  }
  return { domaines, reste };
}

module.exports = {
  nom: 'exporter',
  resume: `Créer un fichier vCard pour un téléphone`,
  aide: 'Usage : syncprospect exporter <export.txt> --domaine <nom> [--domaine <nom> ...] [-o <sortie.vcf>]\n'
    + 'Crée un fichier vCard 4.0 avec les prospects des domaines demandés (prospects.vcf par défaut).',
  run(args) {
    const { domaines, reste } = separerDomaines(args);
    const { entrees: [entree], valeurs } = lireArguments(reste, 1, ['-o']);
    if (!domaines.length) throw new Error('au moins un domaine est demandé (--domaine <nom>)');
    const sortie = valeurs['-o'] || 'prospects.vcf';
    verifierSortie(sortie); // ENF03 : jamais d'écrasement

    const registre = chargerExport(entree); // EF01 d'abord
    const resultat = service.exporterDomaines(registre, domaines);
    if (!resultat.vcard) {
      console.log('Aucun prospect trouvé dans les domaines demandés : aucun fichier créé.');
      return;
    }
    try {
      fs.writeFileSync(sortie, resultat.vcard, { encoding: 'utf8', flag: 'wx' });
    } catch (e) {
      if (e.code === 'EEXIST') throw new Error(`le fichier de sortie existe déjà : ${sortie}`);
      throw e;
    }
    for (const { domaine, nombre } of resultat.parDomaine) {
      console.log(`${domaine} : ${nombre} ${nombre > 1 ? 'prospects exportés' : 'prospect exporté'}`);
    }
    console.log(`Fichier vCard créé : ${sortie}`);
  },
};
