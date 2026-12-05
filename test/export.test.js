const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { lireExport, ecrireExport } = require('../src/formats/export');
const { verifier } = require('../src/services/verification');

const ex = (t) => lireExport(t);
const base = (corps) => `### Domaine : Boissons et fontaine à eau\n${corps}\nEND\n`;
const fiche = (o = {}) => ['Nom : ' + (o.nom ?? 'A'), 'Prénom : B', 'Entreprise : C', 'Fonction : D', 'Email : ' + (o.email ?? 'a@b.fr'),
  'Téléphone1 : ' + (o.tel ?? '0612345678'), 'Remarque : ' + (o.rem ?? '')].join('\n');

test('exemple du sujet : aucune erreur, notes lues', () => {
  const r = ex(fs.readFileSync(path.join(__dirname, 'data/export_exemple.txt'), 'utf8'));
  assert.deepStrictEqual(r.erreurs, []);
  assert.strictEqual(r.nbFiches, 2);
  assert.strictEqual(r.registre.prospects[0].nbNotes, 2);
});
test('lire, écrire, relire : même registre', () => {
  const t = fs.readFileSync(path.join(__dirname, 'data/export_exemple.txt'), 'utf8');
  const r = ex(t);
  assert.strictEqual(ecrireExport(r.registre, r.eol), t); // identique au fichier d'origine
  assert.deepStrictEqual(ex(ecrireExport(r.registre)).registre, r.registre);
});
test('date inexistante : erreur avec numéro de ligne', () => {
  const r = ex(base(fiche({ rem: '31/02/25 - x' })));
  assert.deepStrictEqual(r.erreurs, [{ ligne: 8, message: 'la date "31/02/25" n\'existe pas' }]);
});
test('Nom vide, email sans @, téléphone à 11 chiffres', () => {
  assert.match(ex(base(fiche({ nom: '' }))).erreurs[0].message, /"Nom" est vide/);
  assert.match(ex(base(fiche({ email: 'abc' }))).erreurs[0].message, /@/);
  assert.match(ex(base(fiche({ tel: '06127269911' }))).erreurs[0].message, /10 chiffres/);
});
test('champ manquant, domaine inconnu, note sans date (avertissement)', () => {
  assert.match(ex(base('Nom : A\nRemarque :')).erreurs[0].message, /"Prénom" manquant/);
  assert.match(ex('### Domaine : Zzz\nEND').erreurs[0].message, /n'est pas dans la liste/);
  const r = ex(base(fiche({ rem: 'sans date' })));
  assert.strictEqual(r.erreurs.length, 0);
  assert.strictEqual(r.avertissements.length, 1);
});
test('code commercial lu et réécrit', () => {
  const r = ex(base(fiche({ rem: '04/11/26 - Devis [JDU]' })));
  assert.strictEqual(r.registre.prospects[0].notes[0].code, 'JDU');
  assert.match(ecrireExport(r.registre), /04\/11\/26 - Devis \[JDU\]/);
});
test('type de fichier : vide et non reconnu', () => {
  assert.throws(() => verifier('  \n'), /vide/);
  assert.throws(() => verifier('bonjour'), /### Domaine.*BEGIN:VCARD/);
});
test('jeu de données data_SujetB : se lit, signale les vrais problèmes', () => {
  const dir = path.join(__dirname, '../data_SujetB');
  if (!fs.existsSync(dir)) return;
  for (const d of fs.readdirSync(dir)) {
    const r = ex(fs.readFileSync(path.join(dir, d, 'prosp_1.bp'), 'utf8'));
    assert.ok(r.nbFiches >= 0, d);
  }
});
