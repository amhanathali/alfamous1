// Atelier : ce que le dossier dit avant la copie (consignes 5.8, 30 déc. 2026). Fonctions pures : tests/acces-ia.test.mjs.
//   - la tâche demande un croisement de mots et le dossier n'en a pas ;
//   - la tâche choisie n'est pas celle conseillée pour le projet.
export const PHRASE_SANS_CROISEMENT = {
  verset: 'Cette tâche compare le verset à d’autres versets qui emploient ses mots, et ton dossier n’en a aucun. Croise les mots du verset, ou continue sans : ton IA dira alors que le dossier est incomplet.',
  etudier: 'Cette tâche étudie la racine là où elle croise d’autres mots, et ton dossier n’a aucun croisement. Croise des mots avec cette racine, ou continue sans.',
};
// Ni verset ni racine dans le dossier : rien à croiser, on ne le propose pas.
export const PHRASE_RIEN_A_CROISER = {
  verset: 'Cette tâche compare un verset à d’autres versets qui emploient ses mots, et ton dossier ne dit aucun verset. Annule pour écrire le verset dans ton texte, ou continue sans : ton IA dira que le dossier est incomplet.',
  etudier: 'Cette tâche étudie une racine là où elle croise d’autres mots, et ton dossier ne dit aucune racine. Annule pour écrire la racine dans ton texte, ou continue sans.',
};
const refs = (etat) => (etat.dossier?.reperes || []).filter((x) => x.type === 'verset' && x.ok && !x.retire).flatMap((x) => x.refs || []);
const racines = (etat) => (etat.dossier?.reperes || []).filter((x) => x.ok && !x.retire).flatMap((x) => (x.type === 'racine' ? [x.cle] : x.type === 'mot' && x.racine ? [x.racine] : []));
// Ce qui a été accepté « sans croisement » : redemandé si la source, la tâche ou le texte changent.
export const signatureCroisement = (etat) => JSON.stringify([etat.texte, etat.source?.ref || '', etat.consignes?.tache || '']);
// 'verset' | 'etudier' quand il faut le dire, sinon ''.
export function croisementManquant(etat, tache) {
  if (!['verset', 'etudier'].includes(tache) || etat.sansCroisement === signatureCroisement(etat)) return '';
  return etat.source?.depot?.etat?.mots?.length ? '' : tache;
}
// La page où croiser ; '' si le dossier ne dit ni quel verset ni quelle racine.
export function lienCroisement(tache, etat) {
  if (tache === 'verset') { const r = etat.source?.depot?.verset || refs(etat)[0]; return r ? `#/tafsir/${r}` : ''; }
  const r = etat.source?.depot?.racine || etat.source?.racineProjet || racines(etat)[0];
  return r ? `#/q/${encodeURIComponent(`r:${r}`)}` : '';
}
// La phrase sous la liste des tâches, ou '' : seulement pour le texte d'un projet, sans rien bloquer.
export function phraseAutreTache(source, tache) {
  const c = source?.conseil;
  if (!c || c.id === 'choisir' || !String(source.ref || '').startsWith('projet:') || !tache || tache === c.id) return '';
  return `Pour ce projet, la tâche conseillée est « ${c.libelle} ».`;
}
