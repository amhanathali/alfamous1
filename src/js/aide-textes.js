// Textes de l'Aide, de la page Méthode de Tafsir (avec « Je veux… » et la FAQ) et carte du menu (11 déc. 2026).
// Méthode, Je veux… et FAQ : rédigés sur claude.ai, validés par l'auteur le 11 déc. 2026 (boîte de dépôt Notion).
// Décisions de l'auteur : tutoiement entre membres (« tu », jamais « vous ») ; « Dossier pour IA (Claude, GPT, Gemini, etc.) ».
// Aide : une section par rubrique du menu, une entrée par commande (31 déc. 2026).
// Module sans dépendance (pas de DOM, pas de Firebase) : testé par tests/aide-textes.test.mjs.

import { RUBRIQUES, serviceDe } from './services.js';
import { insecables } from './volets.js';

const echapper = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lienRequete = (q) => `#/q/${encodeURIComponent(q)}`;
const ex = (q, ar = false) => `<a href="${lienRequete(q)}"${ar ? ' lang="ar"' : ''}>${echapper(q)}</a>`;

// ---------- Carte du menu ----------
// Arbre du menu : les rubriques et leurs commandes (services.js, comme le menu ☰).
const NOTE_ROLE = { membre: 'membres', modo: 'modérateurs', admin: 'admin' };
export const CARTE_MENU = RUBRIQUES.map((r) => ({
  nom: r.nom,
  href: r.cmds[0],
  enfants: r.cmds.map(serviceDe).map((x) => ({ nom: x.titre, href: x.adr, note: NOTE_ROLE[x.role] })),
}));

// Toutes les adresses de la carte, à plat (tests).
export function liensCarte(noeuds = CARTE_MENU) {
  return noeuds.flatMap((n) => [n.href, ...liensCarte(n.enfants || [])]);
}

// HTML de la carte : listes imbriquées, dessinées en arbre horizontal par app.css (.carte-menu) ;
// sur téléphone, la carte défile dans son cadre. profil : adresse de « Qui suis-je » (#/moi pour un visiteur).
export function carteMenuHtml() {
  const branche = (noeuds) => `<ul>${noeuds.map((n) => `<li><a href="${n.href}">${n.nom}</a>${n.note ? ` <small>${n.note}</small>` : ''}${n.enfants ? branche(n.enfants) : ''}</li>`).join('')}</ul>`;
  return `<nav class="carte-menu" aria-label="Carte du menu"><ul><li><span class="carte-racine">Alfamous</span>${branche(CARTE_MENU)}</li></ul></nav>`;
}

// ---------- Méthode de Tafsir ----------
const METHODE = `<p><b>Le sens d'un mot se cherche dans le Coran lui-même : dans toutes ses occurrences, pas dans ce qu'on en a dit.</b></p>
  <ol class="methode-etapes">
    <li><b>Chercher.</b> Lance une <a href="#/">recherche</a> par racine (<code>r:…</code>, par exemple ${ex('r:كتب')}). Le mot apparaît
      dans tous ses versets, avec ses déclinaisons.</li>
    <li><b>Regarder ses voisins.</b> Les <i>amis</i> sont les mots du même verset. Les <i>amis contigus</i> sont collés au mot, juste
      avant ou juste après.</li>
    <li><b>Dégager le sens commun.</b> Retiens le sens qui tient dans <i>toutes</i> les occurrences. Un seul verset qui résiste suffit
      à revoir ton hypothèse. Les racines proches (lettres communes) sont des pistes, à vérifier dans les versets.</li>
    <li><b>Distinguer.</b> Sépare ce que le texte dit (fait), ce que tu en tires (déduction) et ce qui reste à vérifier (hypothèse).</li>
    <li><b>Écrire et signer.</b> Propose ton interprétation d'un mot (<a href="#/lexique">Lexique</a>) ou d'un verset
      (<a href="#/tafsir/versets">Versets</a>). Pas encore d'avis ? Laisse l'entrée « à étudier ».</li>
    <li><b>Corriger.</b> Une interprétation n'est jamais close. L'historique garde chaque version.</li>
  </ol>
  <p class="discret"><i>Hadiths, exégèses classiques et interprétations institutionnelles restent consultables pour comparer, jamais pour
    définir un mot.</i></p>`;

// « Je veux… » : [besoin, marche à suivre]. Les deux lignes marquées entre crochets par claude.ai (proposer un article
// quand on est membre, écrire un livre) sont la réponse proposée par Claude Code d'après le code, à valider par l'auteur.
export const JE_VEUX = [
  ['interpréter un mot', `<a href="#/">Recherche</a> › <code>r:racine</code> › lis les occurrences, les amis et les amis contigus ›
    <a href="#/lexique">Le lexique</a> › ouvre l'entrée (ou crée-la) › écris, signe, publie.`],
  ['interpréter un verset', `Ouvre le verset › bouton <b>Interprétations</b> › Publier (ou Modifier si tu en as déjà une). Une
    interprétation par verset et par membre.`],
  ['réfléchir avant d\'écrire', `<a href="#/notes">Notes</a> › nouvelle note › ajoute au Contexte les versets, racines et sources ›
    garde-la privée tant que tu cherches.`],
  ['ouvrir une discussion', `<a href="#/notes">Notes</a> › ta note › Publier dans les Discussions : elle devient une
    <a href="#/discussions">discussion</a>. Tu peux la dépublier tant que personne n'a répondu.`],
  ['écrire un article', `<a href="#/articles">La bibliothèque › Articles</a> › Nouvel article, ou, depuis une note mûre,
    « Transformer en article » › complète le Contexte › « Préparer pour mon IA » (Claude, GPT, Gemini, etc.) si tu veux de l'aide › Publier.
    Chaque nouvel article est aussi un <b>projet</b> du même nom : depuis lui, « Ajouter au contexte de l'article » (rien n'est cité).
    Depuis un autre projet : « Écrire un article à partir de ce projet ».`],
  ['retrouver mes projets', `<a href="#/atelier?projets">Mes projets</a> : filtre par type ou cherche un titre. Touche le titre (Mot, Verset : il s'ouvre
    dans « Interpréter » ; les autres ouvrent leur page) ; la flèche ↗ ouvre toujours la page du projet. « + Nouveau » crée un projet ; « Projets archivés » est sous la liste.
    Dans la barre du bas, « Tous mes projets » y ramène, même quand un projet est en cours.`],
  ['suivre un projet jusqu\'à son résultat (mot, verset, livre, contenu)', `Le <b>type</b> du projet dit ce que tu produis. <b>Mot</b> ou <b>Verset</b> : publie ton
    interprétation pendant que tu travailles sur le projet, elle devient son résultat. <b>Livre</b> : « + Nouveau livre » crée le projet du même nom ;
    la page du projet montre les chapitres validés. <b>Contenu</b> (carrousel, image, audio, vidéo) : choisis le format, écris le script (la tâche « Préparer un contenu » de
    ton IA part du dossier), puis « Déposer le fichier dans la Biblio ». Un carrousel est un PDF, une page par image. Sur la page d'un projet, « Joindre un élément » relie une note, une ressource, un article ou une entrée du lexique (depuis l'un de ces quatre, « + Ajouter à mon projet » fait la même chose) ; coche
    « Dans le dossier » pour l'envoyer à ton IA (une note privée n'y va que cochée).`],
  ['discuter d\'un article ou en signaler un', `Écris-le dans une <a href="#/notes">note</a> avec son Contexte, puis publie-la dans les
    <a href="#/discussions">Discussions</a> pour en discuter avant de l'écrire. Un article
    déjà paru sur un autre site : <a href="#/biblio/proposer?type=article">+ Lien d'article</a>.`],
  ['partager un article, un livre, un audio, une vidéo, une image ou un site', `<a href="#/biblio/proposer">+ Nouvelle ressource</a>
    (accueil, menu ☰, ou le bouton « Partager » de chaque page) : dépose un fichier ou colle un lien, puis
    « Envoyer ». Résumé d'au moins 200 caractères pour la publier, accès gratuit et légal. Un modérateur publie.`],
  ['écrire un livre', `<a href="#/biblio?type=livre">La bibliothèque › Livres</a> › + Nouveau livre (courriel vérifié) : dépose
    ton manuscrit Word (.docx) ou PDF, choisis « Le travailler comme manuscrit (privé) », vérifie le découpage en chapitres, puis travaille chapitre par chapitre (Contexte, « Préparer pour mon IA »)
    et exporte le livre en .docx. Une fois publié (accès gratuit et légal), propose-le dans la même page.`],
  ['commenter un article', `Ouvre l'<a href="#/articles">article</a> › Commentaires › écris.`],
  ['témoigner', `<a href="#/temoignages">Témoignages</a> › + Témoigner, signé ou « Masquer mon nom ». Tu peux le retirer.`],
  ['enregistrer ma voix', `<a href="#/voix">Apprendre › Ma voix</a> : 10 secondes, public, signé.`],
  ['écouter la récitation', `<a href="#/tafsir/donnees/recitation">Mes réglages › Ma récitation</a> : choisis ton récitateur, ou
    indique tes fichiers ou ton lien.`],
  ['choisir mes interprétations Tanzil', `<a href="#/tafsir/donnees/traductions">Mes réglages › Interprétations Tanzil</a> : trois au plus,
    proposées dans le menu des interprétations.`],
  ['garder une copie de mon travail', `<a href="#/tafsir/donnees">Mes réglages › Mes données</a> › Exporter (Lexique, Versets).
    L'import reprend le même fichier.`],
  ['écrire à l\'équipe', `<a href="#/contact">Aide et contact › Contact</a> › choisis les destinataires (membres, modérateurs, administrateurs).`],
];

