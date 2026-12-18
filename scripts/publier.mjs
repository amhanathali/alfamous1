#!/usr/bin/env node
// Met en ligne la version validée, en ne touchant que ce qui a changé.
//   npm run publier                 → site d'essai (alfamous-essai) : ce qui a changé depuis le dernier essai
//   npm run publier -- prod         → production (alfamous-atelier) : seulement une version déjà passée sur l'essai
//   npm run publier -- --simuler    → affiche ce qui serait mis en ligne, sans rien faire
//   Trois façons de publier sur l'essai (une seule à la fois) :
//     --rapide       sans tests, et seulement les fonctions modifiées (functions:nom) : pour une petite modification
//     --sans-tests   ce qui a changé, mais sans lancer les tests (npm test, test:regles)
//     --complet      tout : les 4 composants, tous les tests, toutes les fonctions, même si rien n'a changé
//   Sans option : ce qui a changé, avec les tests. --rapide et --sans-tests sont refusés en production.
//
// Garde-fous :
//   - dossier propre (rien de modifié non enregistré) ;
//   - production : la version doit contenir celle qui est en ligne sur l'essai (« essayé d'abord ») ;
//   - pas de pages d'articles sans leur clé de service (sinon elles disparaîtraient en production) ;
//   - tests avant la mise en ligne, sauf ce qui a déjà été testé sur ce même commit ;
//   - chaque mise en ligne réussie pose une étiquette Git « deploye-<cible>-<date> » : c'est le point de retour.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { composantsModifies, COMPOSANTS } from './lib/composants.mjs';
import { fonctionsModifiees } from './lib/fonctions-modifiees.mjs';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(RACINE);

const args = process.argv.slice(2);
const simuler = args.includes('--simuler');
// --retour : remettre en ligne une version ancienne (branche créée à partir d'une étiquette deploye-*).
// Pas de contrôle « essayé sur l'essai » dans ce cas : c'est une version déjà connue. Le reste (tests, composants) reste.
const retour = args.includes('--retour');
const rapide = args.includes('--rapide'), sansTests = rapide || args.includes('--sans-tests'), complet = args.includes('--complet');
const cible = args.includes('prod') ? 'prod' : 'essai';
const PROJET = { essai: 'alfamous-essai', prod: 'alfamous-atelier' }[cible];
const SITE = { essai: 'https://alfamous-essai.web.app', prod: 'https://alfamous-atelier.web.app' }[cible];
const CLE = join(homedir(), 'cles', `${PROJET}.json`);

