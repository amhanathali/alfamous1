// Atelier de posts, étape 1 (maquette validée le 22 déc. 2026, dépôt privé amhanathali/atelier-posts) : fonctions pures, testées par
// npm test (tests/atelier.test.mjs). L'interface est dans atelier.js.
// Le dessin des pages se fait côté serveur (fonction fabriquerPages du dépôt privé) : ici, seulement le script, les références,
// l'extrait d'arabe copié des données et la demande envoyée à la fonction. Aucun texte de verset n'est jamais tapé ni inventé.

export const LIMITES_ATELIER = { pagesMax: 10, texte: 500, fr: 1200, signature: 60, titre: 200, source: 60000, versetsMax: 5 };
export const MODELES_ATELIER = { 'carte-brune': 'Carte brune', nuit: 'Nuit', 'page-claire': 'Page claire' };
export const MODELE_ATELIER_DEFAUT = 'carte-brune';
export const SIGNATURE_DEFAUT = 'Amha Nathali · Alfamous';

// « 39:17 », « 39.17 » ou « 39 : 17 » → { s: 39, v: 17 } ; sinon null.
export function lireRef(texte) {
  const m = /^\s*(\d{1,3})\s*[:.]\s*(\d{1,3})\s*$/.exec(String(texte ?? ''));
  return m ? { s: Number(m[1]), v: Number(m[2]) } : null;
}
export const formeRef = ({ s, v }) => `${s}:${v}`;

// Référence existante ? sourates : [{ n, versets }] (donnees/sourates.json). Retourne '' si elle existe, sinon le message.
export function verifierRef(texte, sourates) {
  const r = lireRef(texte);
  if (!r) return `Je ne comprends pas « ${String(texte ?? '').trim()} ». Écris la sourate puis le verset, par exemple 39:17.`;
  const sourate = (sourates ?? []).find((x) => x.n === r.s);
  if (!sourate) return `La sourate ${r.s} n'existe pas : il y en a 114.`;
  if (r.v < 1 || r.v > sourate.versets) return `Je ne trouve pas le verset ${r.s}:${r.v} : cette sourate compte ${sourate.versets} versets. Rien n'est inventé : corrige la référence.`;
  return '';
}

// ---------- Script collé ----------
// Une page par paragraphe (séparés par une ligne vide). Un verset : une ligne « Verset 39:17-39:18 » (ou « Verset 2:255 »,
// « Verset 39:17-18 »), puis le français sur les lignes suivantes. Une référence « (26:22) » en fin de page est gardée à part et
// dessinée sous le texte. Première page = couverture, dernière = page finale (quand il y en a au moins deux).
const ENTETE_VERSET = /^\s*(?:verset|v\.)\s+(\d{1,3})\s*[:.]\s*(\d{1,3})(?:\s*(?:-|–|—|→|à)\s*(?:(\d{1,3})\s*[:.]\s*)?(\d{1,3}))?(?!\d)\s*:?\s*/i;
const REF_FIN = /\s*\(\s*(\d{1,3})\s*[:.]\s*(\d{1,3})\s*\)\s*$/;

export function analyserScript(texte) {
  const blocs = String(texte ?? '').replace(/\r\n?/g, '\n').split(/\n[ \t]*\n/).map((b) => b.trim()).filter(Boolean);
  const pages = [];
  for (const bloc of blocs) {
    const e = ENTETE_VERSET.exec(bloc);
    if (e) {
      const s = Number(e[1]); const v = Number(e[2]);
      const sA = e[3] ? Number(e[3]) : s; const vA = e[4] ? Number(e[4]) : v;
      const reste = bloc.slice(e[0].length).replace(/\s*\n\s*/g, ' ').trim();
      pages.push({ t: 'verset', de: `${s}:${v}`, a: `${sA}:${vA}`, motDebut: '', motFin: '', fr: reste, valide: false });
      continue;
    }
    let t = bloc.replace(/\s*\n\s*/g, ' ');
    const r = REF_FIN.exec(t);
    const page = { t: 'texte', texte: '' };
    if (r) { page.ref = `${Number(r[1])}:${Number(r[2])}`; t = t.replace(REF_FIN, ''); }
    page.texte = t.trim();
    pages.push(page);
  }
  return typerPages(pages);
}

