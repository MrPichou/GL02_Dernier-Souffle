// EF03 - Traitement réutilisable sans accès au terminal.
const { Registre } = require('../core/registre');

const coordonnees = ['fonction', 'email', 'tel1', 'tel2', 'domaine'];

function memeFiche(p, q) {
  return coordonnees.every((champ) => p[champ] === q[champ]);
}

function trouverDoublons(registre) {
  const groupes = [];
  for (const prospect of registre.prospects) {
    const groupe = groupes.find(([premier]) => premier.equivalent(prospect));
    if (groupe) groupe.push(prospect);
    else groupes.push([prospect]);
  }
  return groupes.filter((groupe) => groupe.length > 1);
}

function proposer(groupe) {
  // PlusAJour départage les dates égales par l'ordre d'ajout.
  const registre = new Registre(groupe.filter((p) => p.source !== 'telephone'));
  for (const prospect of groupe) {
    if (prospect.source === 'telephone') registre.ajouter(prospect);
  }
  return registre.plusAJour(groupe[0]);
}

async function traiterDoublons(registre, choisir, groupes = trouverDoublons(registre)) {
  let traites = 0;
  for (const [index, groupe] of groupes.entries()) {
    const choix = await choisir(groupe, proposer(groupe), index + 1, groupes.length);
    if (!choix) continue;
    for (const prospect of groupe) {
      if (prospect !== choix) choix.notes.push(...prospect.notes);
    }
    registre.prospects = registre.prospects.filter((p) => !groupe.includes(p) || p === choix);
    traites++;
  }
  return { trouves: groupes.length, traites };
}

module.exports = { memeFiche, trouverDoublons, proposer, traiterDoublons };
