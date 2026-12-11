// Listes longues (10 déc. 2026) : hauteur limitée et défilement par CSS (app.css, « Listes longues »). Ici : en revenant
// à une page par ← ou →, la liste reprend la position où on l'avait laissée (la page est redessinée, donc remise en haut).
const LISTES = '.liste-lex, .liste-fils, .grille-sourates, .notif-liste, .tableau-cadre';
const positions = new Map(); // « entrée de l'historique | adresse | n° de la liste » → défilement
let aRemettre = false;

const toutes = () => [...document.querySelectorAll(`#contenu :is(${LISTES})`)];
const cleDe = (i) => `${history.state?.navI ?? ''}|${location.hash}|${i}`;

export function initListes() {
  const contenu = document.querySelector('#contenu');
  document.addEventListener('scroll', (e) => {
    if (aRemettre || !(e.target instanceof Element) || !e.target.matches(LISTES)) return;
    positions.set(cleDe(toutes().indexOf(e.target)), e.target.scrollTop);
  }, { capture: true, passive: true });
  const remettre = () => {
    if (!aRemettre) return;
    toutes().forEach((el, i) => {
      const y = positions.get(cleDe(i));
      if (y && el.scrollTop !== y && el.scrollHeight - el.clientHeight >= y) el.scrollTop = y;
    });
  };
  // Les listes se remplissent après coup (lecture du serveur) : on remet la position tant que rien n'a été touché.
  let fin = 0;
  const arreter = () => { aRemettre = false; clearTimeout(fin); };
  window.addEventListener('hashchange', () => { aRemettre = true; clearTimeout(fin); fin = setTimeout(arreter, 6000); });
  for (const t of ['wheel', 'touchstart', 'pointerdown', 'keydown']) document.addEventListener(t, arreter, { capture: true, passive: true });
  new MutationObserver(remettre).observe(contenu, { childList: true, subtree: true });
}
