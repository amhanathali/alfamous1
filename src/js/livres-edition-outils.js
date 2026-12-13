// Livres de travail : édition après l'import et « texte d'un autre auteur » (13 déc. 2026) — fonctions pures.
// - Titre, sous-titre, auteur du texte, édition source, domaine public (champs sousTitre et oeuvre du livre).
// - Sections ajoutées ou coupées après l'import : l'Origine suit la coupe quand le paragraphe y est retrouvé ;
//   une section créée dans l'atelier n'a pas d'Origine (rien n'est inventé).
// - Notes distinguées : <li data-source="auteur|source|edition"> dans la liste des notes du chapitre.
// - Vis-à-vis : paragraphes de l'Origine et du Travail mis en regard (texte ancien / version d'aujourd'hui).
// Le DOM est passé en paramètre (navigateur, ou jsdom dans les tests : tests/livres-edition.test.mjs).
import { reduire } from './livres-page-source-outils.js';

export const LIMITES_OEUVRE = { sousTitre: 300, auteur: 200, edition: 300 };

// Champ « oeuvre » du livre (texte d'un autre auteur) : null si la case n'est pas cochée.
export function normaliserOeuvre(o) {
  if (!o) return null;
  return {
    auteur: String(o.auteur || '').trim().slice(0, LIMITES_OEUVRE.auteur),
    edition: String(o.edition || '').trim().slice(0, LIMITES_OEUVRE.edition),
    domainePublic: !!o.domainePublic,
  };
}
// Ligne d'en-tête du livre : « Texte de René Descartes · édition Hachette, 1856 · domaine public ».
export function ligneOeuvre(o) {
  if (!o) return '';
  return [o.auteur && `Texte de ${o.auteur}`, o.edition && `édition source : ${o.edition}`, o.domainePublic ? 'domaine public' : 'droits à vérifier'].filter(Boolean).join(' · ');
}

// ---------- Notes ----------
// Origine d'une note : de l'auteur du texte (par défaut), de l'édition source, ou de la présente édition (N.d.É.).
export const ORIGINES_NOTE = {
  auteur: { nom: 'Auteur du texte', mention: '' },
  source: { nom: 'Édition source', mention: '(note de l\'édition source)' },
  edition: { nom: 'Cette édition (N.d.É.)', mention: '(N.d.É.)' },
};
export const origineNote = (li) => (ORIGINES_NOTE[li?.getAttribute?.('data-source')] ? li.getAttribute('data-source') : 'auteur');

// Place d'une note dans le livre exporté (data-genre, sur la note et sur ses appels) : bas de page par défaut, ou fin
// du livre. Un livre importé de Word garde le genre de chaque note d'origine ; un livre importé d'un PDF n'en a pas.
export const PLACES_NOTE = { bas: 'Bas de page', fin: 'Fin du livre' };
export const placeNote = (li) => (li?.getAttribute?.('data-genre') === 'fin' ? 'fin' : 'bas');
export function poserPlaceNote(racine, li, genre) {
  const g = genre === 'fin' ? 'fin' : 'bas';
  li.setAttribute('data-genre', g);
  const n = li.getAttribute('data-note');
  racine.querySelectorAll('sup[data-note]').forEach((s) => { if (s.getAttribute('data-note') === n) s.setAttribute('data-genre', g); });
}
// Genre d'un appel de note à l'export : celui de l'appel, sinon de la note, sinon bas de page.
export const genreAppel = (sup, li) => (sup?.getAttribute('data-genre') || li?.getAttribute?.('data-genre')) === 'fin' ? 'fin' : 'bas';

