// EF02 - Intégration des contacts, sans accès au terminal.
const { Prospect } = require('../core/prospect');
const { normaliser } = require('../core/texte');
const DOMAINES = require('../core/domaines');
const { memeFiche, trouverDoublons, traiterDoublons } = require('./doublons');

async function importer(registre, contacts, code, { choisirDomaine, choisirDoublon, avertir, aujourdhui }) {
  const entreprises = new Map();
  for (const prospect of registre.prospects) {
    const entreprise = normaliser(prospect.entreprise);
    if (entreprise && !entreprises.has(entreprise)) entreprises.set(entreprise, prospect.domaine);
  }
  const bilan = { lus: contacts.length, ignores: 0, ajoutes: 0, misAJour: 0 };
  const misAJour = new Set();
  const conflits = new Set();
  for (const contact of contacts) {
    const categorie = contact.categories.find((c) => DOMAINES.includes(c));
    if (!contact.nom || (!contact.entreprise && !categorie)) {
      if (!contact.nom) avertir(contact.ligne, 'contact sans nom ignoré');
      bilan.ignores++;
      continue;
    }
    const domaine = categorie || entreprises.get(normaliser(contact.entreprise)) || await choisirDomaine(contact);
    const [tel1, tel2] = contact.tels;
    const prospect = new Prospect({ ...contact, tel1, tel2, domaine, source: 'telephone' });
    prospect.commercial = code;
    for (const note of contact.notes) {
      if (!note.date) avertir(note.ligne, 'note sans date, datée du jour');
      // Le point-virgule sépare les notes en BaseProspect.
      let texte = note.texte.replace(/;[ \t]*/g, ', ');
      // Une note déjà codée (par exemple exportée par EF04) garde son code ; sinon on ajoute celui du commercial.
      const codeFinal = / \[([A-Za-z]{2,4})\]$/.exec(texte);
      let codeNote = code;
      if (codeFinal) { codeNote = codeFinal[1]; texte = texte.slice(0, -codeFinal[0].length); }
      prospect.ajouterNote(note.date || aujourdhui, texte, codeNote);
      prospect.notes.at(-1).sep = note.sep;
    }
    const equivalents = registre.prospects.filter((p) => p.equivalent(prospect));
    const correspondance = equivalents.find((p) => memeFiche(p, prospect));
    if (correspondance) {
      for (const note of prospect.notes) {
        const connue = correspondance.notes.some((n) =>
          n.date?.getTime() === note.date.getTime() && n.texte === note.texte);
        if (!connue) {
          correspondance.notes.push(note);
          if (correspondance.source === 'export') misAJour.add(correspondance);
        }
      }
    } else {
      registre.ajouter(prospect);
      if (equivalents.length) conflits.add(prospect);
      else bilan.ajoutes++;
    }
  }

  const groupes = conflits.size ? trouverDoublons(registre).filter((groupe) =>
    groupe.some((prospect) => conflits.has(prospect))) : [];
  const doublons = await traiterDoublons(registre, async (groupe, ...args) => {
    const choix = await choisirDoublon(groupe, ...args);
    if (choix && groupe.some((p) => p.source === 'export')) {
      for (const prospect of groupe) misAJour.delete(prospect);
      misAJour.add(choix);
    }
    return choix;
  }, groupes);
  bilan.misAJour = misAJour.size;
  return { ...bilan, doublons };
}

module.exports = { importer };
