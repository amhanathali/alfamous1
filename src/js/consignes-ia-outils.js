// Page « Consignes » et boutons « pour mon IA » hors Atelier (1er janv. 2027) : rangement par endroit d'usage et assemblage
// des textes. Les textes viennent de la collection « consignes » ; ici, des fonctions pures (tests/consignes-ia.test.mjs).
// Les consignes de l'Atelier n'ont pas de champ « endroit » ; les autres ont genre « texte » et un endroit.

export const ENDROITS = [['atelier', 'Atelier'], ['ecrits', 'Note, Article et Livre'], ['note', 'Note'], ['article', 'Article'], ['livre', 'Livre'], ['biblio', 'Biblio']];
export const endroitDe = (c) => c.endroit || 'atelier';
export const nomEndroit = (id) => ENDROITS.find(([k]) => k === id)?.[1] || id;
// Endroits montrés depuis la fenêtre d'un bouton : le sien, et les règles partagées d'une note, d'un article ou d'un livre.
export const endroitsLus = (endroit) => (['note', 'article', 'livre'].includes(endroit) ? ['ecrits', endroit] : [endroit]);

const ORDRE_GENRE = { commune: 0, tache: 1, ajout: 2, texte: 3 };
const trier = (liste) => [...liste].sort((a, b) => (ORDRE_GENRE[a.genre] ?? 9) - (ORDRE_GENRE[b.genre] ?? 9) || (a.ordre ?? 0) - (b.ordre ?? 0) || String(a.titre).localeCompare(String(b.titre), 'fr'));
// [[id, nom, consignes]] : seulement les endroits qui en ont ; « seuls » limite aux endroits demandés.
export const parEndroit = (liste, seuls = null) => ENDROITS.filter(([k]) => !seuls || seuls.includes(k))
  .map(([k, nom]) => [k, nom, trier((liste || []).filter((c) => endroitDe(c) === k))]).filter(([, , l]) => l.length);

// Consignes que le code appelle par leur nom ; celles ajoutées par l'admin suivent, à leur endroit.
const CONNUES = ['ecrits-coran', 'ecrits-communes', 'article-blog', 'article-critiques', 'article-identite', 'article-reflexions', 'article-demande',
  'note-demande', 'livre-voix', 'livre-oeuvre', 'livre-forme', 'livre-demande', 'livre-demande-oeuvre', 'livre-demande-reponse',
  'livre-demande-remarques', 'livre-demande-claude', 'biblio-presenter'];
const FAMILLES_A_CONSIGNE = ['critiques', 'identite', 'reflexions'];

// Lecteur d'une liste : le texte d'une consigne en service ('' si retirée). Une consigne absente de la base : erreur, jamais
// un texte préparé en silence sans elle.
function lecteur(liste) {
  const par = new Map((liste || []).map((c) => [c.id, c]));
  return (id) => {
    const c = par.get(id);
    if (!c || typeof c.texte !== 'string') throw new Error(`La consigne « ${id} » n’est pas installée : le texte n’a pas été préparé. Écris à l’équipe (page Contact).`);
    return c.actif === false ? '' : c.texte.trim();
  };
}
const ajoutees = (liste, endroits) => trier((liste || []).filter((c) => c.genre === 'texte' && c.actif !== false && endroits.includes(c.endroit) && !CONNUES.includes(c.id))).map((c) => c.texte.trim());
const enLignes = (textes) => textes.flatMap((t) => t.split('\n')).map((l) => l.trim().replace(/^-\s+/, '')).filter(Boolean);

// La règle d'or, les versets cités et la langue n'existent qu'à un endroit : « Règles communes » de l'Atelier. Les notes,
// articles et chapitres reprennent ces parties (un titre seul sur sa ligne, jusqu'à la ligne vide suivante).
export const PARTIES_COMMUNES = ['LA RÈGLE D\'OR', 'LANGUE', 'VERSETS CITÉS'];
export function partie(texte, titre) {
  const lignes = String(texte).replace(/\r\n?/g, '\n').split('\n').map((l) => l.trim());
  const i = lignes.indexOf(titre);
  const fin = lignes.indexOf('', i + 1);
  const corps = i < 0 ? [] : lignes.slice(i + 1, fin < 0 ? lignes.length : fin);
  if (!corps.length) throw new Error(`La partie « ${titre} » manque dans les consignes « Règles communes » de l’Atelier : le texte n’a pas été préparé. Écris à l’équipe (page Contact).`);
  return corps.join('\n');
}

// Texte d'une note, d'un article ou d'un chapitre : { regles: [lignes], demande }.
export function composerDossier(liste, { endroit, coran = false, famille = '', oeuvre = null, remarques = false }) {
  const t = lecteur(liste);
  const commune = t('commune');
  const [regleOr, langue, versets] = PARTIES_COMMUNES.map((titre) => partie(commune, titre));
  const ids = [
    ...(coran ? ['ecrits-coran'] : []),
    ...(FAMILLES_A_CONSIGNE.includes(famille) ? [`article-${famille}`] : []),
    ...(endroit === 'livre' ? [oeuvre ? 'livre-oeuvre' : 'livre-voix', 'livre-forme'] : []),
  ];
  const propre = (x) => x.replace('{auteur}', () => oeuvre?.auteur || 'un autre auteur').replace('{edition}', () => (oeuvre?.edition ? ` (${oeuvre.edition})` : ''));
  const regles = enLignes([
    ...(coran ? [`Règle d'or : ${regleOr}`] : []),
    ...ids.map(t).map(propre),
    ...ajoutees(liste, endroitsLus(endroit)),
    versets,
    langue,
    t('ecrits-communes'),
    ...(endroit === 'article' ? [t('article-blog')] : []),
  ]);
  const demande = endroit === 'livre'
    ? [[t(oeuvre ? 'livre-demande-oeuvre' : 'livre-demande'), t('livre-demande-reponse'), remarques ? t('livre-demande-remarques') : ''].filter(Boolean).join(' '), t('livre-demande-claude')].filter(Boolean).join('\n')
    : t(`${endroit}-demande`);
  return { regles, demande };
}

// « Compléter avec une IA » de la Biblio. Une ligne qui ne contient qu'un emplacement vide disparaît.
export function composerBiblio(liste, valeurs) {
  const modele = lecteur(liste)('biblio-presenter');
  const texte = modele.split('\n').flatMap((ligne) => {
    const m = ligne.trim().match(/^\{(lecture|type|champType)\}$/);
    if (m) return valeurs[m[1]] ? [valeurs[m[1]]] : [];
    return [ligne.replace(/\{(lecture|type|champType)\}/g, (_, k) => valeurs[k] || '')];
  }).join('\n');
  return [texte, ...ajoutees(liste, ['biblio'])].filter(Boolean).join('\n\n');
}
