// Analyseur / écrivain vCard 3.0/4.0 (section 5.10.2, RFC 6350 + 6868).
// Recoller les lignes repliées, échapper \, \; \ \n, couper à 75 caractères en écriture.

/** @returns {{contacts: object[], erreurs: {ligne:number, message:string}[]}}
 *  contact = { nom, prenom, entreprise, fonction, email, tels[], categories[], notes[] } */
function lireVcard(texte) {
  throw new Error('À faire : analyseur vCard');
}

/** @param {Prospect[]} prospects @returns {string} vCard 4.0 */
function ecrireVcard(prospects) {
  throw new Error('À faire : écrivain vCard');
}

module.exports = { lireVcard, ecrireVcard };
