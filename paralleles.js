// EF08 - Signaler les démarches en parallèle (logique réutilisable par le portail web : aucun accès à process/console ici)
const { normaliser } = require('../core/texte');

const JOUR = 24 * 3600 * 1000;

/**
 * Repère les entreprises dont les notes des N derniers jours portent au moins deux codes
 * commerciaux différents. Seules les notes datées ET avec un code commercial comptent.
 * @param {Registre} registre
 * @param {number} [jours=90] durée de la période (entier positif)
 * @param {Date} [maintenant] "aujourd'hui" (paramètre pour pouvoir tester)
 * @returns {{entreprise: string, domaines: string[], commerciaux: {code: string, dernierContact: Date}[]}[]}
 *          commerciaux : du contact le plus récent au plus ancien
 */
function detecterParalleles(registre, jours = 90, maintenant = new Date()) {
  if (!Number.isInteger(jours) || jours <= 0) throw new Error('la durée doit être un nombre entier positif');
  const aujourdhui = Date.UTC(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate());
  const debut = aujourdhui - jours * JOUR;

  // 1. Regrouper les prospects par entreprise
  const parEntreprise = new Map();
  for (const p of registre.prospects) {
    if (!p.entreprise) continue;
    const cle = normaliser(p.entreprise).trim();
    if (!parEntreprise.has(cle)) parEntreprise.set(cle, { entreprise: p.entreprise, prospects: [] });
    parEntreprise.get(cle).prospects.push(p);
  }

  // 2. Pour chaque entreprise : dernier contact de chaque commercial sur la période
  const resultat = [];
  for (const { entreprise, prospects } of parEntreprise.values()) {
    const dernierParCode = new Map();
    for (const p of prospects) {
      for (const note of p.notes) {
        if (!note.code || !note.date || note.date.getTime() < debut) continue;
        const dejaVu = dernierParCode.get(note.code);
        if (!dejaVu || note.date > dejaVu) dernierParCode.set(note.code, note.date);
      }
    }
    // 3. Signaler s'il y a au moins deux commerciaux différents
    if (dernierParCode.size < 2) continue;
    const commerciaux = [...dernierParCode]
      .map(([code, dernierContact]) => ({ code, dernierContact }))
      .sort((a, b) => b.dernierContact - a.dernierContact || a.code.localeCompare(b.code));
    resultat.push({ entreprise, domaines: [...new Set(prospects.map((p) => p.domaine))], commerciaux });
  }
  return resultat.sort((a, b) => normaliser(a.entreprise).localeCompare(normaliser(b.entreprise), 'fr'));
}

module.exports = { detecterParalleles };
