// Liens entre les articles et le reste de l'application (étape 3b, docs/ARTICLES.md § 9) :
// - ligne « Articles » sous chaque verset cité par un article publié (une requête par lot de sourates affichées) ;
// - bloc « Articles » dans la fiche d'une entrée du lexique ;
// - écriture dans le contexte d'un article (réservée au lot B des types de projet).
import { firebase, avecDelai, lireDelai } from './firebase.js';
import { annoncerAuPied } from './resultats.js';
import { session } from './compte.js';
import { echapper } from './commentaires-format.js';
import { FAMILLES, signeListe } from './articles-outils.js';
import { fusionnerContexte } from './projets-article-outils.js';

const adresse = (a) => `#/article/${encodeURIComponent(a.slug || a.id)}`;
const parSourate = new Map(); // sourate → Promise<[articles publiés qui citent un verset de cette sourate]>
const DUREE = 5 * 60 * 1000; // les publications des autres rédacteurs apparaissent au plus tard après 5 minutes
let memoireLe = Date.now();
// Publication ou retrait dans cette page (événement « articles-changes », articles.js) : mémoire vidée.
document.addEventListener('articles-changes', () => { parSourate.clear(); memoireLe = Date.now(); });

// ---------- Sous les versets ----------
async function articlesDesSourates(sourates) {
  if (Date.now() - memoireLe > DUREE) { parSourate.clear(); memoireLe = Date.now(); }
  const manquantes = sourates.filter((s) => !parSourate.has(s));
  for (let i = 0; i < manquantes.length; i += 10) {
    const lot = manquantes.slice(i, i + 10);
    const promesse = (async () => {
      const { db, F } = await firebase();
      const q = F.query(F.collection(db, 'articles'), F.where('sourates', 'array-contains-any', lot), F.where('statut', '==', 'publie'), F.orderBy('publieLe', 'desc'));
      return (await lireDelai(F.getDocs(q))).docs.map((d) => ({ id: d.id, ...d.data() }));
    })();
    for (const s of lot) parSourate.set(s, promesse.then((liste) => liste.filter((a) => (a.sourates || []).includes(s))).catch(() => { parSourate.delete(s); return []; }));
  }
  const listes = await Promise.all(sourates.map((s) => parSourate.get(s)));
  return listes.flat();
}

let attente = null;
function planifier(contenu) {
  clearTimeout(attente);
  attente = setTimeout(async () => {
    const cartes = [...contenu.querySelectorAll('.verset[data-cle]:not(.compacte):not([data-art-vu])')];
    if (!cartes.length) return;
    cartes.forEach((c) => { c.dataset.artVu = '1'; });
    const sourates = [...new Set(cartes.map((c) => Number(c.dataset.cle.split(':')[0])))];
    let articles;
    try { articles = await articlesDesSourates(sourates); } catch { return; }
    for (const c of cartes) {
      const cites = articles.filter((a) => (a.versets || []).includes(c.dataset.cle));
      if (!cites.length || c.querySelector('.ligne-articles')) continue;
      // Section pliable comme les interprétations (16 déc. 2026) : fermée d'office, ouverte par le bouton « Articles » de la carte.
      const vus = new Set();
      const uniques = cites.filter((a) => !vus.has(a.id) && vus.add(a.id));
      const liens = uniques.map((a) => `<a class="puce-r" href="${adresse(a)}">${echapper(a.titre)}</a>`).join('');
      c.querySelector('.verset-pied')?.insertAdjacentHTML('beforebegin', `<details class="rangee ligne-articles" data-sec="art"><summary class="rangee-titre">📰 <b>Articles</b><span class="rangee-nb"> · ${uniques.length}</span></summary><div class="rangee-corps">${liens}</div></details>`);
      annoncerAuPied(c, 'art', uniques.length);
    }
  }, 120);
}

// ---------- Fiche du lexique ----------
export async function blocArticlesLexique(zone, cle) {
  if (!zone) return;
  try {
    const { db, F } = await firebase();
    const col = F.collection(db, 'articles');
    const q = (champ) => F.query(col, F.where(champ, 'array-contains', cle), F.where('statut', '==', 'publie'), F.orderBy('publieLe', 'desc'));
    const [a, b] = await Promise.all([lireDelai(F.getDocs(q('lexique'))), lireDelai(F.getDocs(q('racines')))]);
    const vus = new Map();
    for (const d of [...a.docs, ...b.docs]) vus.set(d.id, { id: d.id, ...d.data() });
    const liste = [...vus.values()];
    zone.innerHTML = `<h2>Articles <small>qui étudient ou citent cette entrée</small></h2>
      ${liste.length ? `<div class="liste-fils">${liste.map((x) => `<a class="art-ligne ligne art-signee" href="${adresse(x)}"><span class="vignette">${echapper((String(x.titre).match(/\p{L}/u) || ['?'])[0])}</span>
        <span class="art-centre"><span class="art-titre ligne-titre">${echapper(x.titre)}</span><span class="art-meta ligne-etat"><span class="famille f-${echapper(x.famille)}">${echapper(FAMILLES[x.famille] || '')}</span></span>${signeListe(x)}</span></a>`).join('')}</div>` : '<p class="aide">Aucun article publié ne cite cette entrée.</p>'}`;
  } catch { zone.innerHTML = ''; }
}

// ---------- Écrire dans le contexte d'un article ----------
// ajout = { versets: ['19:26'], racines: ['صوم'], lexique: ['صوم'] }. Offert seulement dans un projet de type Article
// (projets-article.js). L'atelier relu sur le serveur est complété, puis réécrit entier.
export async function lireAtelier(a) {
  const { db, F } = await firebase();
  const ref = F.doc(db, `articles/${a.id}/atelier/brouillon`);
  const snap = await lireDelai(F.getDocFromServer(ref));
  // Atelier absent (article importé) : repris du document public, comme dans l'éditeur.
  const t = snap.exists() ? snap.data() : {
    titre: a.titre, famille: a.famille, libelles: a.libelles || [], resume: a.resume || '', image: a.image ?? null, corps: a.corps || '',
    contexte: { versets: (a.versets || []).map((r) => ({ ref: r, cite: true, note: '' })), sources: (a.sources || []).map((s) => ({ ...s, publique: true })) },
  };
  const ecrire = (change) => {
    const n = { ...t, ...change };
    return avecDelai(F.setDoc(ref, {
      titre: n.titre ?? '', famille: n.famille, libelles: n.libelles || [], resume: n.resume || '', image: n.image ?? null, corps: n.corps || '',
      contexte: n.contexte || {}, majLe: F.serverTimestamp(), majPar: session.utilisateur.uid, ...(n.projet ? { projet: n.projet } : {}),
    }));
  };
  return { atelier: t, ecrire };
}
export async function ecrireContexte(a, ajout, cite) {
  const { atelier, ecrire } = await lireAtelier(a);
  await ecrire({ contexte: fusionnerContexte({ ...(atelier.contexte || {}) }, ajout, cite) });
}

// ---------- Initialisation ----------
export function initArticlesLiens(contenu) {
  new MutationObserver(() => planifier(contenu)).observe(contenu, { childList: true, subtree: true });
}
