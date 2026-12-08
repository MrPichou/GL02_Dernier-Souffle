// Tests EF07 : chronologie des contacts (service, page Vega-Lite, commande)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('node:os');
const path = require('path');
const { spawnSync } = require('node:child_process');
const { lireExport } = require('../src/formats/export');
const { chronologie, ligneContact, resume, SANS_CODE } = require('../src/services/chronologie');
const { pageVegaLite } = require('../src/formats/vegalite');

const cli = path.join(__dirname, '../bin/syncprospect.js');
const corps = (...fiches) => `### Domaine : Boissons et fontaine à eau\n${fiches.join('\n')}\nEND\n`;
const fiche = (nom, prenom, entreprise, remarque = '') => [`Nom : ${nom}`, `Prénom : ${prenom}`, `Entreprise : ${entreprise}`,
  'Fonction : x', 'Email :', 'Téléphone1 :', `Remarque : ${remarque}`].join('\n');
const registre = (...fiches) => lireExport(corps(...fiches)).registre;
const exportExemple = path.join(__dirname, 'data/export_exemple.txt');

test('EF07 : exemple du sujet, une ligne par contact au format JJ/MM/AA Nom Prénom (Entreprise) note', () => {
  const r = registre(fiche('Alberti', 'Alexandre', 'ClearWater', "12/10/25 - Relancer, souhaite intégrer l'annuaire.; 04/11/26 - Rendez-vous fixé le 18/11 [JDU]"));
  const res = chronologie(r, 'clearwater');
  assert.deepStrictEqual(res.contacts.map(ligneContact), [
    "12/10/25 Alberti Alexandre (ClearWater) Relancer, souhaite intégrer l'annuaire.",
    '04/11/26 Alberti Alexandre (ClearWater) Rendez-vous fixé le 18/11 [JDU]',
  ]);
  assert.strictEqual(resume(res), '2 contacts, 1 prospect');
});

test('EF07 : tri par vraies dates (pas par texte JJ/MM/AA), tous prospects confondus', () => {
  const r = registre(
    fiche('Smith', 'Dan', 'Sodexim', '20/05/23 - b; 12/04/23 - a'),
    fiche('Snok', 'Jim', 'Sodexim', '01/01/26 - d; 31/12/25 - c'));
  const dates = chronologie(r, 'sodexim').contacts.map((c) => c.note.texte);
  assert.deepStrictEqual(dates, ['a', 'b', 'c', 'd']);
});

test('EF07 : recherche sans casse ni accents, morceau de mot, nom d\'entreprise = tous ses prospects', () => {
  const r = registre(fiche('Éric', 'Noémie', 'infoTel', '01/01/24 - x'), fiche('Smith', 'Dan', 'Sodexim', '01/01/24 - y'),
    fiche('Snok', 'Jim', 'Sodexim', '01/01/24 - z'));
  assert.strictEqual(chronologie(r, 'ERIC').prospects.length, 1);
  assert.strictEqual(chronologie(r, 'noemi').prospects.length, 1);
  assert.strictEqual(chronologie(r, 'sodex').prospects.length, 2);
  assert.strictEqual(chronologie(r, 'introuvable'), null);
});

test('EF07 : les fiches en doublon forment un seul prospect', () => {
  const r = registre(fiche('Smith', 'Dan', 'Sodexim', '12/04/23 - a'), fiche('SMITH', 'dan', 'sodexim', '18/11/22 - b'));
  const res = chronologie(r, 'smith');
  assert.strictEqual(res.prospects.length, 1);
  assert.deepStrictEqual(res.contacts.map((c) => c.note.texte), ['b', 'a']);
});

test('EF07 : prospect sans note datée : "aucun contact daté", la ligne reste dans la frise', () => {
  const r = registre(fiche('Balin', 'Noemie', 'infoTel', 'sans date'), fiche('Smith', 'Dan', 'Sodexim', '12/04/23 - a'));
  const res = chronologie(r, 'e'); // trouve les deux
  assert.strictEqual(res.sansContact.length, 1);
  assert.strictEqual(res.sansContact[0].nom, 'Balin');
  const lignes = res.spec.encoding.y.scale.domain;
  assert.ok(lignes.includes('Balin Noemie (infoTel) : aucun contact daté'));
  assert.strictEqual(res.spec.layer[1].data.values.length, 1);
});

test('EF07 : frise Vega-Lite : un point par note, une couleur par commercial, tooltip = la note', () => {
  const r = registre(fiche('Smith', 'Dan', 'Sodexim', '12/04/23 - a; 21/10/26 - b [MLE]; 04/11/26 - c [JDU]'));
  const { spec } = chronologie(r, 'smith');
  assert.match(spec.$schema, /vega-lite\/v6/);
  const [lignes, points] = spec.layer;
  assert.strictEqual(lignes.mark.type, 'rule'); // une ligne pointillée par prospect (maquette)
  assert.deepStrictEqual(lignes.data.values, [{ prospect: 'Smith Dan (Sodexim)' }]);
  assert.strictEqual(points.mark.type, 'point');
  assert.strictEqual(points.data.values.length, 3);
  assert.deepStrictEqual(points.data.values.map((v) => v.commercial), [SANS_CODE, 'MLE', 'JDU']);
  assert.deepStrictEqual(points.encoding.color.scale.domain, ['JDU', 'MLE', SANS_CODE]);
  assert.strictEqual(points.encoding.color.scale.range.length, 3);
  assert.deepStrictEqual(points.data.values[2], { prospect: 'Smith Dan (Sodexim)', date: '2026-11-04', commercial: 'JDU', note: '04/11/26 - c [JDU]' });
  assert.strictEqual(points.encoding.tooltip[0].field, 'note');
  assert.strictEqual(points.encoding.x.type, 'temporal');
});

