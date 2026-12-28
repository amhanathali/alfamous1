// Index des clés de la carte des thèmes : une seule source pour les suggestions (champ principal, champ de la carte) et, au lot 3,
// pour le filtre « Thèmes » du lexique. Calculs purs (testés par npm test, tests/themes-index.test.mjs) ; rien n'est copié ailleurs :
// renommer un thème dans la carte le renomme partout. Chaque ligne : { genre, cle, libelle, adresse, code }.
import { plier } from './surligner.js';
import { nomGrand } from './themes-outils.js';

export const plierNom = (t) => [...String(t ?? '').normalize('NFC')].map(plier).join('').replace(/\s+/g, ' ').trim();

// c : la carte construite (themes-outils.js, construireCarte) ou sa fiche { grands, themes }.
export function indexCarte(c) {
  const sortie = [];
  for (const [code, t] of Object.entries(c?.themes || {})) if (t?.nom) sortie.push({ genre: 'theme', cle: t.nom, libelle: 'thème', adresse: `#/themes?theme=${code}`, code });
  for (const code of Object.keys(c?.grands || {})) { const nom = nomGrand(c, code); if (nom) sortie.push({ genre: 'grand', cle: nom, libelle: 'grand thème', adresse: `#/themes?grand=${code}`, code }); }
  return sortie;
}
// Les noms seulement, par genre : ce que la liste sous le champ cherche dans la saisie.
export function nomsDeLaCarte(c) {
  const i = indexCarte(c);
  return { themes: i.filter((x) => x.genre === 'theme').map((x) => x.cle), grands: i.filter((x) => x.genre === 'grand').map((x) => x.cle) };
}

// Un nom complet de thème (ou de grand thème), accents ignorés : la ligne de l'index, sinon null.
export function trouverNom(c, texte) {
  const q = plierNom(texte);
  return q ? indexCarte(c).find((x) => plierNom(x.cle) === q) || null : null;
}

// La saisie du champ principal arrive dans la carte (28 déc. 2026) : chaque nom complet de thème devient une étiquette ; le reste
// (mots, racines, versets, sourates) reste du texte. Les noms ont des espaces : on essaie les suites de mots les plus longues d'abord.
// Rend { criteres: [{ genre, code, texte }], reste } ; « Ibrahim + جرم » → thème Ibrāhīm et « جرم ».
export function decouperSaisie(c, saisie) {
  const mots = String(saisie ?? '').split(/[\s+]+/).filter(Boolean);
  const criteres = []; const reste = [];
  let i = 0;
  while (i < mots.length) {
    let pris = null;
    for (let j = mots.length; j > i && !pris; j--) {
      const x = trouverNom(c, mots.slice(i, j).join(' '));
      if (x) pris = { x, j };
    }
    if (pris) { criteres.push({ genre: pris.x.genre, code: pris.x.code, texte: pris.x.cle }); i = pris.j; } else { reste.push(mots[i]); i++; }
  }
  return { criteres, reste: reste.join(' ') };
}

// La carte vers la recherche principale : les thèmes ne passent pas (elle ne les connaît pas). Rend { requete, laisses }.
export function versRecherchePrincipale(criteres, reste) {
  return { requete: String(reste || '').trim(), laisses: criteres.map((x) => x.texte) };
}

// Adresse de la carte pour une saisie venue du champ principal : #/themes?q=<reste>&t=<thèmes>&g=<grands thèmes> (28 déc. 2026).
export function adresseCarteDepuis(c, saisie) {
  const { criteres, reste } = decouperSaisie(c, saisie);
  const p = [];
  if (reste) p.push(`q=${encodeURIComponent(reste)}`);
  const t = criteres.filter((x) => x.genre === 'theme').map((x) => x.code); if (t.length) p.push(`t=${t.join(',')}`);
  const g = criteres.filter((x) => x.genre === 'grand').map((x) => x.code); if (g.length) p.push(`g=${g.join(',')}`);
  return p.length ? `#/themes?${p.join('&')}` : '#/themes';
}

// Les critères d'une adresse de la carte : t (ou l'ancien croiser), g, q (ou l'ancien racine). Anciennes adresses : ?q=, ?croiser=a,b&racine=x.
export function lireCriteres(params, c) {
  const codes = (v) => String(v || '').split(',').map((x) => x.trim()).filter(Boolean);
  const themes = codes(params.get('t') ?? params.get('croiser')).filter((k) => c.themes[k]);
  const grands = codes(params.get('g')).filter((k) => c.grands[k]);
  const texte = params.get('q') ?? params.get('racine') ?? '';
  return { criteres: [...themes.map((code) => ({ genre: 'theme', code, texte: c.themes[code].nom })), ...grands.map((code) => ({ genre: 'grand', code, texte: nomGrand(c, code) }))], texte };
}
export function adresseCriteres(criteres, texte) {
  const texteChips = criteres.filter((x) => x.genre === 'texte').map((x) => x.texte);
  const q = [...texteChips, String(texte || '').trim()].filter(Boolean).join(' ');
  const p = [];
  if (q) p.push(`q=${encodeURIComponent(q)}`);
  const t = criteres.filter((x) => x.genre === 'theme').map((x) => x.code); if (t.length) p.push(`t=${t.join(',')}`);
  const g = criteres.filter((x) => x.genre === 'grand').map((x) => x.code); if (g.length) p.push(`g=${g.join(',')}`);
  return p.length ? `#/themes?${p.join('&')}` : '#/themes';
}
// Ce que la carte cherche : thèmes, grands thèmes et texte (étiquettes « mot » et saisie réunies).
export function effectifs(criteres, texte) {
  const q = [...criteres.filter((x) => x.genre === 'texte').map((x) => x.texte), String(texte || '').trim()].filter(Boolean).join(' ');
  return { codes: criteres.filter((x) => x.genre === 'theme').map((x) => x.code), grands: criteres.filter((x) => x.genre === 'grand').map((x) => x.code), texte: q };
}

// Références (verset, plage, sourate) d'une saisie, séparées du reste (mots, racines) : « 36 جرم » → { references: ['36'], reste: 'جرم' }.
// « p 50 » n'est pas une référence (une page) : il reste dans le reste, la recherche principale le dira comme avant.
const REF_VERSET = /^\d{1,3}[:.,]\d{1,3}(?:-\d{1,3})?$/;
const REF_SOURATE = /^\d{1,3}$/;
export function separerReferences(texte) {
  const mots = String(texte ?? '').replace(/(\d)\s*-\s*(\d)/g, '$1-$2').split(/[\s+]+/).filter(Boolean);
  const references = []; const reste = [];
  mots.forEach((m, i) => {
    const page = /^p(?:age)?$/i.test(mots[i - 1] || '');
    if (!page && (REF_VERSET.test(m) || REF_SOURATE.test(m))) references.push(m); else reste.push(m);
  });
  return { references, reste: reste.join(' ') };
}
