// Après une mise en ligne, un onglet resté ouvert garde l'ancienne version en mémoire ; une page chargée à la demande vient de la nouvelle,
// et le navigateur répond par une erreur de module. Ce n'est pas une panne : il suffit de recharger. Pur, testé : tests/projets-corrections.test.mjs.
const MOTIFS = [
  /does not provide an export named/i, // Chrome, Edge : « The requested module './x.js' does not provide an export named 'y' »
  /Failed to fetch dynamically imported module/i, // Chrome : fichier remplacé par la nouvelle version
  /error loading dynamically imported module/i, // Firefox
  /Importing a module script failed/i, // Safari
  /Unable to resolve module specifier|Cannot find module|is not a function.*import/i,
];
export const moduleDePerime = (e) => MOTIFS.some((m) => m.test(String(e?.message || e || '')));
export const HTML_NOUVELLE_VERSION = 'Nouvelle version d\'Alfamous. Recharge la page pour continuer : ce que tu écris dans l\'Atelier et dans tes notes est gardé. <button type="button" class="btn principal" data-recharger>Recharger</button>';
