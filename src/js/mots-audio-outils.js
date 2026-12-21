// Adresses des sons mot à mot (Quran Foundation). Fonctions pures, tests/mots-audio.test.mjs.
// Interrupteur de retrait : MOTS_AUDIO_ACTIF = false retire les boutons et la mention (engagement pris envers Quran
// Foundation : retirer la fonction si elle s'y oppose).
export const MOTS_AUDIO_ACTIF = true;
export const BASE_MOTS = 'https://audio.qurancdn.com/wbw/';
// Découpe différente : deux mots ici, un seul (et un seul son) chez eux. Valeur : rang (depuis 0) du premier des deux.
export const FUSIONS = { '2:181': 2, '8:6': 3, '13:37': 7, '37:130': 2 };
// Mots sans son chez eux (rangs depuis 0). Jamais un autre son à la place, ni un mot sauté dans la lecture du verset.
export const ABSENTS = { '36:52': [6] };
export const versetEntier = (cle) => !ABSENTS[cle];
export const motAbsent = (cle, i) => !!ABSENTS[cle]?.includes(i);

const trois = (n) => String(n).padStart(3, '0');

// Adresses des nbMots mots du verset, dans l'ordre : null pour un mot sans son ; la même adresse pour deux mots
// réunis chez eux. sauts : table SAUTS.
export function adressesMots(s, v, nbMots, sauts) {
  const cle = `${s}:${v}`;
  const manque = new Set(sauts[cle] || []);
  const fusion = FUSIONS[cle];
  let rang = 0;
  const adresses = Array.from({ length: fusion === undefined ? nbMots : nbMots - 1 }, () => {
    do rang += 1; while (manque.has(rang));
    return `${BASE_MOTS}${trois(s)}_${trois(v)}_${trois(rang)}.mp3`;
  });
  if (fusion !== undefined) adresses.splice(fusion, 0, adresses[fusion]);
  return adresses.map((a, i) => (motAbsent(cle, i) ? null : a));
}
