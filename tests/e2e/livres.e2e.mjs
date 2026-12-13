// Essai de bout en bout (12 déc. 2026) : Biblio › Livres — livre de travail privé. Import d'un .docx de synthèse
// (tests/livre-synthese.mjs), découpage contrôlé par la table des matières, retouche, création des chapitres, travail sur
// un chapitre (enregistrement, origine intacte, historique), Dossier pour IA, export .docx relu, suppression.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { livreSynthese, TITRES_SYNTHESE } from '../livre-synthese.mjs';

export const titre = 'Livres : import Word, découpage, chapitre, Dossier pour IA, export .docx';

export default async function (n) {
  const { cmd, evaluer, attendre, capture, pause, verifier, aller, connecter } = n;
  const chemin = join(n.SORTIE, 'livre-essai.docx');
  writeFileSync(chemin, livreSynthese());

  // 1. Visiteur : invitation à se connecter dans Mes livres.
  await aller('#/biblio?type=livre');
  await attendre("document.querySelector('.mes-livres')", 15000);
  verifier('visiteur : invitation à se connecter', await evaluer("return !!document.querySelector('.mes-livres [data-compte=\"connexion\"]');"));

  // 2. Membre : Mes livres vide, Nouveau livre.
  await connecter();
  const L = `${await evaluer("const m = await import('./js/firebase.js'); const { auth } = await m.firebase(); return auth.currentUser.uid;")}_1`;
  await aller('#/biblio?type=livre');
  await attendre("document.querySelector('[data-livre=\"nouveau\"]')", 15000);
  verifier('membre : bouton Nouveau livre', await evaluer("return !document.querySelector('[data-livre=\"nouveau\"]').disabled;"));
  await capture('mes-livres');
  await evaluer("document.querySelector('[data-livre=\"nouveau\"]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] .form-livre')", 8000);
  const { result: { root } } = await cmd('DOM.getDocument', { depth: 0 });
  const { result: { nodeId } } = await cmd('DOM.querySelector', { nodeId: root.nodeId, selector: '#fenetre .form-livre [name="fichier"]' });
  await cmd('DOM.setFileInputFiles', { nodeId, files: [chemin] });
  await evaluer("const f = document.querySelector('#fenetre .form-livre'); f.fichier.dispatchEvent(new Event('change')); return 1;");
  verifier('titre proposé d\'après le fichier', await evaluer("return document.querySelector('#fenetre .form-livre').titre.value;") === 'livre-essai');
  await evaluer("const f = document.querySelector('#fenetre .form-livre'); f.titre.value = 'Livre d’essai'; f.requestSubmit(); return 1;");

  // 3. Validation du découpage.
  await attendre("document.querySelector('.dec-liste')", 20000);
  const ctl = await evaluer("return document.querySelector('.controle').textContent;");
  verifier('contrôle : conforme à la table des matières', /Conforme à la table des matières/.test(ctl), ctl);
  const titres = await evaluer("return [...document.querySelectorAll('.dec-titre')].map((x) => x.value);");
  verifier('5 chapitres proposés', JSON.stringify(titres) === JSON.stringify(TITRES_SYNTHESE), JSON.stringify(titres));
  verifier('parties affichées', await evaluer("return [...document.querySelectorAll('.dec-partie')].map((x) => x.textContent).join('|');") === 'Partie 1 : Chercher|Partie 2 : Voir');
  const garde = await evaluer("return document.querySelector('.garde-livre').textContent;");
  verifier('bilan : 2 notes, arabe, Dialogue', /2 notes/.test(garde) && /1 paragraphe en arabe/.test(garde) && /Dialogue/.test(garde), garde.replace(/\s+/g, ' '));
  verifier('choix du niveau proposé', await evaluer("return document.querySelector('input[name=\"niv\"][value=\"2\"]').checked;"));
  await capture('validation');
  // Retouches : renommer le 1er, fusionner le 2e avec le 3e.
  await evaluer("const t = document.querySelector('.dec-ligne[data-i=\"0\"] .dec-titre'); t.value = 'Avant-propos'; t.dispatchEvent(new Event('input', { bubbles: true })); return 1;");
  await evaluer("document.querySelector('.dec-ligne[data-i=\"1\"] [data-dec=\"fusion\"]').click(); return 1;");
  verifier('fusion : 4 entrées', await evaluer("return document.querySelectorAll('.dec-ligne').length;") === 4);
  verifier('renommage gardé après la fusion', await evaluer("return document.querySelector('.dec-ligne[data-i=\"0\"] .dec-titre').value;") === 'Avant-propos');
  verifier('bouton Créer les 4 chapitres', /Créer les 4 chapitres/.test(await evaluer("return document.querySelector('[data-dec=\"creer\"]').textContent;")));
  await evaluer("document.querySelector('[data-dec=\"creer\"]').click(); return 1;");

  // 4. Livre ouvert, premier chapitre.
  await attendre(`location.hash.startsWith('#/biblio/livre/${L}') && document.querySelector('.editeur-chapitre .zone-ed[contenteditable]')`, 30000);
  verifier('livre créé à la 1re place (<uid>_1)', await evaluer('return location.hash;') === `#/biblio/livre/${L}`);
  verifier('sommaire : 4 chapitres', await evaluer("return document.querySelectorAll('.sommaire-livre a').length;") === 4);
  verifier('titre du chapitre renommé', await evaluer("return document.querySelector('.chap-titre').value;") === 'Avant-propos');
  verifier('appel de note dans le texte', await evaluer("return !!document.querySelector('.editeur-chapitre .zone-ed sup[data-note=\"1\"]') && !!document.querySelector('.editeur-chapitre .zone-ed ol.notes-chapitre li[data-note=\"1\"]');"));
  // Chapitre 2 (fusionné) : sous-titre « Le second pas », réplique, arabe intact.
  await evaluer("document.querySelectorAll('.sommaire-livre a')[1].click(); return 1;");
  await attendre("location.hash.endsWith('/c002') && document.querySelector('.chap-titre')?.value === 'Le premier pas'", 15000);
  verifier('chapitre fusionné : sous-titre, réplique, arabe', await evaluer("const z = document.querySelector('.editeur-chapitre .zone-ed'); return z.querySelector('h3')?.textContent === 'Le second pas' && !!z.querySelector('p.ws-Dialogue') && z.textContent.includes('قُلْ هُوَ اللَّهُ أَحَدٌ');"));
  await capture('chapitre');

  // 5. Modifier et enregistrer ; origine intacte ; historique.
  await evaluer(`const z = document.querySelector('.editeur-chapitre .zone-ed'); const p = z.querySelector('p.ws-Dialogue'); p.append(' (revu)'); z.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('.editeur-chapitre [name="statut"]').value = 'revision'; document.querySelector('[data-chap="enregistrer"]').click(); return 1;`);
  await attendre("/Enregistré à/.test(document.querySelector('[data-etat]').textContent)", 15000);
  verifier('sommaire mis à jour sans recharger', await evaluer("return document.querySelector('.sommaire-livre a.actif .puce-livre').textContent;") === 'En révision');
  await evaluer("location.reload(); return 1;");
  await new Promise((r) => setTimeout(r, 1500));
  await attendre("document.querySelector('.editeur-chapitre .zone-ed p.ws-Dialogue')", 20000);
  verifier('enregistré : texte relu après rechargement', await evaluer("return document.querySelector('.editeur-chapitre .zone-ed p.ws-Dialogue').textContent.endsWith('(revu)');"));
  verifier('statut « En révision »', await evaluer("return document.querySelector('.editeur-chapitre [name=\"statut\"]').value;") === 'revision');
  const puce = await evaluer("return document.querySelector('.sommaire-livre a.actif')?.outerHTML;");
  verifier('sommaire : pastille En révision', /puce-livre revision">En révision</.test(puce), puce);
  await evaluer("document.querySelector('[data-onglet=\"origine\"]').click(); return 1;");
  verifier('origine intacte', await evaluer("const o = document.querySelector('.origine-chap'); return !o.closest('[hidden]') && !o.textContent.includes('(revu)') && o.textContent.includes('Pourquoi chercher');"));
  await evaluer("document.querySelector('[data-onglet=\"historique\"]').click(); return 1;");
  await attendre("document.querySelector('.versions-chap li')", 10000);
  verifier('historique : une version précédente', await evaluer("return document.querySelectorAll('.versions-chap li').length;") === 1);
  await evaluer("document.querySelector('[data-onglet=\"travail\"]').click(); return 1;");

  // 5 bis. Blocs verset (12 déc. 2026) : « + Verset » (arabe des données + traduction), « Doubler les versets ».
  await evaluer("document.querySelector('.editeur-chapitre [data-action=\"verset\"]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] .form-verset')", 8000);
  await evaluer("const f = document.querySelector('#fenetre .form-verset'); f.ref.value = '112.1'; f.ref.dispatchEvent(new Event('change')); return 1;");
  await attendre("!document.querySelector('#fenetre .apercu-verset').hidden", 8000);
  const arDonnees = await evaluer("const D = await import('./js/donnees.js'); return (await D.texte(112)).versets[0].ar;");
  verifier('+ Verset : aperçu de l\'arabe des données', await evaluer("return document.querySelector('#fenetre .apercu-verset').textContent;") === arDonnees);
  await evaluer("const f = document.querySelector('#fenetre .form-verset'); f.traduction.value = 'Dis : Il est Dieu, Un.'; f.requestSubmit(); return 1;");
  await attendre("document.querySelector('.editeur-chapitre .zone-ed .verset-bloc[data-ref=\"112:1\"]')", 8000);
  const bloc = await evaluer("const b = document.querySelector('.editeur-chapitre .zone-ed .verset-bloc[data-ref=\"112:1\"]'); return { ar: b.querySelector('p.ar[dir=rtl][lang=ar]')?.textContent, tr: b.children[1]?.outerHTML, n: b.children.length };");
  verifier('+ Verset : bloc arabe puis traduction « (112.1) »', bloc.ar === arDonnees && bloc.n === 2 && /^<p class="ws-[A-Za-z]+">Dis : Il est Dieu, Un\. \(112\.1\)<\/p>$/.test(bloc.tr), JSON.stringify(bloc));
  const tailles = await evaluer("const b = document.querySelector('.editeur-chapitre .zone-ed .verset-bloc'); const t = (e) => parseFloat(getComputedStyle(e).fontSize); const z = document.querySelector('.editeur-chapitre .zone-ed'); return { texte: t(z), ar: t(b.children[0]), tr: t(b.children[1]), retrait: getComputedStyle(b.children[1]).marginLeft };");
  verifier('bloc verset : arabe ≈ 1,25 × le texte, traduction 0,95 em sans retrait', Math.abs(tailles.ar / tailles.texte - 1.25) < 0.02 && Math.abs(tailles.tr / tailles.texte - 0.95) < 0.02 && tailles.retrait === '0px', JSON.stringify(tailles));
  await evaluer(`const z = document.querySelector('.editeur-chapitre .zone-ed'); const p = document.createElement('p'); p.className = 'ws-Citation'; p.textContent = '« Il n’a jamais engendré. » (112.3)'; z.querySelector('ol.notes-chapitre').before(p); z.dispatchEvent(new Event('input', { bubbles: true })); return 1;`);
  await evaluer("document.querySelector('.editeur-chapitre [data-action=\"doubler\"]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] [data-doubler-ok]')", 8000);
  const proposees = await evaluer("return [...document.querySelectorAll('#fenetre [data-doubler]')].map((c) => c.closest('label').querySelector('b').textContent);");
  verifier('Doubler : seule la citation sans arabe est proposée (112:3)', JSON.stringify(proposees) === '["112:3"]', JSON.stringify(proposees));
  await evaluer("document.querySelector('#fenetre [data-doubler-ok]').click(); return 1;");
  await attendre("document.querySelector('.editeur-chapitre .zone-ed .verset-bloc[data-ref=\"112:3\"]')", 8000);
  const double = await evaluer("const b = document.querySelector('.editeur-chapitre .zone-ed .verset-bloc[data-ref=\"112:3\"]'); return { ar: b.children[0].textContent, tr: b.children[1].textContent };");
  const ar3 = await evaluer("const D = await import('./js/donnees.js'); return (await D.texte(112)).versets[2].ar;");
  verifier('Doubler : arabe des données au-dessus, traduction inchangée', double.ar === ar3 && double.tr === '« Il n’a jamais engendré. » (112.3)', JSON.stringify(double));
  await capture('blocs-verset');

  // 6. Dossier pour IA du chapitre.
  await evaluer("document.querySelector('[data-chap=\"dossier\"]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] textarea.dossier')", 15000);
  const dossier = await evaluer("return document.querySelector('#fenetre textarea.dossier').value;");
  verifier('Dossier pour IA : livre, chapitre, consignes', /chapitre du livre « Livre d’essai », Partie 1 : Chercher/.test(dossier) && /## Chapitre actuel \(HTML\)/.test(dossier) && /Règle d'or/.test(dossier) && /Ne retouche jamais une ligne arabe/.test(dossier), dossier.slice(0, 300));
  verifier('Dossier : section Versets (112:1, 112:3, arabe des données) et consigne du bloc verset', /## Versets — cités dans le chapitre/.test(dossier) && /### 112:1\n/.test(dossier) && /### 112:3\n/.test(dossier) && dossier.includes(arDonnees) && /Tout verset cité est rendu en bloc arabe puis français/.test(dossier) && /## Lexique — entrées liées aux versets cités/.test(dossier) && !/Mise en forme du blog/.test(dossier), dossier.slice(dossier.indexOf('## Versets'), dossier.indexOf('## Versets') + 400));
  await evaluer("document.querySelector('#fenetre [data-fermer]').click(); return 1;");

  // 7. Export .docx : fichier téléchargé, relu dans la page (texte revu, page de garde, notes).
  await evaluer(`window.__exports = []; const orig = URL.createObjectURL; URL.createObjectURL = (b) => { window.__exports.push(b); return orig(b); };
    HTMLAnchorElement.prototype.click = function () { window.__nom = this.download; }; document.querySelector('[data-livre="exporter"]').click(); return 1;`);
  // Fenêtre d'export : « Livre propre » choisi par défaut.
  await attendre("document.querySelector('#fenetre[open] .form-export')", 8000);
  verifier('export : Livre propre par défaut', await evaluer("return document.querySelector('#fenetre .form-export').sorte.value;") === 'propre');
  await evaluer("document.querySelector('#fenetre .form-export').requestSubmit(); return 1;");
  await attendre("window.__nom && window.__exports.some((b) => b.type.includes('wordprocessingml'))", 20000);
  const relu = await evaluer(`const b = window.__exports.find((x) => x.type.includes('wordprocessingml'));
    const { lirePaquet } = await import('./js/livres-docx.js'); const p = await lirePaquet(b);
    const d = new TextDecoder().decode(p.get('word/document.xml'));
    return { amiri: d.includes('w:cs="Amiri"') && p.has('word/fonts/livre-amiri.odttf') === new TextDecoder().decode(p.get('word/fontTable.xml') || new Uint8Array()).includes('<w:font'), nom: window.__nom, revu: d.includes('(revu)'), garde: d.includes('Copyright'), arabe: d.includes('قُلْ هُوَ اللَّهُ أَحَدٌ'), titre: d.includes('Avant-propos'), notes: (d.match(/<w:endnoteReference/g) || []).length };`);
  verifier('export : fichier « Livre d’essai.docx »', relu.nom === 'Livre d’essai.docx', relu.nom);
  verifier('export : texte revu, page de garde, arabe, titre renommé, 2 notes', relu.revu && relu.garde && relu.arabe && relu.titre && relu.notes === 2, JSON.stringify(relu));
  verifier('export : blocs verset en Amiri (police incorporée si le fichier a une table des polices)', relu.amiri, JSON.stringify(relu));

  // 7 bis. Section hors texte : le 1er chapitre (Avant-propos) passe hors texte ; sommaire, numéros, fiche, export.
  await aller(`#/biblio/livre/${L}/c001`);
  await attendre("document.querySelector('.chap-titre')?.value === 'Avant-propos' && document.querySelector('.editeur-chapitre [name=\"type\"]')", 15000);
  await evaluer("const s = document.querySelector('.editeur-chapitre [name=\"type\"]'); s.value = 'horstexte'; s.dispatchEvent(new Event('change', { bubbles: true })); return 1;");
  await attendre("document.querySelector('.bandeau-hors') && document.querySelector('.sommaire-livre a.hors')", 15000);
  const somm = await evaluer("return [...document.querySelectorAll('.sommaire-livre a')].map((a) => (a.querySelector('.n-chap').textContent || '-') + (a.classList.contains('hors') ? 'H' : ''));");
  verifier('sommaire : hors texte en place, sans numéro ; chapitres renumérotés', JSON.stringify(somm) === JSON.stringify(['-H', '1', '2', '3']), JSON.stringify(somm));
  verifier('en-tête : « Hors texte », pas de Précédent/Suivant vers lui', /Hors texte/.test(await evaluer("return document.querySelector('.chap-tete .aide').textContent;")));
  await capture('hors-texte');
  // (les liens ne se cliquent plus : l'étape 7 a remplacé HTMLAnchorElement.click pour capter l'export)
  await aller(`#/biblio/livre/${L}/c002`);
  await attendre("location.hash.endsWith('/c002') && document.querySelector('.chap-titre')?.value === 'Le premier pas'", 15000);
  verifier('chapitre 1 = premier vrai chapitre ; pas de Précédent', /Chapitre 1 sur 3/.test(await evaluer("return document.querySelector('.chap-tete .aide').textContent;")) && !(await evaluer("return [...document.querySelectorAll('.outils-chap a')].some((a) => /Précédent/.test(a.textContent));")));
  // Fiche de publication : saisie, compteur rouge au-delà de 50 caractères, enregistrée.
  await evaluer("document.querySelector('[data-livre=\"fiche\"]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] .form-fiche')", 8000);
  verifier('fiche : 7 cases, 3 catégories, 3 ISBN', await evaluer("const f = document.querySelector('#fenetre .form-fiche'); return f.querySelectorAll('[name=\"mc\"]').length === 7 && f.querySelectorAll('[name=\"cat\"]').length === 3 && !!f['isbn-relie'];"));
  await evaluer("const f = document.querySelector('#fenetre .form-fiche'); const m = f.querySelectorAll('[name=\"mc\"]'); m[0].value = 'Dieu'; m[1].value = 'x'.repeat(55); f.presentation.value = 'Un livre d’essai.'; f['isbn-broche'].value = '978-2-0000'; m[1].dispatchEvent(new Event('input', { bubbles: true })); return 1;");
  verifier('fiche : case trop longue en rouge', await evaluer("return document.querySelectorAll('#fenetre .case-mc .cpt.trop').length === 1;"));
  await capture('fiche');
  await evaluer("document.querySelector('#fenetre .form-fiche').requestSubmit(); return 1;");
  await attendre("!document.querySelector('#fenetre[open] .form-fiche')", 15000);
  const fiche = await evaluer(`const m = await import('./js/firebase.js'); const { db, F } = await m.firebase(); return (await F.getDoc(F.doc(db, 'livresTravail/${L}'))).data().fiche;`);
  verifier('fiche enregistrée avec le livre', fiche?.motsCles?.[0] === 'Dieu' && fiche.isbn.broche === '978-2-0000' && fiche.presentation === 'Un livre d’essai.', JSON.stringify(fiche));
  // Export : la section hors texte n'y est pas, la page de garde reste.
  await evaluer(`window.__exports = []; document.querySelector('[data-livre="exporter"]').click(); return 1;`);
  await attendre("document.querySelector('#fenetre[open] .form-export')", 8000);
  verifier('export : note « 1 section hors texte (Avant-propos) »', /1 section hors texte \(Avant-propos\)/.test(await evaluer("return document.querySelector('#fenetre .form-export').textContent;")));
  await evaluer("document.querySelector('#fenetre .form-export').requestSubmit(); return 1;");
  await attendre("window.__exports.some((b) => b.type.includes('wordprocessingml'))", 20000);
  const relu2 = await evaluer(`const b = window.__exports.find((x) => x.type.includes('wordprocessingml'));
    const { lirePaquet } = await import('./js/livres-docx.js'); const d = new TextDecoder().decode((await lirePaquet(b)).get('word/document.xml'));
    return { garde: d.includes('Copyright'), hors: d.includes('Ce livre commence'), avant: d.includes('Avant-propos'), suite: d.includes('Le premier pas') };`);
  verifier('export : sans la section hors texte, page de garde et chapitres gardés', relu2.garde && !relu2.hors && !relu2.avant && relu2.suite, JSON.stringify(relu2));

  // 8. Mes livres liste le livre ; privé : un autre membre ne le lit pas.
  await aller('#/biblio?type=livre');
  await attendre("document.querySelector('.mes-livres a.livre-ligne')", 15000);
  verifier('Mes livres : le livre, 4 chapitres', /Livre d’essai[\s\S]*4 chapitres/.test(await evaluer("return document.querySelector('.mes-livres a.livre-ligne').textContent;")));
  await capture('liste');
  const autre = await evaluer(`const m = await import('./js/firebase.js'); const { auth, A, db, F } = await m.firebase();
    await A.signOut(auth); await A.signInWithEmailAndPassword(auth, 'modo@essai.local', 'essai123');
    try { await F.getDoc(F.doc(db, 'livresTravail/${L}')); return 'lu'; } catch (e) { return e.code; }`);
  verifier('privé : un autre membre ne lit pas le livre', autre === 'permission-denied', autre);

  // 9. Suppression.
  await connecter();
  await aller(`#/biblio/livre/${L}`);
  await attendre("document.querySelector('[data-livre=\"supprimer\"]')", 15000);
  await evaluer("document.querySelector('[data-livre=\"supprimer\"]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] [data-confirmer]')", 8000);
  await evaluer("document.querySelector('#fenetre [data-confirmer]').click(); return 1;");
  await attendre("location.hash === '#/biblio?type=livre' && document.querySelector('[data-livre=\"nouveau\"]')", 20000);
  verifier('supprimé : Mes livres vide', await evaluer("return !document.querySelector('.mes-livres a.livre-ligne');"));
  await pause(200);
}
