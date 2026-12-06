// Tests de EF08 (démarches en parallèle) : service + commande
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const { Prospect } = require('../src/core/prospect');
const { Registre } = require('../src/core/registre');
const { parseDate } = require('../src/core/dates');
const { detecterParalleles } = require('../src/services/paralleles');

const BIN = path.join(__dirname, '../bin/syncprospect.js');
const EXPORT = path.join(__dirname, 'data/export_exemple.txt');

const AUJOURDHUI = new Date(2026, 10, 30); // 30/11/2026 (mois 10 = novembre)
const prospect = (nom, entreprise, notes, domaine = 'Boissons et fontaine à eau') => {
  const p = new Prospect({ nom, entreprise, domaine });
  for (const [date, code] of notes) p.ajouterNote(parseDate(date), 'x', code);
  return p;
};

test('deux commerciaux sur la même entreprise : signalée, plus récent d\'abord', () => {
  const r = new Registre([
    prospect('Smith', 'Sodexim', [['21/10/26', 'MLE']]),
    prospect('Snok', 'Sodexim', [['04/11/26', 'JDU']]),
  ]);
  const res = detecterParalleles(r, 90, AUJOURDHUI);
  assert.strictEqual(res.length, 1);
  assert.strictEqual(res[0].entreprise, 'Sodexim');
  assert.deepStrictEqual(res[0].commerciaux, [
    { code: 'JDU', dernierContact: parseDate('04/11/26') },
    { code: 'MLE', dernierContact: parseDate('21/10/26') },
  ]);
});
test('un seul commercial, même plusieurs fois : pas de signalement', () => {
  const r = new Registre([prospect('Smith', 'Sodexim', [['21/10/26', 'JDU'], ['04/11/26', 'JDU']])]);
  assert.deepStrictEqual(detecterParalleles(r, 90, AUJOURDHUI), []);
});
test('les notes sans code commercial ne comptent pas', () => {
  const r = new Registre([prospect('Smith', 'Sodexim', [['21/10/26', null], ['04/11/26', 'JDU']])]);
  assert.deepStrictEqual(detecterParalleles(r, 90, AUJOURDHUI), []);
});
test('les notes en dehors de la période ne comptent pas', () => {
  const r = new Registre([prospect('Smith', 'Sodexim', [['01/01/26', 'MLE'], ['04/11/26', 'JDU']])]);
  assert.deepStrictEqual(detecterParalleles(r, 90, AUJOURDHUI), []);
  assert.strictEqual(detecterParalleles(r, 365, AUJOURDHUI).length, 1); // période plus longue
});
test('limite de la période : exactement N jours en arrière est inclus', () => {
  const r = new Registre([prospect('A', 'X', [['01/09/26', 'MLE'], ['04/11/26', 'JDU']])]);
  // du 01/09/26 au 30/11/26 = 90 jours
  assert.strictEqual(detecterParalleles(r, 90, AUJOURDHUI).length, 1);
  assert.strictEqual(detecterParalleles(r, 89, AUJOURDHUI).length, 0);
});
test('entreprise reconnue sans tenir compte de la casse ni des accents, entre prospects différents', () => {
  const r = new Registre([
    prospect('A', 'Électro-Plus', [['04/11/26', 'JDU']]),
    prospect('B', 'ELECTRO-PLUS', [['05/11/26', 'MLE']], 'Transport'),
  ]);
  const res = detecterParalleles(r, 90, AUJOURDHUI);
  assert.strictEqual(res.length, 1);
  assert.deepStrictEqual(res[0].domaines, ['Boissons et fontaine à eau', 'Transport']);
});
test('prospects sans entreprise ignorés ; résultats triés par entreprise', () => {
  const r = new Registre([
    prospect('A', '', [['04/11/26', 'JDU']]),
    prospect('B', '', [['05/11/26', 'MLE']]),
    prospect('C', 'Zeta', [['04/11/26', 'JDU'], ['05/11/26', 'MLE']]),
    prospect('D', 'Alpha', [['04/11/26', 'JDU'], ['05/11/26', 'MLE']]),
  ]);
  assert.deepStrictEqual(detecterParalleles(r, 90, AUJOURDHUI).map((e) => e.entreprise), ['Alpha', 'Zeta']);
});
test('durée invalide : erreur', () => {
  for (const jours of [0, -5, 1.5, NaN, '90']) {
    assert.throws(() => detecterParalleles(new Registre(), jours, AUJOURDHUI), /entier positif/);
  }
});

// --- la commande, lancée comme un utilisateur ---
test('commande paralleles sur l\'export d\'exemple (aucun code) : message', () => {
  assert.strictEqual(execFileSync('node', [BIN, 'paralleles', EXPORT], { encoding: 'utf8' }).trim(), 'Aucune démarche en parallèle');
});
test('commande paralleles : --jours invalide => message en français et code 1', () => {
  for (const mauvais of ['abc', '0', '-3', '1.5']) {
    const r = spawnSync('node', [BIN, 'paralleles', EXPORT, '--jours', mauvais], { encoding: 'utf8' });
    assert.strictEqual(r.status, 1, `--jours ${mauvais}`);
    assert.match(r.stderr, /entier positif|option invalide/);
  }
});
