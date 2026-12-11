// Bouton « Installer Alfamous » : fonctions pures (tests/installation.test.mjs). Page : installation.js.
export const JOURS_PLUS_TARD = 30;

// Mode d'installation : 'installee' (déjà dans l'application), 'native' (invitation du navigateur : Chrome, Edge, Android),
// 'ios' (Safari, Chrome… sur iPhone et iPad : menu Partager), 'ios-integre' (navigateur d'une autre application : Facebook…),
// '' (rien à proposer). Un iPad se présente comme un Mac, mais il a un écran tactile.
export function modeInstallation({ installee = false, invitation = false, ua = '', points = 0 }) {
  if (installee) return 'installee';
  if (!/iPhone|iPad|iPod/.test(ua) && !(/Macintosh/.test(ua) && points > 1)) return invitation ? 'native' : '';
  return /FBAN|FBAV|FB_IAB|Instagram|Messenger|\bLine\//.test(ua) ? 'ios-integre' : 'ios';
}

// Bandeau de l'accueil. refus : '' (jamais refusé), 'jamais' (« C'est fait ») ou date en ms (« Plus tard », un mois).
export function bandeauVisible({ mode, hash = '', refus = '', maintenant = Date.now() }) {
  if (!['native', 'ios', 'ios-integre'].includes(mode) || !/^(#\/?)?$/.test(hash)) return false;
  if (refus === 'jamais') return mode === 'native'; // le navigateur la propose de nouveau : elle a été désinstallée
  return !(maintenant - Number(refus || 0) < JOURS_PLUS_TARD * 86400000);
}
