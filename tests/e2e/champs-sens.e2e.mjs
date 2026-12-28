// Essai de bout en bout (6 déc. 2026) : sens d'écriture des champs et icônes qui ne cachent pas le texte ; menu des
// termes dans les champs ; ampoule de la recherche ; ampoules des titres de pages ; menu principal en pastilles.
export const titre = 'Champs (sens, icônes), menu des termes dans un champ, ampoules des titres, menu en pastilles';

// Pour chaque champ visible : aucune icône (clavier, ampoule, ×, compteur) dans la zone où s'écrit le texte, et le
// sens d'écriture automatique (dir="auto" ou fixé par la page).
const VERIF = `const ko = [];
  for (const c of document.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]), textarea')) {
    if (!c.getClientRects().length || c.closest('.clavier-ar, .lecteur')) continue;
    const s = getComputedStyle(c), r = c.getBoundingClientRect();
    const droite = r.right - parseFloat(s.borderRightWidth) - parseFloat(s.paddingRight);
    const nom = c.id || c.name || c.className || c.tagName;
    for (const i of c.parentElement.querySelectorAll(':scope > .bouton-clavier, :scope > .bouton-aide, :scope > .compteur-filtre, :scope > .effacer')) {
      const ri = i.getBoundingClientRect();
      if (!ri.width || ri.bottom <= r.top || ri.top >= r.bottom) continue;
      if (ri.left < droite - 1) ko.push(nom + ' : ' + i.className + ' (' + Math.round(droite - ri.left) + ' px)');
    }
    if (c.dataset.clavier && !c.getAttribute('dir')) ko.push(nom + ' : sans dir');
  }
  return JSON.stringify(ko);`;

