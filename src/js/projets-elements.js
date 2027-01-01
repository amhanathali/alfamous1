// Lot C : les éléments joints à un projet (notes, ressources, articles, entrées du lexique). Des liens, jamais des copies ;
// ceux qui sont cochés entrent dans le dossier pour l'IA. Les calculs sont dans projets-elements-outils.js.
import { firebase, avecDelai, lireDelai } from './firebase.js';
import { session, ouvrirFenetre } from './compte.js';
import { echapper, messageErreur } from './commentaires-format.js';
import { bdiArabe } from './arabe-isole.js';
import { ampouleTitre } from './aides-outils.js';
import { htmlEnTexte } from './atelier-outils.js';
import { projetCourant, modifierProjet } from './projets.js';
import { GENRES_ELEMENT, ELEMENTS_MAX, elementsJoints, elementsDuDossier, joindreElement, retirerElement, cocherElement, cleElement, blocElements, blocContenu } from './projets-elements-outils.js';

const nom = (t) => bdiArabe(echapper(t || 'Sans titre'));
const AIDE = `<p>Des <b>liens</b> vers une note, une ressource de la Biblio, un article ou une entrée du lexique : rien n’est copié.</p>
  <p>« Dans le dossier » : l’élément part dans le texte que tu copies dans ton IA. Une note privée n’y entre que si tu la coches.</p>`;
const adresse = (x) => (x.g === 'note' ? `#/note/${encodeURIComponent(x.r)}` : x.g === 'ressource' ? `#/biblio/${encodeURIComponent(x.r)}` : x.g === 'article' ? `#/article/${encodeURIComponent(x.r)}` : `#/lexique/${encodeURIComponent(x.r)}`);

export function carteElements(p) {
  const l = elementsJoints(p);
  return `<details class="carte proj-carte proj-bloc" data-proj-bloc="elements"><summary><h2>Éléments joints (${l.length}) ${ampouleTitre('Éléments joints', AIDE)}</h2></summary>
    ${l.length ? `<ul class="proj-articles">${l.map((x) => { const cle = echapper(cleElement(x.g, x.r)); return `<li><a href="${adresse(x)}">${nom(x.n)}</a> <span class="discret">${GENRES_ELEMENT[x.g]}</span>
      <label class="choix"><input type="checkbox" data-element-dossier="${cle}"${x.d ? ' checked' : ''}> Dans le dossier</label>
      <button type="button" class="lien-bouton" data-element-retirer="${cle}" aria-label="Retirer ${echapper(x.n || 'cet élément')}">Retirer</button></li>`; }).join('')}</ul>` : '<p class="aide">Rien de joint pour l’instant.</p>'}
    <p><button type="button" class="btn" data-element-joindre>Joindre un élément</button></p></details>`;
}

const changer = (f) => { const c = projetCourant(); if (c) modifierProjet(c.id, f); };
export function clicElement(b) {
  const d = b.dataset;
  if ('elementJoindre' in d) fenetreJoindre();
  else if (d.elementRetirer) changer((p) => retirerElement(p, d.elementRetirer));
  else return false;
  return true;
}
export function saisieElement(cible) {
  const cle = cible.dataset.elementDossier; if (cle) changer((p) => cocherElement(p, cle, cible.checked));
}

// ---------- La fenêtre « Joindre » ----------
const LISTES = {
  async note() {
    const { db, F } = await firebase();
    const s = await lireDelai(F.getDocs(F.query(F.collection(db, 'notes'), F.where('auteurUid', '==', session.utilisateur.uid), F.orderBy('modifieLe', 'desc'), F.limit(60))));
    return s.docs.map((d) => ({ r: d.id, n: d.data().titre || 'Sans titre', prive: !d.data().publie }));
  },
  async ressource() { const { ressourcesPourContexte } = await import('./biblio.js'); return (await ressourcesPourContexte()).map((x) => ({ r: x.id, n: x.titre })); },
  async article() {
    const { db, F } = await firebase();
    const s = await lireDelai(F.getDocs(F.query(F.collection(db, 'articles'), F.where('statut', '==', 'publie'), F.orderBy('publieLe', 'desc'), F.limit(60))));
    return s.docs.map((d) => ({ r: d.id, n: d.data().titre || 'Sans titre' }));
  },
  async lexique() { const { clesLexique } = await import('./lexique.js'); return (await clesLexique()).map((c) => ({ r: c, n: c })); },
};

