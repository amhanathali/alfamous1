// Essai de bout en bout (1er janv. 2027) : archiver une note (liste et éditeur), filtre « Archivées », ligne « N dans les
// archives », annulation ; la date et l'ordre ne changent pas ; une note publiée archivée reste visible.
export const titre = 'Mes notes : archiver, retrouver, désarchiver';

export default async function (n) {
  const { cmd, evaluer, attendre, capture, pause, verifier, aller, connecter } = n;
  const taille = (width) => cmd('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 700 });
  const naviguer = async (hash) => { await evaluer(`location.hash = ${JSON.stringify(hash)}; return 1;`); await pause(600); };
  const titres = () => evaluer(`return [...document.querySelectorAll('.liste-fils .fil-titre')].map((e) => e.textContent).filter((t) => t.startsWith(${JSON.stringify(m)})).join(' | ');`);
  const bouton = (t) => `[...document.querySelectorAll('.note-rang')].find((l) => l.textContent.includes(${JSON.stringify(t)})).querySelector('[data-archiver]')`;
  const filtre = async (k) => { await evaluer(`document.querySelector('[data-filtre-notes="${k}"]').click(); return 1;`); await pause(200); };

  const m = `zarchive ${Date.now() % 100000}`; // propre à ce passage (les émulateurs gardent les notes du 1er essai)
  await taille(390);
  await aller('#/notes');
  await connecter('membre@essai.local');
  for (const nom of [`${m} un`, `${m} deux`]) {
    await naviguer('#/notes');
    await naviguer('#/note/nouvelle');
    await attendre("document.querySelector('#editeur[data-pret] .zone-note')", 15000);
    await evaluer(`const f = document.querySelector('#editeur'); f.titre.value = ${JSON.stringify(nom)}; f.querySelector('.zone-note').innerHTML = '<p>Texte ${nom}</p>'; f.querySelector('[data-note=enregistrer]').click(); return 1;`);
    await attendre("/^#\\/note\\/[A-Za-z0-9]{10,}$/.test(location.hash)", 15000);
  }
  await naviguer('#/notes');
  await attendre("document.querySelectorAll('.note-rang').length >= 2", 15000);
  const avant = await titres();
  const date = await evaluer(`return ${bouton(`${m} un`)}.closest('.note-rang').querySelector('.fil-droite').textContent;`);

  await evaluer(`${bouton(`${m} un`)}.click(); return 1;`);
  await pause(500);
  verifier('archivée : sortie de la liste, sans confirmation', (await titres()) === `${m} deux`, await titres());
  verifier('avis avec « Annuler »', await evaluer("const a = document.querySelector('.avis'); return !!a && !a.hidden && /Note archivée/.test(a.textContent) && /Annuler/.test(a.textContent);"));
  await evaluer("document.querySelector('.avis-action button').click(); return 1;");
  await pause(500);
  verifier('annuler : revient à la même place', (await titres()) === avant, `${await titres()} / ${avant}`);

  await evaluer(`${bouton(`${m} un`)}.click(); return 1;`);
  await pause(800);
  await evaluer(`const i = document.querySelector('.filtre-notes'); i.value = ${JSON.stringify(m)}; i.dispatchEvent(new Event('input', { bubbles: true })); return 1;`);
  await pause(300);
  verifier('filtre texte : « 1 dans les archives »', await evaluer("return document.querySelector('.note-dans-archives')?.textContent === '1 dans les archives';"));
  await capture('a1-liste-390');
  await evaluer("document.querySelector('.note-dans-archives').click(); return 1;");
  await pause(300);
  verifier('la ligne ouvre « Archivées »', (await titres()) === `${m} un` && await evaluer("return document.querySelector('[data-filtre-notes=archivees]').classList.contains('actif');"), await titres());
  verifier('date de modification inchangée', (await evaluer(`return ${bouton(`${m} un`)}.closest('.note-rang').querySelector('.fil-droite').textContent;`)) === date, date);
  await evaluer("const i = document.querySelector('.filtre-notes'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); return 1;");
  await filtre('privees');
  verifier('« Privées » la cache', !(await titres()).includes(`${m} un`), await titres());

  // Depuis la note : la saisie en cours reste.
  await filtre('archivees');
  await evaluer(`[...document.querySelectorAll('.note-rang a')].find((a) => a.textContent.includes(${JSON.stringify(`${m} un`)})).click(); return 1;`);
  await attendre("document.querySelector('#editeur[data-pret]')", 15000);
  verifier('éditeur : marquée « archivée », bouton « Désarchiver »', await evaluer("return document.querySelector('[data-archivee]').textContent === 'archivée' && document.querySelector('[data-note=archiver]').textContent === 'Désarchiver';"));
  await evaluer(`const f = document.querySelector('#editeur'); f.titre.value = ${JSON.stringify(`${m} un retouché`)}; f.querySelector('[data-note=archiver]').click(); return 1;`);
  await pause(500);
  verifier('désarchiver dans la note : le titre non enregistré reste', await evaluer(`return document.querySelector('#editeur').titre.value === ${JSON.stringify(`${m} un retouché`)} && document.querySelector('[data-note=archiver]').textContent === 'Archiver';`));

  // Note publiée : archivée chez soi, visible des autres.
  await evaluer("document.querySelector('[data-note=publier]').click(); return 1;");
  await pause(500);
  await evaluer("document.querySelector('[data-publier-ok]')?.click(); return 1;");
  await attendre("/^#\\/discussion\\//.test(location.hash)", 20000);
  const id = (await evaluer('return location.hash;')).split('/')[2];
  await naviguer(`#/note/${id}`);
  await attendre("document.querySelector('#editeur[data-pret]')", 15000);
  await evaluer("document.querySelector('[data-note=archiver]').click(); return 1;");
  await pause(800);
  verifier('publiée : « visible des autres » écrit sur la note', await evaluer("return /visible des autres/.test(document.querySelector('[data-archivee]').textContent);"));
  await capture('a2-editeur-publiee-390');
  await naviguer('#/discussions');
  await attendre("document.querySelector('.liste-fils .fil-ligne')", 15000);
  verifier('Discussions : le fil archivé reste listé', await evaluer(`return document.querySelector('.liste-fils').textContent.includes(${JSON.stringify(`${m} un retouché`)});`));

  for (const w of [320, 1440]) {
    await taille(w);
    await naviguer('#/accueil');
    await naviguer('#/notes');
    await attendre("document.querySelector('.note-rang [data-archiver]')", 15000);
    verifier(`${w} px : rien ne déborde, bouton de 44 px`, await evaluer("return document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('[data-archiver]')].every((b) => b.getBoundingClientRect().height >= 43.5);"));
    await capture(`a3-liste-${w}`);
  }
}
