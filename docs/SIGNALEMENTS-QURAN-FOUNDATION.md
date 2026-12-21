# Audio mot à mot : à signaler à Quran Foundation

Relevé du 21 déc. 2026.

## Défaut chez eux : `audio_url` de l'API
Dans `/api/v4/verses/by_chapter/{n}?words=true`, les `audio_url` des mots placés après un signe de pause comptent ce
signe, alors que les fichiers de `audio.qurancdn.com/wbw/` sont numérotés 1, 2, 3… sans les signes. Le mot joué est
alors le suivant, et les derniers liens n'existent pas (404).

- **2:2** : 7 mots, fichiers 001 à 007 ; l'API annonce 006, 008 et 009 pour les trois derniers (008 et 009 : 404).
- **36:52** : après هَـٰذَا, chaque lien joue le mot suivant ; هَـٰذَا lui-même n'a pas d'`audio_url` (son fichier : 007).

Les fichiers eux-mêmes sont complets : un par mot sur les 6 236 versets (`scripts/mots-audio-verifier.mjs`).

## Différences de découpe (pas des erreurs)
Un seul mot et un seul son chez eux, deux mots chez Alfamous (texte Tanzil) : بَعْدَ مَا (2:181, 8:6, 13:37) et
إِلْ يَاسِينَ (37:130).

## Message prêt à envoyer (dans le fil de leur autorisation)

> Hello,
>
> While matching your word-by-word audio with our text, we noticed a problem in the API you may want to fix. In
> `/api/v4/verses/by_chapter/{chapter}?words=true`, the `audio_url` of words that follow a pause mark seems to count
> the mark, while the files under `audio.qurancdn.com/wbw/` are numbered 1, 2, 3… without it. For example, verse 2:2
> has 7 words and files 001–007, but the API gives 006, 008 and 009 for the last three (008 and 009 return 404).
> In 36:52, word 7 (هَـٰذَا) has no `audio_url`, and the links after it play the following word.
>
> The files themselves are fine: we found exactly one per word across all 6,236 verses.
>
> Thank you again for your permission.
