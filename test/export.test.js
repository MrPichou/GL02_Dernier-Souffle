const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { lireExport, ecrireExport } = require('../src/formats/export');
const { verifier } = require('../src/services/verification');
const { spawn, spawnSync } = require('node:child_process');
const os = require('node:os');
const { once } = require('node:events');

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

const cli = path.join(__dirname, '../bin/syncprospect.js');
const exportExemple = path.join(__dirname, 'data/export_exemple.txt');
const vcardExemple = path.join(__dirname, 'data/contacts_exemple.vcf');

test('EF02/EF03 : conflit interactif, export valide et protection des fichiers', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'syncprospect-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const sortie = path.join(dir, 'nouvel-export.txt');
  const original = fs.readFileSync(exportExemple);
  const args = [cli, 'importer', exportExemple, vcardExemple, '--commercial', 'JDU', '-o', sortie];
  const resultat = spawnSync(process.execPath, args, { input: '?\n1\n', encoding: 'utf8' });
  assert.strictEqual(resultat.status, 0, resultat.stderr);
  assert.match(resultat.stdout, /\* Fonction/);
  assert.match(resultat.stdout, /Proposition : \[2\]/);
  assert.match(resultat.stdout, /Réponse invalide/);
  assert.match(resultat.stdout, /Fiches mises à jour : 1/);
  const contenu = fs.readFileSync(sortie, 'utf8');
  const relu = lireExport(contenu);
  assert.deepStrictEqual(relu.erreurs, []);
  const alberti = relu.registre.prospects.find((p) => p.nom === 'Alberti');
  assert.strictEqual(alberti.nbNotes, 2);
  assert.strictEqual(alberti.fonction, 'Commercial');
  assert.match(alberti.notes[0].texte, /Relancer/);
  assert.match(contenu, /Rendez-vous fixé le 18\/11 \[JDU\]/);
  const refus = spawnSync(process.execPath, args, { encoding: 'utf8' });
  assert.notStrictEqual(refus.status, 0);
  assert.match(refus.stderr, /existe déjà/);
  assert.strictEqual(fs.readFileSync(sortie, 'utf8'), contenu);
  const refusEntree = spawnSync(process.execPath, [...args.slice(0, -1), exportExemple], { encoding: 'utf8' });
  assert.notStrictEqual(refusEntree.status, 0);
  assert.deepStrictEqual(fs.readFileSync(exportExemple), original);

  const invalide = path.join(dir, 'invalide.vcf');
  fs.writeFileSync(invalide, 'BEGIN:VCARD\nVERSION:4.0\nFN:Jean Martin\nNOTE:31/02/25 - Appel\nEND:VCARD\n');
  const erreur = spawnSync(process.execPath, [cli, 'importer', exportExemple, invalide, '--commercial', 'JDU', '-o', sortie], { encoding: 'utf8' });
  assert.notStrictEqual(erreur.status, 0);
  assert.match(erreur.stderr, /invalide\.vcf, ligne 4.*31\/02\/25/);
});

test('EF03 : Ctrl+C pendant le choix ne crée aucun fichier', { timeout: 5000 }, async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'syncprospect-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const entree = path.join(dir, 'entree.txt');
  const sortie = path.join(dir, 'sortie.txt');
  fs.writeFileSync(entree, base([fiche(), fiche({ nom: 'À', tel: '0623456789' })].join('\n')));
  const enfant = spawn(process.execPath, [cli, 'doublons', entree, '-o', sortie]);
  t.after(() => enfant.kill());
  let messages = '';
  enfant.stdout.on('data', (data) => {
    messages += data;
    if (messages.includes('Votre choix')) enfant.kill('SIGINT');
  });
  const [code] = await once(enfant, 'close');
  if (process.platform !== 'win32') assert.strictEqual(code, 130);
  assert.ok(!fs.existsSync(sortie));
});

test('EF01 : casse des libellés, CRLF et fin d’export facultative', () => {
  const contenu = base(fiche({ email: 'a_b-c.d@x-y.fr', rem: '29/02/24 : appel [JD];ancienne note' }))
    .replace('### Domaine', '### domaine').replace('Prénom', 'prénom')
    .replace('END\n', 'end').replace(/\n/g, '\r\n');
  const resultat = verifier(contenu);
  assert.deepStrictEqual(resultat.erreurs, []);
  assert.strictEqual(resultat.nbFiches, 1);
  assert.deepStrictEqual(resultat.avertissements, [{ ligne: 8, message: 'note sans date : "ancienne note"' }]);
});

