// Section 5.11.1. note = { date: Date|null, texte: string, code: string|null }
const { normaliser } = require('./texte');
const { apres } = require('./dates');

class Prospect {
  constructor({ nom, prenom = '', entreprise = '', fonction = '', email = '', tel1 = '', tel2 = '', domaine = '', source = 'export' }) {
    if (!nom) throw new Error('Le champ "Nom" est vide'); // précondition Creer
    Object.assign(this, { nom, prenom, entreprise, fonction, email, tel1, tel2, domaine, source });
    this.notes = []; // le parseur d'export peut y pousser des notes sans date (EF01 les signale)
  }
  ajouterNote(date, texte, code = null) {
    if (!date) throw new Error('Une note doit avoir une date'); // précondition AjouterNote
    this.notes.push({ date, texte, code });
    return this;
  }
  get nbNotes() { return this.notes.length; }
  dernierContact() { return this.notes.reduce((max, n) => (apres(n.date, max) ? n.date : max), null); }
  equivalent(q) {
    return ['nom', 'prenom', 'entreprise'].every((k) => normaliser(this[k]) === normaliser(q[k]));
  }
  plusRecent(q) { return apres(this.dernierContact(), q.dernierContact()); }
}
module.exports = { Prospect };
