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
