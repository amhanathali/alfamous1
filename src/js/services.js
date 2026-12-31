// Liste unique des services (lot J, accueil qui guide ; maquette v3 validée le 14 déc. 2026, docs/maquettes/accueil-guide.html).
// Une seule liste produit les tuiles de l'accueil, le menu ☰ et le pied de page : une page ajoutée ici apparaît partout,
// avec les mêmes droits ; on ne peut plus en oublier une. Fonctions pures (sans DOM ni Firebase) : tests/services.test.mjs.
//
// Champs d'un service :
//   f       famille (FAMILLES) ;  ico, titre, desc  ce que montrent la tuile et le menu ;  adr  l'adresse ouverte ;
//   role    qui le voit : visiteur (défaut) < membre < modo < admin, d'après le niveau du compte (docs/DROITS.md) ;
//   tuile   false : dans le menu seulement (réglages, aide) ;
//   compte  clé du compteur calculé par l'accueil (accueil.js) : jamais de nombre écrit ici (correction C3) ;
//   vide    tuile cachée tant que son compteur est à 0 (ou pas encore connu) ; le menu la garde ;
//   pied    colonne du pied de page (Comprendre, Apprendre, Parler) ;
//   actif   expression qui marque l'entrée du menu ouverte (sinon : l'adresse exacte).
import { echapper } from './commentaires-format.js';

export const FAMILLES = {
  // Deux familles (21 déc. 2026) : Lire, puis Écrire et échanger ; ensuite Apprendre, Réglages et Info+. Pas de « Mon
  // atelier » : La bibliothèque contient aussi ce qui est à soi (livres, manuscrits, audios…).
  coran: '📖 Lire',
  autres: '✍️ Écrire et échanger',
  apprendre: '🎓 Apprendre',
  modo: '🛡️ Modération',
  reglages: '⚙️ Réglages',
  aide: 'ℹ️ Info+', // « Info+ » : pour ne pas doubler la page Aide
};

