// Audit, passe 2 (docs/AUDIT.md) : actions de modération et de suppression de chaque niveau, par la voie de
// l'application (bouton de la page ou fonction du module). Un refus est relevé comme constat
// (.e2e-captures/audit-constats.txt) sans faire échouer le scénario : les corrections viennent par lots.
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { RACINE } from './navigateur.mjs';
import { devenir, noteur } from './audit/outils.mjs';

export const titre = 'Audit : masquer (modérateur), supprimer (admin) par la voie de l\'application';

async function actions(n) {
  const { aller, attendre, evaluer, pause, capture, verifier } = n;
  const noter = noteur('actions');
  const cliquer = (sel) => evaluer(`document.querySelector(${JSON.stringify(sel)}).click(); return 1;`);
  const msgPage = () => evaluer("return document.querySelector('.art-page .form-msg')?.textContent || '';");

  // 1. Modérateur : masquer puis démasquer le témoignage signé.
  await devenir(n, 'modo@essai.local');
  for (const action of ['masquer', 'demasquer']) {
    await aller('#/temoignage/essai-tem-1');
    await attendre(`document.querySelector('[data-tem=${action}]')`, 15000);
    await cliquer(`[data-tem=${action}]`);
    await pause(2500);
    const msg = await msgPage();
    if (msg) noter(`modo : ${action} le témoignage signé — ${msg}`);
  }

  // 2. Admin : « Supprimer définitivement » les deux témoignages (anonyme puis signé).
  await devenir(n, 'admin@essai.local');
  for (const id of ['essai-tem-2', 'essai-tem-1']) {
    await aller(`#/temoignage/${id}`);
    await attendre("document.querySelector('[data-tem=supprimer]')", 15000);
    await cliquer('[data-tem=supprimer]');
    await attendre("document.querySelector('#fenetre[open] [data-confirmer]')", 10000);
    await cliquer('#fenetre [data-confirmer]');
    await pause(3000);
    const msg = await evaluer("return location.hash === '#/temoignages' ? '' : (document.querySelector('#fenetre .form-msg')?.textContent || 'resté sur la page');");
    if (msg) noter(`admin : supprimer le témoignage ${id} — ${msg}`);
    await capture(`admin-supprimer-${id}`);
    await evaluer("document.querySelector('#fenetre [data-fermer]')?.click(); return 1;");
  }

  // 3. Admin : suppressions par les fonctions des modules (celles qu'appellent les boutons).
  const parModule = async (nom, code) => {
    const r = await evaluer(`try { ${code}; return ''; } catch (e) { return e.code || e.message || String(e); }`);
    if (r) noter(`admin : ${nom} — ${r}`);
  };
  await parModule('supprimer un fil d\'un membre (essai-f1, avec réponses)', "await (await import('./js/notes.js')).supprimerNote('essai-f1')");
  await parModule('supprimer une note privée d\'un membre (essai-n1)', "await (await import('./js/notes.js')).supprimerNote('essai-n1')");
  await parModule('supprimer un article publié du modo (essai-a2)', "await (await import('./js/articles.js')).supprimerArticle('essai-a2')");
  await parModule('supprimer le brouillon du modo (essai-a3)', "await (await import('./js/articles.js')).supprimerArticle('essai-a3')");
  await parModule('supprimer une fiche publiée (essai-bib-1)', "await (await import('./js/biblio.js')).supprimerFiche('essai-bib-1')");
  await parModule('supprimer une fiche refusée (essai-bib-4)', "await (await import('./js/biblio.js')).supprimerFiche('essai-bib-4')");

  // 4. Ce qui reste après les suppressions de l'admin (sous-collections orphelines).
  const restes = await evaluer(`const m = await import('./js/firebase.js'); const { db, F } = await m.firebase();
    const n = async (c) => (await F.getDocs(F.collection(db, c)).catch(() => ({ size: -1 }))).size;
    return JSON.stringify({ 'notes/essai-n1/atelier': await n('notes/essai-n1/atelier'), 'articles/essai-a3/versions': await n('articles/essai-a3/versions') });`);
  noter(`admin : restes après suppression ${restes}`);
  verifier('actions essayées jusqu\'au bout', true);
}

// Les scénarios suivants (même émulateur) attendent les données d'essai : elles sont remises en place, même après un échec.
export default async function (n) {
  try { await actions(n); } finally { peupler(); }
}
function peupler() {
  execFileSync(process.execPath, [join(RACINE, 'scripts', 'peupler-emulateurs.mjs')], { stdio: 'ignore', env: process.env });
}
