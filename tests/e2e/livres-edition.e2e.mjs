// Essai de bout en bout (13 déc. 2026) : Livres — texte d'un autre auteur (boîte de dépôt : Discours de la méthode,
// titre, note sur l'édition, avertissement ; import des PDF scannés, point 6). Import d'un PDF « Texte d'un autre auteur »,
// Titre et auteur, ✂ Couper (nouvelle section avant : Avertissement), + Section « Note sur cette édition », 📝 Notes
// (N.d.É.), onglet Vis-à-vis, Dossier pour IA (consignes de modernisation, texte d'origine), export vis-à-vis et page de
// titre, 🗑 Retirer une section créée dans l'atelier. Correctifs après l'essai de claude.ai (13 déc. 2026, 15 h) : coupe
// avec remarques en une seule écriture (début et suite), notes en bas de page (choix par note), titre de section dans
// le tableau vis-à-vis, 🔗 Reprendre une Origine (texte resté à la fin d'une autre section).
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pdfSynthese } from '../livre-pdf-synthese.mjs';

export const titre = 'Livres : texte d\'un autre auteur, titre, sections ajoutées ou coupées, notes N.d.É., vis-à-vis';
export const options = { largeur: 1280, hauteur: 900 };

const L = (y, t, x = 72) => [10, x, y, t];
const PAGES = [
  [L(700, 'INTRODUCTION.', 150), L(670, 'Le mouvement de l’esprit moderne commence ici avec la méthode', 90), L(658, 'qui guide la raison vers le vrai et le certain.'), L(646, 'Telle est la leçon de ce petit livre.'),
    L(628, 'Avertissement ancien : ce paragraphe appartient à une autre section', 90), L(616, 'et doit en être retiré par le membre.'), L(604, 'Il reste ici par erreur.')],
  [L(700, 'PREMIÈRE PARTIE.', 150),
    L(670, 'Si ce discours semble trop long pour être tout lu en une fois, on le', 90), L(658, 'pourra distinguer en six parties, et l’on y trouvera en la première'), L(646, 'diverses considérations touchant les sciences.'),
    L(628, 'Le bon sens est la chose du monde la mieux partagée ; car chacun', 90), L(616, 'pense en être si bien pourvu, que ceux même qui sont les plus difficiles'), L(604, 'à contenter en toute autre chose n’ont point coutume d’en désirer *.'),
    L(586, 'Et il n’est pas vraisemblable que tous se trompent en cela ; mais', 90), L(574, 'plutôt cela témoigne que la puissance de bien juger et distinguer le'), L(562, 'vrai d’avec le faux est naturellement égale en tous les hommes.'),
    L(80, '* Partagée : répartie entre tous.')],
  [L(700, 'DEUXIÈME PARTIE.', 150), L(670, 'J’étais alors en Allemagne, où l’occasion des guerres qui n’y sont', 90), L(658, 'pas encore finies m’avait appelé ; et comme je'), L(646, 'retournais du couronnement de l’empereur vers l’armée.'),
    L(628, 'Là, ne trouvant aucune conversation qui me divertît, et n’ayant', 90), L(616, 'd’ailleurs, par bonheur, aucuns soins ni passions qui me troublassent,'), L(604, 'je demeurais tout le jour enfermé seul dans un poêle.')],
];

