// Adresses des sons mot à mot (Quran Foundation). Fonctions pures, tests/mots-audio.test.mjs.
// Interrupteur de retrait : MOTS_AUDIO_ACTIF = false retire les boutons et la mention (engagement pris envers Quran
// Foundation : retirer la fonction si elle s'y oppose).
// Les fichiers sont numérotés 1, 2, 3… dans chaque verset (vérifié sur les 6 236 versets le 21 déc. 2026,
// scripts/mots-audio-verifier.mjs). Ne pas se fier aux « audio_url » de leur API : ils comptent les signes de pause.
export const MOTS_AUDIO_ACTIF = true;
export const BASE_MOTS = 'https://audio.qurancdn.com/wbw/';
// Découpe différente : deux mots ici, un seul (et un seul son) chez eux. Valeur : rang (depuis 0) du premier des deux.
export const FUSIONS = { '2:181': 2, '8:6': 3, '13:37': 7, '37:130': 2 };

const trois = (n) => String(n).padStart(3, '0');
export const adresseFichier = (s, v, rang) => `${BASE_MOTS}${trois(s)}_${trois(v)}_${trois(rang)}.mp3`;

// Adresses des nbMots mots du verset, dans l'ordre ; la même adresse pour deux mots réunis chez eux.
export function adressesMots(s, v, nbMots) {
  const fusion = FUSIONS[`${s}:${v}`];
  return Array.from({ length: nbMots }, (_, i) => adresseFichier(s, v, fusion !== undefined && i > fusion ? i : i + 1));
}
