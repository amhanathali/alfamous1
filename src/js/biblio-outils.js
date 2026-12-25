// Biblio : fonctions pures (testées par npm test, tests/biblio.test.mjs), mêmes bornes que les règles Firestore.
import { normaliserCle } from './lexique-outils.js';

export const TYPES_BIBLIO = { article: 'Article', livre: 'Livre', audio: 'Audio', video: 'Vidéo', image: 'Image', site: 'Site' };
export const LANGUES_BIBLIO = { fr: 'français', en: 'anglais', ar: 'arabe', ber: 'tamazight', autre: 'autre langue' };
export const LIMITES_BIBLIO = {
  titre: 200, auteurs: 200, annee: 20, url: 1000, resumeMin: 200, resumeMax: 3000, utilite: 1000, liens: 20, lien: 100, motif: 500, fichier: 100 * 1024 * 1024,
};
// Par type : titre de la page, « Partager un … » (« nouveau » : ancien libellé « Nouvel audio », plus affiché).
export const NOMS_BIBLIO = {
  article: { page: 'Articles', un: 'un article' },
  livre: { page: 'Livres', un: 'un livre', nouveau: 'Nouveau livre' },
  audio: { page: 'Audio', un: 'un audio', nouveau: 'Nouvel audio' },
  video: { page: 'Vidéo', un: 'une vidéo', nouveau: 'Nouvelle vidéo' },
  image: { page: 'Images', un: 'une image', nouveau: 'Nouvelle image' },
  site: { page: 'Sites', un: 'un site' },
};
// Identifiant d'une vidéo YouTube (watch?v=, youtu.be/, /embed/, /shorts/, /live/) ; '' si le lien n'est pas YouTube.
// Sert au lecteur intégré de la fiche : la vidéo se regarde dans l'application, sans ouvrir un nouvel onglet.
export function idYoutube(url) {
  let u;
  try { u = new URL(String(url || '').trim()); } catch { return ''; }
  if (u.protocol !== 'https:') return '';
  const h = u.hostname.replace(/^(www|m|music)\./, '');
  const id = h === 'youtu.be' ? u.pathname.split('/')[1]
    : h === 'youtube.com' || h === 'youtube-nocookie.com' ? (u.pathname === '/watch' ? u.searchParams.get('v') : (u.pathname.match(/^\/(?:embed|shorts|live)\/([^/?]+)/) || [])[1]) : '';
  return /^[\w-]{11}$/.test(id || '') ? id : '';
}
// Libellé du bouton unique des pages (et de l'accueil) : « Partager un livre », « Partager une ressource » sans type.
// Le formulaire crée l'élément (brouillon privé, puis publication) : « + Nouveau… », pas « Partager » (21 déc. 2026).
const NOUVEAU = { article: 'Lien d\'article', livre: 'Nouveau livre', audio: 'Nouvel audio', video: 'Nouvelle vidéo', image: 'Nouvelle image', site: 'Nouveau site' };
export const libelleBoutonPartager = (type) => `+ ${NOUVEAU[type] ?? 'Nouvelle ressource'}`;
// Champs du contenu d'une fiche (ceux que l'on modifie, et que garde l'historique versions/{n}).
export const CHAMPS_CONTENU = ['titre', 'type', 'auteurs', 'langue', 'annee', 'url', 'resume', 'utilite', 'liens'];
export const STATUTS_BIBLIO = { privee: 'privée', proposee: 'proposée', publiee: 'publiée', refusee: 'refusée', masquee: 'masquée' };

// Liens d'une fiche, saisis séparés par « · », virgule, point-virgule ou saut de ligne :
//   « 2:153 » verset ; « r:صبر » ou un mot arabe seul racine ; « a:adresse-de-l-article » ou « article:… » article d'Alfamous
//   (son adresse lisible) ; « l:… » ou « lexique:… » (ou tout autre texte) entrée du lexique.
// Forme enregistrée : « 2:153 », « r:صبر », « l:clé », « a:adresse » (doublons retirés, 20 au plus).
// Adresse lisible d'un article (même règle que les articles : minuscules, chiffres, tirets).
export const SLUG_ARTICLE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const lienArticle = (slug) => `a:${slug}`;
export function analyserLiens(texte) {
  const sortie = [];
  for (const brut of String(texte || '').split(/[·,;\n،]+/)) {
    const t = brut.trim();
    if (!t) continue;
    let l;
    const v = t.match(/^(\d{1,3})\s*:\s*(\d{1,3})$/);
    if (v) l = `${Number(v[1])}:${Number(v[2])}`;
    else if (/^r\s*:/i.test(t)) l = `r:${normaliserCle(t.replace(/^r\s*:/i, '')).replace(/\s/g, '')}`;
    else if (/^(a|article)\s*:/i.test(t)) { const slug = t.replace(/^(a|article)\s*:/i, '').trim().toLowerCase(); if (!SLUG_ARTICLE.test(slug)) continue; l = `a:${slug}`; }
    else if (/^(l|lexique)\s*:/i.test(t)) l = `l:${normaliserCle(t.replace(/^(l|lexique)\s*:/i, ''))}`;
    else if (/^[ء-يٱً-ٰٟ]+$/.test(t)) l = `r:${normaliserCle(t)}`;
    else l = `l:${normaliserCle(t)}`;
    if (l.length <= 2 || l.length > LIMITES_BIBLIO.lien || sortie.includes(l)) continue;
    sortie.push(l);
    if (sortie.length >= LIMITES_BIBLIO.liens) break;
  }
  return sortie;
}

