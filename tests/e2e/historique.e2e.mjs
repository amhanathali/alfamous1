// Essai de bout en bout : recherches récentes du champ Lecture, retirées une à une (× et touche Suppr, 6 déc. 2026).
export const titre = 'Historique des recherches : retirer une recherche (×, Suppr), visiteur et membre';

export default async function (n) {
  const { aller, attendre, evaluer, verifier, capture, clic, connecter, pause, cmd } = n;
  const chercher = async (q) => { await evaluer(`location.hash = '#/q/${encodeURIComponent(q)}'; return 1;`); await pause(700); };
  const ouvrir = async () => {
    await evaluer("document.querySelector('#requete').blur(); return 1;");
    await pause(250);
    // Le champ doit contenir du texte (vide, la liste reste fermée) ; sans événement « input », toutes les récentes s'affichent.
    await evaluer("const c = document.querySelector('#requete'); c.value = ' '; c.focus(); return 1;");
    await attendre("!document.querySelector('#historique').hidden", 5000);
  };
  const recentes = () => evaluer("return [...document.querySelectorAll('#historique .historique-ligne a')].map((a) => a.dataset.historique).join(',');");

  // Chrome sans fenêtre : la page n'a pas le focus ; sans cette émulation, le champ ne le prend pas (liste fermée).
  await cmd('Emulation.setFocusEmulationEnabled', { enabled: true });
  // Visiteur : × retire une recherche, les autres restent ; rien ne revient au rechargement
  await aller('#/');
  await attendre("document.querySelector('#requete')", 15000);
  await evaluer("Object.keys(localStorage).filter((k) => k.startsWith('historique')).forEach((k) => localStorage.removeItem(k)); return 1;");
  for (const q of ['sabr', '2:255', 'kitab']) await chercher(q);
  // Champ vide : pas de liste, ni au focus ni au toucher ; elle s'ouvre à la saisie et se referme quand on efface tout.
  await evaluer("const c = document.querySelector('#requete'); c.value = ''; c.blur(); return 1;");
  await pause(250);
  await evaluer("document.querySelector('#requete').focus(); return 1;");
  await pause(500);
  verifier('champ vide : aucune liste de suggestions', await evaluer("return document.querySelector('#historique').hidden;"));
  await cmd('Input.insertText', { text: 's' });
  await attendre("!document.querySelector('#historique').hidden", 5000);
  verifier('une lettre saisie : la liste s\'ouvre', (await recentes()).includes('sabr'), await recentes());
  await cmd('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 });
  await cmd('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 });
  await evaluer("const c = document.querySelector('#requete'); c.value = ''; c.dispatchEvent(new Event('input', { bubbles: true })); return 1;");
  await pause(500);
  verifier('champ effacé : la liste se referme', await evaluer("return document.querySelector('#historique').hidden;"));
  await cmd('Input.insertText', { text: ' ' });
  await attendre("!document.querySelector('#historique').hidden", 5000);
  verifier('une espace saisie : la liste s\'ouvre avec toutes les récentes', (await recentes()).includes('sabr') && (await recentes()).includes('kitab'), await recentes());
  await evaluer("const c = document.querySelector('#requete'); c.value = ''; c.dispatchEvent(new Event('input', { bubbles: true })); return 1;");
  await pause(300);
  await ouvrir();
  verifier('trois recherches récentes, chacune avec ×', (await recentes()) === 'kitab,2:255,sabr'
    && (await evaluer("return document.querySelectorAll('#historique [data-historique-retirer]').length;")) === 3, await recentes());
  await capture('h1-liste');
  await clic('#historique [data-historique-retirer="2:255"]');
  await pause(300);
  verifier('× : « 2:255 » retiré, la liste reste ouverte', (await recentes()) === 'kitab,sabr' && !(await evaluer("return document.querySelector('#historique').hidden;")), await recentes());
  await capture('h2-retiree');
  await aller('#/');
  await attendre("document.querySelector('#requete')", 15000);
  await ouvrir();
  verifier('après rechargement : toujours retirée', (await recentes()) === 'kitab,sabr', await recentes());
  // Touche Suppr sur la recherche surlignée (flèche bas)
  await cmd('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 });
  await cmd('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 });
  await cmd('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Delete', code: 'Delete', windowsVirtualKeyCode: 46 });
  await cmd('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Delete', code: 'Delete', windowsVirtualKeyCode: 46 });
  await pause(400);
  verifier('Suppr : la recherche surlignée est retirée', (await recentes()) === 'sabr', await recentes());
  // Refaite ensuite : elle revient
  await chercher('2:255');
  await ouvrir();
  verifier('recherche refaite : elle revient en tête', (await recentes()).startsWith('2:255'), await recentes());

  // Liste sous le champ (28 déc. 2026) : lexique et racines cherchés n'importe où dans la clé, sur le terme en cours ;
  // toucher une ligne remplit le champ (rien n'est lancé, adresse inchangée, champ actif). Clés d'essai : بشر, أرض, صلاة الجمعة.
  const saisir = async (texte) => {
    await evaluer("const c = document.querySelector('#requete'); c.value = ''; c.focus(); c.dispatchEvent(new Event('input', { bubbles: true })); return 1;");
    await pause(300);
    await cmd('Input.insertText', { text: texte });
    await pause(700);
  };
  const genre = (g) => evaluer(`return [...document.querySelectorAll('#historique a[data-genre="${g}"]')].map((a) => a.dataset.historique).join(',');`);
  const champ = () => evaluer("return document.querySelector('#requete').value;");
  const actif = () => evaluer("return document.activeElement === document.querySelector('#requete');");
  await saisir('شر');
  verifier('saisie au milieu d\'une clé : « شر » propose « بشر » (lexique)', (await genre('lexique')).includes('بشر'), await genre('lexique'));
  await saisir('الجمعة');
  verifier('« الجمعة » propose « صلاة الجمعة »', (await genre('lexique')).includes('صلاة الجمعة'), await genre('lexique'));
  await saisir('اجر');
  verifier('« اجر » propose la racine « أجر » (racine du Coran)', (await genre('racine')).split(',').includes('أجر'), await genre('racine'));
  await saisir('أرض + شر');
  verifier('dernier terme : « أرض + شر » propose « بشر »', (await genre('lexique')).includes('بشر'), await genre('lexique'));
  await capture('h4-dernier-terme');
  const hash = await evaluer('return location.hash;');
  await clic('#historique a[data-genre="lexique"][data-historique="بشر"]');
  await pause(500);
  verifier('toucher une clé : le champ est rempli, premier terme gardé', (await champ()) === 'أرض + بشر', await champ());
  verifier('toucher une clé : adresse inchangée, champ toujours actif, curseur à la fin', (await evaluer('return location.hash;')) === hash && await actif()
    && (await evaluer("const c = document.querySelector('#requete'); return c.selectionStart === c.value.length;")));
  await cmd('Input.insertText', { text: ' ص' });
  await pause(700);
  verifier('« espace + lettre » propose le terme suivant', (await evaluer("return document.querySelectorAll('#historique a[data-genre=\"lexique\"], #historique a[data-genre=\"racine\"]').length;")) > 0
    && (await evaluer("return document.querySelector('#historique a[data-genre=\"racine\"]')?.dataset.debut;")) === String('أرض + بشر '.length));
  await saisir('أرض + ');
  verifier('juste après « + » : ni clé ni racine', (await genre('lexique')) === '' && (await genre('racine')) === '', await genre('lexique'));
  await saisir('2.87 5.46');
  verifier('série de versets : ni clé ni racine', (await genre('lexique')) === '' && (await genre('racine')) === '');
  // Thèmes de la carte (ouverte aux visiteurs) : proposés comme les clés ; un thème choisi remplit le champ, sans ouvrir la carte.
  await saisir('ibrahim');
  await attendre("document.querySelector('#historique a[data-genre=\"theme\"]')", 15000);
  verifier('visiteur : « ibrahim » propose le thème « Ibrāhīm » (carte lue à la première saisie)', (await genre('theme')).includes('Ibrāhīm'), await genre('theme'));
  await clic('#historique a[data-genre="theme"][data-historique="Ibrāhīm"]');
  await pause(400);
  verifier('un thème choisi remplit le champ, adresse inchangée', (await champ()) === 'Ibrāhīm' && (await evaluer('return location.hash;')) === hash, await champ());
  // Après un verset : comme après un mot (lot 2 bis, la recherche croise les termes) : récentes de mots et de références, racines
  await saisir('2.87 ');
  const apresVerset = (await genre('recente')).split(',');
  verifier('après « 2.87 » : « 2:255 » et « sabr » sont proposées (une référence se croise avec un mot)', apresVerset.includes('2:255') && apresVerset.includes('sabr'), apresVerset.join(','));
  await saisir('2.87 سل');
  verifier('après « 2.87 » : les racines sont proposées pendant la frappe', (await genre('racine')) !== '', await genre('racine'));
  // Une récente déjà écrite n'est pas reproposée
  await saisir('sabr ');
  verifier('« sabr » déjà écrit : pas reproposée (« sabr sabr »)', !(await genre('recente')).split(',').includes('sabr'), await genre('recente'));
  // Recherches récentes : à la place d'un terme commencé, ou ajoutées après une espace
  await saisir('a sab');
  verifier('récente filtrée par le terme en cours : « sab » propose « sabr »', (await genre('recente')).includes('sabr'), await genre('recente'));
  await clic('#historique a[data-genre="recente"][data-historique="sabr"]');
  await pause(400);
  verifier('récente à la place du terme commencé : « a sabr », adresse inchangée', (await champ()) === 'a sabr' && (await evaluer('return location.hash;')) === hash && await actif(), await champ());
  await saisir('a ');
  const apresA = (await genre('recente')).split(',');
  verifier('après une espace : les récentes qui se combinent (« sabr » et la référence « 2:255 »)', ['sabr', '2:255'].every((q) => apresA.includes(q)), apresA.join(','));
  await clic('#historique a[data-genre="recente"][data-historique="sabr"]');
  await pause(400);
  verifier('récente ajoutée après l\'espace : « a sabr »', (await champ()) === 'a sabr', await champ());
  await evaluer("const c = document.querySelector('#requete'); c.value = ''; c.dispatchEvent(new Event('input', { bubbles: true })); return 1;");

  // Membre : le retrait est gardé dans historiques/{uid} (retirees) et ne revient pas à la synchronisation
  await connecter('membre@essai.local');
  await pause(1500);
  for (const q of ['tawba', 'r:شكر']) await chercher(q);
  await pause(2500); // envoi programmé (1,5 s)
  await ouvrir();
  await clic('#historique [data-historique-retirer="tawba"]');
  await pause(2000);
  const doc = await evaluer("const m = await import('./js/firebase.js'); const { db, F, auth } = await m.firebase(); const d = (await F.getDoc(F.doc(db, 'historiques/' + auth.currentUser.uid))).data(); return { r: d.recherches.map((x) => x.q), ret: (d.retirees || []).map((x) => x.q) };");
  verifier('membre : retirée de Firestore et notée dans retirees', !doc.r.includes('tawba') && doc.ret.includes('tawba') && doc.r.includes('r:شكر'), JSON.stringify(doc));
  // Une autre machine qui avait encore « tawba » : sa copie locale ne la ramène pas
  await evaluer("const m = await import('./js/firebase.js'); const { auth } = await m.firebase(); const k = 'historique:' + auth.currentUser.uid; const l = JSON.parse(localStorage.getItem(k)); l.push({ q: 'tawba', t: 1 }); localStorage.setItem(k, JSON.stringify(l)); localStorage.removeItem('historique-retirees:' + auth.currentUser.uid); return 1;");
  await aller('#/');
  await attendre("document.querySelector('#requete')", 15000);
  await pause(2500);
  await ouvrir();
  await pause(1500);
  await ouvrir();
  verifier('autre machine : « tawba » ne revient pas', !(await recentes()).split(',').includes('tawba'), await recentes());
  await capture('h3-membre');
}