// FAQ : [question, réponse].
export const FAQ = [
  ['Qu\'est-ce que le Tafsir dans Alfamous ?', `L'interprétation des mots (<a href="#/lexique">Lexique</a>) et des versets
    (<a href="#/tafsir/versets">Versets</a>), écrite et signée par les membres, à partir du seul texte du Coran.`],
  ['Pourquoi ne pas partir des exégèses traditionnelles ?', `Parce qu'elles disent ce que d'autres ont compris. Ici, on veut voir
    ce que le texte dit quand on le lit dans son ensemble. Les interprétations, celles des membres puis celles de Tanzil, sont sous les versets, pour comparer.`],
  ['Pourquoi tout le monde peut-il interpréter ?', `<div class="corps-art"><p>Le Coran se décrit comme bien structuré, détaillé et rendu facile : chacun peut donc l'étudier. Allah seul en connaît toute l'explication (3:7) ; nous ne pouvons qu'approcher les vérités qu'il dit.</p>
    <p><b>Bien structuré (ʿarabiyy, <bdi lang="ar">عربي</bdi>)</b>, 39:28</p><div class="verset-bloc"><p class="ar" dir="rtl" lang="ar">قُرْءَانًا عَرَبِيًّا غَيْرَ ذِى عِوَجٍ لَّعَلَّهُمْ يَتَّقُونَ</p><p class="tr">« Un qurʾān bien structuré (ʿarabiyyan), sans rien de tortueux ; peut-être auront-ils la taqwā (yattaqūn). »</p></div>
    <p><b>Détaillé (fuṣṣilat, <bdi lang="ar">فصلت</bdi>)</b>, 11:1</p><div class="verset-bloc"><p class="ar" dir="rtl" lang="ar">الٓر كِتَٰبٌ أُحْكِمَتْ ءَايَٰتُهُۥ ثُمَّ فُصِّلَتْ مِن لَّدُنْ حَكِيمٍ خَبِيرٍ</p><p class="tr">« Alif, lām, rāʾ. Un livre dont les āyāt ont été rendues solides (uḥkimat), puis détaillées (fuṣṣilat), venant d'un ḥakīm, d'un ḫabīr. »</p></div>
    <p><b>Les deux ensemble</b>, 41:3</p><div class="verset-bloc"><p class="ar" dir="rtl" lang="ar">كِتَٰبٌ فُصِّلَتْ ءَايَٰتُهُۥ قُرْءَانًا عَرَبِيًّا لِّقَوْمٍ يَعْلَمُونَ</p><p class="tr">« Un livre dont les āyāt sont détaillées (fuṣṣilat), un qurʾān bien structuré (ʿarabiyyan), pour des gens qui savent. »</p></div>
    <p><b>Facile à étudier (yassarnā, <bdi lang="ar">يسرنا</bdi>)</b>, 54:17</p><div class="verset-bloc"><p class="ar" dir="rtl" lang="ar">وَلَقَدْ يَسَّرْنَا ٱلْقُرْءَانَ لِلذِّكْرِ فَهَلْ مِن مُّدَّكِرٍ</p><p class="tr">« Nous avons rendu le Qurʾān facile (yassarnā) pour le ḏikr : y a-t-il quelqu'un qui porte ce ḏikr et le transmet (muddakir) ? »</p></div></div>`, 'pourquoi'],
  ['Traduction, interprétation, ta’wil : quelle différence ?', `<div class="corps-art"><p>Dans Alfamous, il n’y a pas de traduction du Coran, seulement des interprétations, ou tafsir (<bdi lang="ar">تفسير</bdi>). Rendre le texte dans une autre langue, c’est choisir un sens : cela reste la compréhension de son auteur.</p>
    <p>Une traduction au sens plein serait un ta’wil (<bdi lang="ar">تأويل</bdi>) : une explication claire et sans ambiguïté, le dénouement, comme pour le rêve de Joseph (12:100) :</p>
    <div class="verset-bloc"><p class="ar" dir="rtl" lang="ar">هَٰذَا تَأْوِيلُ رُءْيَٰىَ مِن قَبْلُ قَدْ جَعَلَهَا رَبِّى حَقًّا</p><p class="tr">« Voici le ta’wil de ma vision d’autrefois : mon Seigneur l’a réalisée. »</p></div>
    <p>Allah seul connaît l’explication de tout le Coran ; nous, nous ne pouvons qu’approcher les vérités qu’il dit (3:7) :</p>
    <div class="verset-bloc"><p class="ar" dir="rtl" lang="ar">وَمَا يَعْلَمُ تَأْوِيلَهُۥٓ إِلَّا ٱللَّهُ وَٱلرَّٰسِخُونَ فِى ٱلْعِلْمِ يَقُولُونَ ءَامَنَّا بِهِۦ كُلٌّ مِّنْ عِندِ رَبِّنَا</p><p class="tr">« Nul n’en connaît le ta’wil sauf Allah. Et ceux qui sont enracinés dans la science disent : “Nous y croyons, tout vient de notre Seigneur.” »</p></div></div>`],
  ['Et les textes de Tanzil ?', `Tanzil les publie comme des traductions. Pour Alfamous, ce sont des interprétations dans une autre langue : chacune dit ce que son auteur a compris. Elles s’affichent en gris, après celles des membres, pour comparer.`],
  ['Que sont les amis et les amis contigus ?', `Les amis d'un mot sont les autres mots de ses versets. Les amis contigus le
    touchent, juste avant ou juste après. Ensemble, ils montrent l'environnement habituel du mot.`],
  ['Les racines proches ont-elles le même sens ?', `Pas forcément : elles sont rapprochées par leurs lettres, pas par leur sens.
    C'est une piste à vérifier dans les versets.`],
  ['Qui peut écrire une interprétation ?', `Tout membre au courriel vérifié. Elle est publiée tout de suite, sous ton nom.`],
  ['Mon interprétation contredit celle d\'un autre membre. Que se passe-t-il ?', `Les deux restent visibles, chacune signée. Rien
    n'est écrasé et personne ne tranche : le lecteur compare et vérifie dans les versets.`],
  ['Que veut dire « à étudier » ?', `L'entrée existe, mais aucun avis n'est encore arrêté. C'est une invitation à chercher.`],
  ['Puis-je modifier ou retirer mon interprétation ?', `La modifier, oui, quand tu veux : l'historique garde chaque version. La
    retirer, non : une fois publiée, elle reste, car d'autres ont pu s'y appuyer.`],
  ['Que contient « Mes données » ?', `L'export et l'import de tes interprétations (Lexique et Versets), le choix de tes interprétations
    Tanzil (trois au plus) et le réglage de ta récitation.`],
  ['Si je supprime mon compte, que deviennent mes interprétations ?', `Elles restent, signées de ton nom, à moins que tu choisisses
    de les effacer. L'application te propose d'abord de les télécharger.`],
];

// Les trois rubriques sont repliées à l'ouverture ; l'adresse (#/aide/faq?faq) ouvre la sienne (1er janv. 2027). Un seul volet
// ouvert par niveau (volets.js, 2 janv. 2027).
export const RUBRIQUES_FAQ = ['methode', 'jeveux', 'faq'];
const rubrique = (id, titre, corps) => `<details class="aide-rubrique" id="aide-${id}"><summary><h2>${titre}</h2></summary>${corps}</details>`;
// Une réponse qui commence par une balise de bloc (versets) est déjà mise en paragraphes.
// ancre : une question qu'une adresse peut viser (#/aide/faq?pourquoi).
const depliable = (classe, question, reponse, ancre) => `<details class="${classe}"${ancre ? ` id="aide-${ancre}"` : ''}><summary>${question}</summary>${reponse.startsWith('<div') ? reponse : `<p>${reponse}</p>`}</details>`;

