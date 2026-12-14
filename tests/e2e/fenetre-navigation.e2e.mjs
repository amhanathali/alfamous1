// Essai de bout en bout : la fenêtre commune (#fenetre) se ferme quand on change de page (audit, lot B, 13 déc. 2026).
// Avant : la fenêtre « Enregistrer ma voix » restait par-dessus les pages suivantes après ← ou le geste retour.
// Un appel du routeur sans changement d'adresse (réglage ME, connexion) ne la ferme pas.
export const titre = 'Fenêtre fermée au changement de page, gardée quand la page ne change pas';

export default async function (n) {
  const { aller, attendre, evaluer, connecter, pause, verifier, capture } = n;
  const ouverte = () => evaluer("return !!document.querySelector('#fenetre')?.open;");

  // 1. Membre : enregistreur de voix ouvert depuis la fiche d'un son, puis retour arrière.
  await aller('#/');
  await connecter('membre@essai.local');
  await aller('#/sons/b');
  await attendre("document.querySelector('#syl-a [data-sons=\"enregistrer\"]')", 15000);
  await evaluer("document.querySelector('#syl-a [data-sons=\"enregistrer\"]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] input[name=\"syllabe\"]')", 10000);
  verifier('enregistreur ouvert', await ouverte());
  await evaluer('history.back(); return 1;');
  await attendre("location.hash !== '#/sons/b'", 5000);
  await pause(600);
  verifier('retour arrière : la fenêtre est fermée', !(await ouverte()));
  await capture('apres-retour');

  // 2. Changement d'adresse par un lien ou par le code : fermée aussi.
  await evaluer("const m = await import('./js/compte.js'); m.ouvrirFenetre('<h2>Essai</h2><p class=\"form-msg\"></p>'); return 1;");
  verifier('fenêtre d\'essai ouverte', await ouverte());
  await evaluer("location.hash = '#/apropos'; return 1;");
  await attendre("location.hash === '#/apropos'", 5000);
  await pause(400);
  verifier('nouvelle adresse : la fenêtre est fermée', !(await ouverte()));

  // 3. Routeur relancé sans changement de page (case ME) : la fenêtre reste ouverte.
  await aller('#/q/112:1');
  await attendre("document.querySelector('#contenu .verset, #contenu [data-ref]')", 15000);
  await evaluer("const m = await import('./js/compte.js'); m.ouvrirFenetre('<h2>Essai</h2>'); return 1;");
  await evaluer("const c = document.querySelector('#mot-entier'); c.checked = !c.checked; c.dispatchEvent(new Event('change')); return 1;");
  await pause(800);
  verifier('même page redessinée : la fenêtre reste ouverte', await ouverte());
  await evaluer("const c = document.querySelector('#mot-entier'); c.checked = !c.checked; c.dispatchEvent(new Event('change')); document.querySelector('#fenetre').close(); return 1;");
}