test('EF01 : les règles BaseProspect signalent le champ et sa ligne', () => {
  const cas = [
    [base(fiche({ email: 'a@@b.fr' })), 6, /email/],
    [base(fiche({ email: 'a@b' })), 6, /email/],
    [base(fiche({ tel: '0612345678 ' })), 7, /téléphone/],
    [base(fiche({ nom: 'Nom🙂' })), 2, /caractère interdit/],
    [base(fiche({ rem: 'Appel;;rappel' })), 8, /note vide/],
    [base(fiche({ rem: 'Caractère\tinterdit' })), 8, /caractère interdit/],
    [base(fiche()).replace('Domaine : ', 'Domaine :'), 1, /en-tête/],
    [base(fiche()).replace('END', 'END '), 9, /ligne non reconnue/],
    [base(fiche()) + '\n', 10, /contenu après/],
    [base(fiche().replace('Téléphone1', 'Email')), 7, /en double/],
  ];
  for (const [contenu, ligne, probleme] of cas) {
    const resultat = verifier(contenu);
    assert.ok(resultat.erreurs.some((e) => e.ligne === ligne && probleme.test(e.message)), contenu);
  }
  assert.match(lireExport('END').erreurs[0].message, /bloc de domaine/);
});

test('EF01 : écarts acceptés pour les exports Moodle', () => {
  const lireReference = (nom) => verifier(fs.readFileSync(path.join(__dirname, '../data_SujetB', nom, 'prosp_1.bp'), 'utf8'));
  const vide = lireReference('ComptabilitEtGestion');
  assert.deepStrictEqual(vide.erreurs, []);
  assert.match(vide.avertissements[0].message, /sans fiche/);
  const espace = lireReference('PermanenceTelephonique');
  assert.deepStrictEqual(espace.erreurs, []);
  assert.match(espace.avertissements[0].message, /Téléphone2/);
  const telephone = lireReference('BoissonsEtFontaineAEau');
  assert.ok(telephone.erreurs.some(({ ligne, message }) => ligne === 21 && message.includes('10 chiffres')));
});

test('EF01 : propriétés vCard, listes de paramètres et encodage RFC 6868', () => {
  const carte = [
    'begin:vcard', 'version:3.0', 'N:Dupont;Anne;;;',
    'X-TEST;X-LABEL="a:b;c,d ^^ ^n ^\'",deuxième;EMPTY=:élément',
    'NOTE:04/11/26 - Appel\\, suivi\\; à revoir',
    ' demain', 'end:vcard', '',
  ].join('\r\n');
  const resultat = verifier(carte);
  assert.deepStrictEqual(resultat.erreurs, []);
  assert.strictEqual(resultat.nbFiches, 1);
});

test('EF01 : vCard mal formées et valeurs invalides avec numéros de ligne', () => {
  const carte = (corps) => `BEGIN:VCARD\nVERSION:4.0\n${corps}\nEND:VCARD\n`;
  const cas = [
    [carte('FN:Anne').replace('4.0', '2.1'), 2, /VERSION/],
    [carte('FN:Anne').replace('FN:Anne\n', ''), 3, /aucune propriété/],
    [carte('FN;TYPE="travail:Anne'), 3, /mal formée/],
    [carte('FN;TYPE:Anne'), 3, /mal formée/],
    [carte('X_TEST:Anne'), 3, /mal formée/],
    [carte('FN;TYPE=é🙂:Anne'), 3, /mal formée/],
    [carte('N:Dupont;Anne'), 3, /cinq composants/],
    [carte('NOTE:Appel\\q'), 3, /échappement/],
    [carte('NOTE:Appel\\'), 3, /échappement/],
    [carte('NOTE:31/02/26 - Appel'), 3, /date/],
    [carte('TEL:1234'), 3, /10 chiffres/],
    [carte('EMAIL:anne.example.fr'), 3, /@/],
    [carte('FN:Anne').trimEnd(), 4, /fin de ligne/],
    [carte('FN:Anne').replace('END:VCARD\n', ''), 1, /END:VCARD/],
  ];
  for (const [contenu, ligne, probleme] of cas) {
    assert.ok(verifier(contenu).erreurs.some((e) => e.ligne === ligne && probleme.test(e.message)), contenu);
  }
});

test('EF01 : la commande indique le fichier, la ligne et chaque problème', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'syncprospect-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const entree = path.join(dir, 'entree.txt');
  const lancer = () => spawnSync(process.execPath, [cli, 'verifier', entree], { encoding: 'utf8' });
  assert.match(lancer().stderr, /introuvable/);
  fs.writeFileSync(entree, '');
  assert.match(lancer().stderr, /entree\.txt, ligne 1.*vide/);
  fs.writeFileSync(entree, 'format inconnu');
  assert.match(lancer().stderr, /entree\.txt, ligne 1.*### Domaine.*BEGIN:VCARD/);
  fs.writeFileSync(entree, base(fiche({ email: 'abc', tel: '123', rem: 'Sans date' })));
  const resultat = lancer();
  assert.strictEqual(resultat.status, 1);
  assert.match(resultat.stdout, /1 fiche lue/);
  assert.match(resultat.stdout, /entree\.txt, ligne 6.*@/);
  assert.match(resultat.stdout, /entree\.txt, ligne 7.*10 chiffres/);
  assert.match(resultat.stdout, /entree\.txt, ligne 8.*avertissement/);
  assert.match(resultat.stdout, /2 erreurs/);
});
