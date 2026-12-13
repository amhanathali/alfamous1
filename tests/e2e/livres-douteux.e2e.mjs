// Essai de bout en bout (12 déc. 2026) : Livres — mots douteux (maquette docs/maquettes/livres-pdf-suite.html, vue 2).
// PDF « scanné » de synthèse avec des fautes d'OCR : compteurs dès l'import, onglet 🔍 À vérifier (dictionnaire servi par
// l'application, vendor/dico-fr), correction une à une, ↶, Garder (pour le livre), Tout corriger, nom propre non signalé,
// bulle sur un mot touché ; le texte ne contient jamais de marque.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pdfSynthese } from '../livre-pdf-synthese.mjs';

export const titre = 'Livres : mots douteux (À vérifier), corrections, Garder, Tout corriger';
export const options = { largeur: 1280, hauteur: 900 };

const L = (y, t, x = 72) => [10, x, y, t];
const PAGES = [
  [L(700, 'INTRODUCTION.', 150), L(670, 'Pour moi, je n’ai jamais présumé que l’imaginaiion fût parfaite, et je'),
    L(658, 'nesachepointdequalitésquecelles-ciquiservent à la perfection de l’esprit.')],
  [L(700, 'PREMIÈRE PARTIE.', 150), L(670, 'Je pense m’êlre rencontré dès ma jeunesse en certains chemins.'),
    L(658, 'Le rnonde est vaste, et Mersenne le savait bien.')],
];

