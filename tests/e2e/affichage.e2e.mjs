// Essai de bout en bout (10 déc. 2026) : listes longues à hauteur limitée, champs de rédaction à hauteur standard
// (src/js/listes.js, src/js/taille-editeur.js), téléphone puis grand écran.
export const titre = 'Affichage : listes longues qui défilent, champs de rédaction de même hauteur';

export default async function (n) {
  const { evaluer, attendre, capture, pause, verifier, aller, clic, connecter, cmd } = n;
  const debord = () => evaluer('return document.documentElement.scrollWidth <= document.documentElement.clientWidth;');

  // Listes.
  await aller('#/sourates');
  await attendre("document.querySelectorAll('.grille-sourates a').length === 114", 15000);
  verifier('accueil : sourates dans une fenêtre qui défile', await evaluer("const g = document.querySelector('.grille-sourates'); return g.clientHeight <= 601 && g.scrollHeight > g.clientHeight + 500;"));
  await capture('aff1-sourates');
  await evaluer("const g = document.querySelector('.grille-sourates'); g.dispatchEvent(new Event('wheel', { bubbles: true })); g.scrollTop = 900; return 1;");
  await pause(400);
  await clic('.grille-sourates a[data-n="60"]');
  await attendre("document.querySelector('.verset')", 15000);
  verifier('lecture d\'une sourate : pas de fenêtre (le texte se lit en pleine page)', await evaluer("return getComputedStyle(document.querySelector('#contenu .liste')).maxHeight === 'none';"));
  await evaluer('history.back(); return 1;');
  await attendre("Math.abs(document.querySelector('.grille-sourates')?.scrollTop - 900) < 60", 8000).then(() => verifier('← : la liste reprend sa position', true), async () => verifier('← : la liste reprend sa position', false, JSON.stringify(await evaluer("return { h: location.hash, st: history.state, y: document.querySelector('.grille-sourates')?.scrollTop, vis: document.visibilityState };"))));
  for (const [hash, sel] of [['#/articles', '.liste-fils'], ['#/lexique', '.liste-lex'], ['#/discussions', '.liste-fils'], ['#/tafsir/versets', '.liste-lex']]) {
    await aller(hash);
    await attendre(`document.querySelector('#contenu ${sel} > *')`, 15000);
    verifier(`${hash} : liste limitée, sans débordement`, (await evaluer(`const c = getComputedStyle(document.querySelector('#contenu ${sel}')); return c.overflowY === 'auto' && parseFloat(c.maxHeight) <= 600;`)) && await debord());
  }

  // Champs de rédaction.
  await connecter('modo@essai.local');
  const champ = 'form[data-int-form] textarea';
  await aller('#/q/112%3A4');
  await attendre("document.querySelector('.verset[data-cle=\"112:4\"] .bouton-int')", 15000);
  await clic('.verset[data-cle="112:4"] .bouton-int');
  await attendre(`document.querySelector('${champ}.ed-taille')`, 15000);
  await pause(500);
  const etat = () => evaluer(`const t = document.querySelector('${champ}'); return { h: t.offsetHeight, contenu: t.scrollHeight, vu: t.clientHeight, min: parseFloat(getComputedStyle(t).minHeight), max: parseFloat(getComputedStyle(t).maxHeight) };`);
  const ecrire = (nb) => evaluer(`const t = document.querySelector('${champ}'); t.value = 'mot en plus '.repeat(200).slice(0, ${nb}); t.dispatchEvent(new Event('input', { bubbles: true })); return 1;`);
  const vide = await etat();
  await capture('aff2-champ-vide');
  await ecrire(500);
  const c500 = await etat();
  verifier('téléphone : champ vide de 4 lignes au moins, jamais plus de 35 % de l\'écran', vide.h >= 80 && c500.h <= Math.ceil(c500.max) && c500.max <= 0.36 * 844, JSON.stringify({ vide: vide.h, c500 }));
  await ecrire(2000);
  const c2000 = await etat();
  verifier('2 000 caractères : le champ s\'arrête au maximum et défile', c2000.h <= Math.ceil(c2000.max) && c2000.contenu > c2000.vu && c2000.h >= c500.h, JSON.stringify(c2000));
  await ecrire(0);
  verifier('vidé : il revient au minimum', (await etat()).h === vide.h);
  verifier('téléphone : pas de débordement', await debord());

  await aller('#/note/nouvelle');
  await attendre("document.querySelector('.zone-note.ed-taille')", 15000);
  await pause(400);
  const note = await evaluer("const z = document.querySelector('.zone-note'); return { h: z.offsetHeight, ecran: innerHeight };");
  verifier('note : hauteur entre 15 % et 45 % de l\'écran (défile au-delà)', note.h >= note.ecran * 0.15 && note.h <= note.ecran * 0.45 + 2, JSON.stringify(note));
  await capture('aff3-note');

  // Grand écran.
  await cmd('Emulation.setDeviceMetricsOverride', { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
  await aller('#/q/112%3A4');
  await attendre("document.querySelector('.verset[data-cle=\"112:4\"] .bouton-int')", 15000);
  await clic('.verset[data-cle="112:4"] .bouton-int');
  await attendre(`document.querySelector('${champ}.ed-taille')`, 15000);
  await pause(500);
  await ecrire(500);
  const g = await etat();
  verifier('grand écran, 500 caractères : tout se voit, sous le maximum de 8 lignes', g.contenu <= g.vu + 1 && g.h <= Math.ceil(g.max) + 1, JSON.stringify(g));
  await capture('aff4-grand-ecran');
}