function fenetreJoindre() {
  ouvrirFenetre(`<h2>Joindre un élément</h2>
    <div class="filtres" role="radiogroup" aria-label="Genre d’élément">${Object.entries(GENRES_ELEMENT).map(([k, n], i) => `<button type="button" role="radio" aria-checked="${i === 0}" class="${i === 0 ? 'actif' : ''}" data-genre="${k}">${n}</button>`).join('')}</div>
    <label>Filtrer les éléments<input type="search" data-element-filtre data-aide="non"></label>
    <div data-element-zone></div><p class="form-msg" role="status"></p>
    <div class="fenetre-bas"><button type="button" class="btn" data-fermer>Fermer</button></div>`);
  const f = document.getElementById('fenetre');
  const racine = f.querySelector('[data-element-zone]').parentElement;
  const zone = f.querySelector('[data-element-zone]'); const msg = f.querySelector('.form-msg'); const champ = f.querySelector('[data-element-filtre]');
  let genre = 'note'; let liste = null; let jeton = 0;
  const dessiner = () => {
    const joints = new Set(elementsJoints(projetCourant()?.projet).map((x) => cleElement(x.g, x.r)));
    const q = champ.value.trim().toLowerCase(); const vus = liste.filter((x) => x.n.toLowerCase().includes(q));
    zone.innerHTML = vus.length ? `<ul class="proj-joindre">${vus.map((x) => `<li><span>${nom(x.n)}${x.prive ? ' <small class="discret">privée</small>' : ''}</span> ${joints.has(cleElement(genre, x.r)) ? '<span class="discret">✓ joint</span>' : `<button type="button" class="btn" data-element="${echapper(x.r)}">Joindre</button>`}</li>`).join('')}</ul>` : `<p class="aide">${liste.length ? 'Rien ne correspond.' : 'Rien à joindre ici pour l’instant.'}</p>`;
  };
  const lire = async () => {
    const mon = ++jeton; liste = null; msg.textContent = ''; zone.innerHTML = '<p class="aide" role="status">Chargement…</p>';
    try { const l = await LISTES[genre](); if (mon !== jeton) return; liste = l; dessiner(); }
    catch (e) { if (mon === jeton) zone.innerHTML = `<p class="message erreur" role="alert">${echapper(messageErreur(e))} <button type="button" class="lien-bouton" data-element-relire>Réessayer</button></p>`; }
  };
  champ.addEventListener('input', () => { if (liste) dessiner(); });
  racine.onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.genre) {
      genre = b.dataset.genre; champ.value = '';
      f.querySelectorAll('[data-genre]').forEach((x) => { const on = x === b; x.classList.toggle('actif', on); x.setAttribute('aria-checked', String(on)); });
      lire();
    } else if ('elementRelire' in b.dataset) lire();
    else if (b.dataset.element) {
      const x = liste.find((y) => y.r === b.dataset.element); const c = projetCourant(); if (!x || !c) return;
      const r = joindreElement(c.projet, { g: genre, ...x });
      if (r.plein) { msg.textContent = `${ELEMENTS_MAX} éléments au plus par projet : retires-en un.`; return; }
      modifierProjet(c.id, () => r.projet).then(() => { if (b.isConnected) dessiner(); });
    }
  };
  lire();
}

// ---------- Le dossier pour l'IA ----------
async function lireElement(x) {
  const { db, F } = await firebase();
  if (x.g === 'lexique') {
    const s = await lireDelai(F.getDocs(F.query(F.collection(db, 'commentaires'), F.where('type', '==', 'lexique'), F.where('cle', '==', x.r), F.limit(10))));
    return { ...x, texte: s.docs.map((d) => d.data()).filter((c) => !c.masque && c.texte).map((c) => `${c.auteurNom} : ${c.texte}`).join('\n') };
  }
  const d = await lireDelai(F.getDoc(F.doc(db, `${x.g === 'note' ? 'notes' : x.g === 'article' ? 'articles' : 'biblio'}/${x.r}`)));
  if (!d.exists()) throw new Error('il n’existe plus');
  const v = d.data();
  if (x.g === 'note') return { ...x, texte: String(v.texte || htmlEnTexte(v.html)).trim() };
  const lien = `${location.origin}/${adresse(x)}`;
  return { ...x, adresse: x.g === 'ressource' && v.url ? v.url : lien, texte: x.g === 'article' ? [v.resume, htmlEnTexte(v.corps)].filter(Boolean).join('\n') : v.resume || '' };
}
// Le bloc à placer dans le dossier du projet en cours ; une lecture qui échoue est signalée, le reste continue.
export async function blocDuProjet(incomplets = [], { contenu = false } = {}) { // contenu : la tâche est « Préparer un contenu »
  const lus = [];
  for (const x of elementsDuDossier(projetCourant()?.projet)) {
    try { lus.push(await lireElement(x)); } catch (e) { incomplets.push(`Élément joint « ${x.n} » : ${messageErreur(e)}`); }
  }
  return [contenu ? blocContenu(projetCourant()?.projet) : '', blocElements(lus)].filter(Boolean).join('\n\n');
}
