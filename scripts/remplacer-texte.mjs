// Recherche et remplacement de texte dans tout Firestore (demande de l'auteur, 11 déc. 2026 :
// « DigneDeFoi.Info » → « blog.alfamous.ca », puis « DigneDeFoi » → « Blog »).
// Parcourt toutes les collections et sous-collections, tous les champs texte (objets et listes compris).
//   node scripts/remplacer-texte.mjs                  émulateurs, lecture seule (relevé)
//   node scripts/remplacer-texte.mjs --projet essai   relevé sur l'essai ; --ecrire applique
// Avec --ecrire, chaque document modifié est d'abord copié dans sauvegardes/ (hors Git) pour pouvoir revenir en arrière.
// Les identifiants de documents (adresses d'articles, ex. « dignedefoi ») ne sont jamais changés : ce ne sont pas des champs.
// Clé de service HORS du dépôt : GOOGLE_APPLICATION_CREDENTIALS.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

// Remplacements, dans l'ordre. Le domaine d'abord (toutes casses), puis le nom seul.
// Le nom seul n'est pas remplacé à l'intérieur d'une adresse (…/dignedefoi.html, slug) : voir horsAdresse.
export const REMPLACEMENTS = [
  [/dignedefoi\.info/gi, 'blog.alfamous.ca'],
  [/DigneDeFoi/gi, 'Blog'],
];

// Champs d'adresse jamais touchés : slug (page /articles/<slug>/ et redirections), import.* (adresse d'origine).
export const CHAMPS_ADRESSE = /^(slug|import\.|url$)/;

// Remplace le nom seul hors des adresses : un mot collé à « / » ou suivi de « .html », « / », « - », « _ » reste.
export function remplacer(texte) {
  let t = texte.replace(REMPLACEMENTS[0][0], REMPLACEMENTS[0][1]);
  t = t.replace(/DigneDeFoi/gi, (m, i, s) => {
    const avant = s[i - 1] || '';
    const apres = s.slice(i + m.length, i + m.length + 5);
    if (/[/_\-]/.test(avant) || /^(\.html|\/|-|_)/.test(apres)) return m;
    return 'Blog';
  });
  return t;
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/').replace(/^([A-Za-z]):/, '/$1:')}` || process.argv[1]?.endsWith('remplacer-texte.mjs')) {
  const args = process.argv.slice(2);
  const alias = args.includes('--projet') ? args[args.indexOf('--projet') + 1] : null;
  const ecrire = args.includes('--ecrire');
  const arreter = (m) => { console.error(m); process.exit(1); };
  let app;
  if (!alias) {
    process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8085';
    app = initializeApp({ projectId: 'demo-alfamous1' });
  } else {
    const projectId = JSON.parse(readFileSync(new URL('../.firebaserc', import.meta.url))).projects[alias];
    if (!projectId || alias === 'default') arreter(`Projet inconnu : ${alias} (essai ou prod).`);
    if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) arreter('Indiquez la clé de service (GOOGLE_APPLICATION_CREDENTIALS).');
    app = initializeApp({ credential: applicationDefault(), projectId });
    console.log(`Cible : ${projectId}${ecrire ? ' (ÉCRITURE)' : ' (lecture seule)'}.`);
  }
  const db = getFirestore(app);

  // Parcourt une valeur ; renvoie [nouvelle valeur, liste des changements].
  const parcourir = (v, chemin, changements) => {
    if (typeof v === 'string') {
      if (!/dignedefoi/i.test(v)) return v;
      if (CHAMPS_ADRESSE.test(chemin)) { changements.push({ champ: chemin, extraits: [v.slice(0, 90)], change: false }); return v; }
      const n = remplacer(v);
      const extraits = [...v.matchAll(/dignedefoi(\.info)?/gi)].map((m) => v.slice(Math.max(0, m.index - 40), m.index + m[0].length + 40).replace(/\s+/g, ' '));
      changements.push({ champ: chemin, extraits, change: n !== v });
      return n;
    }
    if (Array.isArray(v)) return v.map((x, k) => parcourir(x, `${chemin}[${k}]`, changements));
    if (v && typeof v === 'object' && !(v instanceof Timestamp) && v.constructor === Object) {
      const o = {};
      for (const [k, x] of Object.entries(v)) o[k] = parcourir(x, chemin ? `${chemin}.${k}` : k, changements);
      return o;
    }
    return v;
  };

  const trouves = [];
  const visiter = async (ref) => {
    const snap = await ref.get();
    for (const d of snap.docs) {
      const changements = [];
      const nouveau = parcourir(d.data(), '', changements);
      if (changements.length) trouves.push({ ref: d.ref, avant: d.data(), apres: nouveau, changements });
      for (const sous of await d.ref.listCollections()) await visiter(sous);
    }
  };
  for (const c of await db.listCollections()) await visiter(c);

  let nbChamps = 0;
  for (const t of trouves) {
    console.log(`\n${t.ref.path}`);
    for (const c of t.changements) {
      nbChamps += 1;
      console.log(`  ${c.champ}${c.change ? '' : ' (inchangé : adresse)'}`);
      for (const e of c.extraits.slice(0, 3)) console.log(`    … ${e} …`);
      if (c.extraits.length > 3) console.log(`    (+ ${c.extraits.length - 3} autres)`);
    }
  }
  console.log(`\n${trouves.length} document(s), ${nbChamps} champ(s) contenant « DigneDeFoi ».`);

  if (ecrire) {
    const aModifier = trouves.filter((t) => t.changements.some((c) => c.change));
    const dossier = new URL(`../sauvegardes/remplacer-texte-${alias || 'emulateurs'}-${Date.now()}/`, import.meta.url);
    mkdirSync(dossier, { recursive: true });
    writeFileSync(new URL('avant.json', dossier), JSON.stringify(aModifier.map((t) => ({ chemin: t.ref.path, donnees: t.avant })), null, 2));
    for (const t of aModifier) await t.ref.set(t.apres);
    console.log(`${aModifier.length} document(s) modifié(s). Sauvegarde : ${dossier.pathname}avant.json`);
  }
}
