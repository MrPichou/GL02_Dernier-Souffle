// EF06 - Graphique par domaine (logique réutilisable par le portail web : aucun accès à process/console ici)
const { normaliser } = require('../core/texte');
const { apres } = require('../core/dates');

// Couleurs de la maquette (figure 1) : noir, gris, gris très clair.
const GROUPES = [
  { cle: 'recent', libelle: 'contact récent', couleur: '#000000' },
  { cle: 'ancien', libelle: 'contact ancien', couleur: '#a6a6a6' },
  { cle: 'aucun', libelle: 'aucun contact daté', couleur: '#e8e8e8' },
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

/**
 * Spécification Vega-Lite : un graphique en barres empilées, une barre par domaine, comme sur la maquette (figure 1) :
 * titre et sous-titre à gauche, total au bout de chaque barre, légende en bas.
 */
function specVegaLite(lignes) {
  const valeurs = [];
  for (const l of lignes) {
    GROUPES.forEach((g, ordre) => valeurs.push({ domaine: l.domaine, groupe: g.libelle, nombre: l[g.cle], ordre }));
  }
  return {
    $schema: 'https://vega.github.io/schema/vega-lite/v6.json',
    title: { text: 'Prospects par domaine et date du dernier contact', subtitle: 'Contact récent : moins de 6 mois', anchor: 'start' },
    width: 500,
    height: { step: 34 },
    data: { values: valeurs },
    config: { view: { stroke: null }, axis: { grid: false } },
    transform: [{ joinaggregate: [{ op: 'sum', field: 'nombre', as: 'total' }], groupby: ['domaine'] }],
    encoding: {
      // paddingInner : de l'espace entre les barres, comme sur la maquette
      y: { field: 'domaine', type: 'nominal', title: null, sort: lignes.map((l) => l.domaine), scale: { paddingInner: 0.45 },
        axis: { labelLimit: 300, domain: false, ticks: false, labelPadding: 10 } },
    },
    layer: [
      {
        mark: { type: 'bar', stroke: '#555', strokeWidth: 0.5 },
        encoding: {
          x: { field: 'nombre', type: 'quantitative', title: 'prospects', axis: { titleAnchor: 'end', format: 'd', tickMinStep: 1 } },
          color: {
            field: 'groupe',
            type: 'nominal',
            title: null,
            scale: { domain: GROUPES.map((g) => g.libelle), range: GROUPES.map((g) => g.couleur) },
            legend: { orient: 'bottom', direction: 'horizontal' },
          },
          order: { field: 'ordre', type: 'quantitative' }, // le contact récent est le premier segment de chaque barre
          tooltip: [
            { field: 'domaine', title: 'Domaine' },
            { field: 'groupe', title: 'Groupe' },
            { field: 'nombre', title: 'Prospects' },
          ],
        },
      },
      {
        // le total de chaque domaine, écrit une seule fois au bout de la barre
        transform: [{ filter: 'datum.ordre === 2' }],
        mark: { type: 'text', align: 'left', dx: 5, fontSize: 11 },
        encoding: { x: { field: 'total', type: 'quantitative' }, text: { field: 'total', type: 'quantitative' } },
      },
    ],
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
