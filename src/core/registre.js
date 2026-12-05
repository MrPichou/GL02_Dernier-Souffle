// Section 5.11.2. Tableau interne ; l'ordre d'ajout compte (égalité => le dernier ajouté).
class Registre {
  constructor(prospects = []) { this.prospects = [...prospects]; }
  ajouter(p) { this.prospects.push(p); return this; }
  retirer(p) { this.prospects = this.prospects.filter((q) => !q.equivalent(p)); return this; }
  filtrer(domaine) { return new Registre(this.prospects.filter((q) => q.domaine === domaine)); }
  taille() { return this.prospects.length; }
  contient(p) { return this.prospects.some((q) => q.equivalent(p)); }
  compter(domaine) { return this.prospects.filter((q) => q.domaine === domaine).length; }
  plusAJour(p) {
    const eq = this.prospects.filter((q) => q.equivalent(p));
    if (!eq.length) throw new Error('PlusAJour : aucun prospect équivalent'); // précondition
    return eq.reduce((best, q) => (best.plusRecent(q) ? best : q));
  }
}
module.exports = { Registre };
