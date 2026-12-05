// EF01 - Vérifier le format d'un fichier
const { lireTexte } = require('../fichiers');
const { verifier } = require('../../services/verification');

module.exports = {
  nom: 'verifier',
  resume: `Vérifier le format d'un fichier`,
  aide: 'Usage : syncprospect verifier <fichier>\nContrôle un export BaseProspect ou un fichier vCard et liste les erreurs avec leur numéro de ligne.',
  run(args) {
    if (args.length !== 1) throw new Error('Usage : syncprospect verifier <fichier>');
    const [fichier] = args;
    let texte;
    try {
      texte = lireTexte(fichier);
    } catch (e) {
      if (!e.code) throw e;
      const probleme = e.code === 'ENOENT' ? 'fichier introuvable' : 'impossible de lire le fichier';
      throw new Error(`${fichier} : ${probleme}`);
    }
    let v;
    try {
      v = verifier(texte);
    } catch (e) {
      throw new Error(`${fichier}, ligne 1 : ${e.message}`);
    }
    const fiches = v.nbFiches === 1 ? 'fiche lue' : 'fiches lues';
    console.log(`${v.libelle} : ${v.nbFiches} ${fiches}`);
    for (const a of v.avertissements) console.log(`${fichier}, ligne ${a.ligne} : avertissement, ${a.message}`);
    const erreurs = [...v.erreurs].sort((a, b) => a.ligne - b.ligne);
    for (const e of erreurs) console.log(`${fichier}, ligne ${e.ligne} : ${e.message}`);
    const n = v.erreurs.length;
    console.log(n ? `${n} erreur${n > 1 ? 's' : ''}` : 'Aucune erreur');
    if (n) process.exitCode = 1;
  },
};