// ---------- Blocs ----------
const blocs = (doc, html) => {
  const z = doc.createElement('div');
  z.innerHTML = String(html || '');
  const ol = [...z.children].find((e) => e.matches('ol.notes-chapitre'));
  const notes = ol ? [...ol.children] : [];
  ol?.remove();
  return { blocs: [...z.children], notes };
};
// Début du texte d'un bloc, sans les appels de notes : sert à reconnaître un paragraphe resté proche de l'original.
const cleBloc = (el) => { if (!el) return ''; const c = el.cloneNode(true); c.querySelectorAll('sup[data-note]').forEach((x) => x.remove()); return reduire(c.textContent).slice(0, 30); };
// Même début : l'un commence comme l'autre, sur 12 caractères au moins (un paragraphe court peut finir plus tôt).
const memeDebut = (a, b) => { const n = Math.min(a.length, b.length); return n >= 12 ? a.slice(0, n) === b.slice(0, n) : (n >= 4 && a === b); };
// HTML d'une suite de blocs, avec les notes qu'ils appellent.
function avecNotes(liste, notes) {
  const appels = new Set(liste.flatMap((b) => [...b.querySelectorAll('sup[data-note]')].map((s) => s.getAttribute('data-note'))));
  const li = notes.filter((n) => appels.has(n.getAttribute('data-note')));
  return liste.map((b) => b.outerHTML).join('') + (li.length ? `<ol class="notes-chapitre">${li.map((n) => n.outerHTML).join('')}</ol>` : '');
}

// ---------- Couper une section ----------
// c : { origine, travail, sources } ; k : premier bloc (du Travail) de la seconde moitié (1 ≤ k < nombre de blocs).
// L'Origine est coupée au même paragraphe s'il y est retrouvé (début du texte) ; sinon elle reste entière avec la
// moitié qui garde la section, et l'autre moitié n'a pas d'Origine. Les pages source (sources) suivent l'Origine.
// Retourne { premier, second, origineCoupee } (premier : blocs avant k) ou null si k est hors limites.
export function couperChapitre(doc, c, k, nouvelleAvant = false) {
  const t = blocs(doc, c.travail ?? c.origine);
  if (!(k >= 1 && k < t.blocs.length)) return null;
  const o = blocs(doc, c.origine);
  const sources = Array.isArray(c.sources) ? c.sources : [];
  // Paragraphe de coupe dans l'Origine : le bloc k, sinon juste après le dernier bloc de la première moitié.
  const cles = o.blocs.map(cleBloc);
  let ko = -1;
  const ck = cleBloc(t.blocs[k]);
  ko = cles.findIndex((x, i) => i >= 1 && memeDebut(x, ck));
  if (ko < 1) { const cp = cleBloc(t.blocs[k - 1]); let j = -1; cles.forEach((x, i) => { if (memeDebut(x, cp)) j = i; }); ko = j >= 0 && j + 1 < o.blocs.length ? j + 1 : -1; }
  const moitie = (de, a) => ({ travail: avecNotes(t.blocs.slice(de, a), t.notes) });
  const premier = moitie(0, k); const second = moitie(k, t.blocs.length);
  if (ko >= 1) {
    premier.origine = avecNotes(o.blocs.slice(0, ko), o.notes); premier.sources = sources.slice(0, ko);
    second.origine = avecNotes(o.blocs.slice(ko), o.notes); second.sources = sources.slice(ko);
  } else {
    // Origine entière avec la section gardée (celle qui n'est pas nouvelle).
    const garde = nouvelleAvant ? second : premier; const neuve = nouvelleAvant ? premier : second;
    garde.origine = c.origine; garde.sources = sources; neuve.origine = ''; neuve.sources = [];
  }
  return { premier, second, origineCoupee: ko >= 1 };
}

// ---------- Relier une Origine ----------
// Section sans Origine (créée dans l'atelier) : elle reprend des paragraphes de l'Origine d'une autre section, avec
// leurs notes et leurs pages source. indices : blocs de l'Origine source, dans l'ordre. retirer : ôtés de la source.
// Retourne { pris: { origine, sources }, reste: { origine, sources } | null } ou null si rien n'est choisi.
export function reprendreOrigine(doc, source, indices, retirer = true) {
  const o = blocs(doc, source.origine);
  const k = [...new Set(indices)].filter((x) => x >= 0 && x < o.blocs.length).sort((a, b) => a - b);
  if (!k.length) return null;
  const sources = Array.isArray(source.sources) ? source.sources : [];
  const pris = { origine: avecNotes(k.map((x) => o.blocs[x]), o.notes), sources: sources.length ? k.map((x) => sources[x] ?? '') : [] };
  if (!retirer) return { pris, reste: null };
  const garde = o.blocs.map((_, x) => x).filter((x) => !k.includes(x));
  return { pris, reste: { origine: avecNotes(garde.map((x) => o.blocs[x]), o.notes), sources: sources.length ? garde.map((x) => sources[x] ?? '') : [] } };
}

