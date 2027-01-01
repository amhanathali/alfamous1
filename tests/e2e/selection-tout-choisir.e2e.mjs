// Essai de bout en bout : sélection de versets avec statuts, « Tout choisir », reprise d'une ancienne sélection, « Vider ».
// Croiser les mots, lot B (25 déc. 2026). Lancé par npm run test:e2e (jamais sans l'accord de l'auteur).
export const titre = 'Sélection : Tout choisir, Compléter, Tout désélectionner, reprise après mise à jour, Vider confirmé';

export default async function (n) {
  const { aller, attendre, evaluer, clic, pause, verifier } = n;
  await aller(`#/q/${encodeURIComponent('r:سلم')}`);
  await attendre("document.querySelector('.sel-liste') && document.querySelectorAll('.verset').length > 3", 30000);
  await evaluer("document.querySelectorAll('[data-choisir]')[0].click(); document.querySelectorAll('[data-choisir]')[1].click(); return 1;");
  verifier('2 versets choisis à la main', (await evaluer("return document.querySelector('.sel-liste-compte').textContent;")).includes('2 choisis sur 127'));
  await clic('[data-sel-tout]');
  await attendre("document.querySelector('dialog[open] [data-sel-completer]')", 5000);
  verifier('Compléter / Remplacer, avec × et Annuler', await evaluer("const d = document.querySelector('dialog[open]'); return !!d.querySelector('[data-sel-remplacer]') && !!d.querySelector('.fermer') && !!d.querySelector('[data-fermer]');"));
  await clic('[data-sel-completer]');
  await pause(300);
  const apercu = () => evaluer("const b = document.querySelector('[data-bp=\"apercu\"]'); return b.hidden ? '' : b.textContent;");
  verifier('Compléter : 127 choisis (bouton « Aperçu · 127 » de la barre du bas)', (await apercu()) === 'Aperçu · 127', await apercu());
  await evaluer("document.querySelectorAll('[data-choisir]')[5].click(); return 1;");
  verifier('un verset décoché est compté « écarté »', (await evaluer("return document.querySelector('.sel-liste-compte').textContent;")).includes('1 écarté'));
  await clic('[data-sel-aucun]');
  await pause(300);
  verifier('Tout désélectionner garde les 2 versets à la main', (await apercu()) === 'Aperçu · 2', await apercu());
  // Une sélection gardée avant la mise à jour (liste seule) est reprise.
  await evaluer("sessionStorage.setItem('selection', JSON.stringify(['2:255', '3:18'])); sessionStorage.removeItem('selection:statuts'); location.reload(); return 1;");
  await attendre("document.querySelector('[data-bp=\"apercu\"]') && !document.querySelector('[data-bp=\"apercu\"]').hidden", 20000);
  verifier('ancienne sélection reprise : Aperçu · 2, et le volet montre 2:255', (await apercu()) === 'Aperçu · 2');
  await clic('[data-bp="apercu"]'); await attendre("document.querySelector('.barre-volet .bp-verset')", 10000);
  verifier('le volet de l’aperçu liste les versets, avec Copier, Vider et un × par verset', await evaluer("const v = document.querySelector('.barre-volet'); return v.textContent.includes('2:255') && !!v.querySelector('[data-bp-copier]') && !!v.querySelector('[data-bp-vider]') && v.querySelectorAll('[data-bp-retirer]').length === 2;"));
  await clic('[data-bp-vider]');
  verifier('Vider demande confirmation', await evaluer("return document.querySelector('dialog[open]').textContent.includes('Vider la sélection');"));
  await clic('dialog[open] [data-fermer]');
  verifier('Annuler garde la sélection', (await apercu()) === 'Aperçu · 2', await apercu());
  await clic('[data-bp="apercu"]'); await attendre("document.querySelector('[data-bp-vider]')", 10000); await clic('[data-bp-vider]');
  await clic('[data-copie="vider-confirme"]'); await pause(300);
  verifier('Vider confirmé : le bouton Aperçu disparaît', await evaluer("return document.querySelector('[data-bp=\"apercu\"]').hidden;"));
}
