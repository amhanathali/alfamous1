// Aperçu d'un lien web (18 déc. 2026) : fonctions pures du serveur, testées par npm test (tests/apercu-lien.test.mjs).
// La fonction apercuLien (index.js) lit UNE page https à la demande d'un membre vérifié et en tire titre, résumé, auteur,
// année, langue et type pour préremplir « Partager une ressource ». Le navigateur ne peut pas le faire lui-même (CORS).
// Protections (une fonction qui va chercher une adresse donnée par un tiers est une cible classique) :
//   - https seulement, port 443, pas d'identifiants dans l'adresse ;
//   - l'adresse IP réellement jointe est vérifiée à la connexion (apercu-lien.js) : jamais une adresse privée, locale ou réservée ;
//   - redirections suivies à la main (3 au plus), chacune revalidée ; page HTML seulement ; 2,5 Mo lus au plus ; 8 s au plus ;
//   - 20 lectures par heure et par membre (limitesApercu/{uid}, fermé aux navigateurs par firestore.rules).
import net from 'node:net';
import { ErreurMembres } from './membres-outils.js';

// YouTube pèse plus de 1,3 Mo et place ses balises vers 830 Ko : la lecture s'arrête à 2,5 Mo (essai du 18 déc. 2026)
export const MAX_OCTETS = 2.5 * 1024 * 1024;
export const DELAI_MS = 8000;
export const MAX_REDIRECTIONS = 3;
export const LIMITE_LECTURES = { max: 20, fenetreMs: 60 * 60 * 1000 };

// Adresse IP à ne jamais joindre : privée, locale, de liaison, partagée (CGNAT), de documentation, multicast, réservée.
export function adresseInterdite(ip) {
  const v = net.isIP(ip);
  if (!v) return true;
  if (v === 4) {
    const [a, b] = ip.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254)
      || (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 0 || b === 168)) || (a === 198 && (b === 18 || b === 19 || b === 51))
      || (a === 203 && b === 0) || a >= 224;
  }
  const x = ip.toLowerCase();
  const v4 = x.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (v4) return adresseInterdite(v4[1]);
  return x === '::' || x === '::1' || x.startsWith('::ffff:') || /^f[cd]/.test(x) || /^fe[89ab]/.test(x) || x.startsWith('ff')
    || x.startsWith('64:ff9b:') || x.startsWith('2001:db8') || x.startsWith('100:');
}

// Adresse demandée → objet URL, ou erreur lisible.
export function validerUrl(texte) {
  const brut = String(texte || '').trim();
  if (!brut || brut.length > 1000) throw new ErreurMembres('invalid-argument', 'Adresse manquante ou trop longue.');
  let u;
  try { u = new URL(brut); } catch { throw new ErreurMembres('invalid-argument', 'Adresse invalide.'); }
  if (u.protocol !== 'https:' || u.username || u.password || (u.port && u.port !== '443')) {
    throw new ErreurMembres('invalid-argument', 'Seules les adresses https (port 443) sont lues.');
  }
  return u;
}

// Limite de lectures : état { debut, n } → { ok, etat }.
export function limiter(etat, maintenant, { max, fenetreMs } = LIMITE_LECTURES) {
  if (!etat || !Number.isFinite(etat.debut) || maintenant - etat.debut >= fenetreMs) return { ok: true, etat: { debut: maintenant, n: 1 } };
  if (etat.n >= max) return { ok: false, etat };
  return { ok: true, etat: { debut: etat.debut, n: etat.n + 1 } };
}

// ---------- Lecture de la page ----------
const ENTITES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'', nbsp: ' ', laquo: '«', raquo: '»', hellip: '…', rsquo: '’', lsquo: '‘', ndash: '–', mdash: '—', eacute: 'é', egrave: 'è', agrave: 'à', ecirc: 'ê', ccedil: 'ç' };
export const decoder = (t) => String(t || '').replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
  if (e[0] === '#') {
    const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
  }
  return ENTITES[e.toLowerCase()] ?? m;
});
const nettoyer = (t, max) => decoder(t).replace(/\s+/g, ' ').trim().slice(0, max);