// Liens enregistrés → texte du champ de saisie (inverse d'analyserLiens).
export const liensEnTexte = (liens = []) => liens.map((l) => (l.startsWith('r:') ? l.slice(2) : l.startsWith('l:') ? `lexique:${l.slice(2)}` : l)).join(' · '); // « a:adresse » reste tel quel

// Un lien → { href, libelle, arabe } pour l'affichage.
export function cibleLien(l) {
  const q = (x) => `#/q/${encodeURIComponent(x)}`;
  if (l.startsWith('r:')) return { href: q(l), libelle: 'racine', cle: l.slice(2), arabe: true };
  if (l.startsWith('a:')) return { href: `#/article/${encodeURIComponent(l.slice(2))}`, libelle: 'article', cle: l.slice(2), arabe: false };
  if (l.startsWith('l:')) return { href: `#/lexique/${encodeURIComponent(l.slice(2))}`, libelle: 'lexique', cle: l.slice(2), arabe: /[؀-ۿ]/.test(l) };
  return { href: q(l), libelle: 'verset', cle: l, arabe: false };
}

// Usage du document : « coran » (versets, racines, lexique et « pourquoi c'est utile » affichés) ou « autre ».
// Rien n'est enregistré à part : une fiche est « coran » si elle a un lien ou une utilité.
export const usageDe = (r) => (r.liens?.length || r.utilite ? 'coran' : 'autre');

// Lien https valide (le bouton d'aide IA ne s'allume qu'à cette condition).
export const lienValide = (url) => /^https:\/\/\S+$/.test(String(url || '').trim());

// Lien public d'un fichier joint (Storage, lecture selon storage.rules) : écrit dans la fiche seulement à la publication.
export const urlFichierPublic = (bucket, chemin) => `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/${encodeURIComponent(chemin)}?alt=media`;

// Prompt copié par la personne dans son assistant IA : le lien (et le titre, s'il est saisi) y sont inclus.
// fichier : le document est joint au message (le lien Storage d'une fiche privée n'est pas lisible par l'IA).
export function promptIa(url, titre = '', { fichier = false, type = '' } = {}) {
  const nom = TYPES_BIBLIO[type] || ''; // type déjà connu (fichier déposé, lien reconnu ou choix de la page) : inutile de le redemander
  const t = titre.trim() ? `« ${titre.trim()} »` : 'la ressource';
  return [
    'Tu m’aides à présenter une ressource sur la Biblio d’Alfamous, qui sert à la recherche coranique.',
    '',
    fichier ? `Lis ${t} dans le document joint à ce message.` : `Lis ${t} à cette adresse : ${url.trim()}`,
    ...(nom ? [`Type de la ressource, déjà choisi : ${nom}.`] : []),
    '',
    'Rédige en français :',
    '1. Un résumé de 2 ou 3 phrases : de quoi ça traite, ce que ça apporte.',
    '2. Une phrase sur son intérêt pour la recherche coranique, s’il y en a un (versets, racines, lexique).',
    '3. 3 à 5 mots-clés.',
    '',
    '4. Puis propose des réponses pour le formulaire, sous cette forme :',
    '- Titre : le titre exact de la ressource',
    ...(nom ? [] : ['- Type : Article, Livre, Audio, Vidéo, Image ou Site']),
    '- Langue : français, anglais, arabe, tamazight ou autre langue',
    '- Auteur(s) et année : seulement si tu les trouves',
    '- Résumé : le résumé du point 1',
    '- En relation avec l’analyse coranique : oui ou non',
    '',
    'Reste fidèle au texte : n’invente rien, et dis clairement ce que tu n’as pas pu lire.',
  ].join('\n');
}