export default async function (n) {
  const { aller, attendre, evaluer, verifier, capture, clic, pause, cmd, connecter } = n;
  await cmd('Emulation.setFocusEmulationEnabled', { enabled: true });
  const verifierPage = async (hash, attente, nom) => {
    await aller(hash);
    await attendre(attente, 15000);
    await pause(500);
    const ko = JSON.parse(await evaluer(VERIF));
    verifier(`${nom} : icônes hors du texte, sens automatique`, !ko.length, ko.join(' ; '));
  };

  // Recherche principale : ampoule (plus de « ? »), arabe à droite.
  await aller('#/');
  await attendre("document.querySelector('.recherche .bouton-aide')", 15000);
  verifier('recherche : ampoule au lieu de « ? »', await evaluer("return !!document.querySelector('.recherche .bouton-aide.ampoule') && !document.querySelector('.bouton-aide.question');"));
  verifier('recherche : arabe → de droite à gauche, latin → de gauche à droite', await evaluer(`const c = document.querySelector('#requete');
    c.value = 'كتاب'; const ar = c.matches(':dir(rtl)'); c.value = 'kitab'; return ar && c.matches(':dir(ltr)');`));
  // Sens et curseur (iPhone : « 33.2 » paraissait avoir son curseur à droite, mais tout se tapait au début) : le sens est calculé d'après
  // la première lettre, et le curseur est à la fin dès le premier focus d'un champ rempli par la page.
  const sens = (txt) => evaluer(`const c = document.querySelector('#requete'); c.focus(); c.value = ''; c.dispatchEvent(new Event('input', { bubbles: true })); return 1;`).then(() => pause(300)).then(() => evaluer("return document.activeElement === document.querySelector('#requete');")).then(() => cmd('Input.insertText', { text: txt })).then(() => pause(200)).then(() => evaluer("const c = document.querySelector('#requete'); return [c.getAttribute('dir'), c.selectionStart, c.value.length];"));
  for (const [txt, dir] of [['33.2', 'ltr'], ['جرم', 'rtl'], ['r:جرم', 'ltr']]) { const [d, pos, long] = await sens(txt); verifier(`recherche : « ${txt} » tapé → dir=${dir}, curseur à la fin`, d === dir && pos === long && long === txt.length, `dir=${d} curseur=${pos}/${long}`); }
  verifier('recherche : champ vide → ltr', await evaluer("const c = document.querySelector('#requete'); c.value = ''; return c.getAttribute('dir') === 'ltr';"));
  await evaluer("const c = document.querySelector('#requete'); c.blur(); c.value = '33.2'; return 1;"); // rempli par la page, puis touché
  await evaluer("document.querySelector('#requete').focus(); return 1;"); await pause(200);
  await cmd('Input.insertText', { text: '5' });
  verifier('champ rempli par la page : le premier focus place le curseur à la fin (le caractère tapé s\'ajoute à la fin)', (await evaluer("return document.querySelector('#requete').value;")) === '33.25');
  await evaluer("const c = document.querySelector('#requete'); c.setSelectionRange(1, 1); return 1;"); await cmd('Input.insertText', { text: 'x' });
  verifier('ensuite, l\'endroit choisi est respecté', (await evaluer("return document.querySelector('#requete').value;")) === '3x3.25');
  await evaluer("const c = document.querySelector('#requete'); c.value = ''; c.blur(); return 1;");
  let ko = JSON.parse(await evaluer(VERIF));
  verifier('accueil : icônes hors du texte', !ko.length, ko.join(' ; '));

  // Menu des termes dans un champ : sélection → menu sous le champ ; taper → menu caché.
  // Accueil (lot J) : la recherche est au milieu de la page ; on la ramène en haut de l'écran.
  await evaluer("const c = document.querySelector('#requete'); scrollTo({ top: c.getBoundingClientRect().top + scrollY - 120, behavior: 'instant' }); return 1;");
  await pause(700); // le défilement doit être fini : un défilement tardif cache le menu
  await evaluer("const c = document.querySelector('#requete'); c.value = 'le kitab'; c.focus(); c.setSelectionRange(3, 8); c.dispatchEvent(new Event('select', { bubbles: true })); return 1;");
  await attendre("document.querySelector('.menu-terme:not([hidden])')", 5000);
  const menu = await evaluer("return document.querySelector('.menu-terme').textContent;");
  verifier('champ : menu des termes (Copier, recherche du terme, Écouter, En arabe)', /Copier/.test(menu) && /🔍 kitab/.test(menu) && /Écouter/.test(menu) && /arabe/.test(menu), menu);
  verifier('champ : menu au-dessus du champ (ou dessous s\'il n\'y a pas de place), sans le recouvrir', await evaluer("const r = document.querySelector('#requete').getBoundingClientRect(), m = document.querySelector('.menu-terme').getBoundingClientRect(); return m.bottom <= r.top + 1 || m.top >= r.bottom - 1;"));
  await capture('c1-menu-champ');
  await evaluer("const c = document.querySelector('#requete'); c.setRangeText('x', 3, 8, 'end'); c.dispatchEvent(new Event('input', { bubbles: true })); return 1;");
  await pause(400);
  verifier('champ : on tape → menu caché', await evaluer("return document.querySelector('.menu-terme').hidden;"));
  await evaluer("document.querySelector('#requete').value = ''; document.querySelector('#requete').blur(); return 1;");

  // Menu ☰ (lot J, 14 déc. 2026) : chaque entrée a son icône et son nom.
  verifier('menu ☰ : icône et nom à chaque entrée', await evaluer("return [...document.querySelectorAll('#menu a')].every((a) => a.querySelector('.tiroir-ico').textContent.trim() && a.querySelector('.tiroir-txt').textContent.trim());"));

  // Pages avec filtres et ampoules de titre (visiteur).
  await verifierPage('#/sons', "document.querySelector('.son-carte')", 'Sons');
  verifier('Sons : plus de paragraphe d\'introduction', await evaluer("return !document.querySelector('.sons-intro');"));
  await clic('.titre .ampoule-titre');
  await attendre("document.querySelector('.infobulle h4')", 5000);
  verifier('Sons : ampoule du titre → bulle', /syllabe/.test(await evaluer("return document.querySelector('.infobulle').textContent;")));
  await capture('c2-ampoule-sons');
  await evaluer("document.body.click(); return 1;");
  await verifierPage('#/lexique', "document.querySelector('#filtre-lexique')", 'Lexique');
  await verifierPage('#/tafsir/versets', "/Les interprétations/.test(document.querySelector('#contenu h1')?.textContent || '')", 'Versets');
  verifier('Versets : ampoule au titre, plus d\'introduction', await evaluer("return !!document.querySelector('.titre .ampoule-titre') && !document.querySelector('.tafsir-intro');"));
  await verifierPage('#/biblio', "document.querySelector('.filtre-biblio')", 'Biblio');
  await verifierPage('#/temoignages', "document.querySelector('#contenu h1')", 'Témoignages');
  await verifierPage('#/apprendre', "document.querySelector('.app-cartes')", 'iqraʾ');
  verifier('iqraʾ : ampoule au titre, plus de « Quatre étapes » visible', await evaluer("return !!document.querySelector('.titre .ampoule-titre') && !/Quatre étapes/.test(document.querySelector('#contenu').innerText);"));
  await verifierPage('#/clavier', "document.querySelector('#tableau')", 'Clavier parlant');

  // Membre : pages d'écriture.
  await connecter();
  await pause(800);
  await verifierPage('#/contact', "document.querySelector('.filtre-contact')", 'Contact');
  verifier('Contact : plus de « Bienvenue » pliable', await evaluer("return !document.querySelector('details.bienvenue');"));
  await clic('.titre .ampoule-titre');
  await attendre("document.querySelector('.infobulle h4')", 5000);
  verifier('Contact : bulle « Bienvenue dans la messagerie »', /Bienvenue/.test(await evaluer("return document.querySelector('.infobulle h4').textContent;")));
  await capture('c3-ampoule-contact');
  await evaluer("document.body.click(); return 1;");
  await verifierPage('#/contact/nouveau', "document.querySelector('.form-message textarea')", 'Nouveau message');
  await verifierPage('#/note/nouvelle', "document.querySelector('#contenu .zone-note')", 'Nouvelle note');
  await verifierPage('#/temoignages/nouveau', "document.querySelector('#editeur-tem')", 'Témoigner');
  await verifierPage('#/biblio/proposer', "document.querySelector('#editeur-bib')", 'Partager une ressource');

  // Zone de texte : chaque ligne suit son premier caractère (unicode-bidi: plaintext).
  await aller('#/contact/nouveau');
  await attendre("document.querySelector('.form-message textarea')", 15000);
  verifier('zone de texte : sens ligne par ligne (plaintext, start)', await evaluer("const s = getComputedStyle(document.querySelector('.form-message textarea')); return s.unicodeBidi === 'plaintext' && s.textAlign === 'start';"));
  await evaluer("const t = document.querySelector('.form-message textarea'); t.value = 'Bonjour,\\nبسم الله الرحمن الرحيم\\nla suite en français'; t.dispatchEvent(new Event('input', { bubbles: true })); return 1;");
  await capture('c4-lignes');

  // Thème sombre : le 🎓 du titre d'Iqraʾ a son halo.
  await evaluer("document.documentElement.dataset.theme = 'sombre'; return 1;");
  await aller('#/apprendre');
  await attendre("document.querySelector('#contenu .emoji-sombre')", 10000);
  verifier('thème sombre : halo clair sur 🎓', await evaluer("return getComputedStyle(document.querySelector('#contenu .emoji-sombre')).filter.includes('drop-shadow');"));
  await capture('c5-sombre');
}
