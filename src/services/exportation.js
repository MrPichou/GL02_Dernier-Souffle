// EF04 - Créer un fichier vCard pour un téléphone (logique réutilisable par le portail web : aucun accès à process/console ici)
const { resoudreDomaines } = require('../core/resoudreDomaine');
const { ecrireVcard } = require('../formats/vcard');

/**
 * @param {Registre} registre  le registre lu dans l'export
 * @param {string[]} domaines  noms de domaines demandés (--domaine, répétable)
 * @returns {{ parDomaine: {domaine:string, nombre:number}[], nombre: number, vcard: string|null }}
 *   vcard vaut null quand aucun prospect n'est trouvé : l'appelant ne doit alors créer aucun fichier.
 * Lève une erreur si aucun domaine n'est demandé ou si l'un d'eux est inconnu (la liste des domaines existants est dans le message).
 */
function exporterDomaines(registre, domaines) {
  if (!domaines || !domaines.length) throw new Error('au moins un domaine est demandé (--domaine <nom>)');
  const demandes = resoudreDomaines(domaines);
  const parDomaine = demandes.map((domaine) => ({ domaine, prospects: registre.filtrer(domaine).prospects }));
  const prospects = parDomaine.flatMap((d) => d.prospects);
  return {
    parDomaine: parDomaine.map((d) => ({ domaine: d.domaine, nombre: d.prospects.length })),
    nombre: prospects.length,
    vcard: prospects.length ? ecrireVcard(prospects) : null,
  };
}

module.exports = { exporterDomaines };
