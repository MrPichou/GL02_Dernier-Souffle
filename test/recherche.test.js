// Tests de EF05 (recherche) : service + commande
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const { Prospect } = require('../src/core/prospect');
const { Registre } = require('../src/core/registre');
const { parseDate } = require('../src/core/dates');
const { chercher, formaterResultat } = require('../src/services/recherche');

const BIN = path.join(__dirname, '../bin/syncprospect.js');
const EXPORT = path.join(__dirname, 'data/export_exemple.txt');

const mk = (nom, prenom, entreprise, domaine = 'Boissons et fontaine à eau') =>
  new Prospect({ nom, prenom, entreprise, domaine });

const registre = new Registre([
  mk('Smith', 'Dan', 'Sodexim').ajouterNote(parseDate('12/04/23'), 'OK').ajouterNote(parseDate('04/11/26'), 'Devis', 'JDU'),
  mk('Alberti', 'Alexandre', 'ClearWater'),
  mk('Balin', 'Noémie', 'infoTel', 'Permanence Téléphonique'),
  mk('Snok', 'Jim', 'Sodexim'),
]);

test('une partie du mot suffit : "clear" trouve ClearWater', () => {
  assert.deepStrictEqual(chercher(registre, 'clear').map((r) => r.nom), ['Alberti']);
});
test('sans tenir compte des majuscules ni des accents', () => {
  assert.deepStrictEqual(chercher(registre, 'NOEMIE').map((r) => r.nom), ['Balin']);
  assert.deepStrictEqual(chercher(registre, 'alexANDRE').map((r) => r.nom), ['Alberti']);
});
test('cherche dans le nom, le prénom et l\'entreprise', () => {
  assert.strictEqual(chercher(registre, 'smith').length, 1); // nom
  assert.strictEqual(chercher(registre, 'jim').length, 1); // prénom
  assert.strictEqual(chercher(registre, 'sodexim').length, 2); // entreprise
});
test('résultats triés par nom', () => {
  assert.deepStrictEqual(chercher(registre, 'sodexim').map((r) => r.nom), ['Smith', 'Snok']);
  assert.deepStrictEqual(chercher(registre, 'a').map((r) => r.nom), ['Alberti', 'Balin', 'Smith']);
});
test('--domaine restreint la recherche', () => {
  assert.deepStrictEqual(chercher(registre, 'i', 'permanence telephonique').map((r) => r.nom), ['Balin']);
});
test('domaine inconnu ou texte vide : erreur', () => {
  assert.throws(() => chercher(registre, 'a', 'Pâtisserie'), /domaine inconnu/);
  assert.throws(() => chercher(registre, '  '), /vide/);
});
test('aucun résultat : liste vide', () => assert.deepStrictEqual(chercher(registre, 'zzz'), []));
test('le résultat donne le dernier contact et les codes des commerciaux', () => {
  const [smith] = chercher(registre, 'smith');
  assert.deepStrictEqual(smith.dernierContact, parseDate('04/11/26'));
  assert.deepStrictEqual(smith.codes, ['JDU']);
  assert.strictEqual(formaterResultat(smith), 'Smith Dan | Sodexim | Boissons et fontaine à eau | 04/11/26 | JDU');
});
test('prospect sans note : "aucun contact daté"', () => {
  assert.match(formaterResultat(chercher(registre, 'balin')[0]), /aucun contact daté \| aucun code commercial$/);
});

// --- la commande, lancée comme un utilisateur ---
const lancer = (...args) => spawnSync('node', [BIN, 'chercher', ...args], { encoding: 'utf8' });

test('commande chercher sur l\'export d\'exemple', () => {
  const sortie = execFileSync('node', [BIN, 'chercher', EXPORT, 'clear'], { encoding: 'utf8' });
  assert.match(sortie, /^Alberti Alexandre \| ClearWater \| Boissons et fontaine à eau \| 12\/10\/25/);
});
test('commande chercher avec --domaine', () => {
  assert.match(lancer(EXPORT, 'smith', '--domaine', 'boissons et fontaine a eau').stdout, /^Smith Dan/);
});
test('commande chercher : "Aucun prospect trouvé"', () => {
  assert.strictEqual(lancer(EXPORT, 'zzz').stdout.trim(), 'Aucun prospect trouvé');
});
test('commande chercher : fichier introuvable ou texte manquant => message en français et code 1', () => {
  const introuvable = lancer('inexistant.txt', 'a');
  assert.strictEqual(introuvable.status, 1);
  assert.match(introuvable.stderr, /fichier introuvable/);
  const sansTexte = lancer(EXPORT);
  assert.strictEqual(sansTexte.status, 1);
  assert.match(sansTexte.stderr, /manquant/);
});
