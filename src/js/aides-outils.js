// Infobulles des champs (maquette docs/maquettes/champs-alleges.html, validée le 30 nov. 2026) : fonctions pures.
//  - quelle aide pour quel champ (attribut data-aide, sinon déduite du champ) et quelle icône ;
//  - le texte du compteur « affichés / total » des filtres ;
//  - les textes d'aide eux-mêmes (HTML fixe, sans donnée saisie : rien à échapper).
// Les explications longues quittent les champs et leurs abords pour ces infobulles ; le détail reste dans l'onglet Aide.
import { LIMITES_TEMOIGNAGE } from './temoignages-outils.js';
import { LIMITES_BIBLIO } from './biblio-outils.js';
import { PRESENTATION_MAX } from './profil-outils.js';

// Icônes au trait, dans le style de l'icône du clavier (clavier.js).
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${d}</svg>`;
export const ICONES_AIDE = {
  ampoule: svg('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z"/>'),
};

// ---------- Morceaux communs ----------
const RENVOIS = `<p><b>Renvois</b> (deviennent des liens) :</p>
  <table>
    <tr><td><code>3:14</code> · <code>2:255-257</code></td><td>un ou des versets (aussi <code>r:3.14</code>)</td></tr>
    <tr><td><code>r:1</code></td><td>une sourate</td></tr>
    <tr><td><code>p50</code></td><td>une page</td></tr>
    <tr><td><code>r:<span lang="ar">رحم</span></code></td><td>une racine</td></tr>
    <tr><td><code>m:<span lang="ar">رحم</span>+<span lang="ar">سلم</span></code> · <code>m:abc+xyz</code></td><td>une recherche de mots</td></tr>
  </table>`;
const EDITEUR = `<ul><li><b>↶ ↷</b> annuler, rétablir (Ctrl+Z, Ctrl+Y) ; <b>🗑</b> tout effacer (↶ remet) ; <b>Copier</b> (deux feuilles : texte, images et liens des pièces jointes) ; <b>⌫</b> effacer la mise en forme.</li>
  <li>Chaque ligne prend le sens de sa première lettre : arabe à droite, français à gauche.</li>
  <li>⌨ ouvre le clavier arabe ; <b>@</b> mentionne un membre.</li>
  <li>Le <b>Contexte</b> (privé) garde versets, racines, sources, points à vérifier. <a href="#/aide">Aide</a> : « Écrire ».</li></ul>`;
const MENTIONS = '<p><b>Mentions</b> : <code>@</code> puis le début d\'un nom ; choisis dans la liste (↑ ↓, Entrée). Le nom devient un lien vers son profil ; la personne n\'est pas prévenue.</p>';
const REGLE_OR = '<p>Règle d\'or : le sens se déduit des occurrences du Coran.</p>';
const plie = 'sans tenir compte des majuscules, des accents ni des voyelles arabes';
const SURLIGNE = '<li>Le terme est <mark class="surligne-filtre">surligné</mark> ; l\'élément ouvert le surligne aussi, et le filtre est gardé au retour.</li>';
const COMPTEUR = '<li>Au bout du champ : <b>affichés / total</b>.</li>';
const filtre = (titre, ou, { accents = true, plus = '' } = {}) => ({
  titre,
  html: `<ul><li>Cherche dans ${ou}.</li><li>${accents ? `Sans tenir compte des majuscules, des accents ni des voyelles arabes.` : 'Sans tenir compte des majuscules.'}</li>
    ${SURLIGNE}${plus}${COMPTEUR}</ul>`,
});

// ---------- Les aides ----------
export const AIDES = {
  recherche: {
    titre: 'Comment chercher',
    html: `<div class="exemples">${['2:255', '2:255-257', '3.1', '3.1-2', '2.87 5.46 1.2-5', '19', 'p 50', '36 جرم', 'رحم', 'رحم غفر', 'رحمن رحيم', 'r:كتب', 'sabr']
      .map((q) => `<button type="button" data-exemple="${q}"${/[؀-ۿ]/.test(q) && !q.includes(':') ? ' lang="ar"' : ''}>${q}</button>`).join('')}</div>
      <ul>
        <li>Un verset, une sourate, une page, des mots en arabe ou en lettres latines, des racines.</li>
        <li>Verset : <code>3:1</code> ou <code>3.1</code> ; plusieurs versets : <code>3:1-2</code> ou <code>3.1-2</code>.</li>
        <li>Plusieurs versets d'un coup : <code>2.87 5.46 1.2-5 3:14</code> (espace ou <code>+</code>), affichés dans cet ordre ; un verset qui n'existe pas est nommé. Avec un mot ou une racine en plus, les références se croisent avec lui (voir plus bas).</li>
        <li>Plusieurs termes (espace ou <code>+</code>) : les versets contiennent <b>tous</b> les termes.</li>
        <li>En arabe, chaque terme est jugé à part : racine connue sans voyelle, sinon mot (<code>قول الكتاب</code> : racine et mot). Avec « mots entiers », tout est cherché comme mots.</li>
        <li>Une référence avec un mot (<code>36 جرم</code>, <code>p 50 جرم</code>) : seulement les versets de la sourate, du verset ou de la page qui contiennent le mot ou la racine.</li>
        <li><code>r:</code> force la racine, <code>m:</code> le mot. En arabe, les lettres ا و ي non tapées sont ignorées (avec « mots entiers », toutes les lettres comptent) ; une lettre sans voyelle accepte toutes les voyelles ; la shadda double la lettre.</li>
        <li>Le champ cherche dans 📖 <b>le Coran</b> ; si rien ne s'y trouve, il cherche dans 💬 <b>les interprétations</b> (membres et tes interprétations Tanzil), et un bouton propose 🌳 <b>le lexique</b>.</li>
        <li>Entrée, ou la flèche → dans le champ, lance la recherche. La <b>roue …</b> ouvre tes réglages. Sur l\'accueil, <b>Écouter ma récitation</b> ▶ lit le passage écrit. Le <b>menu …</b> de la barre du bas (les quatre carrés) mène aux autres pages.</li>
        <li>Mots <b>entiers</b> et mots <b>contigus</b> : cases sous le champ (grisées pour Le lexique).</li>
      </ul>`,
  },
  'filtre-sourates': {
    titre: 'Filtrer les sourates',
    html: `<ul><li>Par numéro (<code>18</code>), par nom en lettres latines (<code>kahf</code>, <code>kawthar</code> ou <code>kawtar</code>)
      ou en arabe (<span lang="ar">الكهف</span>, <span lang="ar">كهف</span>).</li>
      <li><b>Entrée</b> ouvre la première sourate affichée.</li><li>Une saisie faite dans la recherche principale (menu … de la barre du bas) arrive ici.</li>${COMPTEUR}</ul>`,
  },
  'filtre-lexique': filtre('Filtrer le lexique', 'les clés et le texte des interprétations',
    { plus: '<li>Se combine avec les boutons Racines du Coran et Expressions.</li><li>Une saisie faite dans la recherche principale (menu … de la barre du bas) arrive ici.</li>' }),
  'filtre-tafsir': filtre('Filtrer les interprétations', 'le nom de la sourate, les noms des auteurs et le texte des interprétations',
    { plus: '<li>Un nombre seul (<code>2</code>) garde une sourate ; <code>2:255</code> ou <code>2.255</code>, un verset.</li><li>Se combine avec le menu Auteur.</li>' }),
  serie: {
    titre: 'Enregistrer en série',
    html: `<ul><li><b>Syllabes</b> : ◀ ▶ parcourent les 196 syllabes : chaque lettre avec fatha, fatha longue, kasra, kasra longue, damma, damma longue, soukoun.</li>
      <li><b>Mots du Coran</b> : ◀ ▶ parcourent les mots, verset après verset (« Verset » pour y aller) ; lis le mot seul ; ses syllabes l'accompagnent.</li>
      <li>Syllabe et mots sont préremplis (mots du Coran) ; modifie-les au besoin.</li>
      <li>● Enregistrer, puis lis <b>la syllabe, puis chaque mot</b>, avec une pause d'une demi-seconde entre chacun ; ■ Arrêter.</li>
      <li>La prise est découpée sur les pauses : écoute chaque morceau (▶), puis Envoyer. La syllabe et chaque mot deviennent des enregistrements à part (ar_1, ar_2…).</li>
      <li>Après l'envoi, la fenêtre passe à la syllabe suivante.</li></ul>`,
  },
  voix: {
    titre: 'Enregistrer ma voix',
    html: `<ul><li>Tape ce que tu lis : une syllabe, une lettre, un mot ou une expression. La langue et la nature sont reconnues ; pour un mot arabe, ses syllabes se remplissent seules.</li>
      <li>Pour une syllabe : dites-la, puis un mot où on l'entend (« k comme dans clavier »).</li>
      <li>10 secondes au plus ; réécoute avant d'envoyer, ou recommence.</li>
      <li>Le fichier est nommé par sa langue et un numéro (fr_1, ar_12).</li>
      <li>L'enregistrement est <b>public</b> et signé de ton nom ; tu peux le supprimer.</li></ul>`,
  },
  'filtre-sons': {
    titre: 'Chercher un son',
    html: `<ul><li>Par n'importe quelle écriture du son : arabe (<span lang="ar">ح</span>), translittération (<code>ḥ</code>),
      phonétique (<code>ħ</code>), tifinagh (<code>ⵃ</code>), kabyle (<code>ɛ</code>), français (<code>kh</code>, <code>ch</code>).</li>
      <li>Par syllabe : <code>ba</code>, <code>bou</code>, <code>bā</code>, <code>ḥi</code> ouvre la fiche sur cette syllabe.</li>
      <li>Par mot-exemple : <code>clavier</code> → k.</li>${COMPTEUR}</ul>`,
  },
  tableau: {
    titre: 'Clavier parlant',
    html: `<ul><li><b>Muet</b> : on écrit librement ; le bouton de conversion du clavier passe un mot de l'arabe au latin et inversement.</li>
      <li><b>Parlant</b> : une lettre arabe, française, kabyle ou tifinagh insère sa fiche (syllabes, équivalents, exemples) et dit son nom.
        Voyelles, signes et espace s'écrivent normalement.</li>
      <li><b>▶ Lire</b> : à partir du curseur, chaque syllabe arabe (chaque mot latin) est dite et surlignée ; <b>■</b> arrête.</li>
      <li>Le texte reste dans ce navigateur jusqu'à « Effacer ».</li></ul>`,
  },
  'filtre-articles': filtre('Filtrer les articles', 'le titre, le résumé et le texte complet des articles affichés (un extrait montre le passage trouvé dans le texte)',
    { plus: '<li>Se combine avec la famille et le libellé choisis ; « Afficher la suite » complète la liste.</li>' }),
  'filtre-notes': filtre('Filtrer mes notes', 'le titre, le texte et la cible (verset, racine, entrée du lexique) de tes notes',
    { plus: '<li>Tes notes privées ne sont visibles que par toi.</li>' }),
  'filtre-forum': filtre('Filtrer les discussions', 'le titre, le texte, les réponses, l\'auteur et la cible des discussions'),
  'filtre-biblio': filtre('Filtrer la biblio', 'le titre, les auteurs, le résumé, l\'utilité et les liens (versets, racines, lexique)',
    { plus: '<li>Se combine avec le type et la langue.</li>' }),
  'filtre-temoignages': filtre('Filtrer les témoignages', 'le titre, le texte et la signature des témoignages affichés',
    { accents: false, plus: '<li>« Afficher la suite » complète la liste.</li>' }),
  'filtre-contact': filtre('Filtrer les messages', 'le nom, l\'objet, le texte et les réponses',
    { plus: '<li>Dans l\'onglet choisi (Non lus, Réception, Envois…).</li>' }),
  'filtre-membres': filtre('Filtrer les membres', 'le nom, les anciens noms, le courriel et le niveau',
    { plus: '<li>Se combine avec les boutons Admins, Modérateurs, Bloqués…</li>' }),
  filtre: filtre('Filtrer la liste', 'la liste affichée'),

  commentaire: {
    titre: 'Écrire un commentaire',
    html: `${RENVOIS}${MENTIONS}<p><b>Publication</b> : tout de suite, signée de ton nom. Tu pourras le modifier
      (avec historique), pas le supprimer.</p>`,
  },
  interpretation: {
    titre: 'Écrire une interprétation',
    html: `${REGLE_OR}${RENVOIS}${MENTIONS}<p><b>Publication</b> : tout de suite, signée de ton nom. Tu pourras la modifier
      (avec historique), pas la supprimer.</p>`,
  },
  'lexique-nouvelle': {
    titre: "Clé de l'entrée",
    html: `<p>Tape ou change la clé (mot, racine ou expression ; les voyelles sont retirées) : elle est vérifiée à chaque
      changement et la fiche de cette entrée s'affiche dessous. Des <b>suggestions</b> (entrées de tous les auteurs) s'ouvrent
      sous le champ : ↑ ↓ puis Entrée, ou un clic. Si l'entrée existe, tu vois les interprétations de tous les auteurs ; si
      tu en as déjà une, « Modifier la tienne » (l'ancienne version reste dans l'historique). Ce que tu écris pour une clé
      reste en brouillon si tu en changes.</p>
      ${REGLE_OR}${RENVOIS}<p><b>Publication</b> : tout de suite, signée de ton nom.</p>`,
  },
  article: {
    titre: 'Écrire un article',
    html: `${EDITEUR}<ul><li><b>+ Verset</b> : l'arabe et la translittération copiés des données ; le verset va aussi au contexte.</li>
      <li><b>📄 Importer</b> : Word, HTML, Markdown ou texte. <b>HTML</b> : le code ; ↶ ↷ 🗑 et Copier agissent alors sur le code.</li>
      <li>Un fichier collé (PDF…) est rangé dans le contexte (privé).</li></ul>`,
  },
  note: {
    titre: 'Écrire une note',
    html: `<p>La note reste <b>privée</b> (visible par toi seul) tant que tu ne la publies pas dans les Discussions.</p>
      <p><b>Colle tout</b> : texte mis en forme, tableaux, images (réduites, rangées avec la note) ; un fichier (PDF, Word…)
      devient une pièce jointe. <b>📎 Joindre</b> sur iPhone pour un fichier de l'app Fichiers. Couleurs et polices ne sont pas
      reprises.</p>${EDITEUR}${RENVOIS}${MENTIONS}`,
  },
  reponse: {
    titre: 'Répondre',
    html: `${RENVOIS}${MENTIONS}<p><b>Publication</b> : tout de suite, signée de ton nom ; modifiable avec historique.</p>`,
  },
  message: {
    titre: 'Écrire un message',
    html: `<ul><li>Personne ne reçoit de courriel : le message attend ses lecteurs dans Contact.</li>
      <li>Le brouillon n'est visible que par toi (onglet Envois).</li>
      <li>Après l'envoi : modifier ou supprimer tant que personne n'a répondu.</li></ul>${MENTIONS}`,
  },
  'message-reponse': {
    titre: 'Répondre au message',
    html: `<ul><li>Aucun courriel n'est envoyé : la réponse attend ses lecteurs dans Contact.</li>
      <li>Modifiable ou supprimable tant qu'elle est la dernière de la discussion.</li></ul>${MENTIONS}`,
  },
  temoignage: {
    titre: 'Écrire un témoignage',
    html: `<ul><li>De ${LIMITES_TEMOIGNAGE.texteMin} à ${LIMITES_TEMOIGNAGE.texteMax.toLocaleString('fr-CA')} caractères ; une ligne vide sépare les paragraphes.</li>
      <li>« Masquer mon nom » : la page affiche « Anonyme » ; tu restes l'auteur et peux le modifier.</li>
      <li>Publié tout de suite ; chaque modification est gardée dans l'historique.</li></ul>${MENTIONS}`,
  },
  'biblio-resume': {
    titre: 'Le résumé',
    html: `<ul><li>${LIMITES_BIBLIO.resumeMin} caractères au moins.</li>
      <li>De quoi ça traite, ce que ça apporte, ses limites.</li>
      <li>Ta proposition reste visible de toi seul (et des modérateurs) jusqu'à sa publication ; tu peux la modifier d'ici là.</li></ul>`,
  },
  'biblio-liens': {
    titre: 'Liens',
    html: `<ul><li>Un verset (<code>2:153</code>), une racine en arabe (<span lang="ar">صبر</span>), ou <code>lexique:</code> suivi d'une entrée du lexique, ou <code>a:</code> suivi de l'adresse d'un article d'Alfamous (par exemple <code>a:mon-article</code>) : la fiche s'affiche alors au bas de cet article, dans « À voir, à écouter ».</li>
      <li>Séparés par « · » ou une virgule.</li></ul>`,
  },
  presentation: {
    titre: 'Qui suis-je',
    html: `<ul><li>Ta présentation est <b>visible par tous</b>, visiteurs compris, sur ton profil.</li>
      <li>N'y mets ni courriel ni téléphone : ils restent privés dans « Mon compte ».</li>
      <li>Modifiable quand tu veux ; ${PRESENTATION_MAX.toLocaleString('fr-CA')} caractères au plus.</li></ul>${RENVOIS}${MENTIONS}`,
  },
  ecrire: { titre: 'Écrire', html: `${RENVOIS}${MENTIONS}` },
  'atelier-commentaires': { titre: 'Mes commentaires', html: '<p>Ta propre note pour ton IA : ce que tu cherches, ce que tu as déjà compris, une consigne (par exemple « compare avec tel verset »). Elle est ajoutée au dossier telle que tu l’écris, après le texte à étudier. 5 000 caractères au plus.</p>' },
  'atelier-source': {
    titre: 'Le texte à étudier',
    html: `<ul><li>Colle ton texte, écris-le ou dicte-le ; tu peux aussi <b>déposer un fichier</b> Word, PDF, texte ou Markdown : son texte arrive ici, et tu peux le modifier.</li>
      <li>Si le champ contient déjà du texte, l’application te demande si tu veux <b>ajouter à la suite</b> (tu peux ainsi réunir plusieurs articles, notes, pages ou fichiers) ou <b>remplacer</b>. Dans les deux cas, le titre du document est placé en tête de son texte (il n’y a pas de champ « Titre » : le titre du dossier est la première ligne de ton texte).</li>
      <li>60 000 caractères au plus. Un texte plus long n’est jamais coupé en silence : tu es prévenu.</li>
      <li>Le texte reste sur ton appareil, 7 jours, si tu quittes la page par erreur.</li></ul>`,
  },
  'atelier-adresse': { titre: 'Adresse de la page', html: '<p>L’adresse complète d’une page web publique, qui commence par https://. Le serveur en lit le texte (sans les menus ni les images) et le met dans le champ « texte source », où tu peux le corriger. Une page réservée aux membres ou chargée par script ne peut pas être lue : colle alors son texte.</p>' },
};

