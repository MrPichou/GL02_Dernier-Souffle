// Retrouve un domaine à partir de ce que tape l'utilisateur (EF04, EF07).
// On compare le nom EN ENTIER, sans tenir compte des majuscules ni des accents :
// "transport" ne doit pas trouver "Transport (fret et express)" (ce sont deux domaines, annexe A).
const DOMAINES = require('./domaines');
const { normaliser } = require('./texte');

const cle = (nom) => normaliser(nom).trim().replace(/\s+/g, ' ');

/** @returns {string|null} le domaine tel qu'écrit dans la liste, ou null s'il n'existe pas */
function resoudreDomaine(nom) {
  return DOMAINES.find((d) => cle(d) === cle(nom)) || null;
}

/** @returns {string[]} domaines sans doublon, dans l'ordre demandé. Lève une erreur si l'un d'eux est inconnu. */
function resoudreDomaines(noms) {
  const inconnus = [], trouves = [];
  for (const nom of noms) {
    const domaine = resoudreDomaine(nom);
    if (!domaine) inconnus.push(nom);
    else if (!trouves.includes(domaine)) trouves.push(domaine);
  }
  if (inconnus.length) {
    const liste = DOMAINES.map((d) => `  - ${d}`).join('\n');
    throw new Error(`domaine inconnu : ${inconnus.map((n) => `"${n}"`).join(', ')}\nDomaines existants :\n${liste}`);
  }
  return trouves;
}

module.exports = { resoudreDomaine, resoudreDomaines };
