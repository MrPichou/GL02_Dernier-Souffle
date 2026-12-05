// EF01 - Vérifier le format d'un fichier
const { lireTexte } = require('../fichiers');
const { verifier } = require('../../services/verification');

module.exports = {
  nom: 'verifier',
  resume: `Vérifier le format d'un fichier`,
  aide: 'Usage : syncprospect verifier <fichier>\nContrôle un export BaseProspect ou un fichier vCard et liste les erreurs avec leur numéro de ligne.',
  run(args) {
    if (args.length !== 1) throw new Error('Usage : syncprospect verifier <fichier>');
    const v = verifier(lireTexte(args[0]));
    console.log(`${v.libelle} : ${v.nbFiches} fiches lues`);
    for (const a of v.avertissements) console.log(`Ligne ${a.ligne} : avertissement, ${a.message}`);
    for (const e of v.erreurs) console.log(`Ligne ${e.ligne} : ${e.message}`);
    const n = v.erreurs.length;
    console.log(n ? `${n} erreur${n > 1 ? 's' : ''}` : 'Aucune erreur');
    if (n) process.exitCode = 1;
  },
};
