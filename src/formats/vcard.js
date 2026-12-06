// Analyseur / écrivain vCard 3.0/4.0 (section 5.10.2, RFC 6350 + 6868).
// Recoller les lignes repliées, échapper \, \; \ \n, couper à 75 caractères en écriture.

const { parseDate, formatDate } = require('../core/dates');

// val-param : les guillemets autorisent notamment virgules, deux-points et points-virgules.
const SANS_GUILLEMETS = '[\\t\\x20\\x21\\x23-\\x2b\\x2d-\\x39\\x3c-\\x7e\\xc0-\\xff]*';
const ENTRE_GUILLEMETS = '"[\\t\\x20\\x21\\x23-\\x7e\\xc0-\\xff]*"';
const VALEUR_PARAM = `(?:${ENTRE_GUILLEMETS}|${SANS_GUILLEMETS})`;
const PARAM = `[A-Za-z0-9-]+=${VALEUR_PARAM}(?:,${VALEUR_PARAM})*`;
const PROPRIETE = new RegExp(`^([A-Za-z0-9-]+)(?:;${PARAM})*:([\\t\\x20-\\x7e\\xc0-\\xff]*)$`);
const TEXTES = ['FN', 'N', 'ORG', 'TITLE', 'EMAIL', 'NOTE', 'CATEGORIES'];
const ECHAPPEMENT_INVALIDE = /^(?:[^\\]|\\[,;\\nN])*\\(?![,;\\nN])/;
const DATE_NOTE = /^(\d{2}\/\d{2}\/\d{2}) ([-:]) (.+)$/;

function composants(valeur, separateur) {
  const valeurs = [''];
  const morceaux = valeur.match(/\\.|[\s\S]/g) || [];
  for (const morceau of morceaux) {
    if (morceau === separateur) valeurs.push('');
    else if (/^\\[nN]$/.test(morceau)) valeurs[valeurs.length - 1] += '\n';
    else valeurs[valeurs.length - 1] += morceau.replace(/^\\([,;\\])$/, '$1');
  }
  return valeurs;
}

function lireTelephone(valeur) {
  return valeur.trim().replace(/^tel:/i, '').replace(/[ .()\t-]/g, '').replace(/^\+33/, '0');
}

/** @returns {{contacts: object[], erreurs: {ligne:number, message:string}[]}}
 *  contact = { nom, prenom, entreprise, fonction, email, tels[], categories[], notes[] } */
function lireVcard(texte) {
  const contacts = [], erreurs = [], lignes = [];
  const erreur = (ligne, message) => erreurs.push({ ligne, message });
  const physiques = texte.replace(/^\uFEFF/, '').split(/\r?\n/);
  const termine = physiques.at(-1) === '';
  if (termine) physiques.pop();
  for (const [index, valeur] of physiques.entries()) {
    if (/^[ \t]/.test(valeur) && lignes.at(-1)?.valeur) lignes[lignes.length - 1].valeur += valeur.slice(1);
    else lignes.push({ ligne: index + 1, valeur });
  }
  if (lignes.length && !termine) erreur(physiques.length, 'fin de ligne manquante (LF ou CRLF)');

  let fiche;
  for (const { ligne, valeur } of lignes) {
    if (/^BEGIN:VCARD$/i.test(valeur)) {
      if (fiche) erreur(ligne, 'ligne END:VCARD manquante');
      fiche = { ligne, proprietes: new Map(), version: false };
      continue;
    }
    if (!fiche) {
      erreur(ligne, 'ligne BEGIN:VCARD attendue');
      continue;
    }
    if (!fiche.version) {
      fiche.version = true;
      if (/^VERSION:[34]\.0$/i.test(valeur)) continue;
      erreur(ligne, 'ligne VERSION:3.0 ou VERSION:4.0 attendue');
    }
    if (/^END:VCARD$/i.test(valeur)) {
      if (!fiche.proprietes.size) erreur(ligne, 'la vCard ne contient aucune propriété');
      contacts.push(convertirContact(fiche, erreur));
      fiche = null;
      continue;
    }
    const match = PROPRIETE.exec(valeur);
    if (!match) {
      erreur(ligne, 'propriété vCard mal formée');
      continue;
    }
    const nom = match[1].toUpperCase();
    const valeurProp = match[2];
    // Les paramètres ne sont pas utilisés par l'import. Les séquences RFC 6868
    // restent sous leur forme encodée lors de la lecture des délimiteurs.
    if (TEXTES.includes(nom) && ECHAPPEMENT_INVALIDE.test(valeurProp)) {
      erreur(ligne, `séquence d'échappement invalide dans "${nom}"`);
    }
    if (nom === 'N' && composants(valeurProp, ';').length !== 5) {
      erreur(ligne, 'la propriété "N" doit contenir cinq composants');
    }
    if (!fiche.proprietes.has(nom)) fiche.proprietes.set(nom, []);
    fiche.proprietes.get(nom).push({ valeur: valeurProp, ligne });
  }
  if (fiche) erreur(fiche.ligne, 'ligne END:VCARD manquante');
  if (!contacts.length && !erreurs.length) erreur(1, 'fichier vCard vide');
  return { contacts, erreurs };
}

