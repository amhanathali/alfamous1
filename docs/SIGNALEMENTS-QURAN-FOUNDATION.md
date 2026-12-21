# Audio mot à mot : à signaler à Quran Foundation

Relevé du 21 déc. 2026, par comparaison des 6 236 versets (`scripts/mots-audio-table.mjs`).

## Défaut chez eux
- **36:52, mot 7 (هَـٰذَا)** : l'API (`/api/v4/verses/by_chapter/36?words=true`) ne donne pas d'`audio_url`.
  Les fichiers `wbw/036_052_007.mp3` et `036_052_008.mp3` existent pourtant ; le mot est probablement dans l'un d'eux
  Manque confirmé par l'auteur le 21 déc.

## Différences de découpe (pas des erreurs)
Un seul mot et un seul son chez eux, deux mots chez Alfamous (texte Tanzil) :

| Verset | Mots | Fichier chez eux |
| --- | --- | --- |
| 2:181 | بَعْدَ مَا (mots 3 et 4) | `wbw/002_181_003.mp3` |
| 8:6 | بَعْدَ مَا (mots 4 et 5) | `wbw/008_006_004.mp3` |
| 13:37 | بَعْدَ مَا (mots 8 et 9) | `wbw/013_037_009.mp3` |
| 37:130 | إِلْ يَاسِينَ (mots 3 et 4) | `wbw/037_130_003.mp3` |

## Message prêt à envoyer (dans le fil de leur autorisation)

> Hello,
>
> While matching your word-by-word audio with our text over all 6,236 verses, we found one gap you may want to fix:
> in verse 36:52, word 7 (هَـٰذَا) has no `audio_url` in `/api/v4/verses/by_chapter/36?words=true`, although files
> `wbw/036_052_007.mp3` and `wbw/036_052_008.mp3` exist.
>
> Everything else matched, apart from a few segmentation differences that are not errors on your side.
>
> Thank you again for your permission.