// Quelle aide pour ce champ ? d = { tag, type, name, aide (data-aide), id } ; null = aucune.
//  - data-aide="non" : aucune ; data-aide="<clé>" : cette aide ;
//  - le champ de recherche principal (#requete) : « recherche » ;
//  - un champ de type « search » : filtre générique ; une zone « texte » : écriture générique.
export function aideDe(d) {
  if (d.aide === 'non') return null;
  if (d.aide) return AIDES[d.aide] ? d.aide : null;
  if (d.id === 'requete') return 'recherche';
  if (d.tag === 'INPUT' && d.type === 'search') return 'filtre';
  if (d.tag === 'TEXTAREA' && d.name === 'texte') return 'ecrire';
  return null;
}

// Icône d'une aide : l'ampoule partout (la loupe des filtres l'a quittée le 30 nov. 2026, le « ? » de la recherche
// principale le 6 déc. 2026, par cohérence).
export function iconeDe() {
  return 'ampoule';
}

// Ampoule d'un titre de page (demande de l'auteur, 6 déc. 2026 : toujours une ampoule plutôt qu'un long descriptif).
// À poser dans <div class="titre"> juste après le <h1> ; un clic ouvre la bulle (aides.js). html : texte fixe de
// l'application (jamais une donnée saisie).
// Ligne sous le titre d'une page : renvoi vers la bibliothèque (toutes les ressources partagées).
export const lienBibliotheque = (debut = '') => `<p class="aide">${debut}Toutes les ressources (articles, livres, audio, vidéos, images, sites) : <a href="#/biblio">La bibliothèque</a>.</p>`;