export default async function (n) {
  const { cmd, evaluer, attendre, capture, verifier, aller, connecter } = n;
  const chemin = join(n.SORTIE, 'livre-autre-auteur.pdf');
  writeFileSync(chemin, pdfSynthese({ pages: PAGES }));
  const lireDoc = (p) => evaluer(`const m = await import('./js/firebase.js'); const { db, F } = await m.firebase(); const d = await F.getDoc(F.doc(db, '${p}')); return d.exists() ? d.data() : null;`);
  const chapitres = (lv) => evaluer(`const m = await import('./js/firebase.js'); const { db, F } = await m.firebase();
    const s = await F.getDocs(F.query(F.collection(db, 'livresTravail/${lv}/chapitres'), F.orderBy('ordre')));
    return s.docs.map((d) => ({ id: d.id, ordre: d.data().ordre, titre: d.data().titre, type: d.data().type, origine: d.data().origine, travail: d.data().travail }));`);

  await aller('#/biblio?type=livre');
  await attendre("document.querySelector('.mes-livres')", 15000);
  await connecter();
  const uidM = await evaluer("const m = await import('./js/firebase.js'); const { auth } = await m.firebase(); return auth.currentUser.uid;");
  let Lv = '';
  let etape = '';
  const marque = (t) => { etape = t; console.log(`  · ${t}`); };

  marque('étape 1');
  // 1. Nouveau livre : « Texte d'un autre auteur » (auteur obligatoire), PDF non gardé.
  await aller('#/biblio?type=livre');
  await attendre("document.querySelector('[data-livre=nouveau]')", 15000);
  await evaluer("document.querySelector('[data-livre=nouveau]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] .form-livre')", 8000);
  verifier('Nouveau livre : champs de l\'auteur cachés tant que la case n\'est pas cochée', await evaluer("return document.querySelector('#fenetre .champs-oeuvre').hidden;"));
  const { result: { root } } = await cmd('DOM.getDocument', { depth: 0 });
  const { result: { nodeId } } = await cmd('DOM.querySelector', { nodeId: root.nodeId, selector: '#fenetre .form-livre [name="fichier"]' });
  await cmd('DOM.setFileInputFiles', { nodeId, files: [chemin] });
  await evaluer(`const f = document.querySelector('#fenetre .form-livre'); f.fichier.dispatchEvent(new Event('change')); f.titre.value = 'DesCartes_Discours';
    f.garderPdf.checked = false; f.autre.checked = true; f.autre.dispatchEvent(new Event('change', { bubbles: true })); f.requestSubmit(); return 1;`);
  await attendre("/auteur du texte/.test(document.querySelector('#fenetre .form-msg').textContent)", 8000);
  verifier('Nouveau livre : auteur du texte demandé', true);
  await evaluer("const f = document.querySelector('#fenetre .form-livre'); f.auteur.value = 'René Descartes'; f.edition.value = 'l’édition Hachette de 1856'; f.requestSubmit(); return 1;");
  await attendre("document.querySelector('.dec-liste')", 30000);
  await evaluer("document.querySelector('[data-dec=creer]').click(); return 1;");
  await attendre(`location.hash.startsWith('#/biblio/livre/${uidM}_') && document.querySelector('.ligne-oeuvre')`, 30000);
  Lv = await evaluer("return location.hash.split('/')[3];");
  const oeuvre = (await lireDoc(`livresTravail/${Lv}`)).oeuvre;
  verifier('livre créé avec son auteur et son édition (domaine public coché d\'office)', oeuvre?.auteur === 'René Descartes' && oeuvre.edition === 'l’édition Hachette de 1856' && oeuvre.domainePublic === true, JSON.stringify(oeuvre));
  verifier('en-tête : « Texte de René Descartes · édition source … · domaine public »', /Texte de René Descartes · édition source : l’édition Hachette de 1856 · domaine public/.test(await evaluer("return document.querySelector('.ligne-oeuvre').textContent;")));

  marque('étape 2');
  // 2. Titre et auteur : titre et sous-titre.
  await evaluer("document.querySelector('[data-livre=infos]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] .form-infos')", 8000);
  await evaluer("const f = document.querySelector('#fenetre .form-infos'); f.titre.value = 'Discours de la méthode'; f.sousTitre.value = 'pour bien conduire sa raison'; f.requestSubmit(); return 1;");
  await attendre("/Discours de la méthode/.test(document.querySelector('.titre h1')?.textContent) && document.querySelector('.sous-titre-livre')", 15000);
  const l2 = await lireDoc(`livresTravail/${Lv}`);
  verifier('Titre et auteur : titre et sous-titre enregistrés, auteur gardé', l2.titre === 'Discours de la méthode' && l2.sousTitre === 'pour bien conduire sa raison' && l2.oeuvre.auteur === 'René Descartes', JSON.stringify({ t: l2.titre, s: l2.sousTitre }));
  await capture('titre');

  marque('étape 3');
  // 3. ✂ Couper « Première partie » : la nouvelle section prend le début (Avertissement), placée avant.
  let cs = await chapitres(Lv);
  const premiere = cs.find((c) => /PREMI/i.test(c.titre));
  await aller(`#/biblio/livre/${Lv}/${premiere.id}`);
  await attendre("document.querySelector('[data-chap=couper]')", 15000);
  verifier('section importée : pas de bouton Retirer', !(await evaluer("return !!document.querySelector('[data-chap=retirer]');")));
  // Remarques posées avant la coupe : l'une sur l'avertissement (part avec la nouvelle section), l'autre sur la suite.
  const poserRemarque = (cid, citation, numero, bloc = 0) => evaluer(`const m = await import('./js/firebase.js'); const { db, F } = await m.firebase();
    const l = F.writeBatch(db); l.set(F.doc(F.collection(db, 'livresTravail/${Lv}/chapitres/${cid}/remarques')), { uid: '${uidM}', numero: ${numero}, ancre: { citation: '${citation}', avant: '', apres: '', bloc: ${bloc} },
      texte: 'Remarque ${numero}', par: 'membre', nom: 'Essai', statut: 'ouverte', reponses: [], creeLe: F.serverTimestamp(), modifieLe: F.serverTimestamp(), resoluLe: null });
    await l.commit(); return 1;`);
  await poserRemarque(premiere.id, 'Si ce discours semble trop long', 1);
  await poserRemarque(premiere.id, 'Le bon sens est la chose', 2);
  await evaluer("document.querySelector('[data-chap=couper]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] .form-couper')", 10000);
  await evaluer(`const f = document.querySelector('#fenetre .form-couper'); const r = f.querySelector('[value=debut]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true }));
    f.titre.value = 'Avertissement'; f.type.value = 'liminaire'; f.querySelector('.liste-coupe [data-k="1"]').click(); return 1;`);
  await attendre(`location.hash.split('/').length === 5 && !location.hash.endsWith('${premiere.id}') && document.querySelector('.chap-titre')?.value === 'Avertissement'`, 20000);
  cs = await chapitres(Lv);
  const av = cs.find((c) => c.titre === 'Avertissement'); const p1 = cs.find((c) => c.id === premiere.id);
  verifier('coupe : Avertissement (liminaire) placé juste avant la Première partie', av && av.type === 'liminaire' && av.ordre === p1.ordre - 1 && cs.map((c) => c.ordre).join() === cs.map((_, k) => k).join(), JSON.stringify(cs.map((c) => [c.titre, c.ordre])));
  verifier('coupe : Origine coupée au même paragraphe (Avertissement / suite)', /Si ce discours/.test(av.origine) && !/bon sens/.test(av.origine) && /bon sens/.test(p1.origine) && !/Si ce discours/.test(p1.origine) && /notes-chapitre/.test(p1.origine), JSON.stringify([av.origine.slice(0, 80), p1.origine.slice(0, 80)]));
  const remarquesDe = (cid) => evaluer(`const m = await import('./js/firebase.js'); const { db, F } = await m.firebase();
    return (await F.getDocs(F.collection(db, 'livresTravail/${Lv}/chapitres/${cid}/remarques'))).docs.map((d) => d.data().numero + ':' + d.data().ancre.citation.slice(0, 12)).sort();`);
  const [rAv, rP1] = [await remarquesDe(av.id), await remarquesDe(p1.id)];
  verifier('coupe (début) : la remarque de l\'avertissement part avec lui (même écriture), l\'autre reste', rAv.join() === '1:Si ce discou' && rP1.join() === '2:Le bon sens ', JSON.stringify([rAv, rP1]));
  const chAv = await lireDoc(`livresTravail/${Lv}/chapitres/${av.id}`);
  verifier('coupe (début) : compteurs de remarques des deux sections à jour', chAv.remarquesN === 1 && chAv.remarquesOuvertes === 1 && (await lireDoc(`livresTravail/${Lv}/chapitres/${p1.id}`)).remarquesOuvertes === 1, JSON.stringify([chAv.remarquesN, chAv.remarquesOuvertes]));
  verifier('sommaire : Avertissement avant la Première partie', await evaluer(`const t = [...document.querySelectorAll('.sommaire-livre a')].map((a) => a.textContent); return t.findIndex((x) => x.includes('Avertissement')) === t.findIndex((x) => /PREMI/i.test(x)) - 1;`));
  await capture('coupe');

  marque('étape 3b');
  // 3b. ✂ Couper « Deuxième partie » : la nouvelle section prend la suite, avec la remarque de son paragraphe.
  const deuxieme = cs.find((c) => /DEUXI/i.test(c.titre));
  await poserRemarque(deuxieme.id, 'Là, ne trouvant aucune', 4);
  // Essai de claude.ai (13 déc., 15 h 35) : un mot présent dans les deux moitiés (« je ») ; chaque remarque suit son paragraphe.
  await poserRemarque(deuxieme.id, 'je', 5, 1);
  await poserRemarque(deuxieme.id, 'je', 6, 0);
  await aller(`#/biblio/livre/${Lv}/${deuxieme.id}`);
  await attendre("document.querySelector('[data-chap=couper]')", 15000);
  await evaluer("document.querySelector('[data-chap=couper]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] .form-couper')", 10000);
  await evaluer(`const f = document.querySelector('#fenetre .form-couper'); f.titre.value = 'Le poêle'; f.querySelector('.liste-coupe [data-k="1"]').click(); return 1;`);
  await attendre("document.querySelector('.chap-titre')?.value === 'Le poêle'", 20000);
  cs = await chapitres(Lv);
  const poele = cs.find((c) => c.titre === 'Le poêle'); const d2 = cs.find((c) => c.id === deuxieme.id);
  verifier('coupe (suite) : nouvelle section après, Origine coupée, remarque déplacée', poele.ordre === d2.ordre + 1 && /poêle/.test(poele.origine) && !/poêle/.test(d2.origine)
    && (await remarquesDe(poele.id)).join() === '4:Là, ne trouv,5:je' && (await remarquesDe(d2.id)).join() === '6:je', JSON.stringify([await remarquesDe(poele.id), await remarquesDe(d2.id)]));
  const blocsDe = (cid) => evaluer(`const m = await import('./js/firebase.js'); const { db, F } = await m.firebase();
    return (await F.getDocs(F.collection(db, 'livresTravail/${Lv}/chapitres/${cid}/remarques'))).docs.map((d) => d.data().numero + ':' + d.data().ancre.bloc).sort();`);
  verifier('coupe (suite) : numéros de bloc des remarques recalés dans la nouvelle section', (await blocsDe(poele.id)).join() === '4:0,5:0', JSON.stringify(await blocsDe(poele.id)));

  marque('étape 4');
  // 4. + Section « Note sur cette édition » en tête (modèle) ; pas d'Origine ; Retirer possible.
  await evaluer("document.querySelector('[data-livre=section]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] .form-section')", 8000);
  verifier('+ Section : modèle « Note sur cette édition » proposé (liminaire)', await evaluer("const f = document.querySelector('#fenetre .form-section'); return f.titre.value === 'Note sur cette édition' && f.type.value === 'liminaire' && f.modele.checked;"));
  await evaluer("const f = document.querySelector('#fenetre .form-section'); f.place.value = '0'; f.requestSubmit(); return 1;");
  await attendre("document.querySelector('.chap-titre')?.value === 'Note sur cette édition' && document.querySelector('[data-chap=retirer]')", 20000);
  cs = await chapitres(Lv);
  verifier('Note sur cette édition : en tête, modèle avec titre, auteur et édition, sans Origine', cs[0].titre === 'Note sur cette édition' && cs[0].origine === '' && /<i>Discours de la méthode<\/i> est un texte de René Descartes/.test(cs[0].travail) && /Hachette de 1856/.test(cs[0].travail), cs[0].travail.slice(0, 200));

  marque('étape 5');
  // 5. 📝 Notes : la note de la Première partie devient une note de cette édition (N.d.É.).
  await aller(`#/biblio/livre/${Lv}/${premiere.id}`);
  await attendre("document.querySelector('[data-chap=notes]')", 15000);
  await evaluer("document.querySelector('[data-chap=notes]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] [data-note-k]')", 8000);
  await evaluer("document.querySelector('#fenetre [data-toutes=edition]').click(); document.querySelector('#fenetre [data-notes-ok]').click(); return 1;");
  await attendre("document.querySelector('.zone-ed[contenteditable] ol.notes-chapitre li[data-source=edition]')", 8000);
  const mention = await evaluer("return getComputedStyle(document.querySelector('.zone-ed[contenteditable] ol.notes-chapitre li[data-source=edition]'), '::after').content;");
  verifier('Notes : data-source="edition", « (N.d.É.) » affiché après la note', /N\.d\.É\./.test(mention), mention);
  verifier('Notes : bas de page par défaut, posé sur la note et sur son appel', await evaluer("const z = document.querySelector('.zone-ed[contenteditable]'); return z.querySelector('ol.notes-chapitre li').getAttribute('data-genre') === 'bas' && z.querySelector('sup[data-note]').getAttribute('data-genre') === 'bas';"));
  await evaluer("document.querySelector('[data-chap=enregistrer]').click(); return 1;");
  await attendre("/Enregistré/.test(document.querySelector('[data-etat]').textContent) && !/Modifié/.test(document.querySelector('[data-etat]').textContent)", 15000);

  marque('étape 6');
  // 6. Vis-à-vis : origine et version d'aujourd'hui, ligne par ligne.
  await evaluer(`const z = document.querySelector('.zone-ed[contenteditable]'); const p = [...z.children].find((x) => /vraisemblable/.test(x.textContent));
    p.textContent = 'Et il est peu probable que tous se trompent là-dessus.'; z.dispatchEvent(new Event('input', { bubbles: true })); return 1;`);
  await evaluer("document.querySelector('[data-onglet=vis]').click(); return 1;");
  await attendre("document.querySelector('[data-pan=vis]:not([hidden]) .vis-a-vis')", 8000);
  const vis = await evaluer("return [...document.querySelectorAll('.vis-a-vis .vis-o')].map((o, i) => [o.textContent.trim().slice(0, 20), document.querySelectorAll('.vis-a-vis .vis-t')[i].textContent.trim().slice(0, 20)]);");
  verifier('Vis-à-vis : le paragraphe réécrit face à son original', vis.some(([o, t]) => o.startsWith('Et il n’est pas vrai') && t.startsWith('Et il est peu probab')), JSON.stringify(vis));
  await capture('vis-a-vis');

  marque('étape 7');
  // 7. Dossier pour IA : consignes de modernisation, texte d'origine, notes N.d.É.
  await evaluer("document.querySelector('[data-onglet=travail]').click(); document.querySelector('[data-chap=dossier]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] textarea.dossier')", 15000);
  const dossier = await evaluer("return document.querySelector('#fenetre textarea.dossier').value;");
  verifier('Dossier : texte de René Descartes à rendre en français d\'aujourd\'hui sans en changer le sens', /texte de René Descartes \(l’édition Hachette de 1856\), à rendre en français d'aujourd'hui SANS EN CHANGER LE SENS/.test(dossier) && /data-source="edition"/.test(dossier) && !/garde ma voix/.test(dossier), dossier.slice(0, 600));
  verifier('Dossier : texte d\'origine joint (le travail a changé), version d\'aujourd\'hui en cours', /## Texte d'origine \(l’édition Hachette de 1856/.test(dossier) && /## Version d'aujourd'hui en cours \(HTML\)/.test(dossier) && /Établis ou poursuis la version/.test(dossier));
  await evaluer("document.querySelector('#fenetre [data-fermer]').click(); document.querySelector('[data-chap=enregistrer]').click(); return 1;");
  await attendre("!/Modifié/.test(document.querySelector('[data-etat]').textContent)", 15000);

  marque('étape 8');
  // 8. Export : vis-à-vis (tableau de deux colonnes), page de titre ; livre propre : note N.d.É. en note de fin.
  await evaluer(`window.__exports = []; const orig = URL.createObjectURL; URL.createObjectURL = (b) => { window.__exports.push(b); return orig(b); };
    HTMLAnchorElement.prototype.click = function () { window.__nom = this.download; }; document.querySelector('[data-livre=exporter]').click(); return 1;`);
  await attendre("document.querySelector('#fenetre[open] .form-export [value=vis]')", 8000);
  await evaluer("const f = document.querySelector('#fenetre .form-export'); f.querySelector('[value=vis]').checked = true; f.requestSubmit(); return 1;");
  await attendre("window.__nom && window.__exports.some((b) => b.type.includes('wordprocessingml'))", 20000);
  const relire = () => evaluer(`const b = window.__exports.filter((x) => x.type.includes('wordprocessingml')).at(-1);
    const { lirePaquet, texteXml } = await import('./js/livres-docx.js'); const p = await lirePaquet(b); const d = new TextDecoder();
    const x = d.decode(p.get('word/document.xml')); return { nom: window.__nom, texte: texteXml(x), tables: (x.match(/<w:tbl>/g) || []).length, titresTables: x.split('<w:gridSpan w:val="2"/></w:tcPr><w:p><w:pPr><w:pStyle').length - 1,
      notes: texteXml(d.decode(p.get('word/endnotes.xml') || new Uint8Array())), bas: texteXml(d.decode(p.get('word/footnotes.xml') || new Uint8Array())),
      rels: d.decode(p.get('word/_rels/document.xml.rels')), appelsBas: (x.match(/<w:footnoteReference /g) || []).length };`);
  const ev = await relire();
  verifier('export vis-à-vis : « … (vis-à-vis).docx », page de titre, un tableau par section exportée', ev.nom === 'Discours de la méthode (vis-à-vis).docx' && /^Discours de la méthodepour bien conduire sa raisonRené Descartes/.test(ev.texte) && ev.tables >= 4 && /Texte d'origineVersion d'aujourd'hui/.test(ev.texte), JSON.stringify({ nom: ev.nom, tables: ev.tables, debut: ev.texte.slice(0, 120) }));
  verifier('export vis-à-vis : chaque tableau ouvert par le titre de sa section (Note sur cette édition comprise)', ev.titresTables === ev.tables && /Note sur cette éditionTexte d'origineVersion d'aujourd'hui/.test(ev.texte), JSON.stringify({ tables: ev.tables, titres: ev.titresTables }));
  await evaluer("window.__nom = ''; document.querySelector('[data-livre=exporter]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] .form-export')", 8000);
  await evaluer("document.querySelector('#fenetre .form-export').requestSubmit(); return 1;");
  await attendre("window.__nom === 'Discours de la méthode.docx'", 20000);
  const ep = await relire();
  verifier('export propre : pas de tableau, la note de cette édition en bas de page avec « (N.d.É.) » (partie footnotes créée)', ep.tables === 0 && ep.appelsBas === 1 && /\(N\.d\.É\.\)/.test(ep.bas) && /footnotes\.xml/.test(ep.rels) && !/N\.d\.É/.test(ep.notes) && /Note sur cette édition/.test(ep.texte), JSON.stringify({ tables: ep.tables, bas: ep.bas.slice(0, 120), notes: ep.notes.slice(0, 80) }));

  marque('étape 9');
  // 9. 🗑 Retirer la section créée dans l'atelier.
  await aller(`#/biblio/livre/${Lv}/${cs[0].id}`);
  await attendre("document.querySelector('[data-chap=retirer]')", 15000);
  await evaluer("document.querySelector('[data-chap=retirer]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] [data-retirer]')", 8000);
  await evaluer("document.querySelector('#fenetre [data-retirer]').click(); return 1;");
  await attendre(`!document.querySelector('#fenetre[open]') && !location.hash.endsWith('${cs[0].id}')`, 15000);
  const apres = await chapitres(Lv);
  const livreFin = await lireDoc(`livresTravail/${Lv}`);
  verifier('Retirer : section effacée, ordres recousus, nombre de sections à jour', !apres.some((c) => c.id === cs[0].id) && apres.map((c) => c.ordre).join() === apres.map((_, k) => k).join() && livreFin.nbChapitres === apres.length, JSON.stringify(apres.map((c) => [c.titre, c.ordre])));

  marque('étape 10');
  // 10. 🔗 Reprendre une Origine : une section créée dans l'atelier reçoit le paragraphe resté à la fin de l'Introduction.
  const intro = apres.find((c) => /INTRODUCTION/i.test(c.titre));
  await evaluer("document.querySelector('[data-livre=section]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] .form-section')", 8000);
  await evaluer("const f = document.querySelector('#fenetre .form-section'); f.titre.value = 'Avertissement ancien'; f.modele.checked = false; f.place.value = '1'; f.requestSubmit(); return 1;");
  await attendre("document.querySelector('.chap-titre')?.value === 'Avertissement ancien'", 20000);
  const idAa = await evaluer("return location.hash.split('/')[4];");
  await evaluer("document.querySelector('[data-onglet=origine]').click(); return 1;");
  await attendre("document.querySelector('[data-pan=origine]:not([hidden]) [data-chap=relier]')", 8000);
  await evaluer("document.querySelector('[data-chap=relier]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] .form-relier .liste-relier input')", 8000);
  const proposee = await evaluer("const f = document.querySelector('#fenetre .form-relier'); return f.source.selectedOptions[0].textContent;");
  verifier('Reprendre une Origine : la section avec Origine qui précède est proposée (Introduction)', /INTRODUCTION/i.test(proposee), proposee);
  await evaluer(`const f = document.querySelector('#fenetre .form-relier'); const c = [...f.querySelectorAll('.liste-relier label')].find((l) => /Avertissement ancien/.test(l.textContent)).querySelector('input');
    c.checked = true; f.requestSubmit(); return 1;`);
  await attendre("!document.querySelector('#fenetre[open]') && document.querySelector('.origine-chap') && /Avertissement ancien/.test(document.querySelector('.origine-chap').textContent)", 20000);
  const [aa, intro2] = [await lireDoc(`livresTravail/${Lv}/chapitres/${idAa}`), await lireDoc(`livresTravail/${Lv}/chapitres/${intro.id}`)];
  verifier('Reprendre une Origine : paragraphe passé de l\'Introduction à la nouvelle section (une écriture)', /Avertissement ancien/.test(aa.origine) && !/Avertissement ancien/.test(intro2.origine) && /mouvement de l/.test(intro2.origine), JSON.stringify([aa.origine.slice(0, 80), intro2.origine.slice(-80)]));

  // Ménage : le livre est supprimé.
  await attendre("document.querySelector('[data-livre=supprimer]')", 15000);
  await evaluer("document.querySelector('[data-livre=supprimer]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] [data-confirmer]')", 8000);
  await evaluer("document.querySelector('#fenetre [data-confirmer]').click(); return 1;");
  await attendre("location.hash === '#/biblio?type=livre'", 20000);
}
