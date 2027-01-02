// Essai de bout en bout : supprimer son compte (10 déc. 2026). Compte jetable : le privé est effacé, le publié reste
// signé de son nom (ou s'efface, au choix), le compte ne se connecte plus ; mauvais mot de passe refusé ; pas pour un admin.
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

export const titre = 'Supprimer son compte : privé effacé, publié gardé à son nom ou effacé, export d’abord';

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
    [`notes/sup-f-${k}`]: { ...signe, titre: 'Fil', texte: 'x', lien: null, publie: true, attente: false, creeLe: le, modifieLe: le, publieLe: le, activiteLe: le, nbReponses: 1, nbReponsesAutrui: 0, nbVersions: 1, masque: null },
    [`notes/sup-f-${k}/reponses/1`]: { ...signe, texte: 'Réponse', creeLe: le, modifieLe: null, nbVersions: 1, masque: null },
    [`notes/sup-f-${k}/atelier/contexte`]: { prive: 'x' },
    [`brouillonsMessages/sup-${k}`]: { auteurUid: uid, objet: 'x', texte: 'x' },
    [`temoignages/sup-${k}`]: { titre: 'T', texte: 'x'.repeat(50), anonyme: true, auteurUid: null, auteurNom: '', creeLe: le, modifieLe: null, nbVersions: 1, masque: null },
    [`temoignages/sup-${k}/prive/auteur`]: signe,
    // Livre de travail (privé) : effacé avec le compte, sous-collections comprises (audit, lot D, 14 déc. 2026).
    [`livresTravail/${uid}_1`]: { uid, titre: 'Livre', nbChapitres: 1, creeLe: le, modifieLe: le },
    [`livresTravail/${uid}_1/chapitres/c001`]: { uid, ordre: 0, titre: 'Chapitre', travail: '<p>x</p>' },
    [`livresTravail/${uid}_1/chapitres/c001/versions/v1`]: { travail: '<p>avant</p>', mots: 1, quand: le },
    [`livresTravail/${uid}_1/chapitres/c001/remarques/r1`]: { uid, numero: 1, texte: 'Remarque' },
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
  verifier('fenêtre : ce qui est effacé, ce qui est gardé, Annuler', await evaluer("const f = document.querySelector('[data-mc=\"supprimer\"]'); return /Effacés/.test(f.textContent) && /L'effacer aussi/.test(f.textContent) && !!f.querySelector('[data-fermer]');"));
  await evaluer("document.querySelector('[data-mc=\"supprimer\"]').scrollIntoView(); return 1;");
  await capture('sup1-fenetre');
  const envoyer = (mdp, coche, exporte = true) => evaluer(`const f = document.querySelector('[data-mc="supprimer"]'); f.mdp.value = ${JSON.stringify(mdp)}; f.confirme.checked = ${coche}; f.exporte.checked = ${exporte}; f.requestSubmit(); return 1;`);
  await clic('[data-mc-export="versets"]');
  await attendre("/Versets : fichier téléchargé/.test(document.querySelector('[data-mc-export-msg]').textContent)", 15000);
  await clic('[data-mc-export="lexique"]');
  await attendre("/Lexique : rien à exporter/.test(document.querySelector('[data-mc-export-msg]').textContent)", 15000);
  await clic('[data-mc-export="autres"]');
  await attendre("/Notes, articles, idées : fichier téléchargé/.test(document.querySelector('[data-mc-export-msg]').textContent)", 15000);
  verifier('export : versets, lexique, notes et articles', true);
  await envoyer('essai123', true, false);
  await pause(800);
  verifier('« J’ai exporté » non cochée : rien ne se passe', !!(await lire(`profils/${uid}`)));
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
  verifier('page rechargée : déconnecté, « Ton compte est supprimé »', true);
  await capture('sup2-fin');

  for (const c of [`profils/${uid}`, `nomsMembres/${uid}`, `historiques/${uid}`, `notes/sup-p-${k}`, `notes/sup-f-${k}/atelier/contexte`, `brouillonsMessages/sup-${k}`]) verifier(`effacé : ${c.split('/')[0]}`, !(await lire(c)));
  for (const c of [`livresTravail/${uid}_1`, `livresTravail/${uid}_1/chapitres/c001`, `livresTravail/${uid}_1/chapitres/c001/versions/v1`, `livresTravail/${uid}_1/chapitres/c001/remarques/r1`]) {
    verifier(`effacé : livre de travail (${c.split('/').slice(2).join('/') || 'livre'})`, !(await lire(c)));
  }
  for (const c of [`interpretations/113-5_${uid}`, `notes/sup-f-${k}`, `notes/sup-f-${k}/reponses/1`]) verifier(`gardé, signé de son nom : ${c.split('/')[0]}`, (await lire(c))?.auteurNom === nom);
  verifier('annuaire des interprètes : son nom', (await lire(`interpretes/${uid}`))?.nom === nom);
  const t = await lire(`temoignages/sup-${k}`);
  verifier('témoignage anonyme : plus de lien avec le compte', t?.anonyme === true && (await lire(`temoignages/sup-${k}/prive/auteur`))?.auteurUid === null);
  await aller('#/q/113%3A5');
  await attendre("document.querySelector('.verset[data-cle=\"113:5\"] .bouton-int')", 15000);
  await clic('.verset[data-cle="113:5"] .bouton-int');
  await attendre("/Jetable/.test(document.querySelector('.verset[data-cle=\"113:5\"] .interp-noms')?.textContent || '')", 15000);
  verifier('sous le verset : son nom', await evaluer("return /Jetable/.test(document.querySelector('.verset[data-cle=\"113:5\"] .interp-noms').textContent);"));
  // Nom réservé à son titulaire ; compte effacé avec tous ses contenus (fonction appelée directement).
  const reserve = `nomsReserves/${encodeURIComponent(nom.toLowerCase())}`;
  verifier('nom réservé', !!(await lire(reserve)));
  // Second compte : « L'effacer aussi ». Le nom du premier lui est refusé (autre courriel).
  const courriel2 = `jetable2-${k}@essai.local`;
  const { uid: uid2 } = await getAuth(app).createUser({ email: courriel2, password: 'essai123', emailVerified: true });
  await getAuth(app).setCustomUserClaims(uid2, { nom: `Second ${k}` });
  const signe2 = { auteurUid: uid2, auteurNom: `Second ${k}` };
  await db.doc(`nomsMembres/${uid2}`).set({ nom: `Second ${k}`, cle: `second ${k}`, anciennes: [] });
  await db.doc(`interpretations/113-5_${uid2}`).set({ cle: '113:5', ...signe2, texte: 'Autre.', creeLe: le, modifieLe: null, nbVersions: 1, masque: null });
  await db.doc(`interpretes/${uid2}`).set({ nom: `Second ${k}`, dernier: `113-5_${uid2}`, majLe: le });
  await db.doc(`articles/sup-${k}`).set({ ...signe2, titre: 'A', statut: 'publie', slug: `sup-${k}`, creeLe: le, publieLe: le });
  await db.doc(`slugs/sup-${k}`).set({ article: `sup-${k}` });
  await db.doc(`notes/sup-g-${k}`).set({ ...ecrits[`notes/sup-f-${k}`], ...signe2 });
  await connecter(courriel2);
  await pause(1500);
  const refus = await evaluer(`const { firebase } = await import('./js/firebase.js'); const { fonctions, Fn } = await firebase(); try { await Fn.httpsCallable(fonctions, 'changerNom')({ nom: ${JSON.stringify(nom)} }); return 'accepté'; } catch (e) { return e.message; }`);
  verifier('nom d’un compte supprimé : refusé à un autre courriel', /compte supprimé/.test(refus), refus);
  await aller('#/'); await aller('#/moi');
  await attendre("document.querySelector('.moi-supprimer button')", 15000);
  await clic('.moi-supprimer button');
  await attendre("document.querySelector('#fenetre[open] [data-mc=\"supprimer\"]')", 10000);
  await evaluer("document.querySelector('[data-mc=\"supprimer\"] [value=effacer]').checked = true; return 1;");
  await envoyer('essai123', true);
  for (let i = 0, la = true; la && i < 120; i++) { la = await getAuth(app).getUser(uid2).then(() => true, () => false); if (la) await pause(500); }
  await pause(3000);
  for (const c of [`interpretations/113-5_${uid2}`, `interpretes/${uid2}`, `articles/sup-${k}`, `slugs/sup-${k}`]) verifier(`« L’effacer aussi » : ${c.split('/')[0]} effacé`, !(await lire(c)));
  verifier('« L’effacer aussi » : le fil du forum reste, à son nom', (await lire(`notes/sup-g-${k}`))?.auteurNom === `Second ${k}`);
  // Retour du premier membre : même courriel vérifié, nom repris, contenus retrouvés.
  const { uid: uid3 } = await getAuth(app).createUser({ email: courriel, password: 'essai123', displayName: 'Provisoire', emailVerified: true });
  await db.doc(`interpretations/113-4_${uid}`).set({ cle: '113:4', ...signe, texte: 'Ancien texte.', creeLe: le, modifieLe: null, nbVersions: 1, masque: null });
  await db.doc(`interpretations/113-4_${uid3}`).set({ cle: '113:4', auteurUid: uid3, auteurNom: 'Provisoire', texte: 'Nouveau texte.', creeLe: le, modifieLe: null, nbVersions: 1, masque: null });
  await connecter(courriel);
  await pause(1500);
  const retour = await evaluer(`const { firebase } = await import('./js/firebase.js'); const { fonctions, Fn } = await firebase(); try { return (await Fn.httpsCallable(fonctions, 'changerNom')({ nom: ${JSON.stringify(nom)} })).data.retrouves; } catch (e) { return e.message; }`);
  verifier('retour avec le même courriel : nom repris', retour === true, String(retour));
  const revenue = await lire(`interpretations/113-5_${uid3}`);
  verifier('ses interprétations lui reviennent, une seule fois', revenue?.auteurUid === uid3 && revenue?.auteurNom === nom && !(await lire(`interpretations/113-5_${uid}`)));
  verifier('verset réécrit entre-temps : nouveau texte gardé, ancien dans l’historique', (await lire(`interpretations/113-4_${uid3}`))?.texte === 'Nouveau texte.' && (await lire(`interpretations/113-4_${uid3}/versions/1`))?.texte === 'Ancien texte.' && !(await lire(`interpretations/113-4_${uid}`)));
  verifier('fil et réponse du forum, menu des interprètes, réservation levée', (await lire(`notes/sup-f-${k}`))?.auteurUid === uid3 && (await lire(`notes/sup-f-${k}/reponses/1`))?.auteurUid === uid3 && (await lire(`interpretes/${uid3}`))?.nom === nom && !(await lire(`interpretes/${uid}`)) && !(await lire(reserve)));
  for (const c of [`interpretations/113-5_${uid3}`, `interpretations/113-4_${uid3}`, `interpretes/${uid3}`, `profils/${uid3}`, `nomsMembres/${uid3}`, `nomsHistorique/${uid3}`]) await db.recursiveDelete(db.doc(c));
  await getAuth(app).deleteUser(uid3);
  for (const c of [reserve, `nomsReserves/${encodeURIComponent(`second ${k}`)}`, `notes/sup-g-${k}`]) await db.recursiveDelete(db.doc(c));
  // Ne rien laisser aux autres scénarios.
  for (const c of [`interpretations/113-5_${uid}`, `interpretes/${uid}`, `notes/sup-f-${k}`, `temoignages/sup-${k}`]) await db.recursiveDelete(db.doc(c));
}