export function ampouleTitre(titre, html) {
  return `<button type="button" class="bouton-aide ampoule ampoule-titre" data-ampoule title="À savoir sur cette page" aria-label="À savoir : ${titre}"
    aria-expanded="false" aria-controls="infobulle-champ">${ICONES_AIDE.ampoule}</button><template class="ampoule-contenu" data-titre="${titre}">${html}</template>`;
}

// Règle de l'auteur (26 déc. 2026) : une ampoule au plus par ligne ou par bloc de choix. Rend les éléments de `racine`
// qui portent deux ampoules ou plus (enfants directs) : la liste doit rester vide (tests/ampoules.test.mjs).
export function ampoulesEnDouble(racine) {
  const parents = new Map();
  racine.querySelectorAll('.bouton-aide.ampoule').forEach((b) => { const p = b.parentElement; parents.set(p, (parents.get(p) || 0) + 1); });
  return [...parents].filter(([, n]) => n > 1).map(([p]) => p);
}

// Compteur d'un filtre : « 12 / 357 » ; « actif » quand le filtre retire des éléments ; « + » quand la liste
// n'est pas entièrement chargée (bouton « Afficher la suite »).
export function texteCompte(affiches, total, { plus = false } = {}) {
  const t = `${total}${plus ? '+' : ''}`;
  return {
    texte: `${affiches} / ${t}`,
    actif: affiches < total,
    titre: `${affiches} affiché${affiches > 1 ? 's' : ''} sur ${t}`,
  };
}