export function metas(html) {
  const tete = String(html).slice(0, MAX_OCTETS);
  const m = new Map();
  for (const tag of tete.match(/<meta\b[^>]*>/gi) || []) {
    const attr = (n) => { const r = tag.match(new RegExp(`\\b${n}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i')); return r ? (r[2] ?? r[3] ?? r[4]) : ''; };
    const cle = (attr('property') || attr('name') || attr('itemprop')).toLowerCase();
    const val = attr('content');
    if (cle && val && !m.has(cle)) m.set(cle, val);
  }
  return m;
}
export const langueDe = (c) => {
  const p = String(c || '').toLowerCase();
  if (p.startsWith('fr')) return 'fr';
  if (p.startsWith('en')) return 'en';
  if (p.startsWith('ar')) return 'ar';
  return /^(ber|kab|tzm|zgh|shi|rif)/.test(p) ? 'ber' : '';
};
export const typeDeOg = (t) => {
  const x = String(t || '').toLowerCase();
  if (x === 'article') return 'article';
  if (x.startsWith('video')) return 'video';
  if (x.startsWith('music') || x.startsWith('audio')) return 'audio';
  if (x === 'book') return 'livre';
  return x === 'website' ? 'site' : '';
};

// HTML → { titre, resume, auteurs, annee, langue, type } (champs vides si la page ne les donne pas).
export function apercuDeHtml(html, hote = '') {
  const tete = String(html).slice(0, MAX_OCTETS);
  const m = metas(tete);
  const balise = (re) => { const r = tete.match(re); return r ? r[1] : ''; };
  const auteur = m.get('author') || m.get('citation_author') || m.get('article:author') || '';
  const date = m.get('article:published_time') || m.get('citation_publication_date') || m.get('citation_date') || m.get('dc.date') || m.get('date') || '';
  const general = {
    titre: nettoyer(m.get('og:title') || m.get('twitter:title') || m.get('citation_title') || balise(/<title[^>]*>([\s\S]*?)<\/title>/i), 200),
    resume: nettoyer(m.get('og:description') || m.get('description') || m.get('twitter:description') || '', 3000),
    auteurs: /^https?:/i.test(auteur) ? '' : nettoyer(auteur, 200), // « article:author » est souvent une adresse
    annee: (String(date).match(/\b(1[5-9]\d\d|20\d\d)\b/) || [])[1] || '',
    langue: langueDe(balise(/<html[^>]*\blang\s*=\s*["']?([A-Za-z-]+)/i) || m.get('og:locale') || m.get('dc.language')),
    type: typeDeOg(m.get('og:type')),
  };
  if (!hoteYoutube(hote)) return general;
  // YouTube : la langue de la page est celle du visiteur (pas de la vidéo) ; titre, description entière, chaîne et date viennent des données de la vidéo.
  const y = apercuYoutube(tete);
  // Sans données de vidéo (page de consentement ou page allégée), la description générale de YouTube n'a aucun rapport : on ne la propose pas.
  if (!y.resume) return { ...general, resume: '', langue: '', ...Object.fromEntries(Object.entries(y).filter(([, v]) => v)) };
  return { ...general, langue: '', ...Object.fromEntries(Object.entries(y).filter(([, v]) => v)) };
}

// Identifiant de la vidéo dans une adresse YouTube (watch?v=, youtu.be/, embed, shorts, live) ; '' sinon.
export function idVideo(href) {
  let u;
  try { u = new URL(href); } catch { return ''; }
  if (!hoteYoutube(u.hostname)) return '';
  const id = u.hostname === 'youtu.be' ? u.pathname.split('/')[1] : (u.pathname === '/watch' ? u.searchParams.get('v') : (u.pathname.match(/^\/(?:embed|shorts|live)\/([^/?]+)/) || [])[1]);
  return /^[\w-]{11}$/.test(id || '') ? id : '';
}
// Réponse de l'API YouTube Data (videos.list, part=snippet) → même forme que les autres aperçus ; null si la vidéo n'y est pas.
export function apercuDeApiYoutube(reponse) {
  const s = reponse?.items?.[0]?.snippet;
  if (!s) return null;
  return {
    titre: nettoyer(s.title || '', 200),
    resume: resumeDescription(s.description || ''),
    auteurs: nettoyer(s.channelTitle || '', 200),
    annee: (String(s.publishedAt || '').match(/\b(1[5-9]\d\d|20\d\d)\b/) || [])[1] || '',
    langue: langueDe(s.defaultAudioLanguage || s.defaultLanguage || ''),
    type: 'video',
  };
}
export const hoteYoutube = (h) => /(^|\.)youtube\.com$|^youtu\.be$/i.test(String(h || ''));
const json = (m) => { try { return JSON.parse(`"${m}"`); } catch { return ''; } };
// Description d'une vidéo → résumé proposé : les premiers paragraphes (1 200 caractères environ), sans lignes qui ne sont qu'un lien.
export function resumeDescription(desc) {
  const paragraphes = String(desc || '').replace(/\r/g, '').split(/\n\s*\n/)
    .map((p) => p.split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trim()).filter((l) => l && !/^(https?:\/\/\S+|#\S+)$/i.test(l)).join('\n'))
    .filter(Boolean);
  const retenus = [];
  let taille = 0;
  for (const p of paragraphes) { if (taille >= 1200) break; retenus.push(p); taille += p.length; }
  return retenus.join('\n\n').slice(0, 3000);
}
// Données de la vidéo dans la page YouTube (ytInitialPlayerResponse → videoDetails) : { titre, resume, auteurs, annee, type }.
export function apercuYoutube(html) {
  // « videoDetails » peut apparaître plus d'une fois : on retient la zone qui porte la description (sinon la première).
  let zone = '';
  for (let i = html.indexOf('"videoDetails"'); i >= 0; i = html.indexOf('"videoDetails"', i + 1)) {
    const z = html.slice(i, i + 20000);
    if (!zone) zone = z;
    if (z.includes('"shortDescription"')) { zone = z; break; }
  }
  if (!zone.includes('"shortDescription"')) { const j = html.indexOf('"shortDescription"'); if (j >= 0) zone = html.slice(Math.max(0, j - 3000), j + 20000); }
  const prendre = (texte, cle) => { const m = texte.match(new RegExp(`"${cle}":"((?:[^"\\\\]|\\\\.)*)"`)); return m ? json(m[1]) : ''; };
  const date = prendre(html, 'publishDate') || prendre(html, 'uploadDate');
  return {
    titre: nettoyer(prendre(zone, 'title'), 200),
    resume: resumeDescription(prendre(zone, 'shortDescription')),
    auteurs: nettoyer(prendre(zone, 'author'), 200),
    annee: (date.match(/\b(1[5-9]\d\d|20\d\d)\b/) || [])[1] || '',
    type: zone ? 'video' : '',
  };
}
