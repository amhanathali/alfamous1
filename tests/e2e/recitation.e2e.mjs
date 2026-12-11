// Essai de bout en bout (7 déc. 2026) : récitation — EveryAyah sur permission, « Ma récitation » (maquette
// docs/maquettes/recitation.html). Visiteur et membre sans source : message de l'auteur ; zip de l'appareil (fait ici,
// avec md5) : compté, manquants, lecture depuis l'appareil ; lien personnel gardé dans le compte ; case EveryAyah dans
// Membres (Cloud Function de l'émulateur) et journal.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { crc32 } from 'node:zlib';

export const titre = 'Récitation : visiteur, membre sans source, zip sur l\'appareil, lien, case EveryAyah';

// Son court (WAV 0,4 s, silence) : assez pour que Chrome joue et passe au verset suivant.
function son() {
  const n = 3200;
  const b = Buffer.alloc(44 + n, 128);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVE', 8); b.write('fmt ', 12); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32);
  b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40);
  return b;
}
// Zip « stocké » (comme celui d'EveryAyah) : dossier/SSSVVV.mp3, plus 000_checksum.md5.
function zip(fichiers) {
  const locaux = []; const centraux = []; let pos = 0;
  for (const [nom, d] of fichiers) {
    const n = Buffer.from(nom); const crc = crc32(d);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt32LE(crc, 14);
    h.writeUInt32LE(d.length, 18); h.writeUInt32LE(d.length, 22); h.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt32LE(crc, 16);
    c.writeUInt32LE(d.length, 20); c.writeUInt32LE(d.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(pos, 42);
    locaux.push(h, n, d); centraux.push(c, n); pos += 30 + n.length + d.length;
  }
  const t = Buffer.concat(centraux); const f = Buffer.alloc(22);
  f.writeUInt32LE(0x06054b50, 0); f.writeUInt16LE(fichiers.length, 8); f.writeUInt16LE(fichiers.length, 10); f.writeUInt32LE(t.length, 12); f.writeUInt32LE(pos, 16);
  return Buffer.concat([...locaux, t, f]);
}

export default async function (n) {
  const { cmd, evaluer, attendre, capture, pause, verifier, aller, texte, connecter } = n;
  const bloque = () => evaluer("const l = document.querySelector('#lecteur'); return !!l && !l.hidden && l.classList.contains('bloque') ? l.querySelector('[data-l=\"bloque-texte\"]').textContent : '';");
  const ecouter = (cle) => evaluer(`document.querySelector('#lecteur [data-l="fermer"]')?.click(); document.querySelector('[data-ecouter="${cle}"]').click(); return 1;`);
  // Requêtes vers everyayah.com : comptées (il ne doit y en avoir aucune sans permission).
  await cmd('Network.enable');
  await cmd('Fetch.enable', { patterns: [{ urlPattern: '*everyayah.com*' }] });
  const versEveryayah = async () => evaluer("return performance.getEntriesByType('resource').filter((e) => e.name.includes('everyayah')).length;");

  // 1. Visiteur sur un appareil sans voix arabe : message, Créer un compte / Se connecter.
  await aller('#/q/1');
  await attendre("document.querySelector('[data-ecouter=\"1:1\"]')", 15000);
  await evaluer("window.__sansVoix = [{ lang: 'fr-FR', name: 'x', voiceURI: 'x' }]; Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speaking: false, getVoices: () => window.__sansVoix, speak() {}, cancel() {} } }); return 1;") ;
  await ecouter('1:1');
  const m1 = await bloque();
  verifier('visiteur sans voix arabe : message', /pas de voix arabe/.test(m1) && !/Fahd/.test(m1), m1);
  verifier('visiteur : boutons Créer un compte et Se connecter', await evaluer("return !!document.querySelector('#lecteur [data-compte=\"inscription\"]') && !!document.querySelector('#lecteur [data-compte=\"connexion\"]');"));
  await capture('r1-visiteur');

  // 2. Voix de l'appareil : visiteur, puis membre sans permission ni source.
  // Synthèse vocale simulée : d'abord avec une voix arabe (le même bouton lit), puis sans (message).
  const simulerVoix = () => evaluer(`window.__dits = []; window.__voix = [{ lang: 'ar-SA', name: 'Essai', voiceURI: 'essai' }]; let cours = null;
    window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speaking: false, getVoices: () => window.__voix,
      speak(u) { if (u.text) window.__dits.push(u.text); cours = u; setTimeout(() => { if (cours !== u) return; u.onstart?.(); setTimeout(() => { if (cours === u && u.text) u.onboundary?.({ name: 'word', charIndex: u.text.indexOf(' ') + 1 }); }, 250); setTimeout(() => { if (cours === u) u.onend?.(); }, 700); }, 30); },
      cancel() { const u = cours; cours = null; u?.onerror?.({ error: 'canceled' }); } } }); return 1;`);
  await simulerVoix();
  await ecouter('1:1');
  await attendre("window.__dits.length >= 1 && /Voix de l'appareil/.test(document.querySelector('#lecteur [data-l=\"source\"]').textContent)", 10000);
  verifier('visiteur : voix de l’appareil, « Créer un compte »', await evaluer("return !!document.querySelector('#lecteur [data-l=\"source\"] [data-compte=\"inscription\"]');"));
  const enPause = () => evaluer("return document.querySelector('#lecteur [data-l=\"jouer\"]').title === 'Lecture';");
  // Application quittée : la voix se tait.
  await evaluer("Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; return 1;");
  verifier('application quittée : lecture arrêtée', await enPause());
  // Fenêtre ouverte par-dessus : pause aussi.
  await evaluer("document.querySelector('#lecteur [data-l=\"jouer\"]').click(); return 1;");
  verifier('reprise', !(await enPause()));
  await evaluer("document.querySelector('[data-compte=\"connexion\"]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open]')", 10000);
  verifier('fenêtre ouverte : lecture en pause', await enPause());
  await evaluer("document.querySelector('#fenetre [data-fermer]').click(); return 1;");
  // Clavier à l'écran : la pastille reste devant lui.
  await evaluer("document.querySelector('#requete').parentElement.querySelector('.bouton-clavier').click(); return 1;");
  await pause(400);
  verifier('clavier ouvert : pastille de lecture visible et touchable', await evaluer("const b = document.querySelector('#lecteur [data-l=\"fermer2\"]'); const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));"));
  await capture('r1a-clavier');
  await evaluer("document.querySelector('.clavier-ar [data-action=\"fermer\"]').click(); document.querySelector('#lecteur [data-l=\"fermer\"]').click(); window.__dits.length = 0; return 1;");
  await connecter('membre@essai.local');
  await attendre("document.querySelector('.compte-moi')", 15000);
  await attendre("document.querySelector('[data-ecouter=\"1:1\"]')", 15000);
  await simulerVoix();
  await ecouter('1:1');
  await attendre("window.__dits.length >= 2 && document.querySelector('#lecteur [data-l=\"ref\"]').textContent !== '1:1'", 10000);
  const dits = await evaluer('return window.__dits;');
  verifier('membre sans récitation : voix de l’appareil, verset après verset', /^بسم الله/.test(dits[0].replace(/[\u064b-\u0652]/g, '')) && /^الحمد/.test(dits[1].replace(/[\u064b-\u0652]/g, '')), dits.join(' | '));
  verifier('voix de l’appareil : annoncée, avec « Régler ma récitation »', /Voix de l'appareil/.test(await texte('#lecteur [data-l="source"]')) && await evaluer("return !!document.querySelector('#lecteur [data-l=\"source\"] [data-compte=\"recitation\"]');"));
  await attendre("document.querySelectorAll('#contenu .verset.en-lecture p.ar > .mot')[1]?.classList.contains('mot-dit')", 8000);
  verifier('mot en cours encadré : un seul dans la page, le même dans la fenêtre', await evaluer("return document.querySelectorAll('#contenu .mot-dit').length === 1 && document.querySelector('#lecteur .mot-dit')?.textContent === document.querySelector('#contenu .mot-dit').textContent;"));
  await capture('r1b-voix');
  await evaluer("document.querySelector('#lecteur [data-l=\"jouer\"]').click(); return 1;");
  const nbDits = await evaluer('return window.__dits.length;');
  await pause(1500);
  verifier('pause : la voix se tait', (await evaluer('return window.__dits.length;')) === nbDits && (await evaluer("return document.querySelector('#lecteur [data-l=\"jouer\"]').title;")) === 'Lecture');
  await evaluer("document.querySelector('#lecteur [data-l=\"jouer\"]').click(); return 1;");
  await pause(900);
  verifier('reprise', (await evaluer('return window.__dits.length;')) > nbDits, (await evaluer('return window.__dits;')).join(' | '));
  await evaluer("document.querySelector('#lecteur [data-l=\"fermer\"]').click(); window.__voix = [{ lang: 'fr-FR', name: 'fr', voiceURI: 'fr' }]; return 1;");
  verifier('fermeture : plus de mot encadré', await evaluer("return !document.querySelector('.mot-dit');"));
  await ecouter('1:1');
  const m2 = await bloque();
  verifier('membre sans source : texte de base (Mon compte)', /si vous êtes membre, vous pouvez indiquer votre propre récitation/.test(m2), m2);
  await evaluer("document.querySelector('#lecteur [data-compte=\"recitation\"]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] details[open] [data-rc=\"racine\"] [data-rc-choisir=\"fichiers\"]')", 10000);
  verifier('« Ouvrir Ma récitation » ouvre Mon compte › Ma récitation', true);
  verifier('fenêtre de lecture fermée', await evaluer("return document.querySelector('#lecteur').hidden;"));
  await capture('r2-ma-recitation');
  // Bouton « Choisir des fichiers… » = champ de fichier lui-même (iPhone) : présent (pas display:none) et message dès le toucher.
  await cmd('Page.setInterceptFileChooserDialog', { enabled: true });
  verifier('champ de fichier touchable (pas caché)', await evaluer("const i = document.querySelector('[data-rc=\"input-fichiers\"]'); return getComputedStyle(i).display !== 'none' && i.getBoundingClientRect().width > 20;"));
  await evaluer("document.querySelector('[data-rc-choisir=\"fichiers\"]').click(); return 1;");
  verifier('message dès le choix (téléchargement Google Drive)', /Choisissez le fichier/.test(await texte('[data-rc="msg"]')), await texte('[data-rc="msg"]'));
  await cmd('Page.setInterceptFileChooserDialog', { enabled: false });

  // 3. Zip sur l'appareil : 1:1 à 1:7 (sourate 1 complète), un SSS000 ignoré, md5 dont un faux.
  const s = son();
  const fichiers = [['Ayyoub/001000.mp3', s], ...[1, 2, 3, 4, 5, 6, 7].map((v) => [`Ayyoub/00100${v}.mp3`, s])];
  const somme = createHash('md5').update(s).digest('hex');
  fichiers.push(['Ayyoub/000_checksum.md5', Buffer.from(`${somme}  001001.mp3\n${'0'.repeat(32)}  001002.mp3\n`)]);
  const chemin = join(n.SORTIE, 'recitation.zip');
  writeFileSync(chemin, zip(fichiers));
  await evaluer("document.querySelector('[data-rc=\"md5\"]').checked = true; return 1;");
  const { result: { root } } = await cmd('DOM.getDocument', { depth: 0 });
  const { result: { nodeId } } = await cmd('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-rc="input-fichiers"]' });
  await cmd('DOM.setFileInputFiles', { nodeId, files: [chemin] });
  await attendre("/Récitation prête/.test(document.querySelector('[data-rc=\"msg\"]')?.textContent || '')", 20000);
  const etatApp = await texte('#fenetre .rc-etat');
  verifier('appareil : 7 versets comptés, 6 229 manquants listés', /7 versets sur 6 236/.test(etatApp) && /Manquent 6229 versets : 2:1–2:286/.test(etatApp), etatApp);
  const msg = await texte('[data-rc="msg"]');
  verifier('md5 : un fichier abîmé signalé', /1 fichier\(s\) abîmé\(s\)/.test(msg) && /001002\.mp3/.test(msg), msg);
  await capture('r3-appareil');

  // 4. Lien personnel : refus sans {VVV}, puis enregistré dans le compte (privé) et relu.
  await evaluer("const i = document.querySelector('[data-rc=\"form-lien\"] input'); i.value = 'https://moi.exemple.ca/{SSS}.mp3'; i.closest('form').requestSubmit(); return 1;");
  await pause(300);
  verifier('lien sans verset refusé', /verset/.test(await texte('[data-rc="msg-lien"]')), await texte('[data-rc="msg-lien"]'));
  await evaluer("const i = document.querySelector('[data-rc=\"form-lien\"] input'); i.value = 'https://moi.exemple.ca/coran/{SSS}{VVV}.mp3'; i.closest('form').requestSubmit(); return 1;");
  await attendre("/Lien enregistré/.test(document.querySelector('[data-rc=\"msg-lien\"]').textContent)", 25000);
  const relu = await evaluer("const m = await import('./js/firebase.js'); const { db, F, auth } = await m.firebase(); return (await F.getDocFromServer(F.doc(db, `recitationsPerso/${auth.currentUser.uid}`))).data();");
  verifier('compte : lien et appareil enregistrés (jamais les fichiers)', relu?.lien === 'https://moi.exemple.ca/coran/{SSS}{VVV}.mp3' && Object.values(relu?.appareils || {})[0]?.versets === 7, JSON.stringify(relu));
  await evaluer("document.querySelector('#fenetre [data-fermer]').click(); return 1;");

  // 5. Lecture depuis l'appareil : source affichée, passe seule au verset suivant, aucune requête EveryAyah.
  await ecouter('1:1');
  await attendre("/cet appareil/.test(document.querySelector('#lecteur [data-l=\"source\"]').textContent)", 8000);
  await attendre("['1:2', '1:3', '1:4'].includes(document.querySelector('#lecteur [data-l=\"ref\"]').textContent)", 10000);
  verifier('appareil : lecture qui avance (1:1 → 1:2…), sans échec', !(await evaluer("return document.querySelector('#lecteur [data-l=\"etat\"]').classList.contains('echec');")), await texte('#lecteur [data-l="etat"]'));
  await capture('r4-lecture-appareil');
  // Hors connexion : l'appareil suffit.
  await evaluer("document.querySelector('#lecteur [data-l=\"fermer\"]').click(); Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false }); document.querySelector('[data-ecouter=\"1:5\"]').click(); return 1;");
  await pause(800);
  verifier('hors connexion : lecture depuis l\'appareil', !(await evaluer("return document.querySelector('#lecteur [data-l=\"etat\"]').classList.contains('echec');")) && /cet appareil/.test(await texte('#lecteur [data-l="source"]')), await texte('#lecteur [data-l="etat"]'));
  await evaluer("delete navigator.onLine; document.querySelector('#lecteur [data-l=\"fermer\"]').click(); return 1;");
  // Verset absent de la récitation et pas d'EveryAyah : message clair (le lien d'essai n'existe pas).
  verifier('aucune requête vers everyayah.com sans permission', (await versEveryayah()) === 0);

  // 5 bis. Page 👤 : bouton « Ma récitation » ; Firestore muet (essai de l'auteur sur iPhone) : la fenêtre s'ouvre quand même.
  await aller('#/moi');
  await attendre("document.querySelector('.moi-actions [data-compte=\"recitation\"]')", 15000);
  await cmd('Network.setBlockedURLs', { urls: ['*google.firestore*', '*Firestore*'] });
  const t0 = Date.now();
  await evaluer("document.querySelector('.moi-actions [data-compte=\"recitation\"]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] details[open] [data-rc=\"racine\"]')", 9000);
  verifier('page 👤 › Ma récitation : fenêtre ouverte même si Firestore ne répond pas', true, `${Date.now() - t0} ms`);
  await attendre("document.querySelector('#fenetre [data-rc=\"contenu\"]')?.textContent.trim()", 12000);
  verifier('section remplie (appareil réglé, lue sur cet appareil)', /7 versets sur 6 236/.test(await texte('#fenetre [data-rc="contenu"]')));
  await cmd('Network.setBlockedURLs', { urls: [] });
  await capture('r4b-moi-recitation');
  await evaluer("document.querySelector('#fenetre [data-fermer]').click(); return 1;");

  // 6. Admin : case EveryAyah du membre dans Membres, journal.
  await evaluer("const m = await import('./js/firebase.js'); const { auth, A } = await m.firebase(); await A.signOut(auth); return 1;");
  await connecter('admin@essai.local');
  await aller('#/membres');
  await attendre("document.querySelector('input[data-everyayah]')", 30000);
  const caseMembre = "[...document.querySelectorAll('table.membres tr')].find((tr) => /membre@essai/.test(tr.textContent))?.querySelector('input[data-everyayah]')";
  verifier('membre : case décochée par défaut ; admin : cochée', await evaluer(`return ${caseMembre}.checked === false && [...document.querySelectorAll('table.membres tr')].find((tr) => /admin@essai/.test(tr.textContent)).querySelector('input[data-everyayah]').checked;`));
  await evaluer(`const c = ${caseMembre}; c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); return 1;`);
  await attendre("/EveryAyah autorisé/.test(document.querySelector('.journal-niveaux')?.textContent)", 30000);
  verifier('case cochée enregistrée et inscrite au journal', await evaluer(`return ${caseMembre}.checked;`));
  await capture('r5-membres');
  await cmd('Fetch.disable');
  await pause(200);
}
