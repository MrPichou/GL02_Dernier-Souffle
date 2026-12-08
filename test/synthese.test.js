// Tests de EF06 (vue d'ensemble par domaine) : service, page HTML et commande
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { Prospect } = require('../src/core/prospect');
const { Registre } = require('../src/core/registre');
const { parseDate } = require('../src/core/dates');
const { compterParDomaine, specVegaLite, formaterTableau, GROUPES } = require('../src/services/synthese');
const { pageVegaLite } = require('../src/formats/vegalite');

const BIN = path.join(__dirname, '../bin/syncprospect.js');
const EXPORT = path.join(__dirname, 'data/export_exemple.txt');
const AUJOURDHUI = new Date(2026, 11, 5); // 05/12/2026 : le seuil des 6 mois est donc le 05/06/2026

const prospect = (nom, domaine, date) => {
  const p = new Prospect({ nom, domaine });
  if (date) p.ajouterNote(parseDate(date), 'x');
  return p;
};

test('trois groupes : récent, ancien, aucun contact daté', () => {
  const r = new Registre([
    prospect('A', 'Transport', '04/11/26'), // récent
    prospect('B', 'Transport', '12/10/25'), // ancien
    prospect('C', 'Transport', null), // aucune note
  ]);
  const sansDate = prospect('D', 'Transport', null);
  sansDate.notes.push({ date: null, texte: 'ancienne note sans date', code: null }); // note sans date
  const [ligne] = compterParDomaine(r.ajouter(sansDate), AUJOURDHUI);
  assert.deepStrictEqual(ligne, { domaine: 'Transport', recent: 1, ancien: 1, aucun: 2, total: 4 });
});
test('"moins de 6 mois" : exactement 6 mois n\'est plus récent', () => {
  const r = new Registre([prospect('A', 'Transport', '05/06/26'), prospect('B', 'Transport', '06/06/26')]);
  const [ligne] = compterParDomaine(r, AUJOURDHUI);
  assert.deepStrictEqual([ligne.recent, ligne.ancien], [1, 1]);
});
test('le dernier contact est la date la plus récente des notes', () => {
  const p = prospect('A', 'Transport', '12/10/25').ajouterNote(parseDate('04/11/26'), 'y');
  assert.strictEqual(compterParDomaine(new Registre([p]), AUJOURDHUI)[0].recent, 1);
});
test('domaines triés du plus grand au plus petit (égalité : ordre alphabétique)', () => {
  const r = new Registre([
    prospect('A', 'Transport', null), prospect('B', 'Comptabilité et gestion', null),
    prospect('C', 'Travaux et aménagement', null), prospect('D', 'Travaux et aménagement', null),
  ]);
  assert.deepStrictEqual(compterParDomaine(r, AUJOURDHUI).map((l) => l.domaine),
    ['Travaux et aménagement', 'Comptabilité et gestion', 'Transport']);
});
test('la spécification Vega-Lite : barres empilées, 3 valeurs par domaine, domaines dans l\'ordre', () => {
  const lignes = compterParDomaine(new Registre([prospect('A', 'Transport', '04/11/26'), prospect('B', 'Boissons et fontaine à eau', null),
    prospect('C', 'Boissons et fontaine à eau', null)]), AUJOURDHUI);
  const spec = specVegaLite(lignes);
  assert.strictEqual(spec.layer[0].mark.type, 'bar');
  assert.strictEqual(spec.layer[1].mark.type, 'text'); // le total au bout de chaque barre (maquette)
  assert.deepStrictEqual(GROUPES.map((g) => g.couleur), ['#000000', '#a6a6a6', '#e8e8e8']); // couleurs de la maquette
  assert.strictEqual(spec.data.values.length, lignes.length * GROUPES.length);
  assert.deepStrictEqual(spec.encoding.y.sort, ['Boissons et fontaine à eau', 'Transport']);
  assert.deepStrictEqual(spec.layer[0].encoding.color.scale.domain, GROUPES.map((g) => g.libelle));
  assert.deepStrictEqual(spec.data.values.filter((v) => v.domaine === 'Transport').map((v) => v.nombre), [1, 0, 0]);
});
test('le tableau du terminal contient les chiffres et une ligne Total', () => {
  const lignes = [{ domaine: 'Transport', recent: 1, ancien: 2, aucun: 3, total: 6 }];
  const lignesTableau = formaterTableau(lignes).split('\n');
  assert.match(lignesTableau[0], /^Domaine\s+\| Récent \| Ancien \| Aucun \| Total$/);
  assert.match(lignesTableau.at(-1), /^Total\s+\|\s+1 \|\s+2 \|\s+3 \|\s+6$/);
});
test('la page HTML contient le graphique et ne peut pas être cassée par un nom piégé', () => {
  const page = pageVegaLite('Titre <b>', { data: { values: [{ domaine: '</script><script>alert(1)</script>' }] } });
  assert.match(page, /vegaEmbed\('#vis'/);
  assert.ok(page.includes('<title>Titre &lt;b&gt;</title>'));
  assert.strictEqual(page.split('</script>').length - 1, 4); // 3 bibliothèques + notre script, pas un de plus
});

// ---------- commande ----------
const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'syncprospect-'));
test.after(() => fs.rmSync(dossier, { recursive: true, force: true }));
const lancer = (...args) => spawnSync('node', [BIN, 'synthese', ...args], { encoding: 'utf8' });

test('commande synthese : crée la page HTML et affiche le tableau', () => {
  const sortie = path.join(dossier, 'a.html');
  const r = lancer(EXPORT, '-o', sortie);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /Boissons et fontaine à eau\s+\|\s+0 \|\s+2 \|\s+0 \|\s+2/);
  assert.match(fs.readFileSync(sortie, 'utf8'), /vegaEmbed\('#vis'/);
});
test('commande synthese : ne remplace jamais un fichier existant (ENF03)', () => {
  const sortie = path.join(dossier, 'existe.html');
  fs.writeFileSync(sortie, 'contenu précieux');
  const r = lancer(EXPORT, '-o', sortie);
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /existe déjà/);
  assert.strictEqual(fs.readFileSync(sortie, 'utf8'), 'contenu précieux');
});
test('commande synthese : export sans fiche => message et pas de graphique', () => {
  const vide = path.join(dossier, 'vide.txt');
  fs.writeFileSync(vide, '### Domaine : Transport\nEND\n');
  const sortie = path.join(dossier, 'vide.html');
  const r = lancer(vide, '-o', sortie);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /Export sans fiche/);
  assert.ok(!fs.existsSync(sortie));
});
