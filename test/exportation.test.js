// Tests EF04 : export vCard (écrivain, service, commande)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('node:os');
const path = require('path');
const { spawnSync } = require('node:child_process');
const { lireExport } = require('../src/formats/export');
const { lireVcard, ecrireVcard } = require('../src/formats/vcard');
const { verifier } = require('../src/services/verification');
const { exporterDomaines } = require('../src/services/exportation');
const { parseDate } = require('../src/core/dates');
const { Prospect } = require('../src/core/prospect');
const { Registre } = require('../src/core/registre');

const cli = path.join(__dirname, '../bin/syncprospect.js');
const exportExemple = path.join(__dirname, 'data/export_exemple.txt');
const registreExemple = () => lireExport(fs.readFileSync(exportExemple, 'utf8')).registre;
const dossier = (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'syncprospect-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
};

test('EF04 : la fiche de Dan Smith est exportée comme dans l\'exemple du sujet', () => {
  const dan = registreExemple().prospects.find((p) => p.nom === 'Smith');
  assert.strictEqual(ecrireVcard([dan]), [
    'BEGIN:VCARD', 'VERSION:4.0', 'FN:Dan Smith', 'N:Smith;Dan;;;', 'ORG:Sodexim', 'TITLE:Conseiller clientèle',
    'EMAIL:smithd@centre.fr', 'TEL;TYPE=cell:0612001133', 'CATEGORIES:Boissons et fontaine à eau',
    'NOTE:12/04/23 - OK\\, transfert service contrat\\n20/05/23 - Contrat', 'END:VCARD', '',
  ].join('\r\n'));
});

test('EF04 : le fichier produit est valide (EF01) et se relit à l\'identique', () => {
  const { vcard, nombre } = exporterDomaines(registreExemple(), ['Boissons et fontaine à eau']);
  assert.strictEqual(nombre, 2);
  const v = verifier(vcard);
  assert.deepStrictEqual(v.erreurs, []);
  assert.strictEqual(v.nbFiches, 2);
  const [dan, alexandre] = lireVcard(vcard).contacts;
  assert.strictEqual(dan.nom, 'Smith');
  assert.strictEqual(dan.prenom, 'Dan');
  assert.strictEqual(dan.entreprise, 'Sodexim');
  assert.deepStrictEqual(dan.tels, ['0612001133']);
  assert.deepStrictEqual(dan.categories, ['Boissons et fontaine à eau']);
  assert.deepStrictEqual(dan.notes.map((n) => n.texte), ['OK, transfert service contrat', 'Contrat']);
  assert.strictEqual(alexandre.notes[0].texte, 'Relancer, souhaite intégrer l\'annuaire.');
});

test('EF04 : échappement de \\ , ; et coupe des lignes à 75 octets sans casser les accents', () => {
  const p = new Prospect({ nom: 'Dupont;Durand', prenom: 'Zoé', entreprise: 'A\\B, C', domaine: 'Transport', fonction: 'é'.repeat(100) });
  p.ajouterNote(parseDate('04/11/26'), 'à revoir; ensuite, (é) '.repeat(6), 'JDU');
  const vcard = ecrireVcard([p]);
  assert.ok(vcard.includes('N:Dupont\\;Durand;Zoé;;;'));
  assert.match(vcard, /ORG:A\\\\B\\, C/);
  for (const ligne of vcard.split('\r\n')) assert.ok(Buffer.byteLength(ligne) <= 75, `ligne trop longue : ${ligne}`);
  assert.ok(vcard.includes('\r\n '), 'les longues lignes doivent être coupées');
  assert.deepStrictEqual(verifier(vcard).erreurs, []);
  const [relu] = lireVcard(vcard).contacts;
  assert.strictEqual(relu.nom, 'Dupont;Durand');
  assert.strictEqual(relu.entreprise, 'A\\B, C');
  assert.strictEqual(relu.fonction, 'é'.repeat(100));
  assert.strictEqual(relu.notes[0].texte, ('à revoir; ensuite, (é) '.repeat(6) + ' [JDU]'));
});

test('EF04 : les champs vides sont omis, FN reste présent', () => {
  const vcard = ecrireVcard([new Prospect({ nom: 'Martin', domaine: 'Transport' })]);
  assert.strictEqual(vcard, 'BEGIN:VCARD\r\nVERSION:4.0\r\nFN:Martin\r\nN:Martin;;;;\r\nCATEGORIES:Transport\r\nEND:VCARD\r\n');
});

