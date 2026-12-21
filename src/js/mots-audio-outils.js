// Adresses des sons mot à mot (Quran Foundation). Fonctions pures, tests/mots-audio.test.mjs.
// Interrupteur de retrait : MOTS_AUDIO_ACTIF = false retire les boutons et la mention (engagement pris envers Quran
// Foundation : retirer la fonction si elle s'y oppose).
export const MOTS_AUDIO_ACTIF = true;
export const BASE_MOTS = 'https://audio.qurancdn.com/wbw/';
// Versets sans écoute : la découpe des mots diffère (ou un fichier manque, 36:52). Jamais un mauvais son sur un mot.
export const VERSETS_EXCLUS = new Set(['2:181', '8:6', '13:37', '36:52', '37:130']);

const trois = (n) => String(n).padStart(3, '0');

// Adresses des nbMots mots du verset, dans l'ordre, ou null si le verset est exclu. sauts : table SAUTS.
export function adressesMots(s, v, nbMots, sauts) {
  if (VERSETS_EXCLUS.has(`${s}:${v}`)) return null;
  const manque = new Set(sauts[`${s}:${v}`] || []);
  let rang = 0;
  return Array.from({ length: nbMots }, () => {
    do rang += 1; while (manque.has(rang));
    return `${BASE_MOTS}${trois(s)}_${trois(v)}_${trois(rang)}.mp3`;
  });
}
