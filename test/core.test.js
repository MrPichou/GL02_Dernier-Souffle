const test = require('node:test');
const assert = require('node:assert');
const { Prospect } = require('../src/core/prospect');
const { Registre } = require('../src/core/registre');
const { parseDate } = require('../src/core/dates');
const { importer } = require('../src/services/import');
const { proposer, traiterDoublons } = require('../src/services/doublons');
const { lireVcard } = require('../src/formats/vcard');
const DOMAINES = require('../src/core/domaines');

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

test('EF02 : filtre les contacts, choisit les domaines et ajoute seulement les nouvelles notes', async () => {
  const ancien = mk({ domaine: DOMAINES[0] }).ajouterNote(parseDate('01/01/25'), 'Ancienne note');
  const registre = new Registre([ancien]);
  const vcard = (proprietes) => `BEGIN:VCARD\nVERSION:3.0\n${proprietes}\nEND:VCARD\n`;
  const { contacts, erreurs } = lireVcard([
    vcard('FN:Jean Personnel'),
    vcard('FN:Alexandre ALBERTÍ\nORG:Clearwater\nNOTE:04/11/26 - Appel'),
    vcard('N:Autre;Jean;;;\nORG:ClearWater'),
    vcard('N:Vide;;;;\nORG:Nouvelle entreprise\nNOTE:Relance'),
    vcard('N:Prospect;;;;\nORG:ClearWater\nCATEGORIES:Perso,Transport\nTEL:tel:+33 6 12 34 56 78'),
    vcard('N:;;;;\nORG:ClearWater'),
  ].join(''));
  assert.deepStrictEqual(erreurs, []);
  const avertissements = [];
  let demandes = 0;
  const options = {
    aujourdhui: parseDate('05/12/26'),
    choisirDomaine: () => { demandes++; return DOMAINES[1]; },
    choisirDoublon: () => assert.fail('aucun conflit attendu'),
    avertir: (_, message) => avertissements.push(message),
  };
  const bilan = await importer(registre, contacts, 'JDU', options);
  assert.deepStrictEqual(bilan, {
    lus: 6, ignores: 2, ajoutes: 3, misAJour: 1, doublons: { trouves: 0, traites: 0 },
  });
  assert.strictEqual(demandes, 1);
  assert.strictEqual(avertissements.length, 2);
  assert.deepStrictEqual(ancien.notes.map((n) => [n.texte, n.code]), [['Ancienne note', null], ['Appel', 'JDU']]);
  assert.deepStrictEqual(registre.prospects.map((p) => p.domaine), [DOMAINES[0], DOMAINES[0], DOMAINES[1], 'Transport']);
  assert.strictEqual(registre.prospects[3].tel1, '0612345678');
  assert.deepStrictEqual(registre.prospects[2].dernierContact(), options.aujourdhui);
  assert.strictEqual((await importer(registre, [contacts[1]], 'JDU', options)).misAJour, 0);
});

test('EF03 : égalité en faveur du téléphone, choix libre et conservation des notes', async () => {
  const date = parseDate('02/03/26');
  const telephone = mk({ source: 'telephone', tel1: '0612345678' }).ajouterNote(date, 'Téléphone');
  const export1 = mk({ nom: 'ALBERTÍ' }).ajouterNote(date, 'Export');
  const export2 = mk();
  export2.notes.push({ date: null, texte: 'Note ancienne' });
  assert.strictEqual(proposer([telephone, export1, export2]), telephone);
  const registre = new Registre([telephone, export1, export2]);
  assert.deepStrictEqual(await traiterDoublons(registre, () => null), { trouves: 1, traites: 0 });
  assert.strictEqual(registre.taille(), 3);
  assert.deepStrictEqual(await traiterDoublons(registre, (groupe, propose) => {
    assert.strictEqual(propose, telephone);
    return groupe[1];
  }), { trouves: 1, traites: 1 });
  assert.deepStrictEqual(registre.prospects, [export1]);
  assert.deepStrictEqual(export1.notes.map((n) => n.texte), ['Export', 'Téléphone', 'Note ancienne']);
});

test('EF02 : lecture vCard 4.0 repliée, séparateurs échappés et notes multiples', () => {
  const fichier = [
    'BEGIN:VCARD', 'VERSION:4.0', 'N:Martin;Léa;;;', 'ORG:Martin\\; Associés;Service',
    'EMAIL;TYPE="travail:principal":lea@example.fr', 'EMAIL:autre@example.fr',
    'TEL:tel:+33-6-12-34-56-78', 'TEL:0123456789', 'TEL:0987654321',
    'CATEGORIES:Catégorie\\, interne,Portiques de sécurité',
    'NOTE:04/11/26 - Appel\\, devis transmis\\n05/11/26 : Ren',
    ' dez-vous', 'END:VCARD', '',
  ].join('\r\n');
  const { contacts: [contact], erreurs } = lireVcard(fichier);
  assert.deepStrictEqual(erreurs, []);
  assert.strictEqual(contact.entreprise, 'Martin; Associés');
  assert.strictEqual(contact.email, 'lea@example.fr');
  assert.deepStrictEqual(contact.tels.slice(0, 2), ['0612345678', '0123456789']);
  assert.deepStrictEqual(contact.categories, ['Catégorie, interne', 'Portiques de sécurité']);
  assert.deepStrictEqual(contact.notes.map((n) => n.texte), ['Appel, devis transmis', 'Rendez-vous']);
});
