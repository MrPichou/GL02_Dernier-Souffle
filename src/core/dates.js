// Dates JJ/MM/AA. "Indefini" du sujet = null (considéré avant toute autre date).
function parseDate(s) {
  const m = /^(\d{2})\/(\d{2})\/(\d{2})$/.exec(s || '');
  if (!m) return null;
  const [j, mo, a] = [+m[1], +m[2], 2000 + +m[3]];
  const d = new Date(Date.UTC(a, mo - 1, j));
  // refuse 31/02/25 : la date reconstruite doit être identique
  return d.getUTCDate() === j && d.getUTCMonth() === mo - 1 ? d : null;
}
const p2 = (n) => String(n).padStart(2, '0');
const formatDate = (d) => `${p2(d.getUTCDate())}/${p2(d.getUTCMonth() + 1)}/${p2(d.getUTCFullYear() % 100)}`;
const apres = (d1, d2) => (d1 && (!d2 || d1 > d2)) || false;

module.exports = { parseDate, formatDate, apres };
