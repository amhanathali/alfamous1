// Consignes des autres boutons telles qu'installées avant l'harmonisation du 1er janv. 2027 : servent au script à reconnaître une consigne que
// l'admin n'a jamais modifiée (scripts/installer-consignes.mjs). Ne pas changer.
export const CONSIGNES_IA_V1 = [
 {
  "id": "ecrits-coran",
  "endroit": "ecrits",
  "genre": "texte",
  "ordre": 1,
  "titre": "Règle d’or du Coran",
  "description": "Ajoutée quand le texte touche au Coran (versets, racines, lexique).",
  "texte": "Règle d'or : le sens d'un mot du Coran se déduit uniquement de ses occurrences dans le Coran (occurrences, amis, amis contigus) ; aucun hadith, tradition orale ni exégèse classique comme source du sens.\nLes interprétations doivent être conformes au lexique ci-dessous ; un conflit se signale sans le trancher ; toute nouvelle interprétation porte le statut « à valider »."
 },
 {
  "id": "ecrits-communes",
  "endroit": "ecrits",
  "genre": "texte",
  "ordre": 2,
  "titre": "Règles communes des textes",
  "description": "Toujours ajoutées à une note, un article ou un chapitre.",
  "texte": "Ne cite aucun verset de mémoire : utilise uniquement les versets copiés ci-dessous (texte arabe et translittération d'Alfamous1).\nDistingue toujours les faits, les déductions et les hypothèses ; signale ce qui est invérifiable.\nGarde ma voix : propose les modifications importantes en « avant / après » avec une raison."
 },
 {
  "id": "article-blog",
  "endroit": "article",
  "genre": "texte",
  "ordre": 1,
  "titre": "Mise en forme du blog",
  "description": "Ajoutée aux articles seulement.",
  "texte": "Mise en forme du blog : arabe seul sur sa ligne, translittération dans le texte ; réponds en HTML simple (h2, h3, p, ul, blockquote, table), sans <style> ni <script>."
 },
 {
  "id": "article-critiques",
  "endroit": "article",
  "genre": "texte",
  "ordre": 2,
  "titre": "Famille « Critiques »",
  "description": "Ajoutée aux articles de la famille Critiques.",
  "texte": "Hadiths et récits traditionnels peuvent être cités comme objets d'examen, jamais comme source du sens d'un mot. Rester pédagogique, sans caricaturer les personnes."
 },
 {
  "id": "article-identite",
  "endroit": "article",
  "genre": "texte",
  "ordre": 3,
  "titre": "Famille « Identité »",
  "description": "Ajoutée aux articles de la famille Identité.",
  "texte": "Vérifier dates, faits, chiffres et noms officiels ; ne pas appliquer la méthode coranique, sauf si le texte cite le Coran."
 },
 {
  "id": "article-reflexions",
  "endroit": "article",
  "genre": "texte",
  "ordre": 4,
  "titre": "Famille « Réflexions »",
  "description": "Ajoutée aux articles de la famille Réflexions.",
  "texte": "Sources citées ; données scientifiques avérées seulement."
 },
 {
  "id": "article-demande",
  "endroit": "article",
  "genre": "texte",
  "ordre": 9,
  "titre": "Demande finale (article)",
  "description": "La dernière partie du texte préparé.",
  "texte": "Relis le brouillon et propose une version révisée au format HTML du blog, en respectant les consignes ci-dessus ; liste à part les points à vérifier et les écarts avec le lexique."
 },
 {
  "id": "note-demande",
  "endroit": "note",
  "genre": "texte",
  "ordre": 9,
  "titre": "Demande finale (note)",
  "description": "La dernière partie du texte préparé.",
  "texte": "Relis cette note et propose une version révisée (texte mis en forme, prêt à coller), en respectant les consignes ci-dessus ; liste à part les points à vérifier et les écarts avec le lexique."
 },
 {
  "id": "livre-voix",
  "endroit": "livre",
  "genre": "texte",
  "ordre": 1,
  "titre": "Garder ma voix (mon livre)",
  "description": "Pour un chapitre de mon livre.",
  "texte": "C'est un chapitre de mon livre : garde ma voix, mon style et la forme (dialogue, citations) ; rien d'inventé, rien de retiré sans le dire."
 },
 {
  "id": "livre-oeuvre",
  "endroit": "livre",
  "genre": "texte",
  "ordre": 2,
  "titre": "Texte d’un autre auteur",
  "description": "Pour un chapitre d’une œuvre ancienne. {auteur} et {edition} sont remplis par l’application.",
  "texte": "Ce chapitre est un texte de {auteur}{edition}, à rendre en français d'aujourd'hui SANS EN CHANGER LE SENS : suis l'original phrase par phrase, dans le même ordre ; rien d'ajouté, rien de retranché ; garde ses mots autant que possible.\nUne phrase trop longue peut être découpée ou ponctuée autrement, avec les mêmes mots ; une tournure qui ne se dit plus est remplacée par son équivalent actuel. Garde sa voix (première personne, ses exemples).\nUn mot rare ou trop vieilli pour être compris reste dans le texte et est expliqué en note : appel <sup data-note=\"n\">n</sup> et note <li data-note=\"n\" data-source=\"edition\"> dans la liste finale (note de la présente édition, jamais attribuée à l'auteur). Garde les notes existantes et leur attribut data-source.\nUn paragraphe du texte d'origine = un paragraphe de la version d'aujourd'hui, dans le même ordre (l'atelier les met en vis-à-vis)."
 },
 {
  "id": "livre-forme",
  "endroit": "livre",
  "genre": "texte",
  "ordre": 3,
  "titre": "Forme du chapitre",
  "description": "Pour tout chapitre : balises, arabe, versets.",
  "texte": "Garde les balises du chapitre telles quelles : <p class=\"ws-…\"> (styles du livre), <sup data-note=\"…\"> (appels de notes) et la liste finale <ol class=\"notes-chapitre\"> (les notes).\nNe retouche jamais une ligne arabe : recopie-la à l'identique.\nTout verset cité est rendu en bloc arabe puis français : <div class=\"verset-bloc\"><p class=\"ar\" dir=\"rtl\" lang=\"ar\">arabe recopié de la section « Versets » ci-dessous</p><p class=\"ws-Citation\">traduction (s.v)</p></div>. Jamais d'arabe tapé de mémoire."
 },
 {
  "id": "livre-demande",
  "endroit": "livre",
  "genre": "texte",
  "ordre": 6,
  "titre": "Demande finale : mon livre",
  "description": "Début de la demande.",
  "texte": "Révise ce chapitre en respectant les consignes et les règles du livre."
 },
 {
  "id": "livre-demande-oeuvre",
  "endroit": "livre",
  "genre": "texte",
  "ordre": 7,
  "titre": "Demande finale : œuvre d’un autre auteur",
  "description": "Début de la demande.",
  "texte": "Établis ou poursuis la version en français d'aujourd'hui de ce chapitre, à partir du texte d'origine, en respectant les consignes et les règles du livre."
 },
 {
  "id": "livre-demande-reponse",
  "endroit": "livre",
  "genre": "texte",
  "ordre": 8,
  "titre": "Ce que l’IA doit rendre",
  "description": "Suite de la demande, pour tout chapitre.",
  "texte": "Rends le chapitre ENTIER révisé, en HTML, avec les mêmes balises (un bloc de code), puis, à part, la liste des changements importants avec leur raison et les points à vérifier."
 },
 {
  "id": "livre-demande-remarques",
  "endroit": "livre",
  "genre": "texte",
  "ordre": 9,
  "titre": "Réponses aux remarques",
  "description": "Ajoutée quand des remarques ouvertes sont jointes.",
  "texte": "Termine par le bloc « Réponses aux remarques »."
 },
 {
  "id": "livre-demande-claude",
  "endroit": "livre",
  "genre": "texte",
  "ordre": 10,
  "titre": "Bloc « Remarques de Claude »",
  "description": "Fin de la demande, pour tout chapitre.",
  "texte": "Pour expliquer un changement ou poser une question SUR LE TEXTE, ajoute tout à la fin un bloc « Remarques de Claude : », une remarque par ligne : [N1] [Changé] « passage exact du chapitre révisé » : avant → après, et pourquoi. Types facultatifs : [Changé], [Question], [À vérifier]. Le passage est cité mot pour mot (quelques mots suffisent) ; chaque ligne devient une remarque ancrée, signée Claude, hors du texte."
 },
 {
  "id": "biblio-presenter",
  "endroit": "biblio",
  "genre": "texte",
  "ordre": 1,
  "titre": "Présenter une ressource",
  "description": "Le texte de « Compléter avec une IA ». {lecture}, {type} et {champType} sont remplis par l’application.",
  "texte": "Tu m’aides à présenter une ressource sur la Biblio d’Alfamous, qui sert à la recherche coranique.\n\n{lecture}\n{type}\n\nRédige en français :\n1. Un résumé de 2 ou 3 phrases : de quoi ça traite, ce que ça apporte.\n2. Une phrase sur son intérêt pour la recherche coranique, s’il y en a un (versets, racines, lexique).\n3. 3 à 5 mots-clés.\n\n4. Puis propose des réponses pour le formulaire, sous cette forme :\n- Titre : le titre exact de la ressource\n{champType}\n- Langue : français, anglais, arabe, tamazight ou autre langue\n- Auteur(s) et année : seulement si tu les trouves\n- Résumé : le résumé du point 1\n- En relation avec l’analyse coranique : oui ou non\n\nReste fidèle au texte : n’invente rien, et dis clairement ce que tu n’as pas pu lire."
 }
];
