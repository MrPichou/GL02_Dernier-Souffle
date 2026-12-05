// EF02 - Intégrer un fichier vCard dans un export.
const { importer } = require('../../services/import');
const DOMAINES = require('../../core/domaines');
const { lireVcard } = require('../../formats/vcard');
const { choisirDoublon, afficherBilan } = require('./doublons');
const { lireTexte, chargerExport, lireArguments, verifierSortie, ecrireNouvelExport, avecQuestions } = require('../fichiers');

async function choisirDomaine(demander, contact) {
  console.log(`Domaine pour ${contact.prenom} ${contact.nom} (${contact.entreprise}) :`);
  DOMAINES.forEach((domaine, i) => console.log(`[${i + 1}] ${domaine}`));
  while (true) {
    const reponse = await demander('Numéro du domaine : ');
    const numero = Number(reponse);
    if (/^\d+$/.test(reponse) && numero >= 1 && numero <= DOMAINES.length) return DOMAINES[numero - 1];
    console.log('Réponse invalide.');
  }
}

module.exports = {
  nom: 'importer',
  resume: 'Intégrer un fichier vCard dans un export',
  aide: 'Usage : syncprospect importer <export.txt> <contacts.vcf> --commercial <code> [-o <sortie.txt>]',
  async run(args) {
    const { entrees: [entree, vcard], valeurs } = lireArguments(args, 2, ['--commercial', '-o']);
    const code = valeurs['--commercial'];
    if (!code) throw new Error('code commercial manquant (--commercial)');
    if (!/^[A-Z]{2,4}$/.test(code)) throw new Error('le code commercial doit contenir 2 à 4 lettres majuscules');

    const texte = lireTexte(entree);
    const registre = chargerExport(entree, texte);
    const { contacts, erreurs } = lireVcard(lireTexte(vcard));
    if (erreurs.length) throw new Error(`${vcard}, ligne ${erreurs[0].ligne} : ${erreurs[0].message}`);

    const maintenant = new Date();
    const [annee, mois, jour] = [maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate()];
    const date = `${annee}-${String(mois + 1).padStart(2, '0')}-${String(jour).padStart(2, '0')}`;
    const sortie = valeurs['-o'] || `export_${date}.txt`;
    const aujourdhui = new Date(Date.UTC(annee, mois, jour));
    verifierSortie(sortie);

    const bilan = await avecQuestions((demander) => importer(registre, contacts, code, {
      choisirDomaine: choisirDomaine.bind(null, demander),
      choisirDoublon: choisirDoublon.bind(null, demander),
      avertir: (ligne, message) => console.warn(`Avertissement : ${vcard}, ligne ${ligne} : ${message}`),
      aujourdhui,
    }));
    ecrireNouvelExport(sortie, registre, texte);
    console.log(`Contacts lus : ${bilan.lus}`);
    console.log(`Contacts ignorés : ${bilan.ignores}`);
    console.log(`Fiches ajoutées : ${bilan.ajoutes}`);
    console.log(`Fiches mises à jour : ${bilan.misAJour}`);
    if (bilan.doublons.trouves) afficherBilan(bilan.doublons);
    console.log(`Export créé : ${sortie}`);
  },
};
