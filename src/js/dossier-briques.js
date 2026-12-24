// Briques de lecture communes aux « dossiers pour IA » (Firestore) : interprétations du lexique et des versets, articles qui
// étudient une racine ou citent un verset, commentaires visibles, notes privées liées. Utilisées par le dossier d'un article
// (articles-contexte.js) et par l'Atelier d'interprétation (atelier-dossier.js). Chaque fonction lit, met en forme, et laisse
// remonter l'erreur : c'est l'appelant qui la signale dans le dossier (jamais d'échec silencieux).
import { firebase, avecDelai } from './firebase.js';
import { dateCourte } from './commentaires-format.js';

const ms = (q) => (q?.toMillis ? q.toMillis() : 0);
// Textes publiés seulement (ni masqués, ni vides), du plus récent au plus ancien : { auteurNom, date, texte, creeLe }.
const visibles = (docs) => docs.map((z) => z.data()).filter((z) => !z.masque && z.texte)
  .map((z) => ({ auteurNom: z.auteurNom, date: dateCourte(z.creeLe), texte: z.texte, creeLe: ms(z.creeLe) }))
  .sort((a, b) => b.creeLe - a.creeLe);

// Interprétations d'une entrée du lexique (une racine).
export async function lexiqueDe(cle) {
  const { db, F } = await firebase();
  const q = F.query(F.collection(db, 'commentaires'), F.where('type', '==', 'lexique'), F.where('cle', '==', cle), F.orderBy('creeLe', 'desc'));
  return visibles((await avecDelai(F.getDocs(q))).docs);
}

// Interprétations des membres sur un verset « s:v ».
export async function interpretationsDe(ref) {
  const { db, F } = await firebase();
  return visibles((await avecDelai(F.getDocs(F.query(F.collection(db, 'interpretations'), F.where('cle', '==', ref))))).docs);
}

const adresseArticle = (a) => a.slug || a.id;

// Articles publiés qui étudient une racine (champs « racines » et « lexique ») ou citent un des versets.
export async function articlesLies({ racines = [], refs = [] }) {
  const { db, F } = await firebase();
  const col = F.collection(db, 'articles');
  const vus = new Map();
  const ajouter = (snap, garder = () => true) => snap.docs.forEach((d) => { const a = { id: d.id, ...d.data() }; if (garder(a)) vus.set(a.id, a); });
  for (const r of racines) {
    for (const champ of ['lexique', 'racines']) {
      ajouter(await avecDelai(F.getDocs(F.query(col, F.where(champ, 'array-contains', r), F.where('statut', '==', 'publie'), F.orderBy('publieLe', 'desc')))));
    }
  }
  const sourates = [...new Set(refs.map((r) => Number(r.split(':')[0])))];
  for (let i = 0; i < sourates.length; i += 10) {
    const q = F.query(col, F.where('sourates', 'array-contains-any', sourates.slice(i, i + 10)), F.where('statut', '==', 'publie'), F.orderBy('publieLe', 'desc'));
    ajouter(await avecDelai(F.getDocs(q)), (a) => (a.versets || []).some((v) => refs.includes(v)));
  }
  return [...vus.values()].sort((a, b) => ms(b.publieLe) - ms(a.publieLe))
    .map((a) => ({ id: a.id, titre: a.titre || 'Sans titre', resume: a.resume || '', adresse: `adresse ${adresseArticle(a)}` }));
}

// Commentaires visibles sous les premiers articles (au plus `nbArticles`).
export async function commentairesDe(articles, nbArticles = 5) {
  const { db, F } = await firebase();
  const sortie = [];
  for (const a of articles.slice(0, nbArticles)) {
    const q = F.query(F.collection(db, 'commentaires'), F.where('type', '==', 'article'), F.where('cle', '==', a.id), F.orderBy('creeLe', 'desc'), F.limit(30));
    for (const c of visibles((await avecDelai(F.getDocs(q))).docs)) sortie.push({ ...c, articleTitre: a.titre });
  }
  return sortie;
}

// Notes privées de la personne liées à l'un de ces versets ou de ces racines (champ « lien » de la note).
export async function notesLiees(uid, cles) {
  const { db, F } = await firebase();
  const snap = await avecDelai(F.getDocs(F.query(F.collection(db, 'notes'), F.where('auteurUid', '==', uid), F.limit(300))));
  return snap.docs.map((d) => d.data()).filter((n) => !n.masque && n.lien && cles.includes(n.lien.cle))
    .map((n) => ({ titre: n.titre || 'Sans titre', texte: n.texte || '' }));
}