export const SERVICES = [
  { f: 'coran', ico: '🗂️', titre: 'Les sourates', desc: 'Lire verset par verset', adr: '#/sourates' },
  { f: 'coran', ico: '🌳', titre: 'Le lexique', desc: 'Les racines et leur sens', adr: '#/lexique', compte: 'lexique', actif: /^#\/lexique(\/|$)/ },
  { f: 'coran', ico: '💬', titre: 'Les versets', desc: 'Interprétations des membres et Tanzil', adr: '#/tafsir/versets', compte: 'versets',
    actif: /^#\/tafsir(?!\/donnees)(\/|$)/ },
  { f: 'coran', ico: '📊', titre: 'Les mots en chiffres', desc: 'Statistiques, ce qu\'on lit le plus', adr: '#/stats' },
  { f: 'autres', role: 'membre', ico: '📝', titre: 'Mes notes', desc: 'Brouillons, idées', adr: '#/notes', compte: 'notes', actif: /^#\/notes?(\/|$)/ },
  // Corrections proposées aux articles des autres (lot 5b, 24 déc. 2026) : dans le menu, pas parmi les tuiles.
  { f: 'autres', role: 'membre', tuile: false, ico: '✎', titre: 'Mes propositions', desc: 'Corrections proposées aux articles', adr: '#/propositions', actif: /^#\/propositions$/ },
  // « Forum » devient « Discussions » (décision 7) ; adresses #/discussions et #/discussion/<id> (étape 4), les anciennes
  // #/forum et #/fil/<id> y renvoient (adresseDiscussions, plus bas).
  { f: 'autres', ico: '🗨️', titre: 'Discussions', desc: 'Questions et échanges', adr: '#/discussions', pied: 'Parler', actif: /^#\/discussions?(\/|$|\?)/ },
  { f: 'autres', ico: '🗣️', titre: 'Témoignages', desc: 'Ce que la lecture a changé', adr: '#/temoignages', actif: /^#\/temoignages?(\/|$|\?)/ },
  // Un seul formulaire pour partager un article, un livre, un audio, une vidéo, une image ou un site (18 déc. 2026).
  // menu: false : la page existe (fil d'Ariane, récents) mais n'a plus d'entrée au menu ; le bouton est dans La bibliothèque.
  { f: 'autres', tuile: false, menu: false, ico: '➕', titre: 'Nouvelle ressource', desc: 'Un fichier ou un lien', adr: '#/biblio/proposer', actif: /^#\/biblio\/(proposer|nouveau)(\?|$)/ },
  // Une seule entrée pour toutes les ressources : « Les miens » est un filtre de la page (21 déc. 2026).
  { f: 'autres', ico: '📚', titre: 'La bibliothèque', desc: 'Livres · Audios · Vidéos · Sites', adr: '#/biblio', compte: 'biblio', actif: /^#\/(biblio($|\?|\/livre\/)|articles?($|\/|\?))/ },
  { f: 'apprendre', ico: '🎓', titre: 'Apprendre à lire', desc: 'L\'arabe du Coran, en jouant', adr: '#/apprendre', pied: 'Apprendre', apprendre: true,
    actif: /^#\/apprendre(\/|$|\?)/ },
  // Atelier d'interprétation (24 déc. 2026) : près d'« Apprendre à lire » ; ouvert à tous (le visiteur y trouve « Connecte-toi »).
  { f: 'apprendre', ico: '🔎', titre: 'Atelier d’interprétation', desc: 'Toi aussi, tu peux interpréter le Coran', adr: '#/atelier', actif: /^#\/atelier(\?|$)/ },
  // Carte des thèmes du Coran (27 déc. 2026) : près de l'Atelier ; ouverte à tous en lecture, visiteurs compris (28 déc. 2026).
  { f: 'apprendre', ico: '🗺️', titre: 'Carte des thèmes', desc: 'Les versets rangés par thème', adr: '#/themes', actif: /^#\/themes(\?|$)/ },
  // Idées de projets (31 déc. 2026) : près de l'Atelier ; ouverte à tous, visiteurs compris.
  { f: 'apprendre', ico: '💡', titre: 'Idées de projets', desc: 'Des pistes pour commencer', adr: '#/idees', actif: /^#\/idees(\?|$)/ },
  // Page d'un projet de recherche (26 déc. 2026) : on y arrive depuis l'Atelier ou la barre du bas ; pas d'entrée au menu.
  { f: 'apprendre', tuile: false, menu: false, ico: '🗂', titre: 'Projet de recherche', desc: 'Tes recherches, tes versets, ton dossier', adr: '#/atelier?projets', actif: /^#\/projet\// },
  { f: 'apprendre', tuile: false, ico: '🎵', titre: 'Les sons', desc: 'La banque des sons', adr: '#/sons', pied: 'Apprendre', actif: /^#\/sons(\/|$)/ },
  { f: 'apprendre', tuile: false, ico: '⌨️', titre: 'Clavier parlant', desc: 'Chaque touche dite à voix haute', adr: '#/clavier', pied: 'Apprendre' },
  { f: 'apprendre', tuile: false, ico: '🎙', titre: 'Ma voix', desc: 'S\'enregistrer', adr: '#/voix' },
  { f: 'modo', role: 'modo', ico: '✅', titre: 'À valider', desc: 'Contributions en attente', adr: '#/contact?onglet=valider', compte: 'valider',
    actif: /^#\/contact\?onglet=valider$/ },
  { f: 'modo', role: 'admin', ico: '👥', titre: 'Membres', desc: 'Niveaux et comptes', adr: '#/membres' },
  { f: 'reglages', tuile: false, ico: '🌍', titre: 'Interprétations Tanzil', desc: 'Jusqu\'à 3, pour comparer', adr: '#/tafsir/donnees/traductions' },
  { f: 'reglages', tuile: false, role: 'membre', ico: '🔊', titre: 'Ma récitation', desc: 'Choisir mon récitateur', adr: '#/tafsir/donnees/recitation' },
  { f: 'reglages', tuile: false, role: 'membre', ico: '💾', titre: 'Mes données', desc: 'Exporter, importer', adr: '#/tafsir/donnees' },
  { f: 'reglages', tuile: false, role: 'membre', ico: '👤', titre: 'Mon compte', desc: 'Nom, profil, se déconnecter', adr: '#/moi' },
  { f: 'reglages', tuile: false, role: 'membre', ico: '🔔', titre: 'Notifications', desc: 'Aussi : la cloche en haut', adr: '#/notifications' },
  { f: 'aide', tuile: false, ico: 'ℹ️', titre: 'À propos', desc: '', adr: '#/apropos', pied: 'Comprendre' },
  { f: 'aide', tuile: false, ico: '❔', titre: 'Aide', desc: '', adr: '#/aide', pied: 'Comprendre' },
  { f: 'aide', tuile: false, ico: '📖', titre: 'FAQ', desc: 'Méthode, « Je veux… », questions', adr: '#/aide/faq', pied: 'Comprendre' },
  { f: 'aide', tuile: false, ico: '✉️', titre: 'Contact', desc: 'Écrire à l\'équipe', adr: '#/contact', pied: 'Parler', contact: true,
    actif: /^#\/contact(\/|$|\?(?!onglet=valider))/ },
];

// Niveaux du compte (docs/DROITS.md) : 0 visiteur (ou courriel non vérifié), 1 membre, 2 modérateur, 3 admin.
export const NIVEAU_ROLE = { visiteur: 0, membre: 1, modo: 2, admin: 3 };
export const permis = (s, niveau) => (NIVEAU_ROLE[s.role || 'visiteur'] ?? 99) <= (niveau || 0);

// Entrée ouverte : son expression, sinon l'adresse exacte.
export const estActif = (s, hash) => (s.actif ? s.actif.test(hash) : s.adr === hash);

const nombre = (n) => Number(n).toLocaleString('fr-CA');
const pluriel = (n, mot) => `${nombre(n)} ${mot}${n > 1 ? 's' : ''}`;
// Texte du compteur d'une tuile, toujours calculé (accueil.js) ; rien tant que le nombre n'est pas connu.
export function texteCompte(cle, c) {
  if (c == null) return '';
  if (cle === 'lexique' || cle === 'versets') {
    if (c.total == null) return '';
    const mot = cle === 'lexique' ? 'définition' : 'interprétation';
    return [pluriel(c.total, mot), c.moi ? `dont ${nombre(c.moi)} à moi` : ''].filter(Boolean).join(' · ');
  }
  if (cle === 'valider') return c ? `${nombre(c)} en attente` : 'rien en attente';
  if (cle === 'biblio') return c ? `${nombre(c)} à moi` : '';
  return c ? nombre(c) : '';
}

// ---------- Tuiles de l'accueil ----------
// etat : { niveau, connecte, comptes: { clé: valeur }, apprendreFini, apprendreOuvert }
export function tuilesHtml({ niveau = 0, connecte = false, comptes = {}, apprendreFini = false, apprendreOuvert = false } = {}) {
  let html = '';
  for (const [f, nom] of Object.entries(FAMILLES)) {
    const liste = SERVICES.filter((s) => s.f === f && s.tuile !== false && permis(s, niveau) && !(s.vide && !(comptes[s.compte] > 0)));
    if (!liste.length) continue;
    html += `<section class="acc-famille"><h2>${nom}</h2><div class="acc-tuiles">${liste.map((s) => tuileHtml(s, { comptes, apprendreFini, apprendreOuvert })).join('')}</div></section>`;
  }
  if (!connecte) {
    html += `<section class="acc-famille"><h2>✍️ Écrire moi aussi</h2><div class="acc-tuiles">
      <button type="button" class="acc-tuile acc-large" data-compte="inscription"><span class="acc-ico" aria-hidden="true">🔑</span>
        <span><b>Créer mon compte, c'est gratuit</b><small>Pour garder tes notes, ton lexique, tes interprétations, et les partager si tu veux.</small></span></button>
    </div></section>`;
  }
  return html;
}

function tuileHtml(s, { comptes, apprendreFini, apprendreOuvert }) {
  // « Apprendre à lire » terminé (toutes les étoiles) : la tuile se replie seule, « rouvrir » la redéploie (décision 5).
  if (s.apprendre && apprendreFini && !apprendreOuvert) {
    return `<div class="acc-tuile acc-replie" data-service="${s.adr}"><a href="${s.adr}"><span class="acc-ico" aria-hidden="true">${s.ico}</span><b>${s.titre}</b></a>
      <small>· parcours terminé ✓ · <button type="button" class="lien-bouton" data-apprendre-rouvrir>rouvrir</button></small></div>`;
  }
  const nb = s.compte ? texteCompte(s.compte, comptes[s.compte]) : '';
  return `<a class="acc-tuile" href="${s.adr}" data-service="${s.adr}"${s.compte ? ` data-compte-service="${s.compte}"` : ''}><span class="acc-ico" aria-hidden="true">${s.ico}</span><b>${s.titre}</b>`
    + `<span class="acc-nb">${echapper(nb)}</span><small>${s.desc}</small></a>`;
}

// ---------- Menu ☰ ----------
// Même liste que les tuiles ; en plus, les réglages et l'aide. Visiteur : « Se connecter » en tête.
// Une section dépliable par famille. Les sections sont fermées, sauf celle de la page ouverte (21 déc. 2026) ; ouvertes et
// repliees : ce que la personne a ouvert ou replié depuis qu'elle est sur cette page.
// Une section repliée montre le total de ses pastilles (messages non lus, ajouts à valider).
export function menuHtml({ niveau = 0, connecte = false, hash = '', nbContact = 0, comptes = {}, ouvertes = [], repliees = [] } = {}) {
  let html = connecte ? '' : '<button type="button" class="tiroir-connexion" data-compte="connexion">🔑 Se connecter / créer un compte</button>';
  const sections = [];
  for (const [f, nom] of Object.entries(FAMILLES)) {
    const liste = SERVICES.filter((s) => s.f === f && s.menu !== false && permis(s, niveau));
    if (!liste.length) continue;
    let total = 0;
    let ici = false;
    const liens = liste.map((s) => {
      const actif = estActif(s, hash);
      if (actif) ici = true;
      const nb = s.contact && nbContact ? nbContact : s.compte === 'valider' && comptes.valider ? comptes.valider : 0;
      total += nb;
      return `<a href="${s.adr}" data-service="${s.adr}"${actif ? ' class="actif" aria-current="page"' : ''}><span class="tiroir-ico${s.ico === '🎓' ? ' emoji-sombre' : ''}" aria-hidden="true">${s.ico}</span>`
        + `<span class="tiroir-txt">${s.titre}</span>${nb ? `<span class="onglet-nb">${nombre(nb)}</span>` : ''}</a>`;
    }).join('');
    sections.push({ f, ici, debut: `<details class="tiroir-famille" data-famille="${f}"`,
      fin: `><summary><span class="tiroir-txt">${nom}</span>${total ? `<span class="onglet-nb tiroir-nb-famille">${nombre(total)}</span>` : ''}</summary>`
        + `<div class="tiroir-commandes">${liens}</div></details>` });
  }
  const ouvre = (x) => !repliees.includes(x.f) && (x.ici || ouvertes.includes(x.f));
  html += sections.map((x) => `${x.debut}${ouvre(x) ? ' open' : ''}${x.fin}`).join('');
  return html + '<button type="button" class="tiroir-theme" data-theme-basculer>◐ Thème clair ou sombre</button>';
}

// ---------- Récents (section du menu ☰, 19 déc. 2026) ----------
// Les commandes ouvertes en dernier (le plus récent en tête), gardées sur l'appareil. Par défaut — et pour compléter
// jusqu'à trois — Notes, La bibliothèque, Lexique ; un visiteur, qui n'a pas « Mes notes », reçoit à la place des pages publiques.
export const RECENTS_DEFAUT = ['#/notes', '#/biblio', '#/lexique'];
const RECENTS_COMPLEMENT = ['#/sourates', '#/discussions', '#/temoignages'];
export const RECENTS_MIN = 3;
export const RECENTS_MAX = 5;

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
  [/^#\/articles?(\/|\?|$)/, '#/biblio'], // les articles sont une sous-page de La bibliothèque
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
const sansEmoji = (t) => t.replace(/^\S+\s+/, '');
export function arianeHtml(hash = '', niveau = 0) {
  const s = serviceOuvert(hash, niveau);
  if (!s) return '';
  const page = s.adr === hash ? `<span aria-current="page">${s.titre}</span>` : `<a href="${s.adr}">${s.titre}</a>`;
  return `<a href="#/">Accueil</a> › <button type="button" class="lien-bouton" data-menu-ouvrir>${sansEmoji(FAMILLES[s.f])}</button> › ${page}`;
}

// Tête commune des pages (maquette v3, vue 7) : icône + titre + 💡 (l'ampoule est ajoutée par la page, aides-outils.js).
export const titreService = (adr, titre) => {
  const s = SERVICES.find((x) => x.adr === adr);
  return `<span class="ico-page" aria-hidden="true">${s?.ico ?? ''}</span>${titre ?? s?.titre ?? ''}`;
};

// ---------- Pied de page ----------
const COLONNES = ['Comprendre', 'Apprendre', 'Parler'];
export function piedHtml() {
  // « Partager cette page » (la page ouverte ; l'accueil : l'application, partage.js) : dans la colonne Parler.
  const partager = '<button type="button" class="lien-bouton btn-partager pied-partager" data-partager="@page" title="Partager cette page"><span aria-hidden="true">🔗</span> Partager cette page</button>';
  return COLONNES.map((c) => `<div><h3>${c}</h3>${SERVICES.filter((s) => s.pied === c)
    .map((s) => `<a href="${s.adr}"><span aria-hidden="true">${s.ico}</span> ${s.titre}</a>`).join('')}${c === 'Parler' ? partager : ''}</div>`).join('');
}

// ---------- La loupe de la barre du bas (30 déc. 2026) ----------
// Une seule loupe, dans la barre du bas (barre-projet.js) : elle propose cinq pages au plus, jamais la page ouverte. Les deux listes sont définies ICI,
// à un seul endroit ; les titres et les icônes viennent de SERVICES (sauf « Recherche », qui n'est pas une page du menu). Les pages d'écriture
// (Mes notes, un livre, un article) proposent la recherche, le lexique, les versets, Mes notes et la bibliothèque ; les autres, les sourates,
// le lexique, les versets, la carte des thèmes et la bibliothèque.
export const LOUPE_MAX = 5;
export const LOUPE_RECHERCHE = ['#/sourates', '#/lexique', '#/tafsir/versets', '#/themes', '#/biblio'];
export const LOUPE_ECRITURE = ['#/', '#/lexique', '#/tafsir/versets', '#/notes', '#/biblio'];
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
