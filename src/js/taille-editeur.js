// Hauteur des champs de rédaction (10 déc. 2026, demande de l'auteur : la même partout ; réduite le 20 déc. 2026, ses mots :
// « réduire la hauteur des champs, avec un scroll »). Le champ suit son texte entre deux bornes, calculées d'après sa police et
// l'écran (téléphone ou grand écran) :
//   - champs courts (commentaire, interprétation, réponse, présentation…) : de 4 à 8 lignes, jamais plus de 35 % de l'écran ;
//   - éditeurs longs (Notes, Articles, témoignage, message) : de 6 lignes à 45 % de l'écran.
// Au-delà, le texte défile dans le champ (le bouton Publier reste à l'écran avec le clavier ouvert). Les petits champs
// (motif, une phrase) ne sont pas concernés.
// Calcul pur : tailleEditeur (tests/taille-editeur.test.mjs) ; style : .ed-taille (app.css).
const LONGS = '.zone-ed, .zone-note, .editeur textarea[name="texte"]';
const COURTS = 'textarea[name="texte"], textarea[name="resume"]';
const TOUS = `${LONGS}, ${COURTS}`;

// hauteur d'une ligne, marges (haut + bas), hauteur de l'écran, en pixels.
export function tailleEditeur({ ligne, marge = 0, ecran, long = false }) {
  const lignes = (n) => Math.round(n * ligne + marge);
  const min = Math.round(Math.min(lignes(long ? 6 : 4), ecran * 0.3));
  const max = Math.round(long ? ecran * 0.45 : Math.min(lignes(8), ecran * 0.35));
  return { min, max: Math.max(min, max) };
}

function ajuster(el) {
  if (!(el instanceof HTMLTextAreaElement) || !el.clientWidth) return;
  // Page et fenêtre gardent leur défilement pendant la mesure.
  const cadres = [document.scrollingElement, el.closest('dialog'), el.closest('.com-liste')].filter(Boolean).map((c) => [c, c.scrollTop]);
  const dedans = el.scrollTop;
  el.style.height = '0px';
  el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
  el.scrollTop = dedans;
  for (const [c, y] of cadres) if (c.scrollTop !== y) c.scrollTop = y;
}

const largeurs = new WeakMap();
function mesurer(el) {
  const largeurBoite = el.clientWidth;
  if (!largeurBoite) return; // caché : mesuré quand il s'affiche
  if (largeurs.get(el) === largeurBoite) return;
  largeurs.set(el, largeurBoite);
  const s = getComputedStyle(el);
  const px = (v) => parseFloat(v) || 0;
  const t = tailleEditeur({
    ligne: px(s.lineHeight) || px(s.fontSize) * 1.5,
    marge: px(s.paddingTop) + px(s.paddingBottom) + px(s.borderTopWidth) + px(s.borderBottomWidth),
    ecran: document.documentElement.clientHeight,
    long: el.matches(LONGS),
  });
  el.style.setProperty('--ed-min', `${t.min}px`);
  el.style.setProperty('--ed-max', `${t.max}px`);
  ajuster(el);
}

export function initTailleEditeurs() {
  const suivi = new ResizeObserver((l) => requestAnimationFrame(() => l.forEach((x) => mesurer(x.target))));
  const equiper = (racine) => {
    if (!(racine instanceof Element)) return;
    for (const el of [...(racine.matches(TOUS) ? [racine] : []), ...racine.querySelectorAll(TOUS)]) {
      if (el.classList.contains('ed-taille')) continue;
      el.classList.add('ed-taille');
      mesurer(el);
      suivi.observe(el);
    }
  };
  equiper(document.body);
  new MutationObserver((m) => m.forEach((x) => x.addedNodes.forEach(equiper))).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('input', (e) => { if (e.target.classList?.contains('ed-taille')) ajuster(e.target); });
  document.addEventListener('reset', (e) => setTimeout(() => e.target.querySelectorAll('.ed-taille').forEach(ajuster)));
}
