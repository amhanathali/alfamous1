// Essai de bout en bout (12 déc. 2026) : Livres — remarques ancrées (maquette docs/maquettes/livres-remarques.html).
// Import d'un .docx de synthèse avec un commentaire Word en fil (tests/livre-synthese.mjs), remarque sur une sélection,
// réponse signée Claude, résolution, Dossier pour IA, réponses de Claude collées, orpheline rattachée, validation avertie,
// export de relecture (commentaires Word) et propre, iPhone (pastille, bulle sous le passage), suppression.
// Vérifié tout du long : le texte du chapitre ne contient jamais une remarque.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { livreSynthese } from '../livre-synthese.mjs';

export const titre = 'Livres : remarques ancrées (bulles), commentaires Word, Dossier pour IA, remarques de Claude, iPhone';
export const options = { largeur: 1280, hauteur: 900 };

export default async function (n) {
  const { cmd, evaluer, attendre, capture, pause, verifier, aller } = n;
  const chemin = join(n.SORTIE, 'livre-commentaires.docx');
  writeFileSync(chemin, livreSynthese({ commentaires: true }));
  const clic = (sel) => evaluer(`document.querySelector(${JSON.stringify(sel)}).click(); return 1;`);
  const bulle = (num) => `[...document.querySelectorAll('.pan-remarques .bulle-r')].find((b) => b.querySelector('.num-r')?.textContent === 'R${num}')`;
  // Sélectionne un passage du 1er paragraphe du chapitre (positions dans son texte).
  const selectionner = (debut, fin) => evaluer(`const m = await import('./js/livres-remarques-outils.js');
    const z = document.querySelector('.editeur-chapitre .zone-ed[contenteditable]'); const p = m.blocsDe(z)[0];
    const r = m.rangeDans(document, p, ${debut}, ${fin}); z.focus(); const s = getSelection(); s.removeAllRanges(); s.addRange(r); return r.toString();`);
  const texteDuChapitre = () => evaluer("return document.querySelector('.editeur-chapitre .zone-ed[contenteditable]').innerHTML;");

  // 1. Import : les commentaires Word proposés comme remarques.
  await aller('#/biblio?type=livre');
  await attendre("document.querySelector('.mes-livres')", 15000);
  // Connexion par la fenêtre « Se connecter » (et non par l'API) : après la connexion, aucun champ mot de passe ne
  // doit rester dans la page (boîte claude.ai ⇄ Claude Code, 12 déc. 2026).
  await evaluer("document.querySelector('#compte [data-compte=connexion]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] input[name=mdp]')", 8000);
  await evaluer("const f = document.querySelector('#fenetre .form-compte'); f.email.value = 'membre@essai.local'; f.mdp.value = 'essai123'; f.requestSubmit(); return 1;");
  await attendre("!document.querySelector('#fenetre').open", 15000);
  // L'événement « close » d'une fenêtre arrive après coup (tâche différée) : on laisse au vidage le temps de se faire.
  const sansMdp = async (ou) => {
    await attendre("!document.querySelector('input[type=password]')", 3000).catch(() => {});
    const k = await evaluer("const t = [...document.querySelectorAll('input[type=password]')]; return t.length ? t.length + ' ' + t.map((i) => i.closest('dialog, section, main, body')?.outerHTML.slice(0, 160)).join(' | ') : 0;");
    verifier(`${ou} : aucun champ mot de passe dans la page`, k === 0, String(k));
  };
  await sansMdp('connecté');
  const L = `${await evaluer("const m = await import('./js/firebase.js'); const { auth } = await m.firebase(); return auth.currentUser.uid;")}_1`;
  await aller('#/biblio?type=livre');
  await attendre("document.querySelector('[data-livre=\"nouveau\"]')", 15000);
  await clic('[data-livre="nouveau"]');
  await attendre("document.querySelector('#fenetre[open] .form-livre')", 8000);
  const { result: { root } } = await cmd('DOM.getDocument', { depth: 0 });
  const { result: { nodeId } } = await cmd('DOM.querySelector', { nodeId: root.nodeId, selector: '#fenetre .form-livre [name="fichier"]' });
  await cmd('DOM.setFileInputFiles', { nodeId, files: [chemin] });
  await evaluer("const f = document.querySelector('#fenetre .form-livre'); f.titre.value = 'Livre annoté'; f.requestSubmit(); return 1;");
  await attendre("document.querySelector('.dec-liste')", 20000);
  const caseWord = await evaluer("const c = document.querySelector('[data-dec-commentaires]'); return c ? { coche: c.checked, texte: c.closest('label').textContent } : null;");
  verifier('validation : « Reprendre les 2 commentaires Word comme remarques », cochée', caseWord?.coche && /Reprendre les 2 commentaires Word/.test(caseWord.texte), JSON.stringify(caseWord));
  await clic('[data-dec="creer"]');
  await attendre(`location.hash === '#/biblio/livre/${L}' && document.querySelector('.sommaire-livre a')`, 30000);
  const compteurs = await evaluer("return [...document.querySelectorAll('.sommaire-livre a')].map((a) => { const c = a.querySelector('.compte-remarques'); return c.hidden ? '' : c.textContent; });");
  verifier('sommaire : 💬 1 sur « Voir les signes » seulement', JSON.stringify(compteurs) === JSON.stringify(['', '', '', '💬 1', '']), JSON.stringify(compteurs));
  await sansMdp('page du livre');

  // 2. Chapitre « Voir les signes » : colonne Remarques, bulle du commentaire Word et son fil, passage surligné.
  await aller(`#/biblio/livre/${L}/c004`);
  await attendre(`${bulle(1)}`, 20000);
  const vueR1 = await evaluer(`const b = ${bulle(1)}; return { onglet: document.querySelector('[data-col="remarques"]').getAttribute('aria-selected'), texte: b.textContent.replace(/\\s+/g, ' '), alignee: !!document.querySelector('.marge-r.alignee'), hl: CSS.highlights.get('remarque')?.size || 0 };`);
  verifier('colonne : onglet Remarques ouvert', vueR1.onglet === 'true');
  await sansMdp('page du chapitre');
  verifier('bulle R1 : Relecteur, « le ciel », réponse d\'Amha Nathali', /Relecteur/.test(vueR1.texte) && /sur « le ciel »/.test(vueR1.texte) && /Préciser quel ciel\./.test(vueR1.texte) && /Amha Nathali.*Le ciel visible\./.test(vueR1.texte), vueR1.texte);
  verifier('ordinateur : bulles alignées sur leur passage', vueR1.alignee);
  verifier('passage surligné (par-dessus le texte)', vueR1.hl === 1, String(vueR1.hl));
  const avant = await texteDuChapitre();
  verifier('texte du chapitre sans remarque', !/Préciser|Relecteur|mark/.test(avant), avant);

  // 3. Nouvelle remarque sur une sélection (bouton de la barre).
  verifier('sans sélection : bouton 💬 Remarque grisé', await evaluer("return document.querySelector('[data-remarque=\"ajouter\"]').disabled;"));
  verifier('sélection : « Regarde »', await selectionner(0, 7) === 'Regarde');
  await attendre("!document.querySelector('[data-remarque=\"ajouter\"]').disabled && !document.querySelector('.bouton-sel-remarque').hidden", 5000);
  await clic('[data-remarque="ajouter"]');
  await attendre("document.querySelector('.bulle-r.nouvelle textarea')", 5000);
  verifier('nouvelle remarque : numéro R2, passage cité', /R2[\s\S]*sur « Regarde »/.test(await evaluer("return document.querySelector('.bulle-r.nouvelle').textContent;")));
  await evaluer("const t = document.querySelector('.bulle-r.nouvelle textarea'); t.value = 'Commencer plus fort ?'; t.dispatchEvent(new Event('input', { bubbles: true })); t.closest('form').requestSubmit(); return 1;");
  await attendre(`${bulle(2)} && !document.querySelector('.bulle-r.nouvelle')`, 15000);
  verifier('R2 enregistrée, signée du membre', /Commencer plus fort \?/.test(await evaluer(`return ${bulle(2)}.textContent;`)));
  verifier('compteur : 2 ouvertes', await evaluer("return document.querySelector('.onglets-col .compte-r').textContent;") === '2');
  verifier('le texte du chapitre n\'a pas changé', await texteDuChapitre() === avant);
  await evaluer("scrollTo(0, document.querySelector('.colonne-chap').getBoundingClientRect().top + scrollY - 20); return 1;");
  await pause(300);
  await capture('remarques-ordinateur');

  // 4. Réponse signée Claude, puis R1 résolue.
  await evaluer(`${bulle(2)}.querySelector('[data-r-action="repondre"]').click(); return 1;`);
  await attendre(`${bulle(2)}.querySelector('form[data-form="repondre"]')`, 5000);
  await evaluer(`const f = ${bulle(2)}.querySelector('form[data-form="repondre"]'); f.texte.value = 'Oui : ouvrir par la question.'; f.par.value = 'claude'; f.requestSubmit(); return 1;`);
  await attendre(`${bulle(2)}.querySelector('.rep-r.claude')`, 15000);
  verifier('réponse signée Claude', /Claude[\s\S]*Oui : ouvrir par la question\./.test(await evaluer(`return ${bulle(2)}.querySelector('.rep-r.claude').textContent;`)));
  await evaluer(`${bulle(1)}.querySelector('[data-r-action="resoudre"]').click(); return 1;`);
  await attendre(`!(${bulle(1)}) && document.querySelector('.onglets-col .compte-r').textContent === '1'`, 15000);
  verifier('R1 résolue : masquée sous « Ouvertes », sommaire à 💬 1', await evaluer("return document.querySelector('.sommaire-livre a.actif .compte-remarques').textContent;") === '💬 1');
  await clic('[data-filtre="toutes"]');
  await attendre(`${bulle(1)}?.classList.contains('resolue')`, 5000);
  verifier('« Toutes » : R1 résolue, Rouvrir proposé', await evaluer(`return !!${bulle(1)}.querySelector('[data-r-action="rouvrir"]');`));
  await clic('[data-filtre="ouvertes"]');

  // 5. Dossier pour IA : remarques ouvertes seulement ; la case les retire.
  await clic('[data-chap="dossier"]');
  await attendre("document.querySelector('#fenetre[open] textarea.dossier')?.value.includes('## Demande')", 15000);
  const dossier = await evaluer("return document.querySelector('#fenetre textarea.dossier').value;");
  verifier('Dossier : section des remarques ouvertes (R2, pas R1)', /## Remarques ouvertes sur ce chapitre \(1\)/.test(dossier) && /\[R2\] Passage : « Regarde » \(paragraphe 1\)/.test(dossier) && /Claude, .* : Oui : ouvrir par la question\./.test(dossier) && !/\[R1\] Passage/.test(dossier) && /Termine par le bloc « Réponses aux remarques »/.test(dossier), dossier.slice(dossier.indexOf('## Remarques'), dossier.indexOf('## Remarques') + 600));
  await evaluer("const c = document.querySelector('#fenetre [data-dossier-remarques]'); c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })); return 1;");
  await attendre("!document.querySelector('#fenetre textarea.dossier').value.includes('## Remarques ouvertes')", 10000);
  verifier('case décochée : plus de remarques dans le Dossier', true);
  await clic('#fenetre [data-fermer]');

  // 6. Réponses de Claude collées.
  await clic('[data-r-action="coller"]');
  await attendre("document.querySelector('#fenetre[open] .zone-coller')", 5000);
  await evaluer("const t = document.querySelector('#fenetre .zone-coller'); t.value = 'Chapitre révisé…\\n\\nRéponses aux remarques :\\n[R2] D\\'accord, première phrase reprise.\\n[R9] Hors chapitre.'; t.dispatchEvent(new Event('input', { bubbles: true })); return 1;");
  const lu = await evaluer("return document.querySelector('#fenetre .lu-r').textContent.replace(/\\s+/g, ' ');");
  verifier('lecture : ✔ R2, ⚠ R9 ignorée', /✔ R2/.test(lu) && /⚠ R9 — aucune remarque R9/.test(lu), lu);
  await clic('#fenetre [data-ajouter]');
  await attendre(`[...(${bulle(2)}?.querySelectorAll('.rep-r.claude') || [])].length === 2`, 15000);
  verifier('réponse collée : « via Dossier pour IA »', /via Dossier pour IA[\s\S]*D'accord, première phrase reprise\./.test(await evaluer(`return [...${bulle(2)}.querySelectorAll('.rep-r.claude')].pop().textContent;`)));

  // 7. Passage supprimé : orpheline ; rattachée à une nouvelle sélection.
  await evaluer(`const m = await import('./js/livres-remarques-outils.js'); const z = document.querySelector('.editeur-chapitre .zone-ed[contenteditable]');
    const p = m.blocsDe(z)[0]; p.textContent = 'Vois le ciel et la terre.'; z.dispatchEvent(new Event('input', { bubbles: true })); return 1;`);
  await attendre(`document.querySelector('.orphelines-r') && ${bulle(2)}?.classList.contains('orpheline')`, 5000);
  verifier('orpheline : passage barré, « Rattacher à la sélection »', await evaluer(`const b = ${bulle(2)}; return !!b.querySelector('.cite-r.barre-r') && b.querySelector('[data-r-action="rattacher"]').disabled;`));
  await selectionner(0, 4);
  await attendre(`!${bulle(2)}.querySelector('[data-r-action="rattacher"]').disabled`, 5000);
  await evaluer(`${bulle(2)}.querySelector('[data-r-action="rattacher"]').click(); return 1;`);
  await attendre(`!document.querySelector('.orphelines-r') && /sur « Vois »/.test(${bulle(2)}?.textContent || '')`, 15000);
  verifier('rattachée : R2 sur « Vois »', true);
  verifier('texte du chapitre toujours sans remarque', !/Commencer plus fort|D'accord|mark/.test(await texteDuChapitre()));
  await clic('[data-chap="enregistrer"]');
  await attendre("/Enregistré/.test(document.querySelector('[data-etat]').textContent)", 15000);

  // 8. Valider avec une remarque ouverte : avertissement, Annuler remet le statut.
  await evaluer("const s = document.querySelector('.editeur-chapitre [name=\"statut\"]'); s.value = 'valide'; s.dispatchEvent(new Event('change', { bubbles: true })); return 1;");
  await attendre("document.querySelector('#fenetre[open] [data-valider]')", 5000);
  verifier('avertissement : 1 remarque encore ouverte', /1 remarque encore ouverte/.test(await evaluer("return document.querySelector('#fenetre').textContent;")));
  await clic('#fenetre [data-fermer]');
  await attendre("document.querySelector('.editeur-chapitre [name=\"statut\"]').value === 'brut'", 5000);
  verifier('Annuler : statut remis', true);

  // 9. Export : version de relecture (commentaires Word, toutes) puis livre propre.
  await evaluer(`window.__exports = []; const orig = URL.createObjectURL; URL.createObjectURL = (b) => { window.__exports.push(b); return orig(b); };
    HTMLAnchorElement.prototype.click = function () { window.__nom = this.download; }; return 1;`);
  const exporter = async (relecture) => {
    await evaluer("window.__nom = null; window.__exports = []; document.querySelector('[data-livre=\"exporter\"]').click(); return 1;");
    await attendre("document.querySelector('#fenetre[open] .form-export')", 8000);
    await evaluer(`const f = document.querySelector('#fenetre .form-export'); ${relecture ? "f.querySelector('[value=\"relecture\"]').checked = true; f.dispatchEvent(new Event('change')); f.ouvertes.checked = false;" : ''} f.requestSubmit(); return 1;`);
    await attendre("window.__nom && window.__exports.some((b) => b.type.includes('wordprocessingml'))", 20000);
    return evaluer(`const b = window.__exports.find((x) => x.type.includes('wordprocessingml'));
      const { lirePaquet, texteXml } = await import('./js/livres-docx.js'); const p = await lirePaquet(b); const t = (k) => p.has(k) ? new TextDecoder().decode(p.get(k)) : '';
      return { nom: window.__nom, debuts: (t('word/document.xml').match(/<w:commentRangeStart/g) || []).length, coms: t('word/comments.xml'), ext: t('word/commentsExtended.xml'), vois: texteXml(t('word/document.xml')).includes('Vois le ciel et la terre.') };`);
  };
  const rel = await exporter(true);
  verifier('relecture : « Livre annoté (relecture).docx »', rel.nom === 'Livre annoté (relecture).docx', rel.nom);
  verifier('relecture : R1 (résolue) et R2 en commentaires Word, avec leurs réponses', rel.debuts === 5 && /R1 — Préciser quel ciel\./.test(rel.coms) && /R2 — Commencer plus fort \?/.test(rel.coms) && /w:author="Claude"/.test(rel.coms) && /w15:done="1"/.test(rel.ext) && rel.vois, JSON.stringify({ debuts: rel.debuts, ext: rel.ext.slice(0, 300) }));
  const propre = await exporter(false);
  verifier('livre propre : aucun commentaire', propre.nom === 'Livre annoté.docx' && propre.debuts === 0 && !/<w:comment\b/.test(propre.coms), JSON.stringify({ nom: propre.nom, debuts: propre.debuts }));

  // 10. Rechargement : remarques gardées ; Mes livres affiche le compteur.
  await evaluer('location.reload(); return 1;');
  await new Promise((r) => setTimeout(r, 1500));
  await attendre(`${bulle(2)}`, 20000);
  verifier('rechargé : R2 et ses 2 réponses de Claude', await evaluer(`return ${bulle(2)}.querySelectorAll('.rep-r.claude').length;`) === 2);

  // 11. iPhone (390 px) : pastille au bout du passage, bulle ouverte sous le passage.
  await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await evaluer("window.dispatchEvent(new Event('resize')); return 1;");
  await attendre("document.querySelector('.calque-remarques .pastille-r')", 5000);
  verifier('iPhone : pastille 💬 R2', await evaluer("return document.querySelector('.calque-remarques .pastille-r').textContent;") === '💬 R2');
  await clic('.calque-remarques .pastille-r');
  await attendre("document.querySelector('.calque-remarques .bulle-mobile .bulle-r')", 5000);
  const posTel = await evaluer(`const m = await import('./js/livres-remarques-outils.js'); const z = document.querySelector('.editeur-chapitre .zone-ed[contenteditable]');
    const r = m.rangeDans(document, m.blocsDe(z)[0], 0, 4).getBoundingClientRect(); const b = document.querySelector('.bulle-mobile').getBoundingClientRect();
    return { sous: b.top >= r.bottom - 1, largeur: Math.round(b.width), ecran: innerWidth };`);
  verifier('iPhone : bulle sous le passage, dans l\'écran', posTel.sous && posTel.largeur <= posTel.ecran, JSON.stringify(posTel));
  await evaluer("document.querySelector('.bulle-mobile').scrollIntoView({ block: 'center' }); return 1;");
  await pause(300);
  await capture('remarques-iphone');
  await clic('.bulle-mobile [data-r-action="fermer-mobile"]');
  await attendre("!document.querySelector('.bulle-mobile')", 5000);
  await cmd('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await evaluer("window.dispatchEvent(new Event('resize')); return 1;");

  // 12. Supprimer R2 : plus de remarque ouverte, compteurs effacés ; Mes livres.
  await attendre(`${bulle(2)}`, 5000);
  await evaluer(`const b = ${bulle(2)}; b.querySelector('.plus-r').open = true; b.querySelector('[data-r-action="supprimer"]').click(); return 1;`);
  await attendre("document.querySelector('#fenetre[open] [data-confirmer]')", 5000);
  await clic('#fenetre [data-confirmer]');
  await attendre(`!(${bulle(2)}) && document.querySelector('.sommaire-livre a.actif .compte-remarques').hidden`, 15000);
  verifier('R2 supprimée : compteurs à zéro', await evaluer("return document.querySelector('.onglets-col .compte-r').hidden;"));
  await aller('#/biblio?type=livre');
  await attendre("document.querySelector('.mes-livres a.livre-ligne')", 15000);
  verifier('Mes livres : aucune remarque ouverte affichée', !await evaluer("return !!document.querySelector('.mes-livres .compte-remarques');"));

  // 12 bis. Remarques créées par Claude (boîte de dépôt, 12 déc. 2026) : bloc « Remarques de Claude » collé, ancré, signé Claude.
  await aller(`#/biblio/livre/${L}/c004`);
  await attendre("document.querySelector('.pan-remarques [data-r-action=\"coller\"]')", 20000);
  verifier('« Coller de Claude » actif sans remarque ouverte', !await evaluer("return document.querySelector('.pan-remarques [data-r-action=\"coller\"]').disabled;"));
  await clic('.pan-remarques [data-r-action="coller"]');
  await attendre("document.querySelector('#fenetre[open] .zone-coller')", 5000);
  await evaluer(`const t = document.querySelector('#fenetre .zone-coller'); t.value = ${JSON.stringify('Chapitre corrigé.\n\nRemarques de Claude :\n[N1] [Changé] « le ciel et la terre » : « Regarde » → « Vois ».\n[N2] « LA TERRE. » : [Question] Faut-il un point ?\n[N3] « absent du texte » : Passage disparu.')}; t.dispatchEvent(new Event('input', { bubbles: true })); return 1;`);
  const luN = await evaluer("return { lu: document.querySelector('#fenetre .lu-r').textContent.replace(/\\s+/g, ' '), bouton: document.querySelector('#fenetre [data-ajouter]').textContent };");
  verifier('aperçu : N1 → R3, N2 → R4 trouvés, N3 orpheline ; « Ajouter 3 remarques »', /✔ N1 → R3 Changé — sur « le ciel et la terre »/.test(luN.lu) && /✔ N2 → R4 Question — sur « la terre\. »/.test(luN.lu) && /⚠ N3 → R5 — passage introuvable/.test(luN.lu) && luN.bouton === 'Ajouter 3 remarques', JSON.stringify(luN));
  await clic('#fenetre [data-ajouter]');
  await attendre(`${bulle(3)} && ${bulle(4)} && ${bulle(5)}?.classList.contains('orpheline')`, 20000);
  const rc = await evaluer(`return [3, 4].map((k) => { const b = [...document.querySelectorAll('.pan-remarques .bulle-r')].find((x) => x.querySelector('.num-r')?.textContent === 'R' + k);
    return [b.querySelector('.qui-r').textContent, b.querySelector('.type-r')?.textContent, b.querySelector('.cite-r').textContent]; });`);
  verifier('R3 et R4 : signées Claude, typées, sur leur passage', JSON.stringify(rc) === JSON.stringify([['Claude', 'Changé', 'sur « le ciel et la terre »'], ['Claude', 'Question', 'sur « la terre. »']]), JSON.stringify(rc));
  verifier('sommaire : 💬 3', await evaluer("return document.querySelector('.sommaire-livre a.actif .compte-remarques').textContent;") === '💬 3');
  await evaluer("const s = document.querySelector('.pan-remarques [data-filtre-type]'); s.value = 'question'; s.dispatchEvent(new Event('change', { bubbles: true })); return 1;");
  await attendre("document.querySelectorAll('.pan-remarques .bulle-r').length === 1", 5000);
  verifier('filtre Type « Question » : R4 seule', await evaluer("return document.querySelector('.pan-remarques .bulle-r .num-r').textContent;") === 'R4');
  verifier('texte du chapitre toujours sans remarque', !/Regarde|Faut-il|disparu|mark/.test(await texteDuChapitre()));
  // Réponse de l'auteur sous une remarque de Claude : elle part dans le Dossier suivant.
  await evaluer(`${bulle(4)}.querySelector('[data-r-action="repondre"]').click(); return 1;`);
  await attendre(`${bulle(4)}?.querySelector('form[data-form="repondre"] textarea')`, 5000);
  await evaluer(`const f = ${bulle(4)}.querySelector('form[data-form="repondre"]'); f.texte.value = 'Oui, garde le point.'; f.requestSubmit(); return 1;`);
  await attendre(`/Oui, garde le point/.test(${bulle(4)}?.textContent || '')`, 15000);
  await clic('[data-chap="dossier"]');
  await attendre("document.querySelector('#fenetre[open] textarea.dossier')?.value.includes('## Demande')", 15000);
  const dos2 = await evaluer("return document.querySelector('#fenetre textarea.dossier').value;");
  verifier('Dossier : R4 de Claude [Question] avec la réponse de l\'auteur ; consigne « Remarques de Claude »', /\[R4\] Passage : « la terre\. »/.test(dos2) && /Claude, [^:]* \[Question\] : Faut-il un point \?/.test(dos2) && /: Oui, garde le point\./.test(dos2) && /bloc « Remarques de Claude : »/.test(dos2), dos2.slice(dos2.indexOf('## Remarques'), dos2.indexOf('## Remarques') + 700));
  await clic('#fenetre [data-fermer]');

  // 13. Nettoyage : livre supprimé (remarques comprises) ; le scénario « livres » reprend la place _1.
  await aller(`#/biblio/livre/${L}`);
  await attendre("document.querySelector('[data-livre=\"supprimer\"]')", 15000);
  await clic('[data-livre="supprimer"]');
  await attendre("document.querySelector('#fenetre[open] [data-confirmer]')", 8000);
  await clic('#fenetre [data-confirmer]');
  await attendre("location.hash === '#/biblio?type=livre' && document.querySelector('[data-livre=\"nouveau\"]')", 20000);
  const reste = await evaluer(`const m = await import('./js/firebase.js'); const { db, F } = await m.firebase();
    return (await F.getDocs(F.collection(db, 'livresTravail/${L}/chapitres/c004/remarques'))).size;`);
  verifier('supprimé : remarques effacées aussi', reste === 0, String(reste));
  await pause(200);
}