export function methodeHtml() {
  const html = `<div class="page-volets">
    ${rubrique('methode', 'Méthode de Tafsir', `<div class="bloc corps-art">${METHODE}</div>`)}
    ${rubrique('jeveux', 'Je veux…', JE_VEUX.map(([q, r]) => depliable('faq je-veux', q, r)).join(''))}
    ${rubrique('faq', 'Questions fréquentes', FAQ.map(([q, r, ancre]) => depliable('faq', q, r, ancre)).join(''))}</div>`;
  return insecables(html);
}

// ---------- Aide ----------
// Une section par rubrique du menu (RUBRIQUES, mêmes noms, même ordre). Chaque commande est expliquée une seule fois, dans
// la première rubrique qui la contient ; les rubriques suivantes y renvoient. Un texte est rattaché à l'adresse de la
// commande la plus proche ; une commande sans texte montre sa description (services.js). Tutoiement.
export function detailsAide({ courriel = 'contact@alfamous.ca' } = {}) {
  return {
    '#/': [
      ['Recherche principale', `<p>Le champ de recherche est en tête de l'accueil ; les autres pages ont leur propre filtre (Sourates, Lexique…).
        Cherche un verset (${ex('2:255')}, aussi ${ex('2.255')} ou ${ex('2,255')}), une sourate (${ex('19')}), une page (${ex('p 50')}),
        un ou plusieurs mots en arabe ou en lettres latines, ou une ou plusieurs racines.</p>
      <ul>
        <li><b>Plusieurs termes</b> : sépare-les par un espace ou « + ». Les versets affichés contiennent <b>tous</b> les termes.
          Exemples : ${ex('رحم غفر', true)} (deux racines), ${ex('رحمن رحيم', true)} (deux mots).</li>
        <li><b>Racine ou mot</b> : en arabe, chaque terme est jugé à part. Une racine du Coran tapée sans voyelle est cherchée comme racine, le reste comme mot :
          ${ex('قول الكتاب', true)} (racine et mot). Avec des voyelles ou une shadda, ou avec « mots entiers », le terme est cherché comme mot.</li>
        <li><b>Un verset, une sourate ou une page avec un mot</b> : les versets, sourates et pages se réunissent, puis on garde ceux qui contiennent le mot ou la racine.
          ${ex('36 جرم', true)} donne les versets de la sourate 36 où se trouve la racine جرم ; l'ordre n'a pas d'importance. Si rien ne correspond, un lien propose de chercher dans tout le Coran.</li>
        <li>Préfixes : <code>r:</code> force la recherche par racine, <code>m:</code> par mot.
          En arabe, le terme peut n'être qu'une partie du mot : les lettres ا و ي que tu ne tapes pas sont ignorées (« كتب » trouve ٱلْكِتَـٰبُ). Avec « mots entiers », toutes les lettres comptent.</li>
        <li><b>Voyelles</b> : une lettre tapée sans voyelle accepte n'importe laquelle (« كَتب » trouve كَتَبَ) ; une voyelle tapée compte, sauf le soukoun final (« قُل » trouve يَقُولُ, ni قَالَ ni قِيلَ).</li>
        <li><b>Shadda</b> : elle double la lettre. Tape la shadda, ou la lettre deux fois (« قلل » trouve قَلَّ ; « إن » ne trouve pas, en mot entier, إِنَّ). La lettre se tape une seule fois au début d'un mot, après le lām de l'article (« الناس ») et dans الذي, الذين, التي.</li>
        <li><span aria-hidden="true">ℹ️</span> Le champ cherche d'abord dans 📖 <b>le Coran</b> (le texte arabe et sa translittération). Si rien ne s'y trouve, il cherche tout seul dans 💬 <b>les interprétations</b> (celles des membres et tes interprétations Tanzil), et un bouton propose 🌳 <b>le lexique</b> (tous les auteurs). Le bouton 🔍… liste les pages qui ont leur propre champ ou filtre.</li>
        <li><b>Lancer</b> : Entrée, ou la flèche → dans le champ (elle apparaît dès qu'il y a une saisie). Sur l'accueil, sous la carte : <b>Écouter ma récitation</b> (▶) lit le passage désigné par la saisie, sinon celui écrit à côté du ▶. Dans la carte, la <b>roue …</b> ouvre tes réglages (Interprétations Tanzil, Ma récitation, Mes données). Le bouton <b>▦ …</b> de la barre du bas (« Aller vers ») propose les pages de Chercher et lire, Interpréter et Écrire et créer ; la page ouverte est surlignée, et ta saisie passe dans leur filtre. Dans un projet, « Mon projet » en tête ramène à sa page ; « + Nouvelle note » et « + Nouvelle ressource », juste en dessous, y ajoutent ce que tu enregistres (avec « Annuler » ; une note privée reste hors du dossier de ton IA).</li>
        <li>La fiche d'une racine montre ses versets, ses <b>amis</b> (les mots des mêmes versets) et ses <b>amis contigus</b>
          (collés au mot, juste avant ou juste après).</li>
        <li><b>La liste sous le champ</b> s'ouvre dès que tu y écris une lettre ou une espace : tes <b>recherches récentes</b> (50 au plus ; membre : sur tous tes appareils),
          puis les clés du <b>lexique</b> et les <b>racines du Coran</b> qui contiennent ce que tu tapes, n'importe où dans la clé (« سل » trouve aussi « مسلم »).
          Après une espace ou un « + », elle porte sur le dernier terme. <b>Toucher une ligne</b> (ou ↓ puis Entrée) remplit le champ sans rien lancer :
          elle prend la place du terme commencé, ou s'ajoute à la fin ; Entrée sans ligne choisie, ou la flèche →, lance la recherche.
          Une récente qui changerait de sens une fois ajoutée aux autres termes (« r:شكر » après un mot latin) n'est pas proposée.
          <b>×</b> au bout d'une récente la retire (au clavier : ↓ puis Suppr) ; « Effacer » les retire toutes.</li>
      </ul>
      <p class="exemples-aide">Exemples de saisie : ${ex('2:255')} ${ex('2:255-257')} ${ex('p 50')} ${ex('رحم', true)} ${ex('رحم غفر', true)} ${ex('رحمن رحيم', true)} ${ex('r:كتب')} ${ex('sabr')}</p>`],
      ['Réglages sous le champ', `<ul>
        <li><b>Mots entiers</b> : le mot doit être exactement le terme, et pas seulement le contenir. En arabe, toutes les lettres comptent, ainsi que la shadda (la lettre est double) et les voyelles que tu tapes (sauf le soukoun final) ;
          و et ف devant le mot sont acceptés (« قُل » trouve وَقُلْ et فَقُلْ, mais ni قَالَ ni قِيلَ). Dans les interprétations, un « و » du mot lui-même peut être pris pour « et ». Grisé pour Le lexique, comme sur sa page.</li>
        <li><b>Mots contigus</b> : les termes doivent se suivre (dans n'importe quel ordre). Grisé pour Le lexique.</li>
        <li>Cocher ou décocher une case ne change jamais ta saisie. Sur les résultats, les deux cases sont sous le champ et la recherche est relancée ; ailleurs, elles sont dans les réglages du champ.</li>
        <li>Sous chaque verset : la <b>translittération</b> (une section pliable sous chaque verset, ouverte d'office), puis les
          <b>interprétations Alfamous</b> (la tienne s'ouvre d'office, sinon la plus récente) et les <b>interprétations Tanzil</b> pour comparer
          (celles de tanzil.net, trois au plus, choisies dans <a href="#/tafsir/donnees/traductions">Interprétations Tanzil</a>).</li>
      </ul>`],
      ['Les mots d\'un verset', `<ul>
        <li><b>Un clic</b> sur un mot d'un verset ouvre sa fiche (racine, lecture, sens, syllabes, 🔊 🎙, « Chercher ce mot »).</li>
        <li><b>Un double-clic</b> (ou un appui long sur téléphone) sélectionne le mot et ouvre un menu selon le terme : 🔊 Écouter,
          🔍 Rechercher (la liste s'ouvre sur le verset d'origine), 📄 Fiche du mot, 🌱 Racine, 🎙 Enregistrer (membres), Copier (deux feuilles).
          Une syllabe arabe propose aussi 🎵 Fiche du son ; un mot en lettres latines, 🔍 En arabe (kitab → كتب).</li>
        <li><b>Plusieurs mots</b> sélectionnés : 🔊 Écouter, 🔍 Rechercher ces mots (versets qui les contiennent tous), 🎙 Enregistrer,
          Copier (deux feuilles).</li>
        <li><b>Un long passage</b> (plus de 40 caractères, jusqu'à 500, un verset entier par exemple) : 🔊 Écouter, 🔍 Rechercher ces
          mots, Copier (deux feuilles ; l'enregistrement est limité à 40 caractères). Au-delà de 500 caractères, pas de menu.</li>
      </ul>`],
      ['Écouter le Coran', `<ul>
        <li>Le bouton rond <b>écouter</b>, à droite de la référence de chaque verset, lance la récitation à partir de ce verset ;
          la lecture continue de verset en verset (et de sourate en sourate), le verset en cours est encadré et la page le suit.</li>
        <li>Dans le champ de recherche, quand tu saisis un verset (2:255), une suite de versets (2:1-5), une sourate (36) ou une
          page (p 3), le même bouton <b>écouter</b> apparaît : il lance la récitation à partir du premier verset.</li>
        <li>La fenêtre de lecture (en bas) : lecture/pause, précédent/suivant, vitesse (0,75 à 1,5), « Reprendre à » (2:255, 3, p 50),
          réduire en pastille, fermer. Elle reste ouverte quand tu changes de page. La lecture se met en pause quand une fenêtre
          s'ouvre par-dessus, et quand tu quittes ou fermes l'application ; pendant la lecture, l'écran reste allumé.</li>
        <li><b>Qui peut écouter</b> : tout membre connecté choisit son <b>récitateur</b> dans la liste de
          <a href="#/tafsir/donnees/recitation">Mes réglages › Ma récitation</a> (▶ pour un essai) ; son choix le suit sur tous ses appareils.
          Il peut aussi indiquer <b>sa propre récitation</b>, au même endroit, <a href="#/tafsir/donnees/recitation">Mes réglages › Ma récitation</a> : fichiers de son appareil (un fichier par verset, nommé comme <code>003014.mp3</code>, ou le zip de ces
          fichiers ; marche aussi sans connexion) ou lien personnel (<code>https://…/{SSS}{VVV}.mp3</code>). Elle reste privée et
          n'est jamais envoyée à Alfamous.</li>
        <li><b>Pas encore de récitation, ou pas de compte ?</b> Le même bouton fait lire les versets par la <b>voix de l'appareil</b>
          (synthèse vocale arabe du téléphone ou de l'ordinateur) : ce n'est pas une récitation, elle ignore les règles du tajwid.
          Le <b>mot en cours</b> est encadré, et la pause reprend à ce mot. Dès que ta récitation est réglée, elle la remplace.
          Sans voix arabe, ajoutes-en une dans les réglages de l'appareil (langue, synthèse vocale).</li>
      </ul>`],
    ],
    '#/lexique': [
      ['Lexique', `<ul>
        <li>La page <a href="#/lexique">Lexique</a> réunit les <b>interprétations</b> des membres pour un mot, une racine ou une expression.
          Le sens d'un mot se déduit de ses occurrences dans le Coran : les interprétations restent celles de leurs auteurs.</li>
        <li>Même présentation que la page Versets : menu <b>Auteur</b> (« Mes entrées » d'abord quand tu es connecté, ou tous les
          auteurs, ou un membre), ordre alphabétique ou <b>plus récentes</b>, filtre (clé, auteur, texte) avec son compteur. Les boutons
          « Racines du Coran », « Expressions et autres » et « À étudier » trient la liste.</li>
        <li>La fiche d'une racine donne ses occurrences, versets et sourates, et ses <b>racines proches</b> (au moins deux lettres
          qui se suivent, en sens direct ou inverse) : rapprochement par les lettres, pas par le sens.</li>
        <li><b>Écrire</b> (courriel vérifié) : la fiche d'une entrée et la nouvelle entrée sont <b>une seule page</b> : la clé y est un champ
          (« + Nouvelle entrée » l'ouvre vide). À chaque changement de clé, avec des <b>suggestions</b>, la fiche de cette entrée
          s'affiche dessous : interprétations de tous les auteurs, pour comparer, et le champ pour écrire la tienne ; sans clé, rien
          ne s'écrit. Le filtre de la liste propose aussi « + Nouvelle entrée » pour une clé absente.</li>
        <li>Publiée tout de suite, signée de ton nom ; modifiable (historique conservé). <b>Une interprétation par membre et par
          entrée</b> : si tu en as déjà une, « Modifier la tienne ». Les modérateurs peuvent masquer.</li>
      </ul>`],
    ],
    '#/tafsir/versets': [
      ['Versets', `<ul>
        <li>Le bouton <b>Interprétations</b> (crayon) sous chaque verset ouvre, de haut en bas : le <b>menu des interprétations</b>
          (le même que dans l'en-tête ; ● = ce membre a interprété ce verset), celle que tu choisis, <b>la tienne</b>, puis les
          <b>racines du verset</b>. Une interprétation couvre <b>tout le verset</b> : une seule par membre et par verset.</li>
        <li>Courriel vérifié : écris la tienne, puis modifie-la quand tu veux (les versions précédentes restent dans l'historique).
          Ton interprétation apparaît dans la rangée « Interprétations Alfamous » sous le verset, à ton nom.</li>
        <li>La page <a href="#/tafsir/versets">Les versets</a> : la liste des versets interprétés, <b>tes versets</b> d'abord
          (menu <b>Auteur</b> pour voir ceux d'un autre membre, de tous, ou une de tes 3 interprétations Tanzil), à filtrer par sourate (<code>2</code>), verset
          (<code>2:255</code>), nom ou mot. Un clic ouvre la <b>fiche du verset</b> (aussi par le lien « Fiche du verset » sous
          chaque verset) : ses interprétations, les <b>racines du verset</b> avec leurs interprétations du lexique (ajoute la tienne
          pour une racine, ou modifie-la). Laissée vide, elle marque la racine <b>À étudier</b>.</li>
        <li>Les anciens <b>commentaires de versets</b> ont été réunis à l'interprétation de leur auteur (10 déc. 2026).</li>
      </ul>`],
    ],
    '#/sourates': [
      ['Recherche par sourate', `<ul>
        <li><a href="#/sourates">Recherche par sourate</a> : le champ au-dessus des sourates les filtre par numéro (« 18 »), par nom en
          lettres latines (« kahf », « kawthar » ou « kawtar ») ou en arabe (« الكهف », « كهف ») ; Entrée ouvre la première sourate affichée.</li>
      </ul>`],
    ],
    '#/idees': [
      ['Idées de projets', `<ul>
        <li><a href="#/idees">Idées de projets</a> : des pistes pour commencer une recherche, ouvertes à tous. Comment t'y prendre : l'ampoule du titre.</li>
        <li>Touche une rubrique, puis une idée : sa question, ses versets et « Commencer ce projet ».</li>
        <li>La recherche en haut de la page accepte un mot, une racine ou un verset.</li>
        <li><b>Commencer ce projet</b> (membres) crée ton projet avec la question de l'idée ; tu peux la reformuler sans changer l'idée.</li>
        <li>« En cours chez N membres » compte les membres qui ont un projet actif sur l'idée, sans les nommer.</li>
        <li><b>Idées des membres</b> : « Ajouter une idée » (titre, racines, versets, question). Elle est <b>privée</b> : toi seul la lis.
          « Publier » la montre à tous avec ton nom ; « Retirer » la remet en privé. Un administrateur peut la masquer, sans la modifier.
          50 idées au plus par membre.</li>
      </ul>`],
    ],
    '#/stats': [
      ['Statistiques et compteurs', `<ul>
        <li>La <a href="#/">recherche principale</a> montre « Les plus consultés » et les statistiques des racines (occurrences de chaque racine).</li>
        <li><b>Œil et nombre</b> (ex. <i>1,2 k</i>) : combien de fois chaque objet a été consulté. Un verset compte quand on le demande par sa
          référence (2:255, ou une plage de 10 versets au plus), qu'on clique sa référence dans une liste, qu'on ouvre ses interprétations ou
          qu'on clique un de ses mots ; aussi les recherches, les entrées du lexique, les articles, les discussions, les témoignages,
          les ressources de la Biblio, les profils et chaque commentaire ou interprétation affiché. Une personne compte une fois par visite
          du site (visiteurs et auteurs compris) ; chaque modification enregistrée compte en plus. Le nombre exact s'affiche au survol.</li>
      </ul>`],
    ],
    '#/biblio': [
      ['Livres, Audio, Vidéo, Sites', `<ul>
        <li>Les pages <a href="#/biblio?type=livre">Livres</a>, <a href="#/biblio?type=audio">Audio</a>,
          <a href="#/biblio?type=video">Vidéo</a> et <a href="#/biblio?type=site">Sites</a> réunissent des ressources <b>gratuites et
          légales</b> utiles à la recherche coranique, chacune avec un résumé ; filtre par texte et langue.</li>
        <li><b>Partager</b> (courriel vérifié, un seul formulaire pour toutes ces pages) : dépose un fichier ou colle un lien, puis
          « Envoyer » ; tu attestes que l'accès est gratuit et légal. L'application lit alors le fichier ou la page (une vidéo YouTube donne
          sa description) et propose titre, auteur, année, résumé et type : tu corriges. Sans résultat, ou pour un meilleur résumé, le lien
          « ✨ Compléter avec une IA » donne un texte à copier dans l'assistant de ton choix. Pour la publication, le résumé
          fait 200 caractères au moins (de quoi ça traite, ce que ça apporte, ses limites) et le type est choisi. Liens possibles vers des
          versets (2:153), des racines (صبر) ou le lexique (« lexique: » puis l'entrée). Les modérateurs ont en plus la case
          « C'est ma création » (résumé libre).</li>
        <li>La fiche est d'abord un <b>brouillon privé</b>, visible de toi seul (enregistré automatiquement). « Proposer la publication » :
          visible aussi des modérateurs, jusqu'à sa <b>publication par l'un d'eux</b> ; en cas de refus, le motif s'affiche et tu peux
          la corriger. « Signaler un lien mort » prévient les modérateurs.</li>
      </ul>`],
      ['Mes livres (livre de travail)', `<ul>
        <li>Dans <a href="#/biblio?type=livre">La bibliothèque › Livres</a> (onglet Mes manuscrits) : tes livres en cours, privés (toi seul).
          Courriel vérifié ; 3 livres au plus, fichier Word de 10 Mo au plus (PDF : 60 Mo).</li>
        <li><b>Nouveau livre</b> : dépose ton .docx (ou un PDF) dans le formulaire « Partager », sur « Le travailler comme manuscrit (privé) ». L'application le découpe selon tes titres et le compare à ta table des matières.
          Un <b>PDF</b> ne garde que le texte : les titres sont reconnus à la taille des lettres, les paragraphes recousus, en-têtes et
          numéros de page retirés ; images et italique ne sont pas repris ; un PDF scanné se lit par sa couche de texte (OCR) s'il en a une. Le .docx reste préférable.
          Avant de créer, tu peux renommer, changer le type (liminaire, chapitre, annexe, hors texte), fusionner (⤓), couper (✂),
          déplacer (↑ ↓) ou retirer (✕) une entrée. Les notes suivent leur chapitre ; les images et les styles sont gardés.</li>
        <li>Chaque chapitre a son <b>origine</b> (le texte importé, jamais modifié), son <b>travail</b> (ce que tu révises,
          enregistré toutes les 30 s) et un <b>statut</b> : Brut, En révision, Validé. Historique : 20 versions par chapitre.</li>
        <li><b>Préparer pour mon IA</b> : le chapitre, ses voisins, les règles du livre et le Contexte, prêts à coller dans Claude, GPT,
          Gemini, etc. <b>Exporter</b> : un .docx du livre entier, avec la mise en page, la page de titre et la table des matières
          d'origine (à mettre à jour dans Word).</li>
        <li><b>Page source</b> (livre importé d'un PDF : le PDF est toujours gardé, privé, avec une copie sur ton appareil ; sur un autre appareil il est repris du stockage) : chaque paragraphe porte au bord gauche
          sa pastille <b>p. 14</b> (page du PDF). Touche-la : l'image de la page s'ouvre dans la colonne (en plein écran sur téléphone),
          le paragraphe encadré ; ← → pour les pages voisines, 🔍 Agrandir, × Fermer. Aussi dans l'onglet Origine et avec « 🖼 Page »
          d'un mot douteux. Dans l'onglet <b>Origine</b>, la page scannée est à côté du texte : touche un paragraphe, sa page
          s'affiche, le paragraphe encadré. Le PDF reste privé dans ton espace (60 Mo au plus) ; aucune image n'est stockée en plus.
          Livre importé sans le PDF : <b>📎 Joindre le PDF source</b> (onglet Origine) ; la page de chaque paragraphe est retrouvée
          par son texte, sans rien changer au livre.</li>
        <li><b>🔍 À vérifier</b> (onglet de la colonne du chapitre) : les <b>mots douteux</b>, surtout ceux d'un PDF scanné, soulignés
          d'une vague orange par-dessus le texte (rien n'est écrit dedans ni exporté) : hors dictionnaire, lettres que l'OCR confond
          (ii, rn/m, l/t, chiffres), mots collés, mots restés coupés en fin de ligne. Rien n'est corrigé sans ton clic : → la
          proposition, Autre…, <b>Garder</b> (le mot n'est plus signalé dans ce livre), Tout corriger avec aperçu ; ↶ annule.
          Touche un mot souligné pour la même petite bulle. Un mot présent 3 fois dans le livre est tenu pour juste.
          Dictionnaire français de Grammalecte (licence MPL 2.0), chargé à la demande.</li>
        <li><b>Hors texte</b> : une section qui sert le livre sans en faire partie (Mots clés, Résumé, Quatrième de couverture,
          À propos de l'auteur ; proposé d'office à l'import). Elle reste à sa place dans le sommaire, en italique, sans numéro ;
          tu la modifies comme un chapitre, mais elle n'est ni exportée, ni comptée dans la numérotation, ni prise comme voisine
          (Précédent, Suivant, Préparer pour mon IA, où une case permet de la compter). Change le type dans le chapitre.</li>
        <li><b>✎ Titre et auteur</b> : titre, sous-titre et, pour un <b>texte d'un autre auteur</b> (un classique à rendre en
          français d'aujourd'hui), l'auteur, l'édition source et le domaine public. Ils font la page de titre du livre exporté
          quand le fichier d'origine n'en a pas (livre importé d'un PDF).</li>
        <li><b>+ Section</b>, <b>✂ Couper</b>, <b>🗑 Retirer</b> : ajoute une section où tu veux (pour un texte d'un autre auteur,
          le modèle « Note sur cette édition » est proposé) ; coupe une section en deux au paragraphe choisi, la nouvelle prenant
          le début (placée avant, ex. un Avertissement) ou la suite. L'Origine est coupée au même endroit quand le paragraphe y
          est retrouvé ; les remarques suivent leur passage (tout se fait d'un coup : refusée, la coupe ne change rien). Seule une
          section créée dans l'atelier (sans Origine) se retire. Son onglet Origine propose <b>🔗 Reprendre une Origine</b> :
          coche les paragraphes du texte ancien restés dans une autre section (ex. à la fin de l'Introduction), ils passent dans
          celle-ci.</li>
        <li><b>📝 Notes</b> : pour chaque note, sa place dans le livre exporté, <b>bas de page</b> (par défaut) ou <b>fin du
          livre</b> ; « Toutes » règle tout le chapitre d'un clic.</li>
        <li><b>Texte d'un autre auteur</b> : l'Origine reste le texte ancien, le Travail devient la version d'aujourd'hui.
          L'onglet <b>Vis-à-vis</b> les met côte à côte, paragraphe par paragraphe ; <b>📝 Notes</b> dit aussi de qui est chaque note
          (auteur du texte, édition source, cette édition : « (N.d.É.) » à l'écran et dans Word) ; « Préparer pour mon IA » demande
          une version moderne sans changer le sens et joint le texte d'origine ; l'export propose aussi le <b>vis-à-vis</b>
          (tableau de deux colonnes).</li>
        <li><b>🏷 Fiche de publication</b> : mots clés (7 cases de 50 caractères), présentation (4 000 caractères), 3 catégories et
          l'ISBN de chaque format, remplis d'abord avec tes sections hors texte « Mots clés » et « Résumé ». Les limites sont
          celles de KDP et se règlent ; un dépassement est en rouge, rien n'est coupé. Copier la fiche (deux feuilles) la donne en texte.</li>
        <li><b>Versets</b> : un verset cité est un seul bloc, l'arabe puis ton interprétation. <b>+ Verset</b> : tape la référence
          (7:179), l'arabe est copié des données, écris ton interprétation ; « (7.179) » est ajouté à la fin. <b>ع+ Doubler</b> : retrouve
          les citations qui finissent par une référence sans leur arabe et le place au-dessus (tu décoches ce qui n'est pas un verset).
          « Préparer pour mon IA » donne l'arabe et la translittération des versets cités, et le lexique qui s'y rattache ; l'export Word
          garde le bloc (arabe à droite, police Amiri incluse dans le fichier).</li>
        <li><b>Remarques</b> (comme les commentaires de Word) : sélectionne un passage, puis « 💬 Remarque ». Le passage est surligné et
          la bulle se range dans la colonne Remarques (sur téléphone : pastille 💬 au bout du passage). Une remarque ne fait jamais
          partie du texte. Répondre (signé de ton nom ou « Claude »), Résoudre, Rouvrir ; un passage supprimé rend la remarque
          <b>orpheline</b>, à rattacher ou à résoudre. « Préparer pour mon IA » contient les remarques ouvertes ; « Coller la réponse de mon IA » ajoute
          ses réponses au fil et crée ses <b>nouvelles remarques</b> (bloc « Remarques de Claude » : <code>[N1] [Question] « passage » : texte</code>),
          signées Claude, sur leur passage ; type facultatif Changé, Question ou À vérifier, avec un filtre Type. Exporter : <b>Livre propre</b> ou <b>Version de relecture</b> (remarques en
          commentaires Word). À l'import, les commentaires Word du manuscrit deviennent des remarques.</li>
      </ul>`],
    ],
    '#/notes': [
      ['Mes Notes', `<ul>
        <li>La page <a href="#/notes">Notes</a> (connecté) garde tes notes <b>privées</b>, liées si tu veux à un verset, une racine,
          une entrée du lexique ou un article.</li>
        <li>« Publier dans les Discussions » fait d'une note une <b>discussion</b> (<a href="#/discussions">Discussions</a>, voir Aide).</li>
      </ul>`],
      ['Coller et joindre', `<ul>
        <li><b>Colle tout</b> dans une note : texte mis en forme (gras, listes, titres, liens), tableaux, images (réduites à 1600 px,
          rangées avec la note), et fichiers (PDF, Word, audio…) qui deviennent des <b>pièces jointes</b> (10 Mo, 10 par note).
          Images et pièces restent privées comme la note, et deviennent lisibles par tous quand tu la publies dans les Discussions.</li>
        <li>Ne passent pas : couleurs et polices (illisibles en thème sombre) ; les images d'un document copié depuis Word sur
          ordinateur (Word ne les donne pas au navigateur : copie chaque image, ou joins le fichier) ; un fichier copié dans
          l'app Fichiers de l'iPhone (utilise 📎 Joindre) ; images et fichiers hors connexion (le texte, oui).</li>
      </ul>`],
      ['Contexte et préparation pour mon IA', `<ul>
        <li><b>Contexte</b> (privé, même si la note est publiée) : versets, racines, entrées du lexique, sources (Biblio comprise), points
          à vérifier, recherches. « Enregistrer » le garde avec la note.</li>
        <li><b>Préparer pour mon IA</b> (Claude, GPT, Gemini, etc.) réunit la note et son contexte en un texte à copier, versets copiés des
          données ; <b>Transformer en article</b> (membres vérifiés) en fait un brouillon d'article, la note reste intacte.</li>
      </ul>`],
    ],
    '#/articles': [
      ['Articles', `<ul>
        <li>La page <a href="#/articles">La bibliothèque › Articles</a> présente les articles publiés : filtre par texte (titre, résumé et texte complet),
          famille et libellé ; « Afficher la suite » complète la liste. Les membres connectés commentent un article.</li>
        <li>« + Nouvel article » (membres vérifiés) : il reste <b>privé</b>, lu de toi et de l'administrateur, tant que tu ne le rends pas public.</li>
        <li>« + Lien d'article » (membres) : un article d'un autre site, ou un PDF, privé lui aussi jusqu'à sa publication par un modérateur.</li>
      </ul>`],
    ],
    '#/discussions': [
      ['Discussions', `<ul>
        <li>Les <a href="#/discussions">Discussions</a> réunissent les notes publiées : chacune est une <b>discussion</b> lisible par tous, auquel les membres
          répondent. Tu peux dépublier ton fil tant qu'il n'a pas de réponse d'un autre membre.</li>
      </ul>`],
    ],
    '#/temoignages': [
      ['Témoignages', `<ul>
        <li>La page <a href="#/temoignages">Témoignages</a> réunit des parcours personnels, lisibles par tous, les plus récents d'abord.</li>
        <li><b>Témoigner</b> : connecte-toi (courriel vérifié), puis « + Témoigner ». Le témoignage est publié tout de suite ;
          une ligne vide sépare les paragraphes.</li>
        <li><b>Masquer mon nom (publier en Anonyme)</b> : la page affiche « Anonyme » ; ni ton nom ni ton compte n'y figurent. Tu
          restes l'auteur : tu peux le modifier, et cocher ou décocher la case plus tard (chaque modification est gardée dans l'historique).</li>
        <li><b>Retirer mon témoignage</b> : il disparaît du site avec son historique ; c'est définitif. Un témoignage masqué par un
          modérateur ne peut plus être retiré par son auteur. Les modérateurs peuvent masquer ; l'administrateur peut supprimer.</li>
      </ul>`],
    ],
    '#/contact': [
      ['Contact', `<ul>
        <li>La page <a href="#/contact">Contact</a> est une boîte de messages propre au projet : on y écrit, on y répond, et
          les réponses t'attendent ici. <b>Aucun courriel n'est envoyé</b> (ni notification, ni infolettre).</li>
        <li><b>« + Ajouter un message »</b> (courriel vérifié) : « De » (ton nom, ou Anonyme), « À » (tous les visiteurs, membres
          connectés, modérateurs, administrateurs), objet et texte ; « Enregistrer le brouillon » ou « Envoyer ». Un message anonyme
          s'adresse à tous les visiteurs ; seul l'administrateur voit son auteur.</li>
        <li>Onglets : <b>Non lus</b> (un message redevient non lu à chaque nouvelle réponse, jusqu'à ce que tu l'ouvres),
          Réception, Envois (tes messages et brouillons), Répondus, Tous. Le nombre de non lus s'affiche sur le bouton ☰ du menu, et sur Contact.</li>
        <li>Modifier ou supprimer ton message tant que personne n'a répondu ; ta réponse, tant qu'elle est la dernière de la discussion.
          « Signaler » prévient les modérateurs (onglet Signalés), qui peuvent masquer ; l'administrateur peut supprimer.</li>
        <li>Pour écrire par courriel, hors de l'application : <a href="mailto:${courriel}">${courriel}</a>.</li>
      </ul>`],
    ],
    '#/apprendre': [
      ['Apprendre à lire', `<ul>
        <li><a href="#/apprendre">Apprendre à lire</a> (Iqraʾ, « lis », en arabe) s'adresse à tous, enfants compris : quatre étapes pour lire l'arabe du
          Coran, dans l'ordre ou non. <b>1. L'alphabet</b> (chaque lettre, son nom dit à voix haute, ses formes dans le mot) ;
          <b>2. Les voyelles</b> (longues, shadda et tanwin compris) ; <b>3. Écouter et choisir</b> (reconnaître une syllabe entendue
          parmi quatre) ; <b>4. Lire un verset</b> : <b>Lire</b> encadre chaque mot, <b>Normal</b> (mots à la suite, sans pause),
          <b>Mots</b> (courte pause entre les mots) ou <b>Syllabes</b> ; ⏸ met en pause,
          ▶ Reprendre repart du même mot ; toucher un mot fait partir (ou repartir) la lecture de ce mot ou syllabe par syllabe, avec
          la lecture et le sens sous chaque mot, puis le récitateur.</li>
        <li>Le bouton <b>🎓</b> de chaque verset (et « Lire ce verset mot à mot » dans la fiche d'un mot) ouvre cette étape sur le
          verset et lance la lecture mot à mot.</li>
        <li>Page d'un verset, « Interprétation mot à mot » (écoute pour les membres connectés) : <b>🔊</b> fait entendre un mot, <b>▶ Écouter le verset mot à mot</b>
          les enchaîne (pause, reprise, arrêt). Sons de Quran Foundation ; les liaisons d'une récitation n'y sont pas. La fiche d'un mot et
          « Lire un verset » (mot à mot) les font aussi entendre ; si le son ne vient pas, la voix de l'appareil prend le relais.</li>
        <li><b>Étoiles</b> : une par étape ouverte, jusqu'à trois pour « Écouter et choisir » selon le meilleur score (7 sur 10 : deux,
          10 sur 10 : trois). L'avancement est gardé dans le navigateur, sans compte.</li>
      </ul>`],
    ],
    '#/sons': [
      ['Les sons', `<p>Réflexion de l'auteur. Avec la définition retenue (une lettre suivie de fatha, kasra, damma ou soukoun),
        <b>un son est une syllabe</b>, et la syllabe à soukoun est la lettre elle-même : l'<b>atome premier</b> d'une langue.</p>
        <ul>
          <li>Par analogie avec les éléments chimiques, la lettre seule (soukoun) est un <b>proton</b>, un noyau.</li>
          <li>Ajoute une fatha, une kasra ou une damma : on obtient une syllabe, comme un <b>atome d'hydrogène</b> (ionisé, sans
            électron, ou avec un ou deux électrons).</li>
          <li>Plusieurs syllabes assemblées donnent des <b>mots</b> (des atomes différents) ; des mots assemblés, des <b>phrases</b>
            (des molécules) ; puis des <b>paragraphes</b> (des cellules) et un <b>texte</b>, construit comme un organe, un corps.</li>
        </ul>
        <p>C'est pour cette raison que le Coran se dit <span lang="ar">عَرَبِيّ</span> (ʿarabī) : une construction logique et sophistiquée.</p>
        <ul>
          <li>La page <a href="#/sons">Sons</a> a une fiche pour chacun des 28 sons de l'arabe et des 7 sons qui n'y existent pas
            (p, v, g, j, tch, gn, ng). Elle donne ses écritures (arabe, translittération, français, anglais, kabyle, tifinagh,
            phonétique), les langues qui ont ce son, des mots-exemples et les sons voisins.</li>
          <li><b>Syllabe</b> = une lettre suivie de fatha (a), kasra (i), damma (ou) ou soukoun. La shadda double la lettre
            (رَبِّ = ra·b·bi) ; le tanwin ajoute un n (كِتَابٌ = ki·tā·bu·n). La fiche montre chaque syllabe du son, son nombre
            dans le Coran et, sous elle, un mot du Coran qui la contient (surlignée) : ◀ ▶ passent d'un mot à l'autre (« 6 / 3 270 »),
            🔊 le fait entendre, 🎙 l'enregistre. Toucher le mot le cherche dans tout le Coran et ouvre la liste sur son verset.</li>
          <li>Le filtre trouve un son par n'importe quelle écriture (ح, ḥ, ħ, ⵃ, kh), une syllabe (ba, bou, ḥi) ou un
            mot-exemple (clavier). Les membres peuvent commenter chaque son.</li>
        </ul>`],
    ],
    '#/clavier': [
      ['Clavier parlant', `<ul>
        <li>Page <a href="#/clavier">⌨️ Clavier parlant</a> : un tableau au-dessus du clavier à l'écran. En mode <b>muet</b>, on écrit
          librement (conversion arabe ⇄ latin comprise). En mode <b>parlant</b>, une lettre arabe, française, kabyle ou tifinagh insère
          sa fiche sur une nouvelle ligne et dit son nom ; « Toutes les fiches » insère tout un alphabet.</li>
        <li><b>▶ Lire</b> part du curseur et surligne chaque syllabe dite (chaque mot pour le latin). La voix est celle de l'appareil
          (réglable dans « Voix et vitesse »), ou celle des membres quand il y en a ; le texte reste dans ton navigateur.</li>
      </ul>`],
    ],
    '#/voix': [
      ['Ma voix', `<ul>
        <li>Sur la fiche d'un son, 🔊 fait entendre une syllabe (la voix d'un membre s'il y en a une, sinon celle de l'appareil).
          Chaque enregistrement dure 10 secondes au plus ; il est public, signé, et nommé par sa langue et un numéro (fr_1, ar_12…) ;
          tu peux supprimer les tiens.</li>
        <li><b>Une seule fenêtre « Enregistrer ma voix »</b>, préremplie selon l'endroit d'où tu l'ouvres (page
          <a href="#/voix">🎙 Ma voix</a>, 🎙 d'une syllabe, d'une fiche, d'un verset, pastille d'un terme sélectionné). Trois modes :
          <b>Syllabes</b> (◀ ▶ parcourent les 196 syllabes, avec deux mots du Coran proposés ; lis la syllabe puis les mots, avec une
          courte pause entre chacun : la prise est découpée et chaque morceau devient un enregistrement) ;
          <b>Mots du Coran</b> (les mots défilent verset après verset ; la prise est le mot seul et ses syllabes l'accompagnent) ;
          <b>Libre</b> (tape ce que tu lis : syllabe, lettre, mot ou expression ; la langue et la nature sont reconnues, et le champ
          suivant se remplit seul : les mots d'une syllabe, les syllabes d'un mot).</li>
        <li><b>N'importe quel terme</b> : sélectionne-le dans la page (double-clic sur un mot), puis « 🎙 Enregistrer » dans le menu
          qui s'ouvre ; la fiche d'un mot a aussi 🔊 🎙 sur le mot et sur chacune de ses syllabes.</li>
      </ul>`],
    ],
    '#/moi': [
      ['Mon compte', `<ul>
        <li>Bouton <b>👤</b> en haut à droite (à la place de « Se connecter » une fois connecté) : ton nom et ton statut ; <b>Mon
          compte</b> pour changer ton nom affiché, ton courriel ou ton mot de passe (visibles de toi seul) ; <b>Se déconnecter</b>.
          Un « ! » sur le bouton : nom à choisir ou courriel à vérifier.</li>
        <li><b>Nom affiché</b> : unique parmi les membres, un changement tous les 30 jours. Tes contenus déjà publiés gardent l'ancien nom.</li>
        <li><b>Courriel</b> : un lien est envoyé à la nouvelle adresse ; le changement n'a lieu qu'après le clic, puis tu te
          reconnectes. <b>Mot de passe</b> : l'actuel est demandé.</li>
        <li><b>Supprimer mon compte</b> : définitif. Ce qui est privé est effacé ; ce que tu as publié reste, signé de ton
          nom, ou s'efface aussi si tu le choisis. Télécharge d'abord ce que tu veux garder. Ton nom te reste réservé :
          recrée un compte avec le même courriel, vérifie-le, puis reprends-le dans Mon compte ; tes contenus te reviennent.</li>
      </ul>`],
      ['Qui suis-je', `<ul>
        <li>Ton profil public, lisible par tous, visiteurs compris : ton nom, ta date d'inscription, ta présentation et tes
          contributions publiques. On l'ouvre en cliquant une mention <b>@Nom</b> ou la signature d'un contenu.
          Le courriel et le mot de passe n'y figurent jamais.</li>
      </ul>`],
    ],
    '#/notifications': [
      ['Notifications', `<ul>
        <li>La <b>cloche 🔔</b>, en haut à droite, montre le nombre de notifications non lues ; elle ouvre la page
          <a href="#/notifications">Notifications</a>. Tu y es prévenu d'une mention, d'une réponse à ta discussion ou à ton message, d'un
          commentaire sur ton article ou ta racine, et, si tu le veux, d'une nouvelle interprétation. Un clic ouvre le contenu et
          marque la notification comme lue ; « Tout marquer comme lu » vide la cloche. Les notifications de plus de 30 jours s'effacent.</li>
        <li><b>Réglages</b> (Mes réglages › Notifications) : choisir les types voulus ou tout couper, et activer les notifications
          <b>sur cet appareil</b>, même application fermée. Sur iPhone et iPad (iOS 16.4 ou plus récent), il faut d'abord
          installer l'application (voir « Installer l'application » sous Aide).</li>
        <li>Un message privé ne montre jamais son texte dans la notification de l'appareil.</li>
        <li><b>Mentions</b> : dans un commentaire, une note, une réponse, un message ou un témoignage, tape <b>@</b> puis le début d'un
          nom ; choisis dans la liste (↑ ↓, Entrée ou Tab ; Échap pour fermer). La mention devient un lien vers le profil, et la
          personne est prévenue. Dix mentions au plus par texte.</li>
      </ul>`],
    ],
    '#/tafsir/donnees': [
      ['Mes données', `<ul>
        <li>La page <a href="#/tafsir/donnees">Mes données</a> réunit tes interprétations Tanzil, ta récitation, l'export et l'import.</li>
        <li><b>Interprétations Tanzil</b> : trois au plus, venues de tanzil.net, proposées dans le menu des interprétations (aussi pour les visiteurs).</li>
        <li><b>Ma récitation</b> : tes fichiers ou ton lien (voir « Écouter le Coran » sous Rechercher un mot ou un verset).</li>
        <li><b>Exporter</b> (connecté) : tes interprétations dans un fichier texte qui porte ton nom (« Amha Nathali - Versets.txt »,
          « Amha Nathali - Lexique.txt ») : une ligne <code>sourate|verset|texte</code> par verset (format tanzil),
          <code>clé|texte</code> par entrée du lexique (texte vide = « à étudier »). Aucune encore ? Le fichier est vide : un modèle à
          remplir. Celles d'un autre membre se demandent à l'auteur.</li>
        <li><b>Importer</b> (courriel vérifié) : tes interprétations depuis un tel fichier, après un aperçu ; une interprétation déjà
          publiée est remplacée par une nouvelle version (l'ancienne reste dans l'historique). Le fichier doit porter <b>ton nom exact</b>.</li>
      </ul>`],
    ],
    '#/aide': [
      ['Aide', `<ul>
        <li>Cette page : la <b>carte du menu</b> en tête (chaque nom ouvre sa page), puis une section par rubrique du menu, avec les
          mêmes noms et dans le même ordre. Le sommaire fait défiler sans changer d'adresse. Pour la façon de travailler, vois la
          <a href="#/aide/faq">FAQ</a> : méthode de Tafsir et questions fréquentes.</li>
      </ul>`],
      ['Méthode', `<ul>
        <li>La page <a href="#/aide/faq?methode">FAQ › Méthode de Tafsir</a> : comment chercher le sens d'un mot dans ses occurrences, en six étapes ;
          « Je veux… », la marche à suivre pour chaque besoin (interpréter, proposer, témoigner…) ; et les questions fréquentes.</li>
      </ul>`],
      ['Éditeur', `<ul>
        <li>Partout où tu écris (commentaire, réponse, interprétation, témoignage, Biblio, message, présentation, note, article), la
          même barre se place au-dessus du texte : <b>↶</b> annuler et <b>↷</b> rétablir (Ctrl+Z et Ctrl+Y ; ⌘Z et ⇧⌘Z sur Mac et
          iPhone avec clavier), <b>@</b> mentionner un membre (il est prévenu), <b>+ Verset</b> insérer une référence (2:255 ou
          2:255-257), <b>🗑</b> tout effacer (↶ remet le texte), <b>Copier</b> (deux feuilles : le texte, avec les images et les liens des pièces jointes dans une note). Notes et Articles ajoutent G, I, listes, citation,
          lien, 🖼 Image, 📎 Joindre et <b>⌫</b> (effacer la mise en forme). Une copie de secours est gardée sur l'appareil pendant l'écriture.</li>
        <li><b>Chaque ligne prend le sens de sa première lettre</b> : arabe à droite, français à gauche, même dans un seul texte ;
          une ligne qui mêle les deux suit sa première lettre.</li>
        <li>Les renvois 3:14, r:3.14, r:رحم, p50, m:… deviennent des liens à l'affichage.</li>
      </ul>`],
      ['Clavier arabe', `<ul>
        <li>L'icône de clavier, collée à chaque champ de saisie, ouvre un <b>clavier arabe</b> compact ; le clavier du téléphone est
          alors masqué. Dans une fenêtre, le clavier se place devant elle.</li>
        <li>Le clavier est fixe, en bas de l'écran. Barre du haut : <b>↶</b> annule,
          <b>↷</b> rétablit, <b>🗑</b> efface tout le champ (↶ le remet) ; <b>×</b> ferme le clavier arabe et rend le clavier habituel.</li>
        <li>Les lettres arabes sont en <b>ordre alphabétique</b>, de droite à gauche. Un toucher écrit la touche ; un
          <b>appui long</b> sur une touche au <b>coin coloré</b> ouvre ses autres formes : glisse puis relâche, ou touche celle
          voulue (à la souris, le clic droit les ouvre aussi). ا : أ إ آ ء ئ ؤ ٱ ; ه : ة ; ي : ى ئ ; و : ؤ ; ل : لا لأ لإ لآ ;
          la fatha (ـَ) : les autres voyelles et signes, et le trait ـ. La shadda a sa touche.</li>
        <li>Rangée du bas : <b>123</b> chiffres, ponctuation et symboles (le même bouton, devenu <b>أبج</b>, revient aux
          lettres) ; <b>:</b> et <b>@</b> sont toujours là (verset, mention d'un membre) ; <b>+</b> sépare des termes de recherche ; <b>⌫</b> efface ; <b>↵</b> lance la recherche (ou passe à la ligne dans un texte).</li>
        <li><b>Déplacer le curseur</b> : glisse le doigt sur la <b>barre d'espace</b> (gauche, droite, haut, bas), ou touche les
          flèches <b>← ↑ ↓ →</b> (maintenir pour répéter).</li>
        <li>Les <b>chiffres arabes</b> (٠١٢…) tapés ou collés deviennent 0-9 : les renvois et la recherche les reconnaissent.</li>
        <li><b>abc</b> passe au <b>clavier latin</b> (translittération ; <b>أبج</b> revient à l'arabe). <b>⇧</b> : majuscule pour la
          lettre suivante ; deux appuis rapprochés (<b>⇪</b>) : majuscules verrouillées. Chaque touche rappelle en petit la lettre
          arabe qu'elle donne ; par appui long : t → th ث, tt ط ; d → dh ذ, ddh ض ; k → kh خ ; c → ch ش ; g → gh غ ; h → hh ه ;
          s → ss ص ; z → zz ظ. Autres formes :
          e ع, ç ص, à أ, â آ, ã ٱ, i إ, ô ؤ, î ئ, ā ى, ẗ ة, ʾ ء, # shadda.</li>
        <li>Le clavier <b>suit la langue du mot où se trouve le curseur</b>. <b>Conversion</b> (<b>ع→a</b> ou <b>a→ع</b>) : sur la
          sélection, sinon sur le seul mot où se trouve le curseur, jamais sur tout le champ.</li>
      </ul>`],
      ['Ampoules et filtres', `<ul>
        <li>L'<b>ampoule</b> d'un champ ou d'un titre ouvre une courte aide (exemples, renvois,
          règles) ; elle s'affiche devant tout, fenêtres comprises. Au bout de chaque filtre, <b>12 / 357</b> : éléments affichés / total.</li>
        <li><b>Filtres des listes</b> : le terme tapé est <mark class="surligne-filtre">surligné</mark> (sans tenir compte des majuscules,
          des accents ni des voyelles arabes) ; l'élément ouvert depuis une liste filtrée le surligne aussi, et le filtre est gardé au retour.</li>
        <li>Les flèches <b>← →</b> (en-tête et bas de page) reviennent à la page précédente ou suivante ; chaque fenêtre se ferme par <b>×</b> ou Annuler. <b>⟳</b> actualise la page.</li>
      </ul>`],
      ['Hors connexion', `<ul>
        <li>Le <b>Coran</b> (texte, mot à mot, racines, recherche) et <b>iqraʾ</b> marchent sans connexion une fois gardés
          (<a href="#/apropos">À propos</a> › Installer et lire sans réseau ; d'office dans l'application installée).</li>
        <li>Articles, témoignages, notes, discussions et commentaires <b>déjà lus</b> (ou gardés) restent lisibles sans réseau.</li>
        <li>Tes <b>notes</b> et <b>commentaires</b> écrits sans réseau partent seuls au retour de la connexion (compteur ⏳ en haut) ;
          un témoignage ou un message reste gardé sur l'appareil, à envoyer une fois connecté.</li>
        <li>Les récitateurs d'EveryAyah, un lien personnel et les voix des membres demandent le réseau ; ta récitation réglée sur
          l'appareil marche sans réseau ; la voix de synthèse dépend de l'appareil.</li>
      </ul>`],
      ['Installer l\'application', `<ul>
        <li>Alfamous s'installe comme une application, avec son icône sur l'écran d'accueil d'un téléphone, d'une tablette ou d'un
          ordinateur. Le bouton <b>Installer</b> (bandeau de l'accueil, ou À propos) s'adapte à l'appareil ; il disparaît dans
          l'application installée.</li>
        <li><b>iPhone, iPad</b> (Safari, Chrome) : bouton Partager, puis « Sur l'écran d'accueil », puis Ajouter. C'est aussi ce qui
          permet les notifications sur l'appareil (iOS 16.4 ou plus récent).</li>
        <li><b>Android, ordinateur</b> (Chrome, Edge) : bouton Installer, ou menu du navigateur, « Installer l'application ».</li>
      </ul>`],
    ],
    '#/apropos': [
      ['À propos', `<ul>
        <li>La page <a href="#/apropos">À propos</a> : le mot maître (chokr et kofr), la mission d'Alfamous, comment y prendre part,
          installer l'application et lire sans réseau, sources et remerciements.</li>
      </ul>`],
    ],
    '#/membres': [
      ['Membres (admin)', `<ul>
        <li>La page <a href="#/membres">Membres</a> (administrateurs seulement) : la liste des inscrits, leurs contributions, leurs
          noms précédents et le changement de niveau (bloqué, membre, modérateur, admin) avec confirmation et journal.</li>
      </ul>`],
    ],
  };
}

export function rubriquesAide(options) {
  const textes = detailsAide(options);
  const expliquees = new Set();
  return RUBRIQUES.map((r) => {
    const commandes = [];
    const renvois = [];
    for (const adr of r.cmds) {
      const s = serviceDe(adr);
      const c = { adr, titre: s.titre, ico: s.ico, desc: s.desc, role: s.role, ancre: `cmd${adr.replace(/[^a-z]+/gi, '-')}`.replace(/-$/, '') };
      if (expliquees.has(adr)) renvois.push(c);
      else { expliquees.add(adr); commandes.push({ ...c, details: textes[adr] || [] }); }
    }
    return { id: r.id, icone: r.ico, titre: r.nom, aide: r.aide, commandes, renvois };
  });
}
