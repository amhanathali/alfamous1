// Blocs verset des livres (12 déc. 2026) : chaque verset cité est rendu en un seul bloc, arabe puis traduction.
//   <div class="verset-bloc" data-ref="7:179"><p class="ar" dir="rtl" lang="ar">…arabe des données…</p>
//   <p class="ws-Citation">…traduction (7.179)</p></div>
// L'arabe vient toujours des données (donnees/texte), jamais tapé. Fonctions pures (document ou racine passés en
// paramètre), testées par tests/livres-versets.test.mjs.
import { versetsDansTexte } from './articles-outils.js';

const echapper = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ARABE = /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/;
// Référence « (s.v) » ou « (s:v) » en fin de citation, ponctuation finale permise.
const REF_FIN = /\((\d{1,3})\s?[.:]\s?(\d{1,3})\)[\s.,;:!?»"”’)]*$/;
// Paragraphe de citation d'un livre (styles Word repris à l'import : Citation, Quote, Extrait…).
const CITATION = /\bws-(Citation|Quote|Extrait)/i;

// Classe de citation à employer : celle déjà présente dans le chapitre (même style Word à l'export), sinon ws-Citation.
export function classeCitation(racine) {
  for (const p of racine?.querySelectorAll?.('p[class]') ?? []) {
    const c = [...p.classList].find((x) => CITATION.test(x));
    if (c) return c;
  }
  return 'ws-Citation';
}

// Bloc d'un verset : arabe des données, puis la traduction suivie de sa référence « (s.v) ».
export function blocVersetLivre(ref, ar, traduction, classe = 'ws-Citation') {
  const [s, v] = String(ref).split(':');
  const t = String(traduction ?? '').replace(/\s+/g, ' ').trim();
  return `<div class="verset-bloc" data-ref="${echapper(ref)}"><p class="ar" dir="rtl" lang="ar">${echapper(ar)}</p>`
    + `<p class="${echapper(classe)}">${echapper(t || 'Interprétation…')} (${s}.${v})</p></div><p></p>`;
}

// Le paragraphe est-il une ligne arabe ?
const estArabe = (el) => !!el && (el.matches?.('.ar, [lang="ar"]') || (ARABE.test(el.textContent) && !/[A-Za-zÀ-ÿ]/.test(el.textContent)));

// Citations terminées par « (s.v) » qui n'ont pas encore leur arabe (ni dans un bloc verset, ni juste au-dessus).
// sourates : [{ n, versets }] (références inexistantes ignorées). Retourne [{ p, ref }] dans l'ordre du texte.
export function citationsSansArabe(racine, sourates) {
  const max = new Map((sourates ?? []).map((s) => [s.n, s.versets]));
  const res = [];
  for (const p of racine?.querySelectorAll?.('p') ?? []) {
    if (![...p.classList].some((c) => CITATION.test(c)) || p.closest('.verset-bloc')) continue;
    const m = p.textContent.trim().match(REF_FIN);
    if (!m) continue;
    const s = Number(m[1]); const v = Number(m[2]);
    if (!max.has(s) || v < 1 || v > max.get(s)) continue;
    if (estArabe(p.previousElementSibling)) continue;
    res.push({ p, ref: `${s}:${v}` });
  }
  return res;
}

// Range chaque citation choisie dans un bloc verset, arabe au-dessus. choix : [{ p, ref, ar }]. Retourne le nombre.
export function doublerCitations(doc, choix) {
  let n = 0;
  for (const { p, ref, ar } of choix ?? []) {
    if (!p?.parentNode || !ar) continue;
    const bloc = doc.createElement('div');
    bloc.className = 'verset-bloc';
    bloc.setAttribute('data-ref', ref);
    const pa = doc.createElement('p');
    pa.className = 'ar'; pa.setAttribute('dir', 'rtl'); pa.setAttribute('lang', 'ar');
    pa.textContent = ar;
    p.before(bloc);
    bloc.append(pa, p);
    n++;
  }
  return n;
}

// Versets cités dans un chapitre : blocs verset (data-ref) puis références du texte, sans doublon (60 au plus).
export function versetsDuChapitre(racine, sourates) {
  const refs = [...(racine?.querySelectorAll?.('.verset-bloc[data-ref]') ?? [])].map((b) => b.getAttribute('data-ref'))
    .filter((r) => /^\d{1,3}:\d{1,3}$/.test(r));
  const copie = racine.cloneNode(true);
  copie.querySelectorAll('ol.notes-chapitre, sup[data-note]').forEach((x) => x.remove());
  // Un espace entre les blocs : « (7.179)Suite » ne doit pas coller deux nombres.
  const texte = [...copie.querySelectorAll('p, li, h1, h2, h3, h4, h5, h6, td, blockquote')].map((x) => x.textContent).join('\n');
  return [...new Set([...refs, ...versetsDansTexte(texte, sourates, { prudent: true })])].slice(0, 60);
}

// ---------- Police arabe incorporée au .docx (obfuscation ECMA-376, partie 2, § 13.5) ----------
// Les 32 premiers octets de la police sont combinés (XOR) avec la clé tirée du GUID, lu à l'envers octet par octet.
export function obfusquerPolice(octets, guid) {
  const hex = String(guid).replace(/[{}-]/g, '');
  if (!/^[0-9a-f]{32}$/i.test(hex)) throw new Error('GUID de police invalide.');
  const cleOctets = Array.from({ length: 16 }, (_, i) => parseInt(hex.substr(30 - 2 * i, 2), 16));
  const sortie = new Uint8Array(octets);
  for (let i = 0; i < 32 && i < sortie.length; i++) sortie[i] ^= cleOctets[i % 16];
  return sortie;
}
