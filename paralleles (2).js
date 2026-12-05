// EF08 - Entreprises contactées par plusieurs commerciaux
// Ici : lire les arguments, appeler src/services/paralleles.js, afficher. Pas de logique métier.
const service = require('../../services/paralleles');
const { chargerExport, lireArguments } = require('../fichiers');
const { formatDate } = require('../../core/dates');

module.exports = {
  nom: 'paralleles',
  resume: `Entreprises contactées par plusieurs commerciaux`,
  aide: `Usage : syncprospect paralleles <export.txt> [--jours <N>]
Signale les entreprises contactées par au moins deux commerciaux différents sur les N derniers jours (90 par défaut).
Seules les notes qui portent un code commercial, ajouté à l'import (EF02), sont prises en compte.`,
  run(args) {
    const { entrees: [fichier], valeurs } = lireArguments(args, 1, ['--jours']);
    const brut = valeurs['--jours'];
    if (brut !== undefined && !/^[1-9]\d*$/.test(brut)) {
      throw new Error(`la durée "${brut}" n'est pas un nombre entier positif`);
    }
    const jours = brut === undefined ? 90 : Number(brut);

    const registre = chargerExport(fichier); // vérifie l'export (EF01) avant tout
    const entreprises = service.detecterParalleles(registre, jours);
    if (entreprises.length === 0) return console.log('Aucune démarche en parallèle');
    for (const e of entreprises) {
      const commerciaux = e.commerciaux.map((c) => `${c.code} (${formatDate(c.dernierContact)})`).join(', ');
      console.log(`${e.entreprise} | ${e.domaines.join(', ')} | ${commerciaux}`);
    }
  },
};
