// Page HTML qui affiche une spécification Vega-Lite, comme dans le tutoriel "Getting Started" de Vega-Lite :
// trois scripts (vega, vega-lite, vega-embed), un <div id="vis"> et un appel vegaEmbed('#vis', vlSpec).
// Sans accès console (ENF02) : réutilisable par EF06 (synthese) et par le portail web.
// Versions : celles du tutoriel.
const VERSIONS = { vega: '6.4.0', vegaLite: '6.5.0', vegaEmbed: '7.3.0' };

const echapperHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** @param {string} titre  @param {object} spec spécification Vega-Lite @returns {string} document HTML */
function pageVegaLite(titre, spec) {
  // Le caractère < est remplacé dans le JSON pour qu'une note contenant "</script>" ne casse pas la page.
  const json = JSON.stringify(spec, null, 2).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <title>${echapperHtml(titre)}</title>
  <script src="https://cdn.jsdelivr.net/npm/vega@${VERSIONS.vega}"></script>
  <script src="https://cdn.jsdelivr.net/npm/vega-lite@${VERSIONS.vegaLite}"></script>
  <script src="https://cdn.jsdelivr.net/npm/vega-embed@${VERSIONS.vegaEmbed}"></script>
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
