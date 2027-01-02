// Liste unique des services (lot J, 14 déc. 2026 ; accueil « Je peux aussi… », 2 janv. 2027).
// Une seule liste donne les droits des lignes de l'accueil, le menu ☰, le pied de page et l'Aide : mêmes adresses et
// mêmes droits partout. Le menu et l'Aide suivent les rubriques (RUBRIQUES, 31 déc. 2026),
// où une même page peut figurer plusieurs fois ; le pied suit PIED. Une page ajoutée ici doit entrer dans une rubrique
// (le test l'exige). Fonctions pures (sans DOM ni Firebase) : tests/services.test.mjs.
//
// Champs d'un service :
//   ico, titre, desc  ce que montre le menu ;  adr  l'adresse ouverte ;
//   role    qui le voit : visiteur (défaut) < membre < modo < admin, d'après le niveau du compte (docs/DROITS.md) ;
//   verrou  visible de tous, mais cadenas pour le visiteur ;
//   actif   expression qui marque l'entrée du menu ouverte (sinon : l'adresse exacte).
export const SERVICES = [
  // La recherche principale est l'accueil.
  { ico: '🔎', titre: 'Rechercher un mot ou un verset', desc: 'La recherche principale', adr: '#/', actif: /^(#\/?)?$|^#\/q\// },
  { ico: '🗂️', titre: 'Les sourates', desc: 'Lire verset par verset', adr: '#/sourates' },
  { ico: '🌳', titre: 'Le lexique', desc: 'Les racines et leur sens', adr: '#/lexique', actif: /^#\/lexique(\/|$)/ },
  { ico: '💬', titre: 'Les versets', desc: 'Les interprétations ; pour lire : Les sourates', adr: '#/tafsir/versets',
    actif: /^#\/tafsir(?!\/donnees)(\/|$)/ },
  { ico: '📊', titre: 'Les mots en chiffres', desc: 'Statistiques, ce qu\'on lit le plus', adr: '#/stats' },
  { role: 'membre', ico: '📝', titre: 'Mes notes', desc: 'Brouillons, idées', adr: '#/notes', actif: /^#\/notes?(\/|$)/ },
  // Corrections proposées aux articles des autres (lot 5b, 24 déc. 2026) : dans le menu.
  { role: 'membre', ico: '✎', titre: 'Mes propositions', desc: 'Corrections proposées aux articles', adr: '#/propositions', actif: /^#\/propositions$/ },
  // « Forum » devient « Discussions » (décision 7) ; adresses #/discussions et #/discussion/<id> (étape 4), les anciennes
  // #/forum et #/fil/<id> y renvoient (adresseDiscussions, plus bas).
  { ico: '🗨️', titre: 'Discussions', desc: 'Questions et échanges', adr: '#/discussions', actif: /^#\/discussions?(\/|$|\?)/ },
  { ico: '🗣️', titre: 'Témoignages', desc: 'Ce que la lecture a changé', adr: '#/temoignages', actif: /^#\/temoignages?(\/|$|\?)/ },
  // Un seul formulaire pour partager un article, un livre, un audio, une vidéo, une image ou un site (18 déc. 2026).
  { role: 'membre', ico: '➕', titre: 'Nouvelle ressource', desc: 'Un fichier ou un lien', adr: '#/biblio/proposer', actif: /^#\/biblio\/(proposer|nouveau)(\?|$)/ },
  // Une seule entrée pour toutes les ressources : « Les miens » est un filtre de la page (21 déc. 2026).
  { ico: '📚', titre: 'La bibliothèque', desc: 'Livres · Audios · Vidéos · Sites', adr: '#/biblio', actif: /^#\/biblio($|\?|\/livre\/)/ },
  { ico: '📰', titre: 'Les articles', desc: 'Les articles publiés', adr: '#/articles', actif: /^#\/articles?($|\/|\?)/ },
  { ico: '🎓', titre: 'Apprendre à lire', desc: 'L\'arabe du Coran, en jouant', adr: '#/apprendre',
    actif: /^#\/apprendre(\/|$|\?)/ },
  // Atelier d'interprétation (24 déc. 2026) : près d'« Apprendre à lire » ; la page est ouverte à tous ; dans le menu, un cadenas dit qu'il faut un compte (lot F).
  { verrou: true, ico: '🔎', titre: 'Atelier d’interprétation', desc: 'Toi aussi, tu peux interpréter le Coran', adr: '#/atelier', actif: /^#\/atelier(\?(?!projets)|$)/ },
  // Carte des thèmes du Coran (27 déc. 2026) : près de l'Atelier ; ouverte à tous en lecture, visiteurs compris (28 déc. 2026).
  { ico: '🗺️', titre: 'Carte des thèmes', desc: 'Les versets rangés par thème', adr: '#/themes', actif: /^#\/themes(\?|$)/ },
  // Idées de projets (31 déc. 2026) : près de l'Atelier ; ouverte à tous, visiteurs compris.
  { ico: '💡', titre: 'Idées de projets', desc: 'Des pistes pour commencer', adr: '#/idees', actif: /^#\/idees(\?|$)/ },
  // Projets de recherche (26 déc. 2026) : la liste, et la page de chacun.
  { role: 'membre', ico: '🗂', titre: 'Mes projets', desc: 'Tes recherches, tes versets, ton dossier', adr: '#/atelier?projets', actif: /^#\/projet\/|^#\/atelier\?projets/ },
  { ico: '🎵', titre: 'Les sons', desc: 'La banque des sons', adr: '#/sons', actif: /^#\/sons(\/|$)/ },
  { ico: '⌨️', titre: 'Clavier parlant', desc: 'Chaque touche dite à voix haute', adr: '#/clavier' },
  { ico: '🎙', titre: 'Ma voix', desc: 'S\'enregistrer', adr: '#/voix' },
  { role: 'modo', ico: '✅', titre: 'À valider', desc: 'Contributions en attente', adr: '#/contact?onglet=valider',
    actif: /^#\/contact\?onglet=valider$/ },
  { role: 'admin', ico: '👥', titre: 'Membres', desc: 'Niveaux et comptes', adr: '#/membres' },
  { role: 'admin', ico: '📜', titre: 'Consignes', desc: 'Ce que reçoivent les IA', adr: '#/consignes', actif: /^#\/consignes(\?|$)/ },
  { ico: '🌍', titre: 'Interprétations Tanzil', desc: 'Jusqu\'à 3, pour comparer', adr: '#/tafsir/donnees/traductions' },
  { role: 'membre', ico: '🔊', titre: 'Ma récitation', desc: 'Choisir mon récitateur', adr: '#/tafsir/donnees/recitation' },
  { role: 'membre', ico: '💾', titre: 'Mes données', desc: 'Exporter, importer', adr: '#/tafsir/donnees' },
  { role: 'membre', ico: '👤', titre: 'Mon compte', desc: 'Nom, profil, se déconnecter', adr: '#/moi' },
  { role: 'membre', ico: '🔔', titre: 'Notifications', desc: 'Aussi : la cloche en haut', adr: '#/notifications' },
  { ico: 'ℹ️', titre: 'À propos', desc: 'Le projet Alfamous', adr: '#/apropos' },
  { ico: '❔', titre: 'Aide', desc: 'Comment utiliser Alfamous', adr: '#/aide' },
  { ico: '📖', titre: 'FAQ', desc: 'Méthode, « Je veux… », questions', adr: '#/aide/faq' },
  { ico: '✉️', titre: 'Contact', desc: 'Écrire à l\'équipe', adr: '#/contact', contact: true,
    actif: /^#\/contact(\/|$|\?(?!onglet=valider))/ },
];

// Rubriques du menu ☰ et de la page Aide (maquette validée le 31 déc. 2026) : mêmes noms, même ordre. cmds : adresses
// de SERVICES. La modération ne s'affiche qu'à qui y a droit.
export const RUBRIQUES = [
  { id: 'chercher', ico: '🔍', nom: 'Chercher', aide: 'Un mot, un verset, un thème',
    cmds: ['#/', '#/lexique', '#/tafsir/versets', '#/sourates', '#/themes', '#/idees', '#/stats', '#/biblio'] },
  { id: 'etudier', ico: '🔬', nom: 'Étudier', aide: 'Mener sa propre recherche',
    cmds: ['#/atelier', '#/atelier?projets', '#/idees', '#/themes', '#/lexique', '#/tafsir/versets', '#/notes'] },
  { id: 'lire', ico: '📖', nom: 'Lire', aide: 'Le Coran, les articles, les livres',
    cmds: ['#/sourates', '#/lexique', '#/tafsir/versets', '#/biblio', '#/articles'] },
  { id: 'ecrire', ico: '✍️', nom: 'Écrire et échanger', aide: 'Notes, propositions, discussions',
    cmds: ['#/notes', '#/atelier', '#/biblio/proposer', '#/propositions', '#/discussions', '#/temoignages', '#/contact'] },
  { id: 'arabe', ico: '🎓', nom: 'Apprendre l’arabe', aide: 'Lire, écouter, prononcer',
    cmds: ['#/apprendre', '#/sons', '#/clavier', '#/voix'] },
  { id: 'compte', ico: '⚙️', nom: 'Mon compte et réglages', aide: 'Profil, récitation, données',
    cmds: ['#/moi', '#/notifications', '#/tafsir/donnees/recitation', '#/tafsir/donnees/traductions', '#/tafsir/donnees'] },
  { id: 'comprendre', ico: 'ℹ️', nom: 'Comprendre', aide: 'La méthode, l’aide, nous écrire',
    cmds: ['#/aide', '#/aide/faq', '#/apropos', '#/contact'] },
  { id: 'moderation', ico: '🛡️', nom: 'Modération', aide: 'Contributions et comptes',
    cmds: ['#/contact?onglet=valider', '#/membres', '#/consignes'] },
];
export const serviceDe = (adr) => SERVICES.find((s) => s.adr === adr);

// Niveaux du compte (docs/DROITS.md) : 0 visiteur (ou courriel non vérifié), 1 membre, 2 modérateur, 3 admin.
export const NIVEAU_ROLE = { visiteur: 0, membre: 1, modo: 2, admin: 3 };
export const permis = (s, niveau) => (NIVEAU_ROLE[s.role || 'visiteur'] ?? 99) <= (niveau || 0);

// Entrée ouverte : son expression, sinon l'adresse exacte.
export const estActif = (s, hash) => (s.actif ? s.actif.test(hash) : s.adr === hash);

// Une commande de membre reste visible au visiteur (cadenas) ; celles de modération sont masquées sous leur niveau.
export const commandesDe = (r, niveau = 0) => r.cmds.map(serviceDe).filter((s) => permis(s, Math.max(niveau || 0, 1)));
export const rubriquesVisibles = (niveau = 0) => RUBRIQUES.filter((r) => commandesDe(r, niveau).length);

// Rubrique de la page ouverte : celle d'où elle a été ouverte (origine : { adr, id }), sinon la première qui la contient.
export function rubriqueCourante(hash = '', niveau = 0, origine = null) {
  const s = serviceOuvert(hash, niveau) || (estActif(SERVICES[0], hash) ? SERVICES[0] : null);
  if (!s) return null;
  const vues = rubriquesVisibles(niveau).filter((r) => r.cmds.includes(s.adr));
  return ((origine?.adr === s.adr && vues.find((r) => r.id === origine.id)) || vues[0])?.id ?? null;
}

const nombre = (n) => Number(n).toLocaleString('fr-CA');

// ---------- Accueil « Je peux aussi… » (2 janv. 2027) ----------
// Deux cartes, puis trois blocs de lignes. Chaque adresse est celle d'un service (ou d'une de ses sous-pages) : les droits
// viennent de SERVICES. [adresse, libellé, détail]
export const ACCUEIL_CARTES = [
  ['#/apprendre', 'Apprendre l’arabe', 'Lettres, sons, clavier parlant, ma voix'],
  ['#/sourates', 'Lire le Coran', 'Les sourates, verset par verset'],
];
export const ACCUEIL_BLOCS = [
  ['Interpréter', [
    ['#/atelier', 'Étudier un mot ou un verset avec mon IA'],
    ['#/lexique', 'Explorer une racine et ses « amis »'],
    ['#/themes', 'Parcourir le Coran par thèmes'],
    ['#/tafsir/versets', 'Comparer les interprétations des versets'],
    ['#/stats', 'Voir les mots en chiffres'],
  ]],
  ['Écrire et créer', [
    ['#/notes', 'Prendre des notes dans mon espace privé'],
    ['#/aide/faq?jeveux', 'Écrire un article ou un livre'],
    ['#/atelier?projets', 'Préparer un carrousel, un audio, une vidéo'],
    ['#/idees', 'Trouver des idées de projets, en ajouter'],
  ]],
  ['Partager', [
    ['#/atelier', 'Publier mon interprétation sous mon nom'],
    ['#/biblio', 'Consulter et publier des ressources'],
    ['#/discussions', 'Discuter avec les autres'],
    ['#/temoignages', 'Témoigner de ce que la lecture a changé'],
  ]],
];
export const serviceDAdresse = (adr) => serviceDe(adr) || serviceDe(adr.split('?')[0]);

// Commande réservée aux membres : le visiteur la voit avec un cadenas ; la toucher propose de se connecter.
function ligneAccueil(adr, classe, corps, { niveau, connecte }) {
  const s = serviceDAdresse(adr);
  if (permis(s, niveau) && !(s.verrou && niveau < 1)) return `<a class="${classe}" href="${adr}" data-service="${s.adr}">${corps}<span class="acc-signe" aria-hidden="true">›</span></a>`;
  const [action, libelle] = actionCompte(connecte);
  return `<button type="button" class="${classe}" data-compte="${action}" title="Réservé aux membres : ${libelle.toLowerCase()}">${corps}`
    + '<span class="acc-signe" aria-hidden="true">🔒</span><span class="sr-seul"> (réservé aux membres)</span></button>';
}

export function accueilHtml({ niveau = 0, connecte = false } = {}) {
  const etat = { niveau, connecte };
  const cartes = ACCUEIL_CARTES.map(([adr, titre, detail]) => ligneAccueil(adr, 'acc-carte', `<span class="acc-carte-texte"><b>${titre}</b><small>${detail}</small></span>`, etat)).join('');
  const blocs = ACCUEIL_BLOCS.map(([nom, lignes]) => `<section class="acc-bloc"><h3>${nom}</h3><div class="acc-lignes">`
    + `${lignes.map(([adr, texte]) => ligneAccueil(adr, 'acc-ligne', `<span class="acc-ligne-texte">${texte}</span>`, etat)).join('')}</div></section>`).join('');
  const compte = connecte ? '' : `<button type="button" class="acc-compte" data-compte="inscription"><span class="acc-ico" aria-hidden="true">🔑</span>
    <span><b>Créer mon compte, c'est gratuit</b><small>Pour garder tes notes, ton lexique, tes interprétations, et les partager si tu veux.</small></span></button>`;
  return `<div class="acc-cartes">${cartes}</div>
    <div class="acc-aussi"><h2 class="acc-question">Je peux aussi…</h2>
      <p>interpréter le Coran et partager ce que je trouve.</p>
      <p><a href="#/aide/faq?pourquoi">Pourquoi moi aussi ? Voir la FAQ</a></p></div>
    ${blocs}${compte}`;
}

// ---------- Menu ☰ ----------
// Rubriques repliables, une seule ouverte : « ouverte » (identifiant, null = toutes fermées) ; sans choix, celle de la
// page, sinon Chercher. Visiteur : « Se connecter » en tête, commandes de membre grisées avec un cadenas ; la toucher
// montre ce qu'elle fait (« indice » : l'adresse dépliée). Une rubrique repliée montre le total de ses pastilles.
export function menuHtml({ niveau = 0, connecte = false, hash = '', nbContact = 0, comptes = {}, ouverte, indice = null, origine = null } = {}) {
  const ouvre = ouverte === undefined ? rubriqueCourante(hash, niveau, origine) || 'chercher' : ouverte;
  let html = connecte ? '' : '<button type="button" class="tiroir-connexion" data-compte="connexion">🔑 Se connecter / créer un compte</button>';
  html += rubriquesVisibles(niveau).map((r) => {
    let total = 0;
    const liens = commandesDe(r, niveau).map((s) => {
      const ico = `<span class="tiroir-ico${s.ico === '🎓' ? ' emoji-sombre' : ''}" aria-hidden="true">${s.ico}</span>`;
      if (!permis(s, niveau) || (s.verrou && niveau < 1)) return verrouHtml(s, ico, { connecte, deplie: indice === s.adr });
      const actif = estActif(s, hash);
      const nb = s.contact && nbContact ? nbContact : s.compte === 'valider' && comptes.valider ? comptes.valider : 0;
      total += nb;
      return `<a href="${s.adr}" data-service="${s.adr}"${actif ? ' class="actif" aria-current="page"' : ''}>${ico}`
        + `<span class="tiroir-txt">${s.titre}</span>${nb ? `<span class="onglet-nb">${nombre(nb)}</span>` : ''}</a>`;
    }).join('');
    return `<details class="tiroir-famille" data-rubrique="${r.id}"${r.id === ouvre ? ' open' : ''}>`
      + `<summary><span class="tiroir-ico" aria-hidden="true">${r.ico}</span><span class="tiroir-txt"><b>${r.nom}</b><small>${r.aide}</small></span>`
      + `${total ? `<span class="onglet-nb tiroir-nb-famille">${nombre(total)}</span>` : ''}</summary>`
      + `<div class="tiroir-commandes">${liens}</div></details>`;
  }).join('');
  return html + '<button type="button" class="tiroir-theme" data-theme-basculer>◐ Thème clair ou sombre</button>';
}

// Connecté sans courriel vérifié : niveau 0, on lui propose la vérification plutôt que la connexion.
const actionCompte = (connecte) => (connecte ? ['verifier', 'Vérifier mon courriel'] : ['connexion', 'Se connecter']);
function verrouHtml(s, ico, { connecte, deplie }) {
  const [action, libelle] = actionCompte(connecte);
  return `<button type="button" class="tiroir-verrou" data-verrou="${s.adr}" aria-expanded="${deplie}">${ico}<span class="tiroir-txt">${s.titre}</span>`
    + `<span aria-hidden="true">🔒</span><span class="sr-seul"> (réservé aux membres)</span></button>`
    + `<div class="tiroir-indice"${deplie ? '' : ' hidden'}><p>${s.desc}.</p><button type="button" class="lien-bouton" data-compte="${action}">${libelle}</button></div>`;
}

// ---------- Récents (section du menu ☰, 19 déc. 2026) ----------
// Les commandes ouvertes en dernier (le plus récent en tête), gardées sur l'appareil. Par défaut — et pour compléter
// jusqu'à trois — Notes, La bibliothèque, Lexique ; un visiteur, qui n'a pas « Mes notes », reçoit à la place des pages publiques.
export const RECENTS_DEFAUT = ['#/notes', '#/biblio', '#/lexique'];
const RECENTS_COMPLEMENT = ['#/sourates', '#/discussions', '#/temoignages'];
export const RECENTS_MIN = 3;
export const RECENTS_MAX = 3;

// Historique : [{ a, t }] — a = adresse d'un service, t = moment de la dernière ouverture (millisecondes), le plus
// récent en tête. Une ancienne liste d'adresses seules (premier essai) est lue avec t = 0.
const HISTORIQUE_RECENTS = 20;
export function normaliserRecents(liste) {
  const parA = new Map();
  for (const x of Array.isArray(liste) ? liste : []) {
    const e = typeof x === 'string' ? { a: x, t: 0 } : x;
    if (!e || typeof e.a !== 'string' || !e.a.startsWith('#/') || e.a.length > 120 || !Number.isFinite(e.t)) continue;
    if (!parA.has(e.a) || parA.get(e.a) < e.t) parA.set(e.a, e.t);
  }
  return [...parA].map(([a, t]) => ({ a, t })).sort((x, y) => y.t - x.t).slice(0, HISTORIQUE_RECENTS);
}
// Fusion de plusieurs appareils (copie locale et copie du compte) : la dernière ouverture de chaque page l'emporte.
export const fusionnerRecents = (...listes) => normaliserRecents(listes.flat());

// Ajoute la page ouverte en tête (maintenant). Accueil, résultats et pages hors liste : rien ; déjà en tête : rien.
export function noterRecent(liste, hash, niveau = 0, maintenant = Date.now()) {
  const base = normaliserRecents(liste);
  const s = serviceOuvert(hash, niveau);
  if (!s || base[0]?.a === s.adr) return base;
  return normaliserRecents([{ a: s.adr, t: maintenant }, ...base]);
}

// Services à afficher : l'historique permis à ce niveau, complété par les défauts puis par des pages publiques
// jusqu'à trois ; au plus cinq.
export function recentsServices(liste, niveau = 0) {
  const histo = normaliserRecents(liste).map((x) => x.a);
  const trouver = (adr) => SERVICES.find((s) => s.adr === adr && permis(s, niveau));
  const vus = [];
  for (const adr of [...histo, ...RECENTS_DEFAUT, ...RECENTS_COMPLEMENT]) {
    const s = trouver(adr);
    if (!s || vus.includes(s)) continue;
    if (vus.length >= RECENTS_MAX || (!histo.includes(adr) && vus.length >= RECENTS_MIN)) continue;
    vus.push(s);
  }
  return vus;
}

export function recentsHtml(services, hash = '') {
  if (!services.length) return '';
  const liens = services.map((s) => {
    const actif = estActif(s, hash);
    return `<a href="${s.adr}" data-service="${s.adr}"${actif ? ' class="actif" aria-current="page"' : ''}><span class="tiroir-ico" aria-hidden="true">${s.ico}</span>`
      + `<span class="tiroir-txt">${s.titre}</span></a>`;
  }).join('');
  return `<section class="tiroir-recents" aria-label="Commandes récentes"><h4>🕘 Récents</h4><div class="tiroir-commandes">${liens}</div></section>`;
}

// Lot J, étape 4 : « Forum » devient « Discussions ». Les anciennes adresses (liens partagés, notifications et annonces
// déjà enregistrées) renvoient aux nouvelles, sans laisser de trace dans l'historique.
export function adresseDiscussions(h) {
  const m = /^#\/forum(\?.*)?$/.exec(h);
  if (m) return `#/discussions${m[1] || ''}`;
  const f = /^#\/fil\/(.+)$/.exec(h);
  return f ? `#/discussion/${f[1]}` : null;
}

// ---------- Fil d'Ariane (lot J, étape 3) ----------
// Remplace les bandeaux de sous-pages (#sous-menu, #sous-menu-2) : « Accueil › Famille › Page ». La page ouverte vient de
// la même liste ; une sous-page (une note, une fiche de la bibliothèque, une étape d'Apprendre…) remonte à son service.
const PARENTS = [
  [/^#\/biblio(\/|\?|$)/, '#/biblio'],
  [/^#\/tafsir\/donnees(\/|$)/, '#/tafsir/donnees'],
  [/^#\/contact(\/|\?|$)/, '#/contact'], // ex. « À valider » ouvert par un membre : Contact
];
export function serviceOuvert(hash = '', niveau = 0) {
  const h = String(hash);
  if (/^#?\/?$/.test(h) || /^#\/q\//.test(h)) return null; // accueil, résultats : pas de fil commun
  const vus = SERVICES.filter((s) => permis(s, niveau));
  const s = vus.find((x) => estActif(x, h)) || vus.find((x) => x.adr === h.split('&')[0]);
  if (s) return s;
  const p = PARENTS.find(([re]) => re.test(h));
  return p?.[1] ? vus.find((x) => x.adr === p[1]) || null : null;
}
// titre : le nom de la chose ouverte (un projet), ajouté au bout du fil ; déjà échappé par la page.
export function arianeHtml(hash = '', niveau = 0, origine = null, titre = '') {
  const s = serviceOuvert(hash, niveau);
  if (!s) return '';
  const r = RUBRIQUES.find((x) => x.id === rubriqueCourante(hash, niveau, origine));
  const page = s.adr === hash ? `<span aria-current="page">${s.titre}</span>` : `<a href="${s.adr}">${s.titre}</a>`;
  return `<a href="#/">Accueil</a> › <button type="button" class="lien-bouton" data-menu-ouvrir>${r.nom}</button> › ${page}${titre ? ` › <span aria-current="page">${titre}</span>` : ''}`;
}

// Tête commune des pages (maquette v3, vue 7) : icône + titre + 💡 (l'ampoule est ajoutée par la page, aides-outils.js).
export const titreService = (adr, titre) => {
  const s = SERVICES.find((x) => x.adr === adr);
  return `<span class="ico-page" aria-hidden="true">${s?.ico ?? ''}</span>${titre ?? s?.titre ?? ''}`;
};

// ---------- Pied de page ----------
// Seulement des commandes sans tuile à l'accueil (31 déc. 2026) ; mêmes cadenas que le menu.
export const PIED = [
  ['Comprendre', ['#/apropos', '#/aide', '#/aide/faq', '#/contact']],
  ['Apprendre l’arabe', ['#/sons', '#/clavier', '#/voix']],
  ['Mes travaux', ['#/atelier?projets', '#/propositions', '#/biblio/proposer']],
  ['Mon compte', ['#/moi', '#/tafsir/donnees/recitation', '#/tafsir/donnees/traductions', '#/tafsir/donnees']],
];
export function piedHtml({ niveau = 0, connecte = false } = {}) {
  const [action, libelle] = actionCompte(connecte);
  const entree = (s) => (permis(s, niveau)
    ? `<a href="${s.adr}" data-service="${s.adr}"><span aria-hidden="true">${s.ico}</span> ${s.titre}</a>`
    : `<button type="button" class="pied-verrou" data-compte="${action}" title="Réservé aux membres : ${libelle.toLowerCase()}"><span aria-hidden="true">${s.ico}</span> ${s.titre} <span aria-hidden="true">🔒</span><span class="sr-seul"> (réservé aux membres)</span></button>`);
  // « Partager cette page » (la page ouverte ; l'accueil : l'application, partage.js) : sa ligne, sous les colonnes.
  return PIED.map(([nom, adrs]) => `<div><h3>${nom}</h3>${adrs.map((a) => entree(serviceDe(a))).join('')}</div>`).join('')
    + '<p class="pied-partage"><button type="button" class="lien-bouton btn-partager pied-partager" data-partager="@page" title="Partager cette page"><span aria-hidden="true">🔗</span> Partager cette page</button></p>';
}

// ---------- La loupe de la barre du bas (30 déc. 2026) ----------
// Une seule loupe, dans la barre du bas (barre-projet.js) : elle propose huit pages au plus, jamais la page ouverte. Les deux listes sont définies ICI,
// à un seul endroit ; les titres et les icônes viennent de SERVICES (sauf « Recherche », qui n'est pas une page du menu), qui réserve aussi « Mes notes »
// et « Mes projets » aux membres. Les pages d'écriture (Mes notes, un livre, un article) proposent la recherche, le lexique, les versets, Mes notes, les idées
// de projets, la bibliothèque et Mes projets ; les autres, les sourates, le lexique, les versets, la carte des thèmes, les idées de projets, la bibliothèque,
// Mes projets et Mes notes (1er janv. 2027).
export const LOUPE_MAX = 8;
export const LOUPE_RECHERCHE = ['#/sourates', '#/lexique', '#/tafsir/versets', '#/themes', '#/idees', '#/biblio', '#/atelier?projets', '#/notes'];
export const LOUPE_ECRITURE = ['#/', '#/lexique', '#/tafsir/versets', '#/notes', '#/idees', '#/biblio', '#/atelier?projets'];
const SERVICE_RECHERCHE = { ico: '🔎', titre: 'Recherche', adr: '#/' };
export const pageEcriture = (hash) => /^#\/(notes?(\/|\?|$)|biblio\/livre\/|articles?(\/|\?|$))/.test(hash || '');
export const pageRecherche = (hash) => /^#\/(q\/.*)?(\?.*)?$/.test(hash || '') || hash === '';
export function pagesLoupe(hash = '', niveau = 0) {
  const liste = pageEcriture(hash) ? LOUPE_ECRITURE : LOUPE_RECHERCHE;
  return liste
    .map((adr) => (adr === '#/' ? SERVICE_RECHERCHE : SERVICES.find((s) => s.adr === adr && permis(s, niveau))))
    .filter((s) => s && !(s.adr === '#/' ? pageRecherche(hash) : estActif(s, hash)))
    .slice(0, LOUPE_MAX);
}
