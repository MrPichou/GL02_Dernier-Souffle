// Page HTML qui affiche un graphique Vega-Lite (EF06 et EF07). Sans accès console/fichier (ENF02).
// Les bibliothèques sont chargées depuis un CDN : il faut internet pour AFFICHER le graphique,
// mais les données des prospects restent dans le fichier et ne sont envoyées nulle part (ENF06).

const echapperHtml = (texte) =>
  String(texte).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * @param {string} titre titre de la page
 * @param {object} spec  spécification Vega-Lite (un objet JavaScript)
 * @returns {string} le contenu du fichier .html
 */
function pageVegaLite(titre, spec) {
  // "<" est écrit \u003c : un nom d'entreprise contenant "</script>" ne peut pas casser la page.
  const json = JSON.stringify(spec).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>${echapperHtml(titre)}</title>
<script src="https://cdn.jsdelivr.net/npm/vega@6.4.0"></script>
<script src="https://cdn.jsdelivr.net/npm/vega-lite@6.5.0"></script>
<script src="https://cdn.jsdelivr.net/npm/vega-embed@7.3.0"></script>
<style>body { font-family: sans-serif; margin: 2rem; }</style>
</head>
<body>
<div id="graphique"></div>
<script>
vegaEmbed('#graphique', ${json}, { actions: false });
</script>
</body>
</html>
`;
}

module.exports = { pageVegaLite };
