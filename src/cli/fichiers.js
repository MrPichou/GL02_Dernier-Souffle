const fs = require('fs');
const { verifier } = require('../services/verification');
const { lireExport, ecrireExport } = require('../formats/export');

function lireTexte(chemin) {
  if (!fs.existsSync(chemin)) throw new Error(`fichier introuvable : ${chemin}`);
  return fs.readFileSync(chemin, 'utf8');
}

/** Lit un export, le vérifie (EF01) et s'arrête à la première erreur. Renvoie le Registre. */
function chargerExport(chemin, texte = lireTexte(chemin)) {
  const v = verifier(texte);
  if (v.type !== 'export') throw new Error(`${chemin} : un export BaseProspect est attendu`);
  if (v.erreurs.length) {
    const e = v.erreurs[0];
    throw new Error(`${chemin}, ligne ${e.ligne} : ${e.message} (${v.erreurs.length} erreur(s), voir "syncprospect verifier")`);
  }
  return lireExport(texte).registre;
}

function lireArguments(args, nombreEntrees, options) {
  const entrees = args.slice(0, nombreEntrees);
  if (entrees.length !== nombreEntrees || entrees.some((v) => !v || v.startsWith('-'))) {
    throw new Error('fichier d’entrée manquant (voir --help)');
  }
  const valeurs = {};
  for (let i = nombreEntrees; i < args.length; i += 2) {
    const [option, valeur] = [args[i], args[i + 1]];
    if (!options.includes(option) || valeurs[option] !== undefined || !valeur || valeur.startsWith('-')) {
      throw new Error(`option invalide ou incomplète : ${option} (voir --help)`);
    }
    valeurs[option] = valeur;
  }
  return { entrees, valeurs };
}

function verifierSortie(chemin) {
  try {
    fs.lstatSync(chemin);
  } catch (e) {
    if (e.code === 'ENOENT') return;
    throw e;
  }
  throw new Error(`le fichier de sortie existe déjà : ${chemin}`);
}

function ecrireNouvelExport(chemin, registre, texteEntree) {
  const eol = texteEntree.includes('\r\n') ? '\r\n' : '\n';
  let texte = ecrireExport(registre, eol);
  if (!registre.taille()) {
    // Les données de référence contiennent des domaines sans fiche.
    texte = texteEntree.replace(/^\uFEFF/, '').split(/\r?\n/)[0] + eol + texte;
  }
  try {
    fs.writeFileSync(chemin, texte, { encoding: 'utf8', flag: 'wx' });
  } catch (e) {
    if (e.code === 'EEXIST') throw new Error(`le fichier de sortie existe déjà : ${chemin}`);
    throw e;
  }
}

async function avecQuestions(traiter) {
  const { createInterface } = require('node:readline');
  const terminal = createInterface({ input: process.stdin, output: process.stdout, terminal: !!process.stdin.isTTY });
  const reponses = terminal[Symbol.asyncIterator]();
  let interrompu = false;
  function surInterruption() {
    interrompu = true;
    terminal.close();
  }
  terminal.on('SIGINT', surInterruption);
  process.on('SIGINT', surInterruption);
  try {
    const resultat = await traiter(async (question) => {
      process.stdout.write(question);
      const { value, done } = await reponses.next();
      if (interrompu) throw Object.assign(new Error('traitement interrompu'), { code: 'SIGINT' });
      if (done) throw new Error('traitement interrompu : aucune réponse disponible');
      return value.trim().toLowerCase();
    });
    if (interrompu) throw Object.assign(new Error('traitement interrompu'), { code: 'SIGINT' });
    return resultat;
  } finally {
    process.removeListener('SIGINT', surInterruption);
    terminal.close();
  }
}

module.exports = { lireTexte, chargerExport, lireArguments, verifierSortie, ecrireNouvelExport, avecQuestions };
