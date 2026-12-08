// EF07 - Chronologie des contacts (logique réutilisable par le portail web : aucun accès à process/console ici)
const { normaliser } = require('../core/texte');
const { formatDate } = require('../core/dates');
const { resoudreDomaines } = require('../core/resoudreDomaine');
const { pageVegaLite } = require('../formats/vegalite');

const SANS_CODE = 'note sans code commercial';
const GRIS = '#e8e8e8'; // note sans code commercial : gris très clair, comme sur la maquette (figure 2)
// Un commercial = une couleur. Les deux premiers suivent la maquette (JDU noir, MLE gris), puis des couleurs bien distinctes ;
// au-delà de la liste, une teinte différente est calculée pour chaque nouveau code, donc deux codes n'ont jamais la même couleur.
const COULEURS = ['#000000', '#7a7a7a', '#4c78a8', '#f58518', '#54a24b', '#e45756', '#b279a2', '#72b7b2', '#eeca3b', '#9d755d'];
// Les couleurs calculées alternent foncé et clair pour ne pas ressembler à celles de la liste.
const couleurCommercial = (i) => {
  if (i < COULEURS.length) return COULEURS[i];
  const n = i - COULEURS.length;
  return `hsl(${Math.round((n * 137.508 + 20) % 360)}, 70%, ${n % 2 === 0 ? 30 : 68}%)`;
};

const libelle = (p) => {
  const nom = [p.nom, p.prenom].filter(Boolean).join(' ');
  return p.entreprise ? `${nom} (${p.entreprise})` : nom;
};
const codeNote = (n) => (n.code ? ` [${n.code}]` : '');

/** Même règles qu'EF05 : sans casse ni accents, un morceau du mot suffit, dans le nom, le prénom ou l'entreprise.
 *  Les fiches équivalentes (doublons : mêmes nom, prénom, entreprise) forment UN prospect, avec les notes de toutes ses fiches. */
