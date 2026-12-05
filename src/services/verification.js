// EF01 : reconnaît le type de fichier et le contrôle. Aucun accès console/fichier (ENF02).
const { lireExport } = require('../formats/export');
const { lireVcard } = require('../formats/vcard');

/** @returns {{type:'export'|'vcard', libelle:string, nbFiches:number, erreurs:{ligne,message}[], avertissements:{ligne,message}[]}} */
function verifier(texte) {
  const premiere = texte.replace(/^\uFEFF/, '').split(/\r?\n/)[0].trim();
  if (!texte.trim()) throw new Error('le fichier est vide');
  if (/^### Domaine/i.test(premiere)) {
    const r = lireExport(texte);
    return { type: 'export', libelle: 'Export BaseProspect', nbFiches: r.nbFiches, erreurs: r.erreurs, avertissements: r.avertissements };
  }
  if (/^BEGIN:VCARD/i.test(premiere)) {
    const r = lireVcard(texte);
    return { type: 'vcard', libelle: 'Fichier vCard', nbFiches: r.contacts.length, erreurs: r.erreurs, avertissements: r.avertissements || [] };
  }
  throw new Error('type de fichier non reconnu : la première ligne doit commencer par "### Domaine" (export BaseProspect) ou "BEGIN:VCARD" (vCard)');
}

module.exports = { verifier };
