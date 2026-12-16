// Barre de recherche principale sur les résultats du Lexique : la page a déjà son champ « Filtrer le lexique »
// (#filtre-lexique). La barre peut alors se replier (×) et se rouvrir (« Nouvelle recherche »). Rien n'est fait
// sur les autres pages (16 déc. 2026). L'état « repliée » est posé sur <html data-recherche="repliee"> ; il est
// effacé dès que la page n'a plus le champ du Lexique.

let initialise = false;
let demande = 0;

// Le champ du Lexique arrive après le rendu de la page : on relit l'état à chaque changement du DOM, au plus une fois par image.
function majEtat() {
  demande = 0;
  const html = document.documentElement;
  const filtre = !!document.getElementById('filtre-lexique');
  html.toggleAttribute('data-filtre-lexique', filtre);
  if (!filtre) html.removeAttribute('data-recherche');
}

export function initRechercheRepliable() {
  if (initialise) return;
  initialise = true;
  const ciel = document.querySelector('.recherche-ciel');
  if (ciel) {
    ciel.insertAdjacentHTML('afterbegin', '<button type="button" class="recherche-fermer" aria-label="Replier la recherche" title="Replier la recherche">×</button>');
    ciel.insertAdjacentHTML('afterend', '<button type="button" class="recherche-ouvrir">🔍 Nouvelle recherche</button>');
  }
  document.addEventListener('click', (e) => {
    const html = document.documentElement;
    if (e.target.closest('.recherche-fermer')) html.setAttribute('data-recherche', 'repliee');
    else if (e.target.closest('.recherche-ouvrir')) html.removeAttribute('data-recherche');
  });
  new MutationObserver(() => { if (!demande) demande = requestAnimationFrame(majEtat); })
    .observe(document.body, { childList: true, subtree: true });
  majEtat();
}
