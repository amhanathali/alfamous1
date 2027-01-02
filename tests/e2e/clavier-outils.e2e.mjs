// Essai de bout en bout (9 déc. 2026) : champs de saisie bien visibles (contraste du bord, clair et sombre) ; clavier à
// l'écran : annuler, rétablir, effacer dans la barre du haut, « : » et « @ » partout ; chiffres arabes convertis.
export const titre = 'Champs contrastés ; clavier : annuler, rétablir, effacer, « : », « @ », chiffres';
export const options = { largeur: 390, hauteur: 844 };

export default async function (n) {
  const { aller, attendre, evaluer, verifier, capture, connecter, pause, cmd, clic, val } = n;
  const action = (a) => clic(`.clavier-ar [data-action="${a}"]`);
  const touche = (c) => clic(`.clavier-ar .clavier-bas [data-touche="${c}"]`);
  // Rapport de contraste (WCAG) entre le bord du champ et la couleur de fond derrière lui.
  const contraste = (sel) => evaluer(`const e = document.querySelector(${JSON.stringify(sel)});
    const rvb = (c) => (c.match(/[\\d.]+/g) || []).map(Number);
    const lum = (c) => { const [r, v, b] = rvb(c).map((x) => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * v + .0722 * b; };
    let p = e.parentElement; while (p && /rgba\\(.*, 0\\)|transparent/.test(getComputedStyle(p).backgroundColor)) p = p.parentElement;
    const s = getComputedStyle(e); const a = lum(s.borderTopColor), b = lum(getComputedStyle(p || document.body).backgroundColor);
    return s.borderTopWidth === '2px' ? (Math.max(a, b) + .05) / (Math.min(a, b) + .05) : 0;`);

  await aller('#/sourates');
  await connecter('membre@essai.local');
  await attendre("document.querySelector('.filtre-sourates')", 15000);
  // Le champ de recherche de l'accueil n'est plus testé ici : depuis le 15 déc. 2026 il n'a plus de bord propre (c'est la pastille
  // vitrée « .recherche .champ », au bord clair de 1 px voulu par l'auteur) ; à revoir avec lui si le contraste doit être mesuré.
  for (const theme of ['clair', 'sombre']) {
    for (const [hash, sels, nom] of [['#/sourates', ['.filtre-sourates'], 'sourates'], ['#/articles', ['.art-recherche'], 'articles'],
      ['#/lexique/' + encodeURIComponent('أرض'), ['#lex-cle', 'form[data-com-form] textarea'], 'lexique'], ['#/note/nouvelle', ['input[name=titre]', '.zone-note'], 'note'],
      ['#/contact/nouveau', ['textarea[name=texte]'], 'contact']]) {
      await evaluer(`document.documentElement.dataset.theme = '${theme}'; document.activeElement?.blur(); location.hash = ${JSON.stringify(hash)}; return 1;`);
      await pause(400);
      for (const s of sels) {
        await attendre(`document.querySelector(${JSON.stringify(s)})`, 15000);
        await pause(250);
        await evaluer('document.activeElement?.blur(); return 1;');
        const c = await contraste(s);
        verifier(`${theme}, ${nom} : bord de ${s} visible (3:1 au moins)`, c >= 3, c.toFixed(2));
      }
      await pause(300);
      await capture(`champs-${theme}-${nom}`);
      verifier(`${theme}, ${nom} : pas de défilement horizontal`, await evaluer('return document.documentElement.scrollWidth <= innerWidth;'));
    }
  }
  await evaluer("document.documentElement.dataset.theme = 'clair'; return 1;");

  // Filtre des articles : redessiné à chaque frappe.
  await evaluer("location.hash = '#/articles'; return 1;");
  await attendre("document.querySelector('.art-recherche')", 15000);
  await pause(500);
  await clic('.avec-clavier:has(.art-recherche) .bouton-clavier');
  await pause(400);
  for (const p of ['arabe', 'latin', 'symboles']) {
    if (p === 'latin') {
      await action('alphabet');
      const lettre = (c) => clic(`.clavier-ar [data-page="latin"] [data-touche="${c}"]`);
      const ecrit = async (voulu, quoi) => { await pause(150); const v = await val('.art-recherche'); verifier(quoi, v === voulu, v); };
      await action('maj'); await lettre('a'); await pause(150); await lettre('b');
      await ecrit('Ab', '⇧ : une majuscule, puis minuscules');
      await pause(500); await action('maj'); await action('maj'); await lettre('c'); await pause(150); await lettre('d');
      await ecrit('AbCD', '⇧⇧ : majuscules verrouillées');
      await capture('clavier-majuscules');
      await action('maj'); await lettre('e'); await ecrit('AbCDe', '⇧ : déverrouillées');
      await action('vider'); await pause(150);
    }
    if (p === 'symboles') await clic(`.clavier-ar [data-vers="${p}"]`);
    await pause(150);
    verifier(`clavier, page ${p} : « : » et « @ » visibles, touches de 24 px au moins`, await evaluer(`return !document.querySelector('.clavier-ar [data-page="${p}"]').hidden && [':', '@'].every((c) => { const r = document.querySelector('.clavier-ar .clavier-bas [data-touche="' + c + '"]').getBoundingClientRect(); return r.width >= 24 && r.right <= innerWidth; });`));
    await capture(`clavier-${p}`);
  }
  verifier('plus de chiffres arabes sur le clavier', await evaluer("return !/[٠-٩]/.test(document.querySelector('.clavier-ar').textContent);"));
  verifier('barre du haut : tout tient dans le clavier', await evaluer("const k = document.querySelector('.clavier-ar').getBoundingClientRect(); return [...document.querySelectorAll('.clavier-titre button')].every((b) => { const r = b.getBoundingClientRect(); return r.width >= 30 && r.left >= k.left && r.right <= k.right; });"));
  // Appui long (2 janv. 2027) : au doigt et à la souris, à 375 px.
  await action('vider'); await pause(150);
  await clic('.clavier-ar [data-vers="symboles"]'); await action('alphabet'); await pause(200);
  if (await evaluer("return document.querySelector('.clavier-ar [data-page=\"arabe\"]').hidden;")) await action('alphabet');
  await cmd('Emulation.setDeviceMetricsOverride', { width: 375, height: 700, deviceScaleFactor: 1, mobile: false });
  await cmd('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await pause(300);
  const centre = (sel) => evaluer(`const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 };`);
  const doigt = (type, p) => cmd('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [] });
  const alif = '.clavier-ar [data-page="arabe"] [data-touche="ا"]';
  const dansEcran = () => evaluer("const f = document.querySelector('.clavier-variantes'); if (!f) return false; const r = f.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0;");
  await doigt('touchStart', await centre(alif)); await pause(600);
  verifier('appui long : la fenêtre des variantes s’ouvre, dans l’écran', await dansEcran());
  verifier('les sept variantes de l’alif tiennent sur une ligne à 375 px', await evaluer("return new Set([...document.querySelectorAll('.clavier-variantes button')].map((b) => Math.round(b.getBoundingClientRect().top))).size === 1;"));
  await capture('clavier-variantes-alif');
  await doigt('touchEnd'); await pause(300);
  verifier('relâché sur la touche : rien d’écrit, la fenêtre reste', (await val('.art-recherche')) === '' && await evaluer("return !!document.querySelector('.clavier-variantes') && String(getSelection()) === '';"), await val('.art-recherche'));
  const hamza = await centre('.clavier-variantes [data-touche="أ"]');
  await doigt('touchStart', hamza); await doigt('touchEnd'); await pause(300);
  verifier('toucher une variante : écrite, fenêtre fermée', (await val('.art-recherche')) === 'أ' && await evaluer("return !document.querySelector('.clavier-variantes');"), await val('.art-recherche'));
  const lam = await centre('.clavier-ar [data-page="arabe"] [data-touche="ل"]');
  await doigt('touchStart', lam); await pause(600);
  const lamAlif = await centre('.clavier-variantes [data-touche="لا"]');
  await doigt('touchMove', lamAlif); await pause(100); await doigt('touchEnd'); await pause(300);
  verifier('glisser puis relâcher : « لا » écrit', (await val('.art-recherche')) === 'ألا', await val('.art-recherche'));
  await doigt('touchStart', await centre(alif)); await doigt('touchEnd'); await pause(300);
  verifier('toucher bref : la lettre, sans fenêtre', (await val('.art-recherche')) === 'ألاا' && await evaluer("return !document.querySelector('.clavier-variantes');"), await val('.art-recherche'));
  await capture('clavier-arabe-375');
  await cmd('Emulation.setTouchEmulationEnabled', { enabled: false });
  const souris = (type, p, b) => cmd('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', buttons: b, clickCount: 1 });
  const ya = await centre('.clavier-ar [data-page="arabe"] [data-touche="ي"]');
  await souris('mousePressed', ya, 1); await pause(600);
  const alifMaqsura = await centre('.clavier-variantes [data-touche="ى"]');
  await souris('mouseMoved', alifMaqsura, 1); await souris('mouseReleased', alifMaqsura, 0); await pause(300);
  verifier('à la souris, glisser puis relâcher : « ى »', (await val('.art-recherche')) === 'ألااى', await val('.art-recherche'));
  await action('alphabet'); await pause(200);
  const dd = await centre('.clavier-ar [data-page="latin"] [data-touche="d"]');
  await souris('mousePressed', dd, 1); await pause(600); await souris('mouseReleased', dd, 0); await pause(200);
  await capture('clavier-variantes-latin');
  verifier('latin : variantes de d dans l’écran', await dansEcran());
  await action('alphabet'); await clic('.clavier-ar [data-vers="symboles"]'); await pause(200);
  await capture('clavier-symboles-375');
  verifier('page 123 : cinq rangées, rien ne dépasse', await evaluer("const r = [...document.querySelectorAll('.clavier-ar [data-page=\"symboles\"] button')]; return r.length === 60 && r.every((b) => b.getBoundingClientRect().right <= innerWidth);"));
  await clic('.clavier-ar [data-vers="symboles"]');
  await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false });
  await action('vider'); await pause(150);
  await touche('@'); await pause(150); await touche(':'); await pause(150);
  verifier('« @ » puis « : » écrits', (await val('.art-recherche')) === '@:', await val('.art-recherche'));
  await action('annuler'); await pause(150);
  verifier('↶ dans un filtre', (await val('.art-recherche')) === '@', await val('.art-recherche'));
  await action('retablir'); await pause(150);
  verifier('↷ dans un filtre', (await val('.art-recherche')) === '@:', await val('.art-recherche'));
  await action('vider'); await pause(150);
  verifier('🗑 dans un filtre', (await val('.art-recherche')) === '');
  await cmd('Input.insertText', { text: '٣:١٤' }); await pause(200);
  verifier('٣:١٤ devient 3:14', (await val('.art-recherche')) === '3:14', await val('.art-recherche'));
  await action('vider'); await pause(150);
  await action('fermer');

  // Interprétation : même historique que la barre de l'éditeur commun.
  const champ = 'form[data-com-form] textarea';
  await evaluer(`location.hash = '#/lexique/' + encodeURIComponent('أرض'); return 1;`);
  await attendre(`document.querySelector('${champ}')`, 15000);
  await pause(500);
  await clic(`.avec-clavier:has(> textarea[name=texte]) .bouton-clavier`);
  await pause(300);
  await touche('@'); await pause(200);
  await action('vider');
  verifier('🗑 dans une interprétation', (await val(champ)) === '');
  await clic('form[data-com-form] [data-ed="annuler"]');
  verifier('↶ de la barre du texte remet ce que le clavier a effacé', (await val(champ)) === '@');
  await action('annuler');
  verifier('↶ du clavier', (await val(champ)) === '');
  await action('fermer');

  // Curseur : flèches et barre d'espace (glisser), texte latin puis arabe ; un simple appui écrit une espace.
  await evaluer(`const c = document.querySelector('${champ}'); c.value = 'abcdefghij'; c.dispatchEvent(new Event('input', { bubbles: true })); return 1;`);
  await clic(`.avec-clavier:has(> textarea[name=texte]) .bouton-clavier`);
  await pause(300);
  const fleche = (f) => clic(`.clavier-ar [data-fleche="${f}"]`);
  const curseur = (p) => evaluer(`const c = document.querySelector('${champ}'); c.focus(); ${p == null ? '' : `c.setSelectionRange(${p}, ${p});`} return c.selectionStart;`);
  const ecrire = async (t) => { await evaluer(`const c = document.querySelector('${champ}'); c.value = ${JSON.stringify(t)}; c.dispatchEvent(new Event('input', { bubbles: true })); return 1;`); };
  const glisser = async (dx, dy) => {
    const r = JSON.parse(await evaluer("const r = document.querySelector('.clavier-ar [data-touche=\" \"]').getBoundingClientRect(); return JSON.stringify({ x: r.left + r.width / 2, y: r.top + r.height / 2 });"));
    const ev = (type, x, y, b) => cmd('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: b, clickCount: 1 });
    await ev('mousePressed', r.x, r.y, 1);
    for (let i = 1; i <= 6; i++) await ev('mouseMoved', r.x + (dx * i) / 6, r.y + (dy * i) / 6, 1);
    await ev('mouseReleased', r.x + dx, r.y + dy, 0);
    await pause(400);
  };
  await curseur(5);
  await fleche('gauche'); await fleche('gauche');
  verifier('← ← : deux caractères en arrière', (await curseur()) === 3, await curseur());
  await fleche('droite');
  verifier('→ : un caractère en avant', (await curseur()) === 4, await curseur());
  await glisser(60, 0);
  const apresG = await curseur();
  verifier('glisser sur la barre d’espace vers la droite : le curseur avance, aucune espace écrite', apresG > 5 && (await val(champ)) === 'abcdefghij', `${apresG} ${await val(champ)}`);
  await glisser(-80, 0);
  verifier('glisser vers la gauche : il recule', (await curseur()) < apresG, await curseur());
  await curseur(5);
  await touche(' ');
  verifier('simple appui : une espace', (await val(champ)) === 'abcde fghij', await val(champ));
  await ecrire('رحمن رحيم'); await curseur(2);
  await fleche('gauche');
  verifier('arabe : ← va vers la gauche (plus loin dans le mot)', (await curseur()) === 3, await curseur());
  await ecrire('un\ndeux\ntrois'); await curseur(1);
  await fleche('bas');
  verifier('↓ : ligne suivante', (await curseur()) === 4, await curseur());
  await fleche('haut');
  verifier('↑ : ligne précédente', (await curseur()) === 1, await curseur());
  await capture('clavier-curseur');
  await ecrire('');
  await action('fermer');

  // Note (éditeur mis en forme).
  const zone = () => evaluer("return document.querySelector('.zone-note').innerText.trim();");
  await evaluer("location.hash = '#/note/nouvelle'; return 1;");
  await attendre("document.querySelector('.zone-note')", 15000);
  await pause(500);
  await evaluer("document.querySelector('.zone-note').focus(); return 1;");
  await cmd('Input.insertText', { text: 'abc' });
  await clic('.avec-clavier:has(> .zone-note) .bouton-clavier');
  await pause(400);
  await action('vider');
  verifier('🗑 dans une note', (await zone()) === '', await zone());
  await action('annuler');
  verifier('↶ dans une note', (await zone()) === 'abc', await zone());
  await evaluer("const d = new DataTransfer(); d.setData('text/plain', '٢:٢٥٥'); document.querySelector('.zone-note').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); return 1;");
  await pause(200);
  verifier('note : chiffres arabes collés convertis', /2:255/.test(await zone()), await zone());
  await capture('clavier-note');
}
