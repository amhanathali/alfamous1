// Hauteur des champs de rédaction (10 déc. 2026, demande de l'auteur) : la même partout. Le champ suit son texte entre
// deux bornes, calculées d'après sa largeur et sa police (téléphone ou grand écran) :
//   - champs courts (commentaire, interprétation, réponse, présentation…) : de 500 à 1 000 caractères visibles ;
//   - éditeurs longs (Notes, Articles, témoignage, message) : de 1 000 caractères à 70 % de l'écran.
// Au-delà, le texte défile dans le champ. Les petits champs (motif, une phrase) ne sont pas concernés.
// Calcul pur : tailleEditeur (tests/taille-editeur.test.mjs) ; style : .ed-taille (app.css).
const LONGS = '.zone-ed, .zone-note, .editeur textarea[name="texte"]';
const COURTS = 'textarea[name="texte"], textarea[name="resume"]';
const TOUS = `${LONGS}, ${COURTS}`;

// largeur utile, hauteur d'une ligne, largeur moyenne d'un caractère, marges (haut + bas), hauteur de l'écran, en pixels.
export function tailleEditeur({ largeur, ligne, car, marge = 0, ecran, long = false }) {
  // 8 % de perte : les mots ne sont pas coupés en fin de ligne.
  const parLigne = Math.max(8, Math.floor((largeur / car) * 0.92));
  const hauteur = (n) => Math.ceil(n / parLigne) * ligne + marge;
  const min = Math.round(Math.min(hauteur(long ? 1000 : 500), ecran * 0.5));
  const max = Math.round(long ? ecran * 0.7 : Math.min(hauteur(1000), ecran * 0.7));
  return { min, max: Math.max(min, max) };
}

const PHRASE = 'Chaque verset éclaire les autres, et chaque lecteur y apporte sa question. ';
let toile = null;
function largeurCar(style) {
  toile ||= document.createElement('canvas').getContext('2d');
  toile.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  return (toile.measureText(PHRASE).width / PHRASE.length) || parseFloat(style.fontSize) * 0.5;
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
    largeur: largeurBoite - px(s.paddingLeft) - px(s.paddingRight),
    ligne: px(s.lineHeight) || px(s.fontSize) * 1.5,
    car: largeurCar(s),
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