const dire = (msg) => console.log(msg);
function arreter(msg) {
  console.error(`\nARRÊT : ${msg}\nRien n'a été mis en ligne.`);
  process.exit(1);
}
function git(...a) {
  return execFileSync('git', a, { encoding: 'utf8' }).trim();
}
function gitOuVide(...a) {
  try {
    return execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch { return ''; }
}
function lancer(commande, a, env = {}) {
  const r = spawnSync(commande, a, { stdio: 'inherit', shell: true, env: { ...process.env, ...env } });
  if (r.status !== 0) arreter(`la commande « ${commande} ${a.join(' ')} » a échoué (code ${r.status}).`);
}
const horodatage = () => {
  const d = new Date(), p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
};

if ([rapide, args.includes('--sans-tests'), complet].filter(Boolean).length > 1) arreter('une seule option à la fois : --rapide, --sans-tests ou --complet.');
if (cible === 'prod' && (rapide || sansTests)) arreter('--rapide et --sans-tests sont réservés à l\'essai : la production passe toujours par les tests.');

// 1. Dossier propre
if (gitOuVide('status', '--porcelain')) {
  arreter('des fichiers sont modifiés mais non enregistrés (git status). Les enregistrer dans une version avant de publier.');
}
const commitActuel = git('rev-parse', 'HEAD');

// 2. Dernière version mise en ligne sur cette cible
const etiquette = gitOuVide('describe', '--tags', '--match', `deploye-${cible}-*`, '--abbrev=0');
const commitEtiquete = etiquette ? git('rev-list', '-n', '1', etiquette) : '';

// 3. Production : la version doit contenir celle qui est sur l'essai
if (cible === 'prod' && !retour) {
  const essai = gitOuVide('describe', '--tags', '--match', 'deploye-essai-*', '--abbrev=0');
  if (!essai) arreter('aucune version passée sur l\'essai. Publier d\'abord sur l\'essai (npm run publier), la tester, puis mettre en production.');
  const commitEssai = git('rev-list', '-n', '1', essai);
  try {
    execFileSync('git', ['merge-base', '--is-ancestor', commitEssai, 'HEAD'], { stdio: 'ignore' });
  } catch {
    arreter(`la version essayée (${essai}) ne fait pas partie de cette version. Vérifier la branche.`);
  }
}

// 4. Ce qui a changé depuis la dernière mise en ligne de cette cible
let composants;
let commitEssaye = ''; // commit validé sur l'essai (pour la production)
const etiquetteEssai = gitOuVide('describe', '--tags', '--match', 'deploye-essai-*', '--abbrev=0');
if (cible === 'prod' && etiquetteEssai) commitEssaye = git('rev-list', '-n', '1', etiquetteEssai);
if (complet) {
  composants = [...COMPOSANTS];
  dire('--complet : les 4 composants seront mis en ligne, tests complets.');
} else if (commitEtiquete) {
  const fichiers = git('diff', '--name-only', commitEtiquete, 'HEAD').split('\n');
  composants = composantsModifies(fichiers);
  dire(`Depuis la dernière mise en ligne (${etiquette}) : ${fichiers.filter(Boolean).length} fichier(s) modifié(s).`);
} else {
  composants = [...COMPOSANTS];
  dire('Aucune mise en ligne précédente connue : tout sera mis en ligne.');
}

if (composants.length === 0) {
  dire(`Rien à mettre en ligne sur ${PROJET} : seule la documentation ou les tests ont changé.`);
  process.exit(0);
}

const avecArticles = existsSync(CLE);
dire(`\nCible : ${cible} (${PROJET})`);
dire(`Composants à mettre en ligne : ${composants.join(', ')}`);
dire(`Pages publiques des articles : ${composants.includes('hosting') ? (avecArticles ? 'construites' : 'clé absente') : 'sans objet'}`);

if (composants.includes('hosting') && !avecArticles) {
  if (cible === 'prod') {
    arreter(`clé de service introuvable (${CLE}). Sans elle, les pages publiques des articles disparaîtraient en production.`);
  }
  dire('Essai : pages des articles non construites (clé absente), les pages en ligne sur l\'essai seront retirées.');
}

if (simuler) {
  dire('\n--simuler : aucune installation, aucun test, aucune mise en ligne.');
  process.exit(0);
}

// 5. Dépendances : seulement si le fichier de verrouillage est plus récent que l'installation
function il_faut_installer(dossier) {
  const verrou = join(dossier, 'package-lock.json');
  const marque = join(dossier, 'node_modules', '.package-lock.json');
  if (!existsSync(join(dossier, 'node_modules'))) return true;
  if (!existsSync(marque)) return true;
  return statSync(verrou).mtimeMs > statSync(marque).mtimeMs;
}
if (il_faut_installer('.')) { dire('\nInstallation des dépendances (verrou modifié)...'); lancer('npm', ['ci', '--no-audit', '--no-fund']); }
if (composants.includes('functions') && il_faut_installer('functions')) {
  dire('Installation des dépendances des fonctions...');
  lancer('npm', ['ci', '--prefix', 'functions', '--no-audit', '--no-fund']);
}

// 6. Tests : une seule fois par commit et par cible
const dejaTeste = cible === 'prod' && commitEssaye === commitActuel; // exactement la version testée sur l'essai
if (sansTests) dire('\nTests ignorés (--' + (rapide ? 'rapide' : 'sans-tests') + ') : à lancer plus tard avec npm test.');
else if (!dejaTeste) {
  dire('\nTests...');
  lancer('npm', ['test']);
  if (composants.some((c) => ['firestore', 'storage', 'functions'].includes(c))) lancer('npm', ['run', 'test:regles']);
}

// 7. Construction du site, seulement s'il a changé
if (composants.includes('hosting')) {
  dire('\nConstruction du site...');
  if (avecArticles) lancer('npm', ['run', 'construire', '--', '--articles', '--projet', cible], { GOOGLE_APPLICATION_CREDENTIALS: CLE });
  else lancer('npm', ['run', 'construire']);
}

// 8. Mise en ligne, composant par composant
dire(`\nMise en ligne : ${composants.join(', ')}...`);
let cibles = composants.slice();
if (rapide && commitEtiquete && composants.includes('functions')) {
  const lister = (ref) => gitOuVide('ls-tree', '-r', '--name-only', ref, 'functions/').split('\n').filter((f) => /^functions\/[\w.-]+\.js$/.test(f));
  const textes = Object.fromEntries(lister('HEAD').map((f) => [f, gitOuVide('show', `HEAD:${f}`)]));
  const noms = fonctionsModifiees(git('diff', '--name-only', commitEtiquete, 'HEAD').split('\n'), textes, gitOuVide('show', `${commitEtiquete}:functions/index.js`));
  if (noms) { cibles = cibles.flatMap((c) => (c === 'functions' ? noms.map((n) => `functions:${n}`) : [c])); dire(`--rapide : fonctions redéployées : ${noms.join(', ')}.`); }
  else dire('--rapide : impossible de cibler les fonctions avec certitude, toutes seront redéployées.');
}
lancer('npx', ['firebase', 'deploy', '--only', cibles.join(','), '--project', PROJET]);

// 9. Point de retour
const etiquetteNouvelle = `deploye-${cible}-${horodatage()}`;
git('tag', etiquetteNouvelle, commitActuel);
dire(`\nMis en ligne : ${SITE}`);
dire(`Version enregistrée : ${etiquetteNouvelle} (pour revenir en arrière, voir CLAUDE.md).`);
dire('Penser à recharger la page avec Ctrl+F5.');
