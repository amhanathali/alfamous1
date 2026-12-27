// Essai de bout en bout : Carte des thèmes, l'admin importe la mise à jour 1, puis l'annule (émulateurs, vraies règles).
import { readFileSync } from 'node:fs';
export const titre = 'Carte des thèmes : importer la mise à jour 1, puis l\'annuler (admin)';
export const options = { largeur: 1024, hauteur: 900 };

export default async function (n) {
  const { aller, attendre, clic, evaluer, verifier, pause, texte } = n;
  const maj = readFileSync(new URL('../fixtures/carte-themes-maj1.txt', import.meta.url), 'utf8');
  const avisDit = (motif) => attendre(`(document.querySelector('.avis')?.textContent || '').includes(${JSON.stringify(motif)})`, 20000);

  // a. la carte de départ (version 1) est installée par le peuplement des émulateurs
  await aller('#/themes');
  await n.connecter('admin@essai.local');
  await attendre("document.querySelector('[data-th-act=\"importer\"]')", 30000);
  verifier('a. la page s\'ouvre pour l\'admin, avec ses outils', true);

  // b. importer la mise à jour 1
  await clic('[data-th-act="importer"]');
  await attendre("document.querySelector('#fenetre textarea[name=\"carte\"]')", 15000);
  await evaluer(`const f = document.querySelector('#fenetre form'); f.carte.value = ${JSON.stringify(maj)}; f.carte.dispatchEvent(new Event('input', { bubbles: true })); f.raison.value = 'Mise à jour 1 (essai)'; f.raison.dispatchEvent(new Event('input', { bubbles: true })); return 1;`);
  await attendre("document.querySelector('#fenetre [data-th-apercu] .croiser-cadre') || document.querySelector('#fenetre [data-th-apercu] .erreur')", 15000);
  const erreurApercu = await evaluer("return document.querySelector('#fenetre [data-th-apercu] .erreur')?.textContent || '';");
  verifier('b. l\'aperçu ne montre aucune erreur', !erreurApercu, erreurApercu);
  await attendre("!document.querySelector('#fenetre [data-th-ok]').disabled", 10000);
  await clic('#fenetre [data-th-ok]');
  await avisDit('Carte enregistrée (version 2)');
  verifier('b. « Carte enregistrée (version 2) » s\'affiche', true, await texte('.avis'));
  const erreurEnreg = await evaluer("return document.querySelector('#fenetre') ? document.querySelector('#fenetre .form-msg')?.textContent || '' : '';");
  verifier('b. aucun conflit à l\'enregistrement', !/a changé pendant/.test(erreurEnreg), erreurEnreg);

  // d. annuler l'import depuis le journal
  await pause(800);
  await clic('[data-th-act="journal"]');
  await attendre("document.querySelector('[data-th-annuler=\"2\"]')", 15000);
  await clic('[data-th-annuler="2"]');
  await avisDit('Annulé : la carte est revenue avant la version 2 (nouvelle version 3)');
  verifier('d. annulation : nouvelle version 3', true, await texte('.avis'));
}
