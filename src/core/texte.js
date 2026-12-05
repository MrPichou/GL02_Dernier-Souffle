// Normaliser(c) du sujet : minuscules, sans accents.
const normaliser = (c) => (c || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
module.exports = { normaliser };