// Première page = couverture, dernière = fin (au moins deux pages) ; les versets gardent leur type.
export function typerPages(pages) {
  return pages.map((p, i) => (p.t === 'verset' ? p : { ...p, t: i === 0 ? 'couv' : i === pages.length - 1 && pages.length > 1 ? 'fin' : 'texte' }));
}

// ---------- Extrait d'arabe copié des données ----------
// versets : [{ v, ar }] de la sourate (donnees/texte/NNN.json). de, a : « s:v ». motDebut : numéro (à partir de 1) du premier mot
// dans le verset de départ ; motFin : numéro du dernier mot dans le verset d'arrivée. Les versets du milieu sont pris en entier.
// Retourne { ar } ou { erreur }. L'arabe n'est jamais modifié : seulement des mots entiers des données, dans l'ordre.
export function extraitArabe(versets, de, a, motDebut, motFin) {
  const d = lireRef(de); const f = lireRef(a || de);
  if (!d || !f) return { erreur: 'Référence du verset invalide.' };
  if (d.s !== f.s) return { erreur: 'Les deux versets doivent être dans la même sourate.' };
  if (f.v < d.v) return { erreur: 'Le verset d\'arrivée vient avant celui de départ.' };
  if (f.v - d.v + 1 > LIMITES_ATELIER.versetsMax) return { erreur: `${LIMITES_ATELIER.versetsMax} versets au plus sur une page.` };
  const mots = (n) => String(versets.find((x) => x.v === n)?.ar ?? '').split(' ').filter(Boolean);
  for (let n = d.v; n <= f.v; n++) if (!mots(n).length) return { erreur: `Le verset ${d.s}:${n} est introuvable dans les données.` };
  const entier = (x) => (x === '' || x == null ? null : Number(x));
  const mD = entier(motDebut); const mF = entier(motFin);
  const sortie = [];
  for (let n = d.v; n <= f.v; n++) {
    const w = mots(n);
    const deb = n === d.v && mD ? mD : 1;
    const fin = n === f.v && mF ? mF : w.length;
    if (!Number.isInteger(deb) || !Number.isInteger(fin) || deb < 1 || fin > w.length || deb > fin) {
      return { erreur: `Mots demandés hors du verset ${d.s}:${n} (il a ${w.length} mots).` };
    }
    sortie.push(...w.slice(deb - 1, fin));
  }
  return { ar: sortie.join(' ') };
}

// ---------- Contrôles avant fabrication ----------
// Premier problème qui empêche de fabriquer, ou ''. extraits : { [index de page]: { ar } | { erreur } } (calculés par l'interface).
export function blocage(pages, sourates, extraits = {}) {
  if (!pages.length) return 'Le script est vide : colle-le ou écris au moins une page.';
  if (pages.length > LIMITES_ATELIER.pagesMax) return `${LIMITES_ATELIER.pagesMax} pages au plus.`;
  for (let i = 0; i < pages.length; i++) {
    const p = pages[i]; const n = `Page ${i + 1}`;
    if (p.t === 'verset') {
      const e = verifierRef(p.de, sourates) || verifierRef(p.a || p.de, sourates);
      if (e) return `${n} : ${e}`;
      const x = extraits[i];
      if (!x || x.erreur) return `${n} : ${x?.erreur || 'l\'arabe du verset n\'est pas encore chargé.'}`;
      if (!String(p.fr ?? '').trim()) return `${n} : écris la traduction française du verset.`;
      if (!p.valide) return `${n} : valide d'abord la traduction du verset (bouton « Je valide cette traduction »).`;
    } else {
      if (!String(p.texte ?? '').trim()) return `${n} : le texte est vide.`;
      if (p.texte.length > LIMITES_ATELIER.texte) return `${n} : ${LIMITES_ATELIER.texte} caractères au plus.`;
      if (p.ref) { const e = verifierRef(p.ref, sourates); if (e) return `${n} : ${e}`; }
    }
  }
  return '';
}

