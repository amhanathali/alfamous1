// Réunion des commentaires de versets aux interprétations et retrait des doublons (10 déc. 2026) : plan, fonctions
// pures testées par tests/reunir-commentaires.test.mjs. Écriture : scripts/reunir-commentaires.mjs.
const net = (t) => String(t ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
const ms = (d) => (d?.toMillis ? d.toMillis() : d instanceof Date ? d.getTime() : Date.parse(d) || 0);
const parDate = (a, b) => ms(a.creeLe) - ms(b.creeLe) || String(a.id).localeCompare(String(b.id));
export const TEXTE_MAX = 4000;

// Compte d'un auteur sans compte (même règle que scripts/lib/import-interpretations.mjs).
export const uidImport = (nom) => `import-${String(nom).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;

// Textes réunis : un texte déjà contenu dans un autre (espaces près) n'est pas répété.
export function reunirTextes(textes) {
  let total = '';
  for (const t of textes.map((x) => String(x ?? '').trim()).filter(Boolean)) {
    if (net(total).includes(net(t))) continue;
    total = net(t).includes(net(total)) ? t : `${total}\n\n${t}`;
  }
  return total;
}
// Commentaire tiré d'un article : la mention de l'article suit le texte.
export const texteCommentaire = (c) => (c.article?.titre ? `${String(c.texte).trim()}\n(Tiré de l'article « ${c.article.titre} »)` : c.texte);

// comptes : Map nom → uid, pour les seuls auteurs dont tout le contenu doit rejoindre ce compte (décision de l'auteur).
// → { interpretations: [{ cible, uid, nom, cle, texte, base, retirer, commentaires }], lexique: [{ garder, texte, uid,
//     supprimer }], ignores: [{ id, raison }] } ; seulement ce qui change.
export function planifier({ interpretations, commentaires, comptes = new Map() }) {
  const cibleDe = (d) => comptes.get(d.auteurNom) ?? d.auteurUid ?? null;
  const ignores = [];
  const grouper = (docs, cleDe) => {
    const g = new Map();
    for (const d of docs) { const k = cleDe(d); if (!g.has(k)) g.set(k, []); g.get(k).push(d); }
    return g;
  };

  // Versets : par compte et par verset.
  const visibles = (docs) => docs.filter((d) => { if (d.masque) ignores.push({ id: d.id, raison: 'masqué' }); return !d.masque; });
  const uidVerset = (d) => cibleDe(d) ?? uidImport(d.auteurNom);
  const versets = grouper([
    ...visibles(interpretations).map((d) => ({ ...d, genre: 'interp' })),
    ...visibles(commentaires.filter((c) => c.type === 'verset')).map((d) => ({ ...d, genre: 'com' })),
  ], (d) => `${d.cle}|${uidVerset(d)}`);
  const sortieVersets = [];
  for (const docs of versets.values()) {
    const uid = uidVerset(docs[0]);
    const { cle } = docs[0];
    const cible = `${cle.replace(':', '-')}_${uid}`;
    const coms = docs.filter((d) => d.genre === 'com').sort(parDate);
    const interps = docs.filter((d) => d.genre === 'interp').sort((a, b) => (b.id === cible) - (a.id === cible) || parDate(a, b));
    if (!coms.length && interps.length === 1 && interps[0].id === cible) continue;
    const masquee = interpretations.find((d) => d.id === cible && d.masque);
    if (masquee) { ignores.push(...docs.map((d) => ({ id: d.id, raison: `interprétation ${cible} masquée` }))); continue; }
    // Texte déjà contenu : sans la mention de l'article ; sinon avec.
    let texte = reunirTextes(interps.map((d) => d.texte));
    for (const c of coms) if (!net(texte).includes(net(c.texte))) texte = reunirTextes([texte, texteCommentaire(c)]);
    if (texte.length > TEXTE_MAX) { ignores.push(...docs.map((d) => ({ id: d.id, raison: `plus de ${TEXTE_MAX} caractères une fois réunis` }))); continue; }
    sortieVersets.push({
      cible, uid, cle, nom: interps[0]?.auteurNom ?? coms[0].auteurNom, texte,
      base: interps[0] ?? null, retirer: interps.filter((d) => d.id !== cible), commentaires: coms,
    });
  }

  // Lexique : une interprétation par auteur et par entrée ; rattachement au compte.
  const lexique = [];
  const lex = visibles(commentaires.filter((c) => c.type === 'lexique'));
  for (const docs of grouper(lex, (d) => `${d.cle}|${cibleDe(d) ?? `nom:${d.auteurNom}`}`).values()) {
    docs.sort(parDate);
    const garder = docs[0];
    const uid = cibleDe(garder);
    const texte = reunirTextes(docs.map((d) => d.texte));
    if (docs.length === 1 && uid === (garder.auteurUid ?? null)) continue;
    if (texte.length > TEXTE_MAX) { ignores.push(...docs.map((d) => ({ id: d.id, raison: `plus de ${TEXTE_MAX} caractères une fois réunis` }))); continue; }
    lexique.push({ garder, uid, texte: docs.length === 1 ? garder.texte : texte, supprimer: docs.slice(1) });
  }
  return { interpretations: sortieVersets, lexique, ignores };
}
