// Volets exclusifs (FAQ et Aide, 2 janv. 2027) : ouvrir un <details> ferme ses voisins de même niveau, jamais son parent. Le
// titre touché reste à sa place à l'écran quand un volet se referme au-dessus de lui. Au clavier, Entrée et Espace passent par « click ».
const parent = (volet) => volet.parentElement.closest('details');

export function lierVolets(racine) {
  racine.addEventListener('click', (e) => {
    const titre = e.target.closest('summary');
    const volet = titre?.parentElement;
    if (!volet || volet.tagName !== 'DETAILS' || e.target.closest('a, button')) return;
    e.preventDefault();
    const avant = titre.getBoundingClientRect().top;
    if (!volet.open) for (const v of racine.querySelectorAll('details[open]')) if (parent(v) === parent(volet)) v.open = false;
    volet.open = !volet.open;
    window.scrollBy({ top: titre.getBoundingClientRect().top - avant, behavior: 'instant' });
  });
}

// Un « ? » ou un « ! » ne passe jamais seul à la ligne : l'espace qui le précède devient insécable, le texte ne change pas.
export const insecables = (html) => html.replace(/ ([?!])(?=[\s<»)]|$)/g, '\u00a0$1');
