// Analyseur / écrivain de l'export BaseProspect (section 5.10.1). Sans accès console (ENF02).
const { Prospect } = require('../core/prospect');
const { Registre } = require('../core/registre');
const { parseDate, formatDate } = require('../core/dates');
const DOMAINES = require('../core/domaines');

// Ordre des champs d'une fiche ; Téléphone2 est le seul facultatif.
const CHAMPS = ['Nom', 'Prénom', 'Entreprise', 'Fonction', 'Email', 'Téléphone1', 'Téléphone2', 'Remarque'];
const CLE = { Nom: 'nom', Prénom: 'prenom', Entreprise: 'entreprise', Fonction: 'fonction', Email: 'email', Téléphone1: 'tel1', Téléphone2: 'tel2' };
const cle = (s) => s.toLowerCase(); // ABNF : libellés insensibles à la casse
const LIGNE_CHAMP = /^([^:]+?) :(?: (.*))?$/; // "Libellé :" puis " valeur" facultative
const TEXTE = /^[\t\x20-\x7e\xc0-\xff]+$/;
const ADRESSE = /^[A-Za-z0-9._-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/;
const TEXTE_NOTE = /^[\x20-\x3a\x3c-\x7e\xc0-\xff]+$/;
const NOTE = /^(\d{2}\/\d{2}\/\d{2}) ([-:]) (.+)$/;
const CODE = /^(.+) \[([A-Za-z]{2,4})\]$/;

// Grammaire "note" (règle par règle) -> { date, texte, code, sep } ou null si vide
function lireNote(brut, err, avert) {
  if (!TEXTE_NOTE.test(brut)) {
    err(brut ? 'caractère interdit dans la note' : 'note vide entre les séparateurs');
    return null;
  }
  let reste = brut.trimEnd();
  if (!reste) reste = brut;
  let date = null, sep = '-';
  const m = NOTE.exec(reste);
  if (m) {
    sep = m[2];
    reste = m[3];
    date = parseDate(m[1]);
    if (!date) err(`la date "${m[1]}" n'existe pas`);
  } else {
    avert(`note sans date : "${reste}"`);
  }
  let code = null;
  const c = CODE.exec(reste);
  if (c) { reste = c[1]; code = c[2]; }
  return { date, texte: reste, code, sep };
}

/** @returns {{registre: Registre, erreurs: {ligne:number,message:string}[], avertissements: {ligne:number,message:string}[], nbFiches: number, eol: string}} */
function lireExport(texte) {
  const erreurs = [], avertissements = [];
  const eol = texte.includes('\r\n') ? '\r\n' : '\n';
  const lignes = texte.replace(/^\uFEFF/, '').split(/\r?\n/);
  if (lignes.at(-1) === '') lignes.pop(); // seul le retour à la ligne final est facultatif
  const registre = new Registre();
  let nbFiches = 0, domaine = null, ligneDomaine = null, debutBloc = 0, fiche = null, fin = false;

  const erreurLigne = (ligne) => (message) => erreurs.push({ ligne, message });
  const avertLigne = (ligne) => (message) => avertissements.push({ ligne, message });

  function fermerFiche() {
    if (!fiche) return;
    const { debut, champs } = fiche;
    fiche = null;
    nbFiches++;
    // l'ordre doit être celui de CHAMPS, Téléphone2 pouvant manquer
    let i = 0;
    const valeurs = {};
    const manquants = (jusqua, ligne) => {
      for (; i < jusqua; i++) if (CHAMPS[i] !== 'Téléphone2') erreurLigne(ligne)(`champ "${CHAMPS[i]}" manquant`);
    };
    for (const { ligne, nom, valeur } of champs) {
      const k = CHAMPS.indexOf(nom);
      if (k < i) { erreurLigne(ligne)(`champ "${nom}" en double ou mal placé`); continue; }
      manquants(k, ligne);
      valeurs[nom] = { ligne, valeur: valeur || '' };
      i = k + 1;
    }
    manquants(CHAMPS.length, debut);
    const nom = valeurs.Nom?.valeur.trimEnd();
    if (!nom) erreurLigne(debut)('le champ "Nom" est vide');
    for (const champ of ['Nom', 'Prénom', 'Entreprise', 'Fonction']) {
      const v = valeurs[champ];
      if (v?.valeur && !TEXTE.test(v.valeur)) erreurLigne(v.ligne)(`caractère interdit dans "${champ}"`);
    }
    const email = valeurs.Email;
    if (email?.valeur && !ADRESSE.test(email.valeur)) {
      const probleme = email.valeur.includes('@') ? 'ne respecte pas le format du sujet' : 'ne contient pas de @';
      erreurLigne(email.ligne)(`l'email "${email.valeur}" ${probleme}`);
    }
    for (const t of ['Téléphone1', 'Téléphone2']) {
      const v = valeurs[t];
      if (v && v.valeur && !/^\d{10}$/.test(v.valeur)) erreurLigne(v.ligne)(`le téléphone "${v.valeur}" n'a pas 10 chiffres`);
    }
    const notes = [];
    if (valeurs.Remarque?.valeur) {
      const { ligne, valeur } = valeurs.Remarque;
      for (const [index, brut] of valeur.split(';').entries()) {
        const note = lireNote(index ? brut.replace(/^ /, '') : brut, erreurLigne(ligne), avertLigne(ligne));
        if (note) notes.push(note);
      }
    }
    if (!nom) return;
    const p = new Prospect({ nom, domaine, source: 'export' });
    for (const [lib, k] of Object.entries(CLE)) if (lib !== 'Nom' && valeurs[lib]) p[k] = valeurs[lib].valeur.trimEnd();
    p.notes = notes;
    registre.ajouter(p);
  }

  function fermerBloc() {
    fermerFiche();
    // Le jeu de référence contient des blocs sans fiche, ainsi que l'export vide.
    if (ligneDomaine !== null && nbFiches === debutBloc) {
      avertLigne(ligneDomaine)('bloc de domaine sans fiche (écart à la grammaire du sujet)');
    }
  }

  lignes.forEach((txt, idx) => {
    const n = idx + 1;
    const e = erreurLigne(n);
    if (fin) return e('contenu après la ligne "END"');
    if (/^### Domaine :/i.test(txt)) {
      fermerBloc();
      ligneDomaine = n;
      debutBloc = nbFiches;
      const entete = /^### Domaine : (.+)$/i.exec(txt);
      if (!entete || !TEXTE.test(entete[1])) e('en-tête attendu : "### Domaine : " suivi du domaine');
      domaine = entete ? entete[1] : txt.slice('### Domaine :'.length);
      if (!domaine) e('le nom du domaine est vide');
      else if (!DOMAINES.includes(domaine)) e(`le domaine "${domaine}" n'est pas dans la liste`);
      return;
    }
    if (/^END$/i.test(txt)) {
      if (ligneDomaine === null) e('au moins un bloc de domaine est attendu avant "END"');
      fermerBloc();
      fin = true;
      return;
    }
    if (domaine === null) return e('la ligne "### Domaine : ..." est attendue en premier');
    const m = LIGNE_CHAMP.exec(txt);
    if (!m || !CHAMPS.some((c) => cle(c) === cle(m[1]))) return e(`ligne non reconnue : "${txt}"`);
    const nom = CHAMPS.find((c) => cle(c) === cle(m[1]));
    if (nom === 'Nom') { fermerFiche(); fiche = { debut: n, champs: [] }; }
    if (!fiche) return e(`le champ "${nom}" apparaît avant "Nom"`);
    if (m[2] === '' && nom !== 'Nom') avertLigne(n)(`espace après le champ vide "${nom}" (écart à la grammaire du sujet)`);
    fiche.champs.push({ ligne: n, nom, valeur: m[2] ?? '' });
  });
  if (!fin) {
    fermerBloc();
    erreurLigne(lignes.length + 1)('ligne "END" manquante');
  }
  return { registre, erreurs, avertissements, nbFiches, eol };
}

const ecrireNote = (n) => (n.date ? `${formatDate(n.date)} ${n.sep || '-'} ` : '') + n.texte + (n.code ? ` [${n.code}]` : '');

/** @param {Registre} registre @param {string} eol @returns {string} */
function ecrireExport(registre, eol = '\n') {
  const parDomaine = new Map(); // un bloc par domaine, dans l'ordre d'apparition
  for (const p of registre.prospects) {
    if (!parDomaine.has(p.domaine)) parDomaine.set(p.domaine, []);
    parDomaine.get(p.domaine).push(p);
  }
  const sortie = [];
  const champ = (lib, v) => sortie.push(v ? `${lib} : ${v}` : `${lib} :`);
  for (const [d, ps] of parDomaine) {
    sortie.push(`### Domaine : ${d}`);
    for (const p of ps) {
      champ('Nom', p.nom); champ('Prénom', p.prenom); champ('Entreprise', p.entreprise);
      champ('Fonction', p.fonction); champ('Email', p.email); champ('Téléphone1', p.tel1);
      if (p.tel2) champ('Téléphone2', p.tel2);
      champ('Remarque', p.notes.map(ecrireNote).join('; '));
    }
  }
  sortie.push('END');
  return sortie.join(eol) + eol;
}

module.exports = { lireExport, ecrireExport };