export default async function (n) {
  const { cmd, evaluer, attendre, capture, pause, verifier, aller, connecter } = n;
  const chemin = join(n.SORTIE, 'livre-ocr.pdf');
  writeFileSync(chemin, pdfSynthese({ pages: PAGES }));
  const zone = "document.querySelector('.editeur-chapitre .zone-ed[contenteditable]')";
  const compteOnglet = () => evaluer("const s = document.querySelector('[data-col=\"verifier\"] .compte-d'); return s.hidden ? 0 : Number(s.textContent);");

  await aller('#/biblio?type=livre');
  await attendre("document.querySelector('.mes-livres')", 15000);
  await connecter();
  const Lv = `${await evaluer("const m = await import('./js/firebase.js'); const { auth } = await m.firebase(); return auth.currentUser.uid;")}_1`;
  await aller('#/biblio?type=livre');
  await attendre("document.querySelector('[data-livre=\"nouveau\"]')", 15000);
  await evaluer("document.querySelector('[data-livre=\"nouveau\"]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] .form-livre')", 8000);
  const { result: { root } } = await cmd('DOM.getDocument', { depth: 0 });
  const { result: { nodeId } } = await cmd('DOM.querySelector', { nodeId: root.nodeId, selector: '#fenetre .form-livre [name="fichier"]' });
  await cmd('DOM.setFileInputFiles', { nodeId, files: [chemin] });
  await evaluer("const f = document.querySelector('#fenetre .form-livre'); f.fichier.dispatchEvent(new Event('change')); f.titre.value = 'Livre OCR'; f.requestSubmit(); return 1;");
  await attendre("document.querySelector('.dec-liste')", 30000);
  await evaluer("document.querySelector('[data-dec=\"creer\"]').click(); return 1;");

  // 1. Compteurs dès l'import (sommaire), onglet chargé d'office pour un chapitre qui a des mots douteux.
  await attendre(`location.hash.startsWith('#/biblio/livre/${Lv}') && ${zone}`, 30000);
  const somm = await evaluer("return [...document.querySelectorAll('.sommaire-livre a .compte-douteux')].map((s) => (s.hidden ? '' : s.textContent));");
  verifier('sommaire : 🔍 2 et 🔍 2 dès l\'import', JSON.stringify(somm) === JSON.stringify(['🔍 2', '🔍 2']), JSON.stringify(somm));
  await evaluer("document.querySelector('[data-col=\"verifier\"]').click(); return 1;");
  await attendre("document.querySelectorAll('.liste-douteux li').length === 2", 20000);
  const liste = await evaluer("return [...document.querySelectorAll('.liste-douteux li')].map((li) => li.querySelector('.mot-d').textContent + ' → ' + (li.querySelector('[data-d=\"corriger\"]')?.textContent.slice(2) || ''));");
  verifier('À vérifier : imaginaiion → imagination, mot collé découpé', liste[0] === 'l’imaginaiion → l’imagination' && liste[1] === 'nesachepointdequalitésquecelles-ciquiservent → ne sache point de qualités que celles-ci qui servent', JSON.stringify(liste));
  verifier('vague orange par-dessus le texte (2 passages), rien dans le HTML', await evaluer(`return CSS.highlights.get('douteux')?.size === 2 && !/douteux|mark/.test(${zone}.innerHTML);`));
  await capture('a-verifier');

  // 2. Correction une à une, puis ↶.
  await evaluer("document.querySelector('.liste-douteux li [data-d=\"corriger\"]').click(); return 1;");
  await attendre(`${zone}.textContent.includes('l’imagination') && document.querySelectorAll('.liste-douteux li').length === 1`, 8000);
  verifier('corrigé : « l’imagination », compteur 1', await compteOnglet() === 1);
  await evaluer("document.querySelector('.editeur-chapitre [data-action=\"annuler\"]').click(); return 1;");
  await attendre(`${zone}.textContent.includes('imaginaiion') && document.querySelectorAll('.liste-douteux li').length === 2`, 8000);
  verifier('↶ : faute revenue, de nouveau dans la liste', await compteOnglet() === 2);

  // 3. Garder : le mot n'est plus signalé dans ce livre (enregistré avec le livre).
  await evaluer("document.querySelectorAll('.liste-douteux li')[1].querySelector('[data-d=\"garder\"]').click(); return 1;");
  await attendre("document.querySelectorAll('.liste-douteux li').length === 1", 10000);
  const gardes = await evaluer(`const m = await import('./js/firebase.js'); const { db, F } = await m.firebase(); return (await F.getDoc(F.doc(db, 'livresTravail/${Lv}'))).data().motsGardes;`);
  verifier('Garder : enregistré avec le livre', JSON.stringify(gardes) === JSON.stringify(['nesachepointdequalitésquecelles-ciquiservent']), JSON.stringify(gardes));
  // « Autre… » : correction libre.
  await evaluer("document.querySelector('.liste-douteux li [data-d=\"autre\"]').click(); return 1;");
  await evaluer("const i = document.querySelector('.liste-douteux .autre-d'); i.value = 'l’imagination'; document.querySelector('.liste-douteux [data-d=\"autre-ok\"]').click(); return 1;");
  await attendre(`${zone}.textContent.includes('l’imagination') && /Aucun mot douteux/.test(document.querySelector('.pan-douteux').textContent)`, 8000);
  verifier('Autre… : corrigé, plus aucun mot douteux ; sommaire à jour', await evaluer("return document.querySelector('.sommaire-livre a.actif .compte-douteux').hidden;"));

  // 3 bis. Page source (PDF gardé d'office) : « 🖼 Page » d'un mot douteux ouvre la page dans la colonne.
  await evaluer("document.querySelector('[data-col=verifier]').click(); return 1;");
  await aller(`#/biblio/livre/${Lv}/c002`);
  await attendre("document.querySelectorAll('.liste-douteux li').length === 2 && document.querySelector('.liste-douteux [data-d=page]')", 20000);
  await evaluer("document.querySelector('.liste-douteux [data-d=page]').click(); return 1;");
  await attendre("document.querySelector('.pan-page:not([hidden]) canvas') && document.querySelector('.pan-page .cadre-source')", 20000);
  verifier('🖼 Page : page 2 du PDF dans la colonne, paragraphe encadré', /page 2 du PDF/.test(await evaluer("return document.querySelector('.nav-page').textContent;")) && await evaluer("return document.querySelector('[data-col=page]').getAttribute('aria-selected') === 'true';"));
  await capture('page-colonne');
  // Décodeurs des images scannées (JBIG2, JPEG 2000) servis : sans eux, la page d'un scan restait « Chargement » (13 déc.).
  const wasm = await evaluer(`const r = await Promise.all(['jbig2.wasm', 'openjpeg.wasm', 'jbig2_nowasm_fallback.js'].map((f) => fetch('/vendor/pdfjs/wasm/' + f)));
    return r.map((x) => x.status + ' ' + x.headers.get('content-type'));`);
  verifier('Décodeurs JBIG2 et JPEG 2000 servis (application/wasm)', wasm[0] === '200 application/wasm' && wasm[1] === '200 application/wasm' && wasm[2].startsWith('200'), JSON.stringify(wasm));
  await evaluer("document.querySelector('.pan-page [data-p=agrandir]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] .page-grande canvas')", 15000);
  verifier('Agrandir : la page en grand', true);
  await evaluer("document.querySelector('#fenetre [data-fermer]').click(); return 1;");
  await evaluer("document.querySelector('.pan-page [data-p=fermer]').click(); return 1;");
  verifier('× Fermer : retour à À vérifier', await evaluer("return document.querySelector('[data-col=page]').hidden && document.querySelector('[data-col=verifier]').getAttribute('aria-selected') === 'true';"));

  // 4. Chapitre 2 : nom propre non signalé, bulle sur un mot touché, Tout corriger.
  await attendre(`location.hash.endsWith('/c002') && document.querySelectorAll('.liste-douteux li').length === 2`, 20000);
  const mots = await evaluer("return [...document.querySelectorAll('.liste-douteux .mot-d')].map((x) => x.textContent);");
  verifier('chapitre 2 : m’êlre et rnonde ; Mersenne (nom propre) non signalé', JSON.stringify(mots) === JSON.stringify(['m’êlre', 'rnonde']), JSON.stringify(mots));
  await evaluer(`const m = await import('./js/livres-remarques-outils.js'); const z = ${zone}; const p = m.blocsDe(z).find((b) => b.textContent.includes('rnonde')); const i = p.textContent.indexOf('rnonde');
    const r = m.rangeDans(document, p, i + 2, i + 2); z.focus(); const s = getSelection(); s.removeAllRanges(); s.addRange(r); z.click(); return 1;`);
  await attendre("!document.querySelector('.bulle-douteux').hidden", 5000);
  verifier('bulle sur le mot touché : → monde', /→ monde/.test(await evaluer("return document.querySelector('.bulle-douteux').textContent;")));
  await capture('bulle');
  await evaluer("document.querySelector('.bulle-douteux [data-b=\"fermer\"]').click(); return 1;");
  await evaluer("document.querySelector('.pan-douteux [data-d=\"tout\"]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] .form-tout-d')", 5000);
  verifier('Tout corriger : aperçu de 2 corrections, cochées', await evaluer("return document.querySelectorAll('#fenetre .form-tout-d [name=\"d\"]:checked').length;") === 2);
  await evaluer("document.querySelector('#fenetre .form-tout-d').requestSubmit(); return 1;");
  await attendre(`${zone}.textContent.includes('m’être rencontré') && ${zone}.textContent.includes('Le monde est vaste')`, 8000);
  verifier('Tout corriger : m’être et monde ; Mersenne intact', await evaluer(`return ${zone}.textContent.includes('Mersenne') && /Aucun mot douteux/.test(document.querySelector('.pan-douteux').textContent);`));

  // 4 bis. Origine : texte et page scannée côte à côte, paragraphe encadré (alerte de la boîte du 13 déc. 2026).
  await evaluer("document.querySelector('[data-onglet=origine]').click(); return 1;");
  await attendre("document.querySelector('.origine-vav:not([hidden]) .page-a-cote canvas') && document.querySelector('.page-a-cote .cadre-source')", 20000);
  const vav = await evaluer("return { page: document.querySelector('.page-a-cote .nav-page').textContent.replace(/\\s+/g, ' '), actif: document.querySelector('.origine-chap .para-actif')?.textContent.slice(0, 12), pastille: getComputedStyle(document.querySelector('.origine-chap > [data-page]'), '::before').content };");
  verifier('Origine : page 2 du PDF à côté du texte, 1er paragraphe encadré', /page 2 du PDF/.test(vav.page) && vav.actif === 'Je pense m’ê' && /p\./.test(vav.pastille), JSON.stringify(vav));
  await capture('origine-page');
  await evaluer("document.querySelector('[data-onglet=travail]').click(); return 1;");

  // 5. Livre importé sans garder le PDF (comme avant le 12 déc.) : « Joindre le PDF source », pages retrouvées par le texte.
  const L2 = Lv.replace(/_1$/, '_2');
  await aller('#/biblio?type=livre');
  await attendre("document.querySelector('[data-livre=\"nouveau\"]')", 15000);
  await evaluer("document.querySelector('[data-livre=\"nouveau\"]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] .form-livre')", 8000);
  const d2 = await cmd('DOM.getDocument', { depth: 0 });
  const q2 = await cmd('DOM.querySelector', { nodeId: d2.result.root.nodeId, selector: '#fenetre .form-livre [name="fichier"]' });
  await cmd('DOM.setFileInputFiles', { nodeId: q2.result.nodeId, files: [chemin] });
  await evaluer("const f = document.querySelector('#fenetre .form-livre'); f.fichier.dispatchEvent(new Event('change')); f.garderPdf.checked = false; f.titre.value = 'Livre sans PDF'; f.requestSubmit(); return 1;");
  await attendre("document.querySelector('.dec-liste')", 30000);
  await evaluer("document.querySelector('[data-dec=\"creer\"]').click(); return 1;");
  await attendre(`location.hash.startsWith('#/biblio/livre/${L2}') && ${zone}`, 30000);
  // Livre ancien : ni pdf, ni data-page (comme un import d'avant).
  await evaluer(`const m = await import('./js/firebase.js'); const { db, F } = await m.firebase();
    for (const id of ['c001', 'c002']) { const r = F.doc(db, 'livresTravail/${L2}/chapitres/' + id); const d = (await F.getDoc(r)).data();
      const sans = (h) => h.replace(/ data-(page|cadre)="[^"]*"/g, '');
      await F.deleteDoc(r); await F.setDoc(r, { ...d, origine: sans(d.origine), travail: sans(d.travail), modifieLe: F.serverTimestamp() }); } return 1;`);
  await aller(`#/biblio/livre/${L2}/c002`);
  await attendre("document.querySelector('.rattrapage-pdf input[type=file]')", 20000);
  verifier('livre sans PDF gardé : « Joindre le PDF source » dans Origine, pas d\'onglet Page', await evaluer("return !document.querySelector('[data-col=page]') && !document.querySelector('.page-a-cote');"));
  const d3 = await cmd('DOM.getDocument', { depth: 0 });
  const q3 = await cmd('DOM.querySelector', { nodeId: d3.result.root.nodeId, selector: '.rattrapage-pdf input[type=file]' });
  await cmd('DOM.setFileInputFiles', { nodeId: q3.result.nodeId, files: [chemin] });
  await evaluer("document.querySelector('.rattrapage-pdf input[type=file]').dispatchEvent(new Event('change')); return 1;");
  await attendre("document.querySelector('.page-a-cote') && !document.querySelector('.rattrapage-pdf')", 30000);
  const joint = await evaluer(`const m = await import('./js/firebase.js'); const { db, F } = await m.firebase();
    const l = (await F.getDoc(F.doc(db, 'livresTravail/${L2}'))).data(); const c = (await F.getDoc(F.doc(db, 'livresTravail/${L2}/chapitres/c002'))).data();
    return { pdf: !!l.pdf?.chemin, sources: c.sources, origine: /data-page/.test(c.origine) };`);
  verifier('PDF joint : livre.pdf, sources du chapitre retrouvées (page 2), Origine intacte', joint.pdf && joint.sources?.length === 1 && /^2\|/.test(joint.sources[0]) && !joint.origine, JSON.stringify(joint));
  await evaluer("document.querySelector('[data-onglet=origine]').click(); return 1;");
  await attendre("document.querySelector('.origine-vav:not([hidden]) .page-a-cote canvas') && document.querySelector('.page-a-cote .cadre-source')", 20000);
  verifier('Origine : page retrouvée affichée à côté', /page 2 du PDF/.test(await evaluer("return document.querySelector('.page-a-cote .nav-page').textContent;")));
  await evaluer("document.querySelector('[data-onglet=travail]').click(); return 1;");
  await evaluer("document.querySelector('[data-col=verifier]').click(); return 1;");
  await attendre("document.querySelector('.liste-douteux [data-d=page]')", 20000);
  await evaluer("document.querySelector('.liste-douteux [data-d=page]').click(); return 1;");
  await attendre("document.querySelector('.pan-page:not([hidden]) canvas')", 20000);
  verifier('À vérifier › 🖼 Page : page retrouvée sans data-page dans le Travail', /page 2 du PDF/.test(await evaluer("return document.querySelector('.pan-page .nav-page').textContent;")));
  for (const id of [L2]) {
    await aller(`#/biblio/livre/${id}`);
    await attendre("document.querySelector('[data-livre=\"supprimer\"]')", 15000);
    await evaluer("document.querySelector('[data-livre=\"supprimer\"]').click(); return 1;");
    await attendre("document.querySelector('#fenetre[open] [data-confirmer]')", 8000);
    await evaluer("document.querySelector('#fenetre [data-confirmer]').click(); return 1;");
    await attendre("location.hash === '#/biblio?type=livre'", 20000);
  }

  // 6. Suppression.
  await aller(`#/biblio/livre/${Lv}`);
  await attendre("document.querySelector('[data-livre=\"supprimer\"]')", 15000);
  await evaluer("document.querySelector('[data-livre=\"supprimer\"]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] [data-confirmer]')", 8000);
  await evaluer("document.querySelector('#fenetre [data-confirmer]').click(); return 1;");
  await attendre("location.hash === '#/biblio?type=livre' && document.querySelector('[data-livre=\"nouveau\"]')", 20000);
  await pause(200);
}
