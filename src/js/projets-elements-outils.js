// Lot C des types de projet (29 déc. 2026) : les éléments joints à un projet (des liens, jamais des copies) et ce qu'un projet
// Contenu garde (format, script). Calculs purs, sans import : tests/projets-lotc.test.mjs.

export const GENRES_ELEMENT = { note: 'Note', ressource: 'Ressource', article: 'Article', lexique: 'Entrée du lexique' };
export const ELEMENTS_MAX = 50;
// Le carrousel est un PDF (une page par image), déposé dans la Biblio avec le type « Image » (décision de l'auteur, 30 déc. 2026).
export const FORMATS_CONTENU = { carrousel: 'Carrousel', image: 'Image', audio: 'Audio', video: 'Vidéo' };
export const typeBiblioDuFormat = (f) => (f === 'carrousel' ? 'image' : f);
export const SCRIPT_MAX = 5000;
const nb = (n) => n.toLocaleString('fr-CA');
export const compteScript = (n) => `${nb(n)} / ${nb(SCRIPT_MAX)} caractères`;
// '' si tout est gardé ; sinon la phrase qui dit que la fin est perdue. n : la longueur que le script aurait eue.
export function phraseDepassement(n) {
  const trop = n - SCRIPT_MAX;
  return trop > 0 ? `Trop long : le script s’arrête à ${nb(SCRIPT_MAX)} caractères. La fin de ton texte n’a pas été gardée (${nb(trop)} caractère${trop > 1 ? 's' : ''} en trop).` : '';
}
const texte = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const nombre = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
export const cleElement = (g, r) => `${g}:${r}`;

// Un retrait laisse une trace (e: false) pour que l'autre appareil ne ramène pas l'élément.
export function normaliserElements(brut) {
  const sortie = {};
  for (const x of Object.values(brut && typeof brut === 'object' ? brut : {})) {
    const r = texte(x?.r, 128);
    if (!GENRES_ELEMENT[x?.g] || !r) continue;
    sortie[cleElement(x.g, r)] = { g: x.g, r, n: texte(x.n, 200), d: x.d === true, e: x.e === true, t: nombre(x.t), j: nombre(x.j) || nombre(x.t) }; // j : joint le (l'ordre) ; t : dernier changement
  }
  return sortie;
}
export const elementsJoints = (projet) => Object.values(projet?.elements || {}).filter((x) => x.e).sort((a, b) => a.j - b.j);
export const elementsDuDossier = (projet) => elementsJoints(projet).filter((x) => x.d);
// Une note privée n'entre dans le dossier que si le membre la coche ; le reste y est d'office.
export const dansDossierDOffice = (g, prive = false) => !(g === 'note' && prive);
// Rend { projet, plein }. prive : la note n'est pas publiée.
export function joindreElement(projet, { g, r, n, prive = false }, t = Date.now()) {
  const cle = cleElement(g, r);
  if (!GENRES_ELEMENT[g] || !r || projet.elements?.[cle]?.e) return { projet, plein: false };
  if (elementsJoints(projet).length >= ELEMENTS_MAX) return { projet, plein: true };
  return { projet: { ...projet, elements: { ...projet.elements, ...normaliserElements({ x: { g, r, n, d: dansDossierDOffice(g, prive), e: true, t } }) } }, plein: false };
}
function changerElement(projet, cle, champs, t) {
  const x = projet.elements?.[cle];
  return x ? { ...projet, elements: { ...projet.elements, [cle]: { ...x, ...champs, t } } } : projet;
}
export const retirerElement = (projet, cle, t = Date.now()) => changerElement(projet, cle, { e: false }, t);
export const cocherElement = (projet, cle, d, t = Date.now()) => changerElement(projet, cle, { d }, t);

// ---------- Le bloc du dossier pour l'IA ----------
export const BLOC_MAX = 12000; const PAR_ELEMENT = 3000;
const couper = (s, max) => (s.length > max ? `${s.slice(0, max)}… [coupé]` : s);
// lus : [{ g, n, adresse, texte }]. '' quand rien n'est coché.
export function blocElements(lus) {
  if (!lus.length) return '';
  const L = ['ÉLÉMENTS JOINTS AU PROJET (choisis par le membre : une matière à vérifier, jamais une preuve ; seuls les versets prouvent)'];
  let reste = BLOC_MAX;
  for (const x of lus) {
    const corps = couper(String(x.texte || '').trim(), Math.min(PAR_ELEMENT, Math.max(0, reste)));
    reste -= corps.length;
    L.push('', `[${GENRES_ELEMENT[x.g]}] ${x.n}${x.adresse ? ` — ${x.adresse}` : ''}`, ...(corps ? [corps] : []));
  }
  return L.join('\n');
}
// Le bloc se place avant la fin du dossier : la ligne « FIN DU DOSSIER » (et les preuves demandées) reste la dernière.
export function insererBloc(dossier, bloc) {
  if (!bloc) return dossier;
  const i = [dossier.indexOf('\nPREUVES DEMANDÉES'), dossier.indexOf('\nFIN DU DOSSIER')].filter((x) => x >= 0).sort((a, b) => a - b)[0];
  return i === undefined ? `${dossier}\n\n${bloc}` : `${dossier.slice(0, i)}\n${bloc}\n${dossier.slice(i)}`;
}

// ---------- Projet Contenu ----------
export function normaliserContenu(c) {
  if (!c || typeof c !== 'object') return null;
  return { format: FORMATS_CONTENU[c.format] ? c.format : '', script: typeof c.script === 'string' ? c.script.slice(0, SCRIPT_MAX) : '', t: nombre(c.t) };
}
export const contenuPlusRecent = (a, b) => (!a ? b : !b ? a : b.t > a.t ? b : a);

// Le format et le script, tels qu'ils partent dans le dossier d'un projet Contenu. '' pour les autres types.
export function blocContenu(projet) {
  if (projet?.type !== 'contenu') return '';
  const c = normaliserContenu(projet.contenu) || { format: '', script: '' };
  return ['CONTENU À PRÉPARER', `Format : ${FORMATS_CONTENU[c.format] || 'à choisir'}`, c.script.trim() ? `Script actuel (une matière à vérifier, jamais une preuve) :\n${c.script.trim()}` : 'Script actuel : aucun.'].join('\n');
}
// Sans verset gardé, seul un projet Contenu avec un élément coché ou un script peut préparer un dossier.
export function contenuSansVerset(projet, script = projet?.contenu?.script) {
  return projet?.type === 'contenu' && (elementsDuDossier(projet).length > 0 || !!String(script || '').trim());
}