function trouverProspects(registre, texte, domaine) {
  const cherche = normaliser(texte).trim();
  const groupes = new Map();
  for (const p of registre.prospects) {
    if (domaine && p.domaine !== domaine) continue;
    const champs = [p.nom, p.prenom, p.entreprise].map(normaliser);
    if (!champs.some((c) => c.includes(cherche))) continue;
    const cle = champs.join('|');
    if (!groupes.has(cle)) groupes.set(cle, { nom: p.nom, prenom: p.prenom, entreprise: p.entreprise, libelle: libelle(p), notes: [] });
    groupes.get(cle).notes.push(...p.notes);
  }
  const ordre = (a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' });
  return [...groupes.values()].sort((a, b) => ordre(a.nom, b.nom) || ordre(a.prenom, b.prenom));
}

/** Frise Vega-Lite : une ligne par prospect, un point par note, une couleur par commercial. */
function construireSpec(prospects, contacts) {
  const aucun = (p) => `${p.libelle} : aucun contact daté`;
  const sansContact = new Set(prospects.filter((p) => !contacts.some((c) => c.prospect === p)));
  const nomLigne = (p) => (sansContact.has(p) ? aucun(p) : p.libelle);
  const codes = [...new Set(contacts.map((c) => c.note.code).filter(Boolean))].sort();
  const domaine = [...codes, ...(contacts.some((c) => !c.note.code) ? [SANS_CODE] : [])];
  const range = domaine.map((d, i) => (d === SANS_CODE ? GRIS : couleurCommercial(i)));
  // Comme sur la maquette (figure 2), l'axe indique les années quand les contacts s'étalent sur au moins deux ans.
  // Sur une période plus courte, des années seules ne donneraient aucun repère : on affiche des dates JJ/MM/AA.
  const jours = contacts.length ? (Math.max(...contacts.map((c) => c.date)) - Math.min(...contacts.map((c) => c.date))) / 86400000 : 0;
  const axeDate = jours >= 730 || jours === 0 && !contacts.length ? { format: '%Y', tickCount: 'year' } : { format: '%d/%m/%y' };
  const lignes = prospects.map(nomLigne);
  // Comme sur la maquette (figure 2) : titre à gauche, une ligne pointillée par prospect, pas de quadrillage ni de cadre,
  // légende en bas. La couche « rule » trace les lignes, y compris celle d'un prospect sans aucun point.
  return {
    $schema: 'https://vega.github.io/schema/vega-lite/v6.json',
    title: { text: 'Chronologie des contacts', anchor: 'start' },
    width: 700,
    height: { step: 48 },
    config: { view: { stroke: null }, axis: { grid: false } },
    encoding: {
      y: { field: 'prospect', type: 'nominal', title: null, scale: { domain: lignes },
        axis: { labelLimit: 420, domain: false, ticks: false, labelPadding: 10 } },
    },
    layer: [
      {
        data: { values: lignes.map((prospect) => ({ prospect })) },
        mark: { type: 'rule', stroke: '#999', strokeDash: [3, 3] },
      },
      {
        data: {
          values: contacts.map((c) => ({
            prospect: nomLigne(c.prospect),
            date: c.date.toISOString().slice(0, 10),
            commercial: c.note.code || SANS_CODE,
            note: `${formatDate(c.date)} ${c.note.sep || '-'} ${c.note.texte}${codeNote(c.note)}`,
          })),
        },
        mark: { type: 'point', filled: true, size: 140, opacity: 1, stroke: '#444', strokeWidth: 1 },
        encoding: {
          x: { field: 'date', type: 'temporal', title: null, scale: { type: 'utc', padding: 20 }, axis: axeDate },
          color: { field: 'commercial', type: 'nominal', title: null,
            legend: { orient: 'bottom', direction: 'horizontal', labelLimit: 260 }, scale: { domain: domaine, range } },
          tooltip: [{ field: 'note', type: 'nominal', title: 'Note' }],
        },
      },
    ],
  };
}

/**
 * @param {Registre} registre
 * @param {string} texte  nom, prénom ou entreprise (morceau de mot accepté)
 * @param {{domaine?: string}} options
 * @returns {{ prospects: object[], contacts: object[], sansContact: object[], spec: object, html: string } | null}
 *   null si aucun prospect ne correspond. Lève une erreur si le texte est vide ou le domaine inconnu.
 *   contacts est trié du plus ancien au plus récent ; chaque contact = { date, prospect, note }.
 */
function chronologie(registre, texte, { domaine } = {}) {
  if (!texte || !texte.trim()) throw new Error('le texte recherché est vide');
  const [domaineExact] = domaine ? resoudreDomaines([domaine]) : [null];
  const prospects = trouverProspects(registre, texte, domaineExact);
  if (!prospects.length) return null;
  const contacts = [];
  for (const prospect of prospects) {
    for (const note of prospect.notes) if (note.date) contacts.push({ date: note.date, prospect, note });
  }
  contacts.sort((a, b) => a.date - b.date); // vraies dates (pas de tri sur "JJ/MM/AA") ; tri stable
  const sansContact = prospects.filter((p) => !contacts.some((c) => c.prospect === p));
  const spec = construireSpec(prospects, contacts);
  return { prospects, contacts, sansContact, spec, html: pageVegaLite('Chronologie des contacts', spec) };
}

/** "12/10/25 Alberti Alexandre (ClearWater) Relancer, souhaite intégrer l'annuaire." */
const ligneContact = ({ date, prospect, note }) => `${formatDate(date)} ${prospect.libelle} ${note.texte}${codeNote(note)}`;
const ligneSansContact = (prospect) => `${prospect.libelle} : aucun contact daté`;
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
/** "2 contacts, 1 prospect" */
const resume = ({ contacts, prospects }) => `${pluriel(contacts.length, 'contact')}, ${pluriel(prospects.length, 'prospect')}`;

module.exports = { chronologie, trouverProspects, construireSpec, ligneContact, ligneSansContact, resume, SANS_CODE };