// Demande envoyée à la fonction fabriquerPages : l'arabe vient des données (extraits), le français est celui de l'auteur.
export function demandeFabrication({ pages, extraits, modele, signature, format }) {
  return {
    pages: pages.map((p, i) => (p.t === 'verset'
      ? { t: 'verset', de: formeRef(lireRef(p.de)), a: formeRef(lireRef(p.a || p.de)), ar: extraits[i].ar, fr: p.fr.trim() }
      : { t: p.t, texte: p.texte.trim(), ...(p.ref ? { ref: p.ref } : {}) })),
    modele: MODELES_ATELIER[modele] ? modele : MODELE_ATELIER_DEFAUT,
    signature: String(signature ?? '').trim().slice(0, LIMITES_ATELIER.signature),
    format: format === 'image' ? 'image' : 'carrousel',
  };
}

// Liens de la fiche Biblio : tous les versets cités (page verset : du premier au dernier ; référence d'une page), sans doublon, 20 au plus.
export function liensDuScript(pages, format = 'carrousel') {
  const liens = [];
  const ajouter = (l) => { if (!liens.includes(l) && liens.length < 20) liens.push(l); };
  for (const p of format === 'image' ? pages.slice(0, 1) : pages) {
    if (p.t === 'verset') {
      const d = lireRef(p.de); const f = lireRef(p.a || p.de);
      if (d && f && d.s === f.s) for (let v = d.v; v <= f.v; v++) ajouter(`${d.s}:${v}`);
    } else if (p.ref) { const r = lireRef(p.ref); if (r) ajouter(formeRef(r)); }
  }
  return liens;
}

// Titre de la fiche Biblio : celui du post, sinon le début de la couverture.
export function titreDuPost(titre, pages) {
  const t = String(titre ?? '').trim() || String(pages?.[0]?.texte ?? '').trim();
  return (t || 'Post').slice(0, LIMITES_ATELIER.titre);
}

// Nom de fichier d'une page du carrousel dans Storage : p01.png, p02.png…
export const nomPage = (i) => `p${String(i + 1).padStart(2, '0')}.png`;

// Octets d'un PNG reçu en base64 (réponse de la fonction).
export function octetsDeBase64(b64) {
  const bin = atob(b64);
  const o = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) o[i] = bin.charCodeAt(i);
  return o;
}

// Demande à coller dans claude.ai pour obtenir le script (le compte API n'est pas utilisé : l'auteur colle la réponse ici).
export function promptPourClaude({ titre = '', texte = '', nbPages = 7 } = {}) {
  const n = Math.max(1, Math.min(LIMITES_ATELIER.pagesMax, Number(nbPages) || 7));
  return `Fais le script d'un carrousel de ${n} page${n > 1 ? 's' : ''} à partir du texte ci-dessous.
Règles : une page par paragraphe, séparés par une ligne vide ; la première page est la couverture, la dernière la page finale ;
chaque page de texte compte ${LIMITES_ATELIER.texte} caractères au plus ; pour un verset, écris seulement une ligne « Verset 39:17-18 »
(sourate:verset) suivie de ma traduction française — ne tape JAMAIS le texte arabe, il sera copié des données du site ;
une référence éventuelle se met en fin de page entre parenthèses, par exemple (26:22). Réponds avec le script seul, sans commentaire.

Titre : ${String(titre).trim() || '(à proposer)'}

Texte :
${String(texte).trim()}`;
}

// Texte d'un article du site (HTML) → texte simple, un paragraphe par bloc, séparés par une ligne vide.
export function htmlEnTexte(html) {
  const t = String(html ?? '')
    .replace(/<(style|script|template)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/(p|div|h[1-6]|li|blockquote|tr|section)>|<br\s*\/?>/gi, '\n\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&laquo;/g, '«').replace(/&raquo;/g, '»').replace(/&rsquo;/g, '’').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#0?39;/g, '\'').replace(/&amp;/g, '&');
  return t.replace(/[ \t\u00a0]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, LIMITES_ATELIER.source);
}

// Brouillon enregistré : type de source et référence (id de l'article ou de la note, ou adresse de la page).
export function sourceEnregistree(source) {
  const s = source || {};
  if (s.type === 'article' || s.type === 'note') return { type: s.type, ref: String(s.ref || '').slice(0, 300) };
  return { type: 'texte', ref: s.type === 'lien' ? String(s.ref || '').slice(0, 300) : '' };
}