// Vérification du formulaire ; '' si tout va bien. prive : la fiche reste privée (résumé et lien facultatifs) ; une fiche
// créée (origine « creee ») a un fichier ou un lien, et un résumé de longueur libre.
export function verifierRessource(d, { prive = false } = {}) {
  const L = LIMITES_BIBLIO;
  const creee = d.origine === 'creee';
  if (!d.url && !d.fichier && !prive) return 'Joignez un fichier ou indiquez un lien.';
  if (d.url && !/^https:\/\/\S+$/.test(d.url)) return 'Lien attendu : une adresse qui commence par https://';
  if ((d.url || '').length > L.url) return 'Lien trop long.';
  if (!d.titre) return 'Le titre est vide.';
  if (d.titre.length > L.titre) return `Titre trop long (${L.titre} caractères au plus).`;
  if (!TYPES_BIBLIO[d.type]) return 'Choisissez le type de ressource.';
  if (!LANGUES_BIBLIO[d.langue]) return 'Choisissez la langue.';
  if ((d.auteurs || '').length > L.auteurs) return `Auteur(s) : ${L.auteurs} caractères au plus.`;
  if ((d.annee || '').length > L.annee) return `Année : ${L.annee} caractères au plus.`;
  if (!prive && !creee && (d.resume || '').length < L.resumeMin) return `Résumé trop court : ${(d.resume || '').length} / ${L.resumeMin} caractères au moins.`;
  if ((d.resume || '').length > L.resumeMax) return `Résumé trop long (${L.resumeMax} caractères au plus).`;
  if ((d.utilite || '').length > L.utilite) return `« Pourquoi c'est utile » : ${L.utilite} caractères au plus.`;
  return '';
}

// Contenu d'une fiche, dans l'ordre des champs (versions, comparaison « aucun changement »).
export const contenuDe = (r) => Object.fromEntries(CHAMPS_CONTENU.map((k) => [k, k === 'liens' ? [...(r[k] || [])] : r[k] ?? '']));
export const memeContenu = (a, b) => JSON.stringify(contenuDe(a)) === JSON.stringify(contenuDe(b));

// Domaine affiché à côté du lien (« archive.org »).
export function domaine(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
}

// Type d'un fichier de la Biblio, pour l'enregistrement dans Storage et la lecture sur le site. Le navigateur ne donne
// pas toujours de type (souvent vide pour .m4a, .epub, certaines vidéos) : on prend alors celui de l'extension.
// Ainsi un audio, une vidéo ou une image reste lisible au lieu d'être téléchargé en « application/octet-stream ».
const TYPE_PAR_EXTENSION = {
  pdf: 'application/pdf', epub: 'application/epub+zip', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  doc: 'application/msword', odt: 'application/vnd.oasis.opendocument.text', txt: 'text/plain', md: 'text/markdown',
  mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', wav: 'audio/wav', flac: 'audio/flac',
  mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm', ogv: 'video/ogg', mov: 'video/quicktime',
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp',
};
export function typeDuFichier(nom = '', typeNavigateur = '') {
  if (typeNavigateur && typeNavigateur !== 'application/octet-stream') return typeNavigateur;
  const ext = String(nom).split('.').pop().toLowerCase();
  return TYPE_PAR_EXTENSION[ext] || typeNavigateur || 'application/octet-stream';
}

// Type d'une ressource donnée par un lien, quand l'adresse le dit (vidéo YouTube/Vimeo, fichier .mp3, .pdf…).
// '' si on ne peut pas le déterminer : la personne le choisit alors (obligatoire à la publication, comme le résumé).
export function typeDuLien(url = '') {
  const u = String(url).trim().toLowerCase();
  if (/(^|\/\/|\.)(youtube\.com|youtu\.be|vimeo\.com)\//.test(u)) return 'video';
  const chemin = u.split(/[?#]/)[0];
  if (/\.(mp3|m4a|ogg|oga|opus|wav|flac|aac)$/.test(chemin)) return 'audio';
  if (/\.(mp4|webm|mov|m4v|ogv)$/.test(chemin)) return 'video';
  if (/\.(pdf|epub)$/.test(chemin)) return 'livre';
  return '';
}

// Titre automatique d'une prise de son : « Audio_2026_12_19_14h05 » (l'heure évite deux titres identiques le même jour).
export function titreAuto(prefixe, d = new Date()) {
  const z = (n) => String(n).padStart(2, '0');
  return `${prefixe}_${d.getFullYear()}_${z(d.getMonth() + 1)}_${z(d.getDate())}_${z(d.getHours())}h${z(d.getMinutes())}`;
}
