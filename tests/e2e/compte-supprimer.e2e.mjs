// Essai de bout en bout : supprimer son compte (10 déc. 2026). Compte jetable : le privé est effacé, le publié reste
// signé « Ancien membre », le compte ne se connecte plus ; mauvais mot de passe refusé ; pas pour un admin.
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

export const titre = 'Supprimer son compte : privé effacé, publié signé « Ancien membre »';

export default async function (n) {
  const { evaluer, attendre, capture, verifier, aller, clic, connecter, pause } = n;
  process.env.FIREBASE_AUTH_EMULATOR_HOST ||= '127.0.0.1:9099';
  process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8085';
  const app = getApps()[0] || initializeApp({ projectId: 'demo-alfamous1' });
  const db = getFirestore(app);
  const k = Date.now().toString(36);
  const courriel = `jetable-${k}@essai.local`;
  const nom = `Jetable ${k}`;
  const { uid } = await getAuth(app).createUser({ email: courriel, password: 'essai123', displayName: nom, emailVerified: true });
  await getAuth(app).setCustomUserClaims(uid, { nom });
  const le = Timestamp.now();
  const signe = { auteurUid: uid, auteurNom: nom };
  const ecrits = {
    [`profils/${uid}`]: { nom, cle: nom.toLowerCase(), inscritLe: le, presentation: '', majLe: null, efface: null },
    [`nomsMembres/${uid}`]: { nom, cle: nom.toLowerCase(), anciennes: [] },
    [`historiques/${uid}`]: { recherches: [], majLe: le },
    [`interpretes/${uid}`]: { nom, dernier: `113-5_${uid}`, majLe: le },
    [`interpretations/113-5_${uid}`]: { cle: '113:5', ...signe, texte: 'Texte publié.', creeLe: le, modifieLe: null, nbVersions: 1, masque: null },
    [`notes/sup-p-${k}`]: { ...signe, titre: 'Privée', texte: 'x', publie: false, creeLe: le, modifieLe: le, nbVersions: 1, masque: null },
    [`notes/sup-f-${k}`]: { ...signe, titre: 'Fil', texte: 'x', lien: null, publie: true, creeLe: le, modifieLe: le, publieLe: le, activiteLe: le, nbReponses: 1, nbReponsesAutrui: 0, nbVersions: 1, masque: null },
    [`notes/sup-f-${k}/reponses/1`]: { ...signe, texte: 'Réponse', creeLe: le, modifieLe: null, nbVersions: 1, masque: null },
    [`notes/sup-f-${k}/atelier/contexte`]: { prive: 'x' },
    [`brouillonsMessages/sup-${k}`]: { auteurUid: uid, objet: 'x', texte: 'x' },
    [`temoignages/sup-${k}`]: { titre: 'T', texte: 'x'.repeat(50), anonyme: true, auteurUid: null, auteurNom: '', creeLe: le, modifieLe: null, nbVersions: 1, masque: null },
    [`temoignages/sup-${k}/prive/auteur`]: signe,
  };
  for (const [chemin, d] of Object.entries(ecrits)) await db.doc(chemin).set(d);
  const lire = async (chemin) => (await db.doc(chemin).get()).data();

  // Admin : pas de formulaire.
  await aller('#/');
  await connecter('admin@essai.local');
  await aller('#/moi');
  await attendre("document.querySelector('.moi-supprimer button')", 15000);
  await clic('.moi-supprimer button');
  await attendre("document.querySelector('#fenetre[open] .mc-section[open] summary')?.textContent.includes('Supprimer')", 10000);
  verifier('admin : explication, pas de formulaire', await evaluer("return !document.querySelector('[data-mc=\"supprimer\"]') && /autre admin/.test(document.querySelector('#fenetre .mc-section[open]').textContent);"));
  await evaluer("document.querySelector('#fenetre').close(); return 1;");

  // Membre jetable.
  await connecter(courriel);
  await pause(1500);
  await aller('#/');
  await aller('#/moi');
  await attendre(`document.querySelector('.moi-nom')?.textContent.includes(${JSON.stringify(nom)})`, 15000);
  await clic('.moi-supprimer button');
  await attendre("document.querySelector('#fenetre[open] [data-mc=\"supprimer\"]')", 10000);
  verifier('fenêtre : ce qui est effacé, ce qui est gardé, Annuler', await evaluer("const f = document.querySelector('[data-mc=\"supprimer\"]'); return /Effacé/.test(f.textContent) && /Ancien membre/.test(f.textContent) && !!f.querySelector('[data-fermer]');"));
  await evaluer("document.querySelector('[data-mc=\"supprimer\"]').scrollIntoView(); return 1;");
  await capture('sup1-fenetre');
  const envoyer = (mdp, coche) => evaluer(`const f = document.querySelector('[data-mc="supprimer"]'); f.mdp.value = ${JSON.stringify(mdp)}; f.confirme.checked = ${coche}; f.requestSubmit(); return 1;`);
  await envoyer('essai123', false);
  await pause(1000);
  verifier('case non cochée : rien ne se passe', !!(await lire(`profils/${uid}`)) && await evaluer("return document.querySelector('[data-mc=\"supprimer\"] .form-msg').textContent === '';"));
  await envoyer('mauvais1', true);
  await attendre("/incorrect/.test(document.querySelector('[data-mc=\"supprimer\"] .form-msg').textContent)", 15000);
  verifier('mauvais mot de passe : refusé, compte intact', !!(await lire(`profils/${uid}`)));
  await envoyer('essai123', true);
  const t0 = Date.now();
  let compte = true;
  while (compte && Date.now() - t0 < 60000) { compte = await getAuth(app).getUser(uid).then(() => true, () => false); if (compte) await pause(500); }
  verifier('compte effacé', !compte);
  await pause(3000);
  await attendre("document.querySelector('#compte [data-compte=\"connexion\"]') && /supprimé/.test(document.querySelector('.avis')?.textContent)", 20000);
  verifier('page rechargée : déconnecté, « Votre compte est supprimé »', true);
  await capture('sup2-fin');

  for (const c of [`profils/${uid}`, `nomsMembres/${uid}`, `historiques/${uid}`, `notes/sup-p-${k}`, `notes/sup-f-${k}/atelier/contexte`, `brouillonsMessages/sup-${k}`]) verifier(`effacé : ${c.split('/')[0]}`, !(await lire(c)));
  for (const c of [`interpretations/113-5_${uid}`, `notes/sup-f-${k}`, `notes/sup-f-${k}/reponses/1`]) verifier(`gardé, « Ancien membre » : ${c.split('/')[0]}`, (await lire(c))?.auteurNom === 'Ancien membre');
  verifier('annuaire des interprètes : « Ancien membre »', (await lire(`interpretes/${uid}`))?.nom === 'Ancien membre');
  const t = await lire(`temoignages/sup-${k}`);
  verifier('témoignage anonyme : plus de lien avec le compte', t?.anonyme === true && (await lire(`temoignages/sup-${k}/prive/auteur`))?.auteurUid === null);
  await aller('#/q/113%3A5');
  await attendre("document.querySelector('.verset[data-cle=\"113:5\"] .bouton-int')", 15000);
  await clic('.verset[data-cle="113:5"] .bouton-int');
  await attendre("document.querySelector('.verset[data-cle=\"113:5\"] [data-int-prendre]')", 15000);
  verifier('sous le verset : « Ancien membre »', await evaluer("return /Ancien membre/.test(document.querySelector('.verset[data-cle=\"113:5\"] .interp-noms').textContent);"));
  // Ne rien laisser aux autres scénarios.
  for (const c of [`interpretations/113-5_${uid}`, `interpretes/${uid}`, `notes/sup-f-${k}`, `temoignages/sup-${k}`]) await db.recursiveDelete(db.doc(c));
}
