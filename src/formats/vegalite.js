// Page HTML qui affiche une spécification Vega-Lite, comme dans le tutoriel "Getting Started" de Vega-Lite :
// trois scripts (vega, vega-lite, vega-embed), un <div id="vis"> et un appel vegaEmbed('#vis', vlSpec).
// Sans accès console (ENF02) : réutilisable par EF06 (synthese) et par le portail web.
// Versions : celles du tutoriel. Pour respecter ENF06 (rien n'est envoyé sur Internet), les trois bibliothèques
// ne sont pas chargées depuis un CDN comme dans le tutoriel : elles sont installées avec npm et recopiées dans la page.
const fs = require('fs');
const path = require('path');
const VERSIONS = { vega: '6.4.0', vegaLite: '6.5.0', vegaEmbed: '7.3.0' };
const BIBLIOTHEQUES = ['vega/build/vega.min.js', 'vega-lite/build/vega-lite.min.js', 'vega-embed/build/vega-embed.min.js'];

// Les packages Vega interdisent require.resolve sur leurs fichiers : on cherche leur dossier dans node_modules.
const lireBibliotheque = (chemin) => {
  const dossiers = require.resolve.paths(chemin).map((d) => path.join(d, chemin));
  const trouve = dossiers.find((f) => fs.existsSync(f));
  if (!trouve) throw new Error(`bibliothèque introuvable : ${chemin} (lancer npm install)`);
  return fs.readFileSync(trouve, 'utf8');
};

const echapperHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** @param {string} titre  @param {object} spec spécification Vega-Lite @returns {string} document HTML */
function pageVegaLite(titre, spec) {
  // Le caractère < est remplacé dans le JSON pour qu'une note contenant "</script>" ne casse pas la page.
  const json = JSON.stringify(spec, null, 2).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  const bibliotheques = BIBLIOTHEQUES.map((chemin) => `  <script>/* ${chemin} */\n${lireBibliotheque(chemin)}\n  </script>`).join('\n');
  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <title>${echapperHtml(titre)}</title>
${bibliotheques}
  <style>
    body { font-family: sans-serif; margin: 2em; }
    .vega-actions a { margin-right: 5px; }
  </style>
</head>
<body>
  <div id="vis"></div>
  <script>
    const vlSpec = ${json};
    vegaEmbed('#vis', vlSpec);
  </script>
</body>
</html>
`;
}

module.exports = { pageVegaLite, VERSIONS };
