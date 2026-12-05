const test = require('node:test');
const assert = require('node:assert');
const { Prospect } = require('../src/core/prospect');
const { Registre } = require('../src/core/registre');
const { parseDate } = require('../src/core/dates');

const mk = (extra = {}) => new Prospect({ nom: 'Alberti', prenom: 'Alexandre', entreprise: 'ClearWater', domaine: 'D', ...extra });

test('date inexistante refusée', () => assert.strictEqual(parseDate('31/02/25'), null));
test('Equivalent ignore casse et accents', () => assert.ok(mk().equivalent(mk({ nom: 'ALBERTÍ' }))));
test('DernierContact', () => {
  const p = mk().ajouterNote(parseDate('12/10/25'), 'a').ajouterNote(parseDate('04/11/26'), 'b');
  assert.strictEqual(p.nbNotes, 2);
  assert.deepStrictEqual(p.dernierContact(), parseDate('04/11/26'));
});
test('PlusAJour : le plus récent gagne, égalité => le dernier ajouté', () => {
  const vieux = mk().ajouterNote(parseDate('12/10/25'), 'x');
  const recent = mk({ source: 'telephone' }).ajouterNote(parseDate('04/11/26'), 'y');
  assert.strictEqual(new Registre([vieux, recent]).plusAJour(vieux), recent);
  assert.strictEqual(new Registre([recent, vieux]).plusAJour(vieux), recent);
});