// Ordre des sections après l'insertion d'une nouvelle à la position p (0 = en tête) : Map id → nouvel ordre.
export function ordresApresInsertion(chapitres, p) {
  const m = new Map();
  chapitres.forEach((c, i) => { const n = i < p ? i : i + 1; if (n !== c.ordre) m.set(c.id, n); });
  return m;
}
// Ordre après le retrait de la section d'identifiant id.
export function ordresApresRetrait(chapitres, id) {
  const m = new Map();
  chapitres.filter((c) => c.id !== id).forEach((c, i) => { if (i !== c.ordre) m.set(c.id, i); });
  return m;
}
// Identifiant libre suivant (c001…c300) ; null si plus de place.
export function idLibre(chapitres, max = 300) {
  const n = Math.max(0, ...chapitres.map((c) => Number(String(c.id).slice(1)) || 0)) + 1;
  if (n <= max) return `c${String(n).padStart(3, '0')}`;
  for (let k = 1; k <= max; k++) { const id = `c${String(k).padStart(3, '0')}`; if (!chapitres.some((c) => c.id === id)) return id; }
  return null;
}

// ---------- Vis-à-vis ----------
// Paragraphes de l'Origine et du Travail mis en regard, dans l'ordre. Un paragraphe resté proche de l'original (même
// début) se cale sur lui ; sinon, le suivant de l'Origine lui fait face. Ce qui reste d'un côté seulement a une case vide.
// Retourne { lignes: [{ o: Element|null, t: Element|null }], notesO, notesT }.
export function visAVis(doc, origine, travail) {
  const o = blocs(doc, origine); const t = blocs(doc, travail);
  const cles = o.blocs.map(cleBloc); const clesT = t.blocs.map(cleBloc);
  const lignes = []; let j = 0;
  t.blocs.forEach((b, i) => {
    const ck = clesT[i];
    let trouve = -1;
    for (let x = j; x < Math.min(cles.length, j + 4); x++) if (memeDebut(cles[x], ck)) { trouve = x; break; }
    if (trouve >= 0) { while (j < trouve) lignes.push({ o: o.blocs[j++], t: null }); lignes.push({ o: o.blocs[j++], t: b }); return; }
    // Paragraphe ajouté : l'original suivant attend le paragraphe du Travail qui lui ressemble.
    const attendu = j < cles.length && clesT.slice(i + 1, i + 4).some((x) => memeDebut(x, cles[j]));
    lignes.push(attendu ? { o: null, t: b } : { o: o.blocs[j++] || null, t: b });
  });
  while (j < o.blocs.length) lignes.push({ o: o.blocs[j++], t: null });
  return { lignes, notesO: o.notes, notesT: t.notes };
}

// ---------- Note sur cette édition ----------
// Modèle proposé pour un texte d'un autre auteur (section liminaire, exportée) ; l'auteur le relit et l'adapte.
const ech = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function noteSurEdition(livre) {
  const o = livre?.oeuvre || {};
  const qui = o.auteur || 'l\'auteur';
  return [
    `<p><i>${ech(livre?.titre || 'Ce livre')}</i>${o.auteur ? ` est un texte de ${ech(o.auteur)}` : ''}. Cette édition en propose une version en français d'aujourd'hui${o.edition ? `, établie à partir de ${ech(o.edition)}` : ''}.</p>`,
    `<p>Le but est de transmettre fidèlement la pensée de ${ech(qui)} à un lecteur actuel. Le texte suit l'original phrase par phrase, dans le même ordre. Rien n'y est ajouté, rien n'en est retranché. Nous avons gardé ses mots autant que possible. Une phrase trop longue a été découpée ou ponctuée autrement, avec les mêmes mots. Une tournure qui ne se dit plus a été remplacée par son équivalent actuel.</p>`,
    '<p>Quand un mot ancien était rare ou trop vieilli pour être compris, il a été gardé dans le texte et expliqué en note. Ces notes sont celles de la présente édition (N.d.É.), et non de l\'auteur.</p>',
    `<p>Nous avons gardé la voix de ${ech(qui)}. Le texte d'origine reste consultable, paragraphe par paragraphe, dans l'atelier Alfamous.</p>`,
  ].join('');
}
