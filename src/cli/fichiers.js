const fs = require('fs');
const { verifier } = require('../services/verification');
const { lireExport } = require('../formats/export');

function lireTexte(chemin) {
  if (!fs.existsSync(chemin)) throw new Error(`fichier introuvable : ${chemin}`);
  return fs.readFileSync(chemin, 'utf8');
}

/** Lit un export, le vérifie (EF01) et s'arrête à la première erreur. Renvoie le Registre. */
function chargerExport(chemin) {
  const texte = lireTexte(chemin);
  const v = verifier(texte);
  if (v.type !== 'export') throw new Error(`${chemin} : un export BaseProspect est attendu`);
  if (v.erreurs.length) {
    const e = v.erreurs[0];
    throw new Error(`${chemin}, ligne ${e.ligne} : ${e.message} (${v.erreurs.length} erreur(s), voir "syncprospect verifier")`);
  }
  return lireExport(texte).registre;
}

module.exports = { lireTexte, chargerExport };