test('EF07 : l\'axe affiche des années sur plusieurs années, des dates JJ/MM/AA sur une courte période', () => {
  const longue = chronologie(registre(fiche('Smith', 'Dan', 'Sodexim', '12/04/23 - a; 04/11/26 - b')), 'smith').spec;
  assert.deepStrictEqual(longue.layer[1].encoding.x.axis, { format: '%Y', tickCount: 'year' });
  const courte = chronologie(registre(fiche('Smith', 'Dan', 'Sodexim', '12/04/23 - a; 20/05/23 - b')), 'smith').spec;
  assert.deepStrictEqual(courte.layer[1].encoding.x.axis, { format: '%d/%m/%y' });
  assert.ok(courte.layer[1].encoding.x.scale.padding > 0); // les points des extrémités ne sont pas coupés
});

test('EF07 : chaque commercial a sa propre couleur, même avec beaucoup de codes', () => {
  const codes = ['AA', 'BB', 'CC', 'DD', 'EE', 'FF', 'GG', 'HH', 'II', 'JJ', 'KK', 'LL', 'MM', 'NN', 'OO'];
  const notes = codes.map((c, i) => `${String(i + 1).padStart(2, '0')}/01/25 - n [${c}]`).join('; ');
  const { spec } = chronologie(registre(fiche('Smith', 'Dan', 'Sodexim', notes)), 'smith');
  const { domain, range } = spec.layer[1].encoding.color.scale;
  assert.strictEqual(domain.length, 15);
  assert.strictEqual(new Set(range).size, range.length); // aucune couleur répétée
  assert.deepStrictEqual(range.slice(0, 2), ['#000000', '#7a7a7a']); // JDU noir, MLE gris : maquette (figure 2)
});

test('EF07 : filtre par domaine (nom complet, sans casse), domaine inconnu, texte vide', () => {
  const r = lireExport(`### Domaine : Transport\n${fiche('Smith', 'Dan', 'Sodexim', '01/01/24 - a')}\n### Domaine : Nettoyage de locaux\n${fiche('Smith', 'Dan', 'Autre', '01/01/24 - b')}\nEND\n`).registre;
  assert.strictEqual(chronologie(r, 'smith').prospects.length, 2);
  assert.strictEqual(chronologie(r, 'smith', { domaine: 'nettoyage de locaux' }).prospects[0].entreprise, 'Autre');
  assert.strictEqual(chronologie(r, 'smith', { domaine: 'Transport (fret et express)' }), null);
  assert.throws(() => chronologie(r, 'smith', { domaine: 'Zzz' }), /domaine inconnu/);
  assert.throws(() => chronologie(r, '  '), /vide/);
});

test('EF07 : la page HTML suit le tutoriel Vega-Lite et résiste à </script> dans une note', () => {
  const html = pageVegaLite('Titre <b>', { data: { values: [{ note: '</script><script>alert(1)</script>' }] } });
  assert.doesNotMatch(html, /https?:\/\/(?!www\.w3\.org)[^"'\s]*\.js\b/); // ENF06 : aucune bibliothèque chargée depuis Internet
  assert.doesNotMatch(html, /<script src=/);
  assert.match(html, /vega\/build\/vega\.min\.js/);
  assert.match(html, /vega-lite\/build\/vega-lite\.min\.js/);
  assert.match(html, /vega-embed\/build\/vega-embed\.min\.js/);
  assert.match(html, /<div id="vis"><\/div>/);
  assert.match(html, /vegaEmbed\('#vis', vlSpec\);/);
  assert.match(html, /<title>Titre &lt;b&gt;<\/title>/);
  assert.strictEqual(html.match(/<\/script>/g).length, 4); // 3 bibliothèques + 1 script de la page, rien d'autre
});

test('EF07 : la commande affiche la liste, crée la frise, refuse d\'écraser', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'syncprospect-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const sortie = path.join(dir, 'frise.html');
  const lancer = (...args) => spawnSync(process.execPath, [cli, 'chronologie', exportExemple, ...args], { encoding: 'utf8' });
  const ok = lancer('clearwater', '-o', sortie);
  assert.strictEqual(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /^12\/10\/25 Alberti Alexandre \(ClearWater\) Relancer, souhaite intégrer l'annuaire\.\n1 contact, 1 prospect\n/);
  assert.match(fs.readFileSync(sortie, 'utf8'), /vegaEmbed/);
  const refus = lancer('clearwater', '-o', sortie);
  assert.strictEqual(refus.status, 1);
  assert.match(refus.stderr, /existe déjà/);
  const rien = lancer('introuvable', '-o', path.join(dir, 'x.html'));
  assert.match(rien.stdout, /Aucun prospect trouvé/);
  assert.ok(!fs.existsSync(path.join(dir, 'x.html')));
  assert.match(lancer('smith', '--domaine', 'Zzz', '-o', path.join(dir, 'y.html')).stderr, /domaine inconnu/);
  assert.match(spawnSync(process.execPath, [cli, 'chronologie', '--help'], { encoding: 'utf8' }).stdout, /--domaine/);
});
