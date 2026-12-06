// EF06 - Graphique par domaine (logique réutilisable par le portail web : aucun accès à process/console ici)
const { normaliser } = require('../core/texte');
const { apres } = require('../core/dates');

const GROUPES = [
  { cle: 'recent', libelle: 'Contact récent (moins de 6 mois)', couleur: '#2e7d32' },
  { cle: 'ancien', libelle: 'Contact ancien', couleur: '#f9a825' },
  { cle: 'aucun', libelle: 'Aucun contact daté', couleur: '#9e9e9e' },
];

/**
 * Compte, pour chaque domaine, les prospects en trois groupes selon la date de leur dernier contact :
 * récent (il y a moins de 6 mois), ancien, ou aucun contact daté.
 * @param {Registre} registre
 * @param {Date} [maintenant] "aujourd'hui" (paramètre pour pouvoir tester)
 * @returns {{domaine: string, recent: number, ancien: number, aucun: number, total: number}[]}
 *          du domaine le plus grand au plus petit (à égalité : ordre alphabétique)
 */
function compterParDomaine(registre, maintenant = new Date()) {
  const seuil = new Date(Date.UTC(maintenant.getFullYear(), maintenant.getMonth() - 6, maintenant.getDate()));
  const parDomaine = new Map();
  for (const p of registre.prospects) {
    const cle = normaliser(p.domaine);
    if (!parDomaine.has(cle)) parDomaine.set(cle, { domaine: p.domaine, recent: 0, ancien: 0, aucun: 0, total: 0 });
    const ligne = parDomaine.get(cle);
    const dernier = p.dernierContact();
    if (dernier === null) ligne.aucun++;
    else if (apres(dernier, seuil)) ligne.recent++;
    else ligne.ancien++;
    ligne.total++;
  }
  return [...parDomaine.values()].sort((a, b) => b.total - a.total || a.domaine.localeCompare(b.domaine, 'fr'));
}

/** Spécification Vega-Lite : un graphique en barres empilées, une barre par domaine. */
function specVegaLite(lignes) {
  const valeurs = [];
  for (const l of lignes) {
    GROUPES.forEach((g, ordre) => valeurs.push({ domaine: l.domaine, groupe: g.libelle, nombre: l[g.cle], ordre }));
  }
  return {
    $schema: 'https://vega.github.io/schema/vega-lite/v6.json',
    title: 'Prospects par domaine et date du dernier contact',
    width: 500,
    data: { values: valeurs },
    mark: 'bar',
    encoding: {
      y: { field: 'domaine', type: 'nominal', title: null, sort: lignes.map((l) => l.domaine), axis: { labelLimit: 300 } },
      x: { field: 'nombre', type: 'quantitative', title: 'prospects' },
      color: {
        field: 'groupe',
        type: 'nominal',
        title: null,
        scale: { domain: GROUPES.map((g) => g.libelle), range: GROUPES.map((g) => g.couleur) },
        legend: { orient: 'bottom' },
      },
      order: { field: 'ordre', type: 'quantitative' }, // le contact récent est le premier segment de chaque barre
      tooltip: [
        { field: 'domaine', title: 'Domaine' },
        { field: 'groupe', title: 'Groupe' },
        { field: 'nombre', title: 'Prospects' },
      ],
    },
  };
}

/** Tableau texte pour le terminal. */
function formaterTableau(lignes) {
  const entetes = ['Domaine', 'Récent', 'Ancien', 'Aucun', 'Total'];
  const somme = (cle) => lignes.reduce((s, l) => s + l[cle], 0);
  const corps = lignes.map((l) => [l.domaine, l.recent, l.ancien, l.aucun, l.total].map(String));
  const total = ['Total', somme('recent'), somme('ancien'), somme('aucun'), somme('total')].map(String);
  const largeurs = entetes.map((e, i) => Math.max(e.length, ...[...corps, total].map((l) => l[i].length)));
  const ligne = (cases) => cases.map((c, i) => (i === 0 ? c.padEnd(largeurs[i]) : c.padStart(largeurs[i]))).join(' | ');
  return [ligne(entetes), largeurs.map((l) => '-'.repeat(l)).join('-+-'), ...corps.map(ligne), ligne(total)].join('\n');
}

module.exports = { compterParDomaine, specVegaLite, formaterTableau, GROUPES };
