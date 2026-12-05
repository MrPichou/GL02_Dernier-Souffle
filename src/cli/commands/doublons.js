// EF03 - Traiter les doublons d'un export.
const { traiterDoublons } = require('../../services/doublons');
const { formatDate } = require('../../core/dates');
const { lireTexte, chargerExport, lireArguments, verifierSortie, ecrireNouvelExport, avecQuestions } = require('../fichiers');

const champs = [
  ['Nom', 'nom'], ['Prénom', 'prenom'], ['Entreprise', 'entreprise'], ['Domaine', 'domaine'],
  ['Fonction', 'fonction'], ['Email', 'email'], ['Téléphone1', 'tel1'], ['Téléphone2', 'tel2'],
];

async function choisirDoublon(demander, groupe, proposition, numero, total) {
  console.log(`Doublon ${numero} sur ${total} - domaine "${proposition.domaine}"`);
  const contacts = groupe.map((p) => p.dernierContact());
  const lignes = [
    ['', ...groupe.map((p, i) => `[${i + 1}] ${p.source === 'telephone' ? `Téléphone de ${p.commercial}` : 'Export BaseProspect'}`)],
  ];
  for (const [libelle, champ] of champs) {
    const valeurs = groupe.map((p) => p[champ]);
    const different = valeurs.some((v) => v !== valeurs[0]);
    lignes.push([`${different ? '* ' : ''}${libelle}`, ...valeurs]);
  }
  const dates = contacts.map((d) => d ? formatDate(d) : 'indéfini');
  lignes.push([dates.some((d) => d !== dates[0]) ? '* Dernier contact' : 'Dernier contact', ...dates]);
  const largeurs = lignes[0].map((_, i) => Math.max(...lignes.map((ligne) => ligne[i].length)));
  for (const ligne of lignes) console.log(ligne.map((v, i) => v.padEnd(largeurs[i])).join('  ').trimEnd());

  const index = groupe.indexOf(proposition);
  let raison = 'contact le plus récent';
  if (dates.filter((date) => date === dates[index]).length > 1) {
    raison = proposition.source === 'telephone' ? 'fiche du téléphone à date égale' : 'dernière fiche à date égale';
  }
  console.log(`Proposition : [${index + 1}], ${raison}. Les notes de toutes les fiches sont gardées.`);
  const options = groupe.map((_, i) => String(i + 1));
  while (true) {
    const reponse = await demander(`Votre choix [${options.join('/')}/p] : `);
    if (reponse === 'p') return null;
    if (options.includes(reponse)) return groupe[Number(reponse) - 1];
    console.log('Réponse invalide.');
  }
}

function afficherBilan({ trouves, traites }) {
  console.log(`Doublons trouvés : ${trouves}`);
  console.log(`Doublons traités : ${traites}`);
}

module.exports = {
  nom: 'doublons',
  resume: 'Traiter les doublons d’un export',
  aide: 'Usage : syncprospect doublons <export.txt> [-o <sortie.txt>]',
  choisirDoublon,
  afficherBilan,
  async run(args) {
    const { entrees: [entree], valeurs } = lireArguments(args, 1, ['-o']);
    const sortie = valeurs['-o'] || 'export_doublons.txt';
    const texte = lireTexte(entree);
    const registre = chargerExport(entree, texte);
    verifierSortie(sortie);
    const bilan = await avecQuestions((demander) => traiterDoublons(registre, choisirDoublon.bind(null, demander)));
    ecrireNouvelExport(sortie, registre, texte);
    afficherBilan(bilan);
    console.log(`Export créé : ${sortie}`);
  },
};
