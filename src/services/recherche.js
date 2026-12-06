// EF05 - Rechercher un prospect (logique réutilisable par le portail web : aucun accès à process/console ici)
const { normaliser } = require('../core/texte');
const { formatDate } = require('../core/dates');
const DOMAINES = require('../core/domaines');

/** Codes des commerciaux qui ont laissé une note sur ce prospect (sans doublon, triés). */
function codesCommerciaux(prospect) {
  return [...new Set(prospect.notes.filter((n) => n.code).map((n) => n.code))].sort();
}

/**
 * Cherche "texte" dans le nom, le prénom ou l'entreprise (sans tenir compte des majuscules
 * ni des accents, une partie du mot suffit). Résultats triés par nom puis prénom.
 * @param {Registre} registre
 * @param {string} texte
 * @param {string} [domaine] pour ne chercher que dans un domaine
 * @returns {{nom, prenom, entreprise, domaine, dernierContact: Date|null, codes: string[]}[]}
 */
function chercher(registre, texte, domaine = null) {
  const cherche = normaliser(texte).trim();
  if (!cherche) throw new Error('le texte recherché est vide');

  let prospects = registre.prospects;
  if (domaine) {
    const voulu = normaliser(domaine).trim();
    const connus = [...DOMAINES, ...prospects.map((p) => p.domaine)].map(normaliser);
    if (!connus.includes(voulu)) throw new Error(`domaine inconnu : "${domaine}"`);
    prospects = prospects.filter((p) => normaliser(p.domaine) === voulu);
  }

  const trie = (a, b) =>
    normaliser(a.nom).localeCompare(normaliser(b.nom), 'fr') ||
    normaliser(a.prenom).localeCompare(normaliser(b.prenom), 'fr');

  return prospects
    .filter((p) => [p.nom, p.prenom, p.entreprise].some((champ) => normaliser(champ).includes(cherche)))
    .sort(trie)
    .map((p) => ({
      nom: p.nom,
      prenom: p.prenom,
      entreprise: p.entreprise,
      domaine: p.domaine,
      dernierContact: p.dernierContact(),
      codes: codesCommerciaux(p),
    }));
}

/** Une ligne d'affichage : "Alberti Alexandre | ClearWater | Domaine | 12/10/25 | JDU, MLE" */
function formaterResultat(r) {
  return [
    `${r.nom} ${r.prenom}`.trim(),
    r.entreprise || 'sans entreprise',
    r.domaine,
    r.dernierContact ? formatDate(r.dernierContact) : 'aucun contact daté',
    r.codes.length ? r.codes.join(', ') : 'aucun code commercial',
  ].join(' | ');
}

module.exports = { chercher, formaterResultat, codesCommerciaux };