function convertirContact({ ligne, proprietes }, erreur) {
  const toutes = (nom) => proprietes.get(nom) || [];
  const premier = (nom) => toutes(nom)[0]?.valeur || '';
  const surUneLigne = (valeur) => valeur.replace(/\n/g, ' ').trim();
  const simple = (nom) => surUneLigne(composants(premier(nom))[0]);
  let [nom, prenom = ''] = composants(premier('N'), ';');
  if (!proprietes.has('N')) {
    const mots = simple('FN').split(/\s+/);
    nom = mots.pop();
    prenom = mots.join(' ');
  }
  const emails = toutes('EMAIL');
  for (const email of emails) {
    if (email.valeur.trim() && !email.valeur.includes('@')) erreur(email.ligne, 'l’email ne contient pas de @');
  }
  const tels = [];
  for (const tel of toutes('TEL')) {
    const numero = lireTelephone(tel.valeur);
    if (numero && !/^\d{10}$/.test(numero)) erreur(tel.ligne, 'le téléphone ne se réduit pas à 10 chiffres');
    tels.push(numero);
  }
  const notes = [];
  for (const note of toutes('NOTE')) {
    for (const texte of composants(note.valeur)[0].split('\n')) {
      if (!texte.trim()) continue;
      const match = DATE_NOTE.exec(texte.trim());
      const date = match ? parseDate(match[1]) : null;
      if (match && !date) erreur(note.ligne, `la date "${match[1]}" n'existe pas`);
      notes.push({ date, sep: match?.[2] || '-', texte: match ? match[3] : texte.trim(), ligne: note.ligne });
    }
  }
  return {
    ligne, nom: surUneLigne(nom), prenom: surUneLigne(prenom), entreprise: surUneLigne(composants(premier('ORG'), ';')[0]),
    fonction: simple('TITLE'), email: simple('EMAIL'), tels,
    categories: toutes('CATEGORIES').flatMap(({ valeur }) => composants(valeur, ',').map((v) => v.trim())),
    notes,
  };
}

// ---- Écriture (EF04) ----------------------------------------------------------
const FIN_DE_LIGNE = '\r\n'; // RFC 6350 §3.2 : les lignes écrites se terminent par CRLF
// Le tableau de la section 5.10.2 dit "une ligne de NOTE par note", mais l'exemple de Dan Smith
// met toutes les notes sur une seule ligne NOTE séparées par \n. On suit l'exemple.
// Mettre false pour obtenir une ligne NOTE par note (le lecteur accepte les deux).
const NOTES_SUR_UNE_LIGNE = true;

/** Échappe une valeur texte : \ , ; et retour à la ligne (RFC 6350 §3.4). */
function echapper(valeur) {
  return String(valeur ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Coupe une ligne à 75 octets (RFC 6350 §3.2). Les lignes de suite commencent par une espace.
 *  On compte en octets UTF-8 et on ne coupe jamais au milieu d'un caractère. */
function plier(ligne) {
  const lignes = [];
  let courante = '', octets = 0;
  for (const c of ligne) {
    const taille = Buffer.byteLength(c, 'utf8');
    if (octets + taille > 75) {
      lignes.push(courante);
      courante = ' ' + c;
      octets = 1 + taille;
    } else {
      courante += c;
      octets += taille;
    }
  }
  lignes.push(courante);
  return lignes.join(FIN_DE_LIGNE);
}

const texteNote = (n) => (n.date ? `${formatDate(n.date)} ${n.sep || '-'} ` : '') + n.texte + (n.code ? ` [${n.code}]` : '');

/** @param {Prospect[]} prospects @returns {string} vCard 4.0 (une carte par prospect) */
function ecrireVcard(prospects) {
  const lignes = [];
  for (const p of prospects) {
    lignes.push('BEGIN:VCARD', 'VERSION:4.0');
    lignes.push(`FN:${echapper([p.prenom, p.nom].filter(Boolean).join(' '))}`); // FN est obligatoire en vCard 4.0
    lignes.push(`N:${echapper(p.nom)};${echapper(p.prenom)};;;`);
    if (p.entreprise) lignes.push(`ORG:${echapper(p.entreprise)}`);
    if (p.fonction) lignes.push(`TITLE:${echapper(p.fonction)}`);
    if (p.email) lignes.push(`EMAIL:${echapper(p.email)}`);
    for (const tel of [p.tel1, p.tel2]) if (tel) lignes.push(`TEL;TYPE=cell:${tel}`);
    if (p.domaine) lignes.push(`CATEGORIES:${echapper(p.domaine)}`);
    const notes = p.notes.map(texteNote);
    if (notes.length) {
      if (NOTES_SUR_UNE_LIGNE) lignes.push(`NOTE:${notes.map(echapper).join('\\n')}`);
      else for (const note of notes) lignes.push(`NOTE:${echapper(note)}`);
    }
    lignes.push('END:VCARD');
  }
  return lignes.map(plier).join(FIN_DE_LIGNE) + FIN_DE_LIGNE;
}

module.exports = { lireVcard, ecrireVcard };
