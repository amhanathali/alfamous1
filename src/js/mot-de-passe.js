// Œil « Afficher / masquer le mot de passe » sur chaque champ de mot de passe (connexion, inscription, Mon compte).
// Posé automatiquement sur tout <input type="password"> ajouté à la page (observateur), sans toucher aux formulaires.
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${d}</svg>`;
const OEIL = svg('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>');
const OEIL_BARRE = svg('<path d="M2 12s3.6-7 10-7c2 0 3.8.7 5.2 1.6M22 12s-3.6 7-10 7c-2 0-3.8-.7-5.2-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18"/>');

export function ajouterOeil(input) {
  if (input.dataset.oeil) return;
  input.dataset.oeil = '1';
  const avaitFocus = document.activeElement === input;
  const cadre = document.createElement('span');
  cadre.className = 'mdp-cadre';
  input.replaceWith(cadre);
  cadre.append(input);
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'mdp-oeil';
  const maj = () => {
    const visible = input.type === 'text';
    b.innerHTML = visible ? OEIL_BARRE : OEIL;
    const quoi = visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe';
    b.title = quoi;
    b.setAttribute('aria-label', quoi);
    b.setAttribute('aria-pressed', String(visible));
  };
  b.addEventListener('click', (e) => {
    e.preventDefault(); // dans un <label> : ne pas renvoyer le clic au champ
    input.type = input.type === 'password' ? 'text' : 'password';
    maj();
    input.focus();
  });
  maj();
  cadre.append(b);
  if (avaitFocus) input.focus();
}

export function initMotsDePasse(racine = document.body) {
  const poser = () => racine.querySelectorAll('input[type="password"]:not([data-oeil])').forEach(ajouterOeil);
  poser();
  new MutationObserver((changes) => { if (changes.some((c) => c.addedNodes.length)) poser(); })
    .observe(racine, { childList: true, subtree: true });
}
