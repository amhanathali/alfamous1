// Essai de bout en bout : la page « Consignes » (1er janv. 2027). Membre : lecture seule, rangées par endroit ; « Préparer
// pour mon IA » d'une note contient les consignes, « Lire les consignes » s'ouvre par-dessus sans perdre le texte. Admin :
// modifier (avant/après, raison, version), retirer. Largeurs 320, 390 et 1440.
export const titre = 'Page « Consignes » : lire, préparer pour mon IA, modifier (admin)';

export default async function (n) {
  const { aller, attendre, evaluer, connecter, pause, verifier, capture, cmd } = n;
  const taille = (width) => cmd('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 700 });
  const nb = (sel) => evaluer(`return document.querySelectorAll(${JSON.stringify(sel)}).length;`);
  const clic = (sel) => evaluer(`document.querySelector(${JSON.stringify(sel)}).click(); return 1;`);
  const deborde = () => evaluer('return document.documentElement.scrollWidth > window.innerWidth + 1;');

  await aller('#/');
  await connecter('membre@essai.local');
  await aller('#/consignes');
  await attendre("document.querySelector('.csg[data-consigne=\"note-demande\"]')", 20000);
  verifier('membre : cinq endroits et les règles partagées', await nb('.csg-endroit') === 6, await nb('.csg-endroit'));
  verifier('membre : lecture seule (aucun bouton Modifier ni Ajouter)', await nb('[data-csg-acte]') === 0);
  for (const l of [320, 390, 1440]) {
    await taille(l); await pause(300);
    await evaluer("document.querySelector('.csg[data-consigne=\"biblio-presenter\"]').open = true; return 1;");
    verifier(`à ${l} px : pas de débordement horizontal`, !(await deborde()));
    await capture(`membre-${l}`);
  }
  await taille(390);

  // Préparer pour mon IA d'une note, puis Lire les consignes par-dessus.
  await aller('#/note/nouvelle');
  await attendre("document.querySelector('#editeur[data-pret] .zone-note')", 20000);
  await evaluer("document.querySelector('#editeur input[name=\"titre\"]').value = 'Essai'; return 1;");
  await evaluer("const m = await import('./js/articles-contexte.js'); m.fenetreDossier({ note: true, titre: 'Essai', corps: '<p>x</p>', contexte: {}, libelles: [] }, null); return 1;");
  await attendre("document.querySelector('#fenetre textarea.dossier')", 20000);
  const texte = await evaluer("return document.querySelector('#fenetre textarea.dossier').value;");
  verifier('note : consignes et demande lues dans la collection', /Ne cite ni ne résume aucun verset/.test(texte) && /arabe seul sur sa ligne/.test(texte) && /## Demande\nRelis cette note/.test(texte), texte.slice(0, 200));
  await evaluer("document.querySelector('#fenetre textarea.dossier').value = 'corrigé à la main'; return 1;");
  await clic('#fenetre [data-dossier="consignes"]');
  await attendre("document.querySelector('dialog.csg-lecture[open] .csg')", 20000);
  verifier('Lire les consignes : la note et les règles partagées seulement', await nb('dialog.csg-lecture .csg-endroit') === 2);
  await capture('lire-390');
  await clic('dialog.csg-lecture .fermer');
  await pause(300);
  verifier('fermée : le texte préparé est retrouvé tel quel', await evaluer("return !document.querySelector('dialog.csg-lecture') && document.querySelector('#fenetre[open] textarea.dossier').value === 'corrigé à la main';"));
  await evaluer("document.querySelector('#fenetre').close(); return 1;");

  // Admin : modifier, avec avant/après et raison.
  await aller('#/');
  await connecter('admin@essai.local');
  await aller('#/consignes?endroit=note');
  await attendre("document.querySelector('.csg[data-consigne=\"note-demande\"]')", 20000);
  await evaluer("document.querySelector('.csg[data-consigne=\"note-demande\"]').open = true; return 1;");
  await clic('.csg[data-consigne="note-demande"] [data-csg-acte="modifier"]');
  await attendre("document.querySelector('#fenetre[open] [name=\"csg-texte\"]')", 10000);
  await evaluer("const t = document.querySelector('[name=\"csg-texte\"]'); t.value += ' Sois bref.'; t.dispatchEvent(new Event('input', { bubbles: true })); return 1;");
  verifier('avant/après : une ligne ajoutée, une retirée', await nb('#fenetre .csg-ligne.ajout') === 1 && await nb('#fenetre .csg-ligne.retrait') === 1);
  await clic('#fenetre [type="submit"]');
  await pause(400);
  verifier('sans raison : refusé, la saisie reste', await evaluer("return /pourquoi/.test(document.querySelector('#fenetre .form-msg').textContent) && /Sois bref/.test(document.querySelector('[name=\"csg-texte\"]').value);"));
  await capture('admin-modifier-390');
  await evaluer("const r = document.querySelector('[name=\"csg-raison\"]'); r.value = 'Essai'; r.dispatchEvent(new Event('input', { bubbles: true })); return 1;");
  await clic('#fenetre [type="submit"]');
  await attendre("!document.querySelector('#fenetre')?.open && /Sois bref/.test(document.querySelector('.csg[data-consigne=\"note-demande\"] .csg-texte')?.textContent || '')", 20000);
  verifier('enregistrée : version 2, « Versions précédentes » proposé', await nb('.csg[data-consigne="note-demande"] [data-csg-acte="versions"]') === 1);
  await clic('.csg[data-consigne="note-demande"] [data-csg-acte="retirer"]');
  await attendre("document.querySelector('#fenetre[open] [name=\"csg-raison\"]')", 10000);
  await evaluer("document.querySelector('[name=\"csg-raison\"]').value = 'Essai'; return 1;");
  await clic('#fenetre [type="submit"]');
  await attendre("document.querySelector('.csg[data-consigne=\"note-demande\"] [data-csg-acte=\"remettre\"]')", 20000);
  verifier('retirée : « Remettre » proposé', true);
}
