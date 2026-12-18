// Quelles fonctions Firebase une série de changements touche-t-elle ? (option --rapide de publier.mjs)
// Renvoie la liste des noms à redéployer, ou null = « je ne peux pas être sûr : tout redéployer » (prudence).
// Principe : un fichier de functions/ modifié touche les fonctions de index.js qui utilisent ce qu'il (ou un fichier qui l'importe) fournit ;
// une fonction de index.js dont le texte a changé est touchée ; tout le reste de index.js (en-tête, aides) modifié → null.

const FONCTION = /^export const (\w+)\s*=/gm;
const IMPORT = /^import\s*\{([^}]*)\}\s*from\s*'\.\/([\w.-]+)'/gm;

export function blocsDe(texte) {
  const t = String(texte || '').replace(/\r\n/g, '\n');
  const reperes = [...t.matchAll(FONCTION)].map((m) => ({ nom: m[1], debut: m.index }));
  const sansImports = (s) => s.replace(/^import .*$/gm, '').trim();
  const entete = sansImports(t.slice(0, reperes.length ? reperes[0].debut : t.length));
  const blocs = new Map();
  reperes.forEach((r, i) => blocs.set(r.nom, t.slice(r.debut, i + 1 < reperes.length ? reperes[i + 1].debut : t.length).trim()));
  return { entete, blocs };
}

// fichiers : chemins modifiés (relatifs au dépôt) ; textes : { 'functions/x.js': texte actuel } de tous les .js de functions/ ; indexAvant : ancien index.js
export function fonctionsModifiees(fichiers, textes, indexAvant) {
  const propres = fichiers.map((f) => f.replace(/\\/g, '/')).filter((f) => f.startsWith('functions/'));
  if (propres.some((f) => !/^functions\/[\w.-]+\.js$/.test(f))) return null; // package.json, sous-dossier, autre type : prudence
  const index = textes['functions/index.js'];
  if (index === undefined || indexAvant === undefined) return null;
  // fichiers touchés, élargis à ceux qui les importent (index exclu : traité à part)
  const touches = new Set(propres.map((f) => f.slice('functions/'.length)).filter((f) => f !== 'index.js'));
  for (let change = true; change;) {
    change = false;
    for (const [chemin, texte] of Object.entries(textes)) {
      const nom = chemin.slice('functions/'.length);
      if (nom === 'index.js' || touches.has(nom)) continue;
      for (const m of String(texte).matchAll(IMPORT)) if (touches.has(m[2])) { touches.add(nom); change = true; break; }
    }
  }
  const noms = new Set(); // identifiants de index.js venant d'un fichier touché
  for (const m of index.replace(/\r\n/g, '\n').matchAll(IMPORT)) if (touches.has(m[2])) m[1].split(',').map((s) => s.trim().split(/\s+as\s+/).pop()).filter(Boolean).forEach((n) => noms.add(n));
  const apres = blocsDe(index), avant = blocsDe(indexAvant);
  if (apres.entete !== avant.entete) return null;
  for (const n of avant.blocs.keys()) if (!apres.blocs.has(n)) return null; // fonction supprimée : un déploiement complet la retire
  const liste = [];
  for (const [nom, bloc] of apres.blocs) {
    const change = avant.blocs.get(nom) !== bloc;
    const utilise = [...noms].some((n) => new RegExp(`(^|[^\\w$])${n.replace(/\$/g, '\\$')}([^\\w$]|$)`).test(bloc));
    if (change || utilise) liste.push(nom);
  }
  return liste.length ? liste : null;
}
