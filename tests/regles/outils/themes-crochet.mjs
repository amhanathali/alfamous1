// Crochet de chargement (essai themes-ecriture.test.mjs) : le vrai src/js/themes-donnees.js tourne dans Node ;
// seules ses trois dépendances du navigateur (firebase.js, compte.js, donnees.js) sont remplacées par des prises sur l'émulateur.
const STUBS = {
  './firebase.js': new URL('./stub-firebase.mjs', import.meta.url).href,
  './compte.js': new URL('./stub-compte.mjs', import.meta.url).href,
  './donnees.js': new URL('./stub-donnees.mjs', import.meta.url).href,
};
export async function resolve(specifier, context, suite) {
  const parent = context.parentURL || '';
  if (STUBS[specifier] && (parent.endsWith('/src/js/themes-donnees.js') || (specifier === './compte.js' && parent.endsWith('/src/js/themes-lecture.js')))) return { url: STUBS[specifier], shortCircuit: true };
  return suite(specifier, context);
}
