// Quels composants Firebase une liste de fichiers modifiés concerne ?
// Utilisé par scripts/publier.mjs : on ne met en ligne que ce qui a changé.
// Règle prudente : un doute = le composant est déployé (rien ne se perd, c'est seulement plus lent).

export const COMPOSANTS = ['hosting', 'firestore', 'storage', 'functions'];

// Fichiers qui n'ont aucun effet sur la mise en ligne (documentation, tests, GitHub, outils locaux).
const SANS_EFFET = [/^docs\//, /^tests\//, /^\.github\//, /^\.vscode\//, /\.md$/i, /^LICENSE$/, /^\.gitignore$/];

export function composantsModifies(fichiers) {
  const resultat = new Set();
  for (const brut of fichiers) {
    const f = brut.replace(/\\/g, '/').trim();
    if (!f) continue;
    if (SANS_EFFET.some((re) => re.test(f))) continue;
    if (f === 'firestore.rules' || f === 'firestore.indexes.json') resultat.add('firestore');
    else if (f === 'storage.rules' || f === 'stockage-cors.json') resultat.add('storage');
    else if (f.startsWith('functions/')) resultat.add('functions');
    else if (f === 'firebase.json') COMPOSANTS.forEach((c) => resultat.add(c));
    else if (f.startsWith('src/') || f.startsWith('donnees/') || f.startsWith('scripts/construire')
      || f.startsWith('scripts/lib/') || f === 'package.json' || f === 'package-lock.json') resultat.add('hosting');
    else if (f.startsWith('scripts/') || f.startsWith('import/')) { /* outils locaux : rien à mettre en ligne */ }
    else resultat.add('hosting'); // fichier inconnu : on déploie le site par prudence
  }
  return COMPOSANTS.filter((c) => resultat.has(c));
}
