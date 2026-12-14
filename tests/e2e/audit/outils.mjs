// Audit, passe 2 (docs/AUDIT.md) : outils communs des scénarios tests/e2e/audit-*.e2e.mjs.
// Chaque compte d'essai ouvre les pages principales et quelques pages de contenu ; les messages d'erreur affichés
// (refus de droits, délais, « introuvable ») sont relevés dans .e2e-captures/audit-constats.txt, sans faire échouer
// le scénario : ce sont des constats à lire, pas des régressions. Une capture d'écran par page (passe 5, ergonomie).
import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { RACINE } from '../navigateur.mjs';

export const PAGES = [
  '#/', '#/sourates', '#/q/112:1', '#/tafsir', '#/lexique', '#/sons', '#/apprendre', '#/clavier', '#/voix',
  '#/notes', '#/discussions', '#/discussion/essai-f1', '#/discussion/essai-f2', '#/articles', '#/article/essai-le-mot-ahad', '#/article/essai-a3',
  '#/temoignages', '#/temoignage/essai-tem-1', '#/temoignage/essai-tem-2', '#/biblio', '#/biblio/valider',
  '#/contact', '#/notifications', '#/membres', '#/moi', '#/tafsir/donnees', '#/apropos', '#/aide', '#/aide/faq', '#/stats',
];
const SUSPECT = /refus|vos droits|permission|insufficient|délai|Erreur|introuvable|impossible/i;
// Brouillon d'un autre : « introuvable » est la réponse normale pour qui n'en est pas l'auteur ni l'admin.
export const BROUILLON_PRIVE = { '#/article/essai-a3': /Article introuvable/ };

export function noteur(compte) {
  mkdirSync(join(RACINE, '.e2e-captures'), { recursive: true });
  return (quoi) => {
    console.log(`    constat : ${compte} ${quoi}`);
    appendFileSync(join(RACINE, '.e2e-captures', 'audit-constats.txt'), `${compte} ${quoi}\n`);
  };
}

export const deconnecter = (n) => n.evaluer("const m = await import('./js/firebase.js'); const { auth, A } = await m.firebase(); await A.signOut(auth); return 1;");

// Change de compte (null : visiteur sans compte).
export async function devenir(n, courriel) {
  await n.aller('#/');
  await deconnecter(n);
  if (courriel) await n.connecter(courriel);
  await n.pause(800);
}

// Attend la fin du chargement (plus de « Chargement… », 10 s au plus) et rend les messages visibles de la page.
export async function lirePage(n) {
  for (let i = 0; i < 25; i += 1) {
    if (!(await n.evaluer("return /Chargement/.test(document.querySelector('#contenu')?.textContent || '');"))) break;
    await n.pause(400);
  }
  return n.evaluer(`return [...document.querySelectorAll('#contenu .erreur, #contenu .message, #contenu [role=alert], #contenu .form-msg')]
    .map((e) => e.textContent.trim()).filter(Boolean).join(' | ').slice(0, 300);`);
}

// attendus : { '#/page': /message normal pour ce compte/ }
export async function parcourir(n, compte, courriel, attendus = {}) {
  const noter = noteur(compte);
  await devenir(n, courriel);
  for (const p of PAGES) {
    await n.aller(p);
    await n.pause(250);
    const messages = await lirePage(n);
    if (SUSPECT.test(messages) && !(attendus[p] && attendus[p].test(messages))) noter(`${p} : ${messages}`);
    await n.capture(p.replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') || 'accueil');
  }
  n.verifier(`${compte} : ${PAGES.length} pages ouvertes`, true);
}
