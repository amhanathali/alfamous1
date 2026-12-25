// Bas d'un article, lot 6 : « Racines étudiées », « Lexique » et « À voir, à écouter » (fiches de la Biblio publiées et liées
// à cet article par « a:adresse »). Rien de privé n'est montré : seules les fiches publiées sont lues (règles Firestore).
import { firebase, avecDelai, lireDelai } from './firebase.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { ampouleTitre } from './aides-outils.js';
import { liensRacines, liensLexique, cleLienArticle, fichesAVoir, MAX_FICHES } from './articles-pied-outils.js';

const AIDE = `<p>Les fiches de la bibliothèque (livres, audios, vidéos, sites…) dont l'auteur a écrit, dans « Lié à », l'adresse de cet article sous la forme <code>a:adresse-de-l-article</code>.</p>
  <p>Seules les fiches <b>publiées</b> apparaissent. Clique une fiche pour la lire ; tu peux en proposer une depuis la bibliothèque.</p>`;

// Deux lignes sous le texte : racines et entrées du lexique que l'article étudie (champs du panneau Contexte).
export function racinesLexiqueHtml(a) {
  const ligne = (titre, liens, ar) => (liens.length ? `<div class="pied-art"><span>${titre} :</span>${liens.map((l) => `<a class="lien-cible"${ar ? ' lang="ar" dir="rtl"' : ''} href="${l.href}">${echapper(l.texte)}</a>`).join('')}</div>` : '');
  return ligne('Racines étudiées', liensRacines(a.racines), true) + ligne('Lexique', liensLexique(a.lexique), /[؀-ۿ]/.test((a.lexique || []).join('')));
}

// Emplacement de « À voir, à écouter » : seulement pour un article en ligne qui a une adresse lisible.
export const aVoirHtml = (a) => (cleLienArticle(a)
  ? `<div class="bloc articles-a-voir" data-a-voir><h2>À voir, à écouter ${ampouleTitre('À voir, à écouter', AIDE)}</h2><div data-a-voir-liste><p class="aide" role="status">Chargement…</p></div></div>` : '');

const ligneHtml = (f) => `<a class="a-voir-ligne" href="#/biblio/${encodeURIComponent(f.id)}"><span class="art-titre">${echapper(f.titre)}</span>
  <span class="art-meta">${[f.type, f.auteurs].filter(Boolean).map(echapper).join(' · ')}</span>${f.resume ? `<span class="aide">${echapper(f.resume)}</span>` : ''}</a>`;

// Lit les fiches liées. Aucune : le bloc disparaît. Échec : message avec « Réessayer » (jamais d'échec silencieux).
export async function chargerAVoir(contenu, a) {
  const zone = contenu.querySelector('[data-a-voir]'); const cle = cleLienArticle(a);
  if (!zone || !cle) return;
  const liste = zone.querySelector('[data-a-voir-liste]');
  liste.innerHTML = '<p class="aide" role="status">Chargement…</p>';
  try {
    const { db, F } = await firebase();
    const q = F.query(F.collection(db, 'biblio'), F.where('liens', 'array-contains', cle), F.where('statut', '==', 'publiee'), F.limit(MAX_FICHES));
    const fiches = fichesAVoir((await lireDelai(F.getDocs(q))).docs.map((d) => ({ id: d.id, ...d.data() })));
    if (!zone.isConnected) return;
    if (!fiches.length) { zone.remove(); return; }
    liste.innerHTML = fiches.map(ligneHtml).join('');
  } catch (e) {
    if (!zone.isConnected) return;
    liste.innerHTML = `<p class="message erreur" role="alert">Je n’ai pas pu lire les fiches liées : ${echapper(messageErreur(e))} <button type="button" class="lien-bouton" data-a-voir-reessayer>Réessayer</button></p>`;
    liste.querySelector('[data-a-voir-reessayer]').addEventListener('click', () => chargerAVoir(contenu, a));
  }
}
