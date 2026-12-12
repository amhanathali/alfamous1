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

  // 6. Dossier pour IA du chapitre.
  await evaluer("document.querySelector('[data-chap=\"dossier\"]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] textarea.dossier')", 15000);
  const dossier = await evaluer("return document.querySelector('#fenetre textarea.dossier').value;");
  verifier('Dossier pour IA : livre, chapitre, consignes', /chapitre du livre « Livre d’essai », Partie 1 : Chercher/.test(dossier) && /## Chapitre actuel \(HTML\)/.test(dossier) && /Règle d'or/.test(dossier) && /Ne retouche jamais une ligne arabe/.test(dossier), dossier.slice(0, 300));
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
    return { nom: window.__nom, revu: d.includes('(revu)'), garde: d.includes('Copyright'), arabe: d.includes('قُلْ هُوَ اللَّهُ أَحَدٌ'), titre: d.includes('Avant-propos'), notes: (d.match(/<w:endnoteReference/g) || []).length };`);
  verifier('export : fichier « Livre d’essai.docx »', relu.nom === 'Livre d’essai.docx', relu.nom);
  verifier('export : texte revu, page de garde, arabe, titre renommé, 2 notes', relu.revu && relu.garde && relu.arabe && relu.titre && relu.notes === 2, JSON.stringify(relu));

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