test('EF04 : plusieurs domaines, comptage par domaine, "Transport" distinct de "Transport (fret et express)"', () => {
  const r = new Registre([
    new Prospect({ nom: 'A', domaine: 'Transport' }),
    new Prospect({ nom: 'B', domaine: 'Transport (fret et express)' }),
    new Prospect({ nom: 'C', domaine: 'Transport (fret et express)' }),
    new Prospect({ nom: 'D', domaine: 'Nettoyage de locaux' }),
  ]);
  assert.deepStrictEqual(exporterDomaines(r, ['transport']).parDomaine, [{ domaine: 'Transport', nombre: 1 }]);
  const deux = exporterDomaines(r, ['Transport (fret et express)', 'nettoyage de locaux', 'Nettoyage de locaux']);
  assert.deepStrictEqual(deux.parDomaine, [
    { domaine: 'Transport (fret et express)', nombre: 2 },
    { domaine: 'Nettoyage de locaux', nombre: 1 },
  ]);
  assert.strictEqual(lireVcard(deux.vcard).contacts.length, 3);
});

test('EF04 : domaine inconnu (liste des domaines dans le message), domaine vide de fiches, aucun domaine', () => {
  assert.throws(() => exporterDomaines(registreExemple(), ['Zzz']), /domaine inconnu : "Zzz"[\s\S]*Boissons et fontaine à eau/);
  const vide = exporterDomaines(registreExemple(), ['Transport']);
  assert.strictEqual(vide.nombre, 0);
  assert.strictEqual(vide.vcard, null);
  assert.throws(() => exporterDomaines(registreExemple(), []), /au moins un domaine/);
});

test('EF04 : l\'export n\'est pas modifié (le registre non plus)', () => {
  const avant = fs.readFileSync(exportExemple, 'utf8');
  const registre = registreExemple();
  const copie = JSON.stringify(registre);
  exporterDomaines(registre, ['Boissons et fontaine à eau']);
  assert.strictEqual(JSON.stringify(registre), copie);
  assert.strictEqual(fs.readFileSync(exportExemple, 'utf8'), avant);
});

test('EF04 : la commande crée le fichier, refuse d\'écraser, ne crée rien sans prospect', (t) => {
  const dir = dossier(t);
  const sortie = path.join(dir, 'p.vcf');
  const lancer = (...args) => spawnSync(process.execPath, [cli, 'exporter', exportExemple, ...args], { encoding: 'utf8' });
  const ok = lancer('--domaine', 'Boissons et fontaine à eau', '--domaine', 'Transport', '-o', sortie);
  assert.strictEqual(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /Boissons et fontaine à eau : 2 prospects exportés/);
  assert.match(ok.stdout, /Transport : 0 prospect exporté/);
  assert.strictEqual(lireVcard(fs.readFileSync(sortie, 'utf8')).contacts.length, 2);

  const refus = lancer('--domaine', 'Transport', '-o', sortie);
  assert.strictEqual(refus.status, 1);
  assert.match(refus.stderr, /existe déjà/);

  const autre = path.join(dir, 'vide.vcf');
  const rien = lancer('--domaine', 'Transport', '-o', autre);
  assert.match(rien.stdout, /Aucun prospect trouvé/);
  assert.ok(!fs.existsSync(autre));

  const inconnu = lancer('--domaine', 'Zzz', '-o', autre);
  assert.strictEqual(inconnu.status, 1);
  assert.match(inconnu.stderr, /domaine inconnu/);
  assert.match(lancer('-o', autre).stderr, /au moins un domaine/);
  assert.match(spawnSync(process.execPath, [cli, 'exporter', '--help'], { encoding: 'utf8' }).stdout, /--domaine/);
});

test('EF04 puis EF02 : réimporter un vCard exporté ne duplique aucune note', async () => {
  const { importer } = require('../src/services/import');
  const registre = registreExemple();
  const avant = registre.prospects.map((p) => p.notes.map((n) => n.texte));
  const { vcard } = exporterDomaines(registre, ['Boissons et fontaine à eau']);
  const { contacts, erreurs } = lireVcard(vcard);
  assert.deepStrictEqual(erreurs, []);
  const bilan = await importer(registre, contacts, 'JDU', {
    aujourdhui: parseDate('05/12/26'),
    choisirDomaine: () => assert.fail('le domaine est dans CATEGORIES'),
    choisirDoublon: () => assert.fail('aucun conflit attendu'),
    avertir: () => {},
  });
  assert.strictEqual(bilan.ajoutes, 0);
  assert.strictEqual(bilan.misAJour, 0);
  assert.deepStrictEqual(registre.prospects.map((p) => p.notes.map((n) => n.texte)), avant);
});

test('EF03 : une note déjà présente sur la fiche gardée n\'est pas recopiée', async () => {
  const { traiterDoublons } = require('../src/services/doublons');
  const date = parseDate('12/04/23');
  const a = new Prospect({ nom: 'Smith', prenom: 'Dan', entreprise: 'Sodexim', domaine: 'Transport', source: 'export' }).ajouterNote(date, 'OK');
  const b = new Prospect({ nom: 'Smith', prenom: 'Dan', entreprise: 'Sodexim', domaine: 'Transport', source: 'telephone' }).ajouterNote(date, 'OK');
  const registre = new Registre([a, b]);
  await traiterDoublons(registre, () => b);
  assert.strictEqual(registre.taille(), 1);
  assert.strictEqual(registre.prospects[0].notes.length, 1);
});
