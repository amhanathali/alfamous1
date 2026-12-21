// Dictée : fonctions pures (testées par npm test).
// Langue de reconnaissance d'après la langue de la ressource ; '' si le navigateur ne la connaît pas (tamazight…).
// Le navigateur ne devine pas la langue parlée : la personne la choisit.
// Kabyle / tamazight (« ber ») : aucun navigateur ne le reconnaît ; on l'écoute en français, qui en donne une
// transcription approximative à corriger (comme les graphies françaises de sons-donnees.js).
export const langueDictee = (l) => ({ fr: 'fr-FR', en: 'en-US', ar: 'ar-SA', ber: 'fr-FR' }[l] || '');

// Langue par défaut d'après les langues du système, dans l'ordre de préférence (navigator.languages : la première est
// celle du clavier / de l'appareil). Retourne fr, ar, en ou ber (kab, tzm, zgh, ber…) ; '' si aucune n'est connue.
export function langueSysteme(langues = []) {
  for (const l of langues) {
    const c = String(l).toLowerCase().split('-')[0];
    if (['fr', 'ar', 'en'].includes(c)) return c;
    if (['kab', 'tzm', 'zgh', 'ber', 'shi', 'rif'].includes(c)) return 'ber';
  }
  return '';
}

// Langue de dictée retenue sur l'appareil (partagée par les notes audio et vidéo et la dictée des notes) :
// celle déjà choisie, sinon la première langue du système, sinon `depart`.
const CLE_LANGUE_DICTEE = 'noteLangue';
export function langueChoisie(depart = 'fr') {
  try { return localStorage.getItem(CLE_LANGUE_DICTEE) || langueSysteme(navigator.languages || [navigator.language]) || depart; } catch { return depart; }
}
export function retenirLangue(l) { try { localStorage.setItem(CLE_LANGUE_DICTEE, l); } catch { /* sans stockage */ } }

// Texte à ajouter au bout du champ, avec une espace de séparation, sans dépasser maxlength. null : rien n'entre.
export function ajouterDicte(valeur, phrase, maxlength = 0) {
  const p = String(phrase || '').trim();
  if (!p) return null;
  const base = valeur ? `${valeur.replace(/\s+$/, '')} ` : '';
  const nouveau = `${base}${p} `;
  if (maxlength > 0 && nouveau.length > maxlength) {
    const coupe = nouveau.slice(0, maxlength);
    return coupe.length > valeur.length ? { texte: coupe, tronque: true } : null;
  }
  return { texte: nouveau, tronque: false };
}

// iPhone / iPad dans une app installée sur l'écran d'accueil : Safari n'y offre en général pas la reconnaissance vocale
// des sites (elle démarre puis s'arrête aussitôt). ua : navigator.userAgent ; installee : app ouverte depuis l'écran d'accueil.
export const estIosInstallee = (ua = '', installee = false, pointsTactiles = 0) =>
  !!installee && (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && pointsTactiles > 1));

// Que dire quand la reconnaissance s'arrête aussitôt, plusieurs fois de suite, sans rien entendre.
export const messageDicteeCoupee = (iosInstallee = false) => (iosInstallee
  ? 'La dictée ne démarre pas dans l\'app installée de l\'iPhone. Ouvre Alfamous dans Safari, ou utilise le micro du clavier de l\'iPhone.'
  : 'La dictée s\'arrête aussitôt : vérifie le micro et la connexion, puis retouche 🎤.');
