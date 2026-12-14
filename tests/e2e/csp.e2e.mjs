// Essai de bout en bout : politique de sécurité du contenu (audit, lot E, 14 déc. 2026). Le serveur local pose les
// en-têtes de firebase.json ; la CSP complète est en mode « rapport seulement » : elle ne bloque rien, mais chaque
// violation déclenche « securitypolicyviolation ». Aucune ne doit survenir sur les pages principales (visiteur, membre),
// sinon la CSP bloquerait quelque chose le jour où elle sera appliquée.
import { PAGES, devenir } from './audit/outils.mjs';

export const titre = 'CSP : en-têtes posés, aucune violation sur les pages principales (visiteur, membre)';

export default async function (n) {
  const { aller, evaluer, pause, verifier, cmd } = n;
  // Écoute posée avant tout script de la page, à chaque chargement.
  await cmd('Page.addScriptToEvaluateOnNewDocument', {
    source: "window.__csp = []; document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(`${e.violatedDirective} ${e.blockedURI} (${e.sourceFile}:${e.lineNumber} « ${e.sample} »)`));",
  });
  await aller('#/');
  const entetes = await evaluer("const r = await fetch('/'); return { csp: r.headers.get('content-security-policy'), ro: r.headers.get('content-security-policy-report-only'), nosniff: r.headers.get('x-content-type-options') };");
  verifier('en-têtes servis : frame-ancestors, CSP en rapport seulement, nosniff',
    /frame-ancestors/.test(entetes.csp || '') && /script-src/.test(entetes.ro || '') && entetes.nosniff === 'nosniff', JSON.stringify(entetes));

  for (const [compte, courriel] of [['visiteur', null], ['membre', 'membre@essai.local']]) {
    await devenir(n, courriel);
    const vues = new Set();
    for (const p of PAGES) {
      await aller(p);
      await pause(600);
      for (const v of await evaluer('const l = window.__csp || []; window.__csp = []; return l;')) vues.add(`${p} : ${v}`);
    }
    verifier(`${compte} : aucune violation de la CSP sur ${PAGES.length} pages`, vues.size === 0, [...vues].slice(0, 5).join(' | '));
  }
}
