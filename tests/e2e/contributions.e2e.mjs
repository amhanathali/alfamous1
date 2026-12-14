// Essai de bout en bout : contributions des membres vérifiés (maquette docs/maquettes/contributions-membres.html,
// validée le 13 déc. 2026), avec les vraies Cloud Functions dans l'émulateur.
// Un membre publie un fil (fenêtre « Publier ») → en attente, mention visible des membres, annonce « Alfamous » dans
// Contact ; un visiteur ne le voit pas ; le modérateur l'accepte dans Contact › À valider → visible du visiteur,
// notification « moderation » au membre. Un article d'un membre (niveau 1) en attente est refusé avec motif → retiré,
// annonce effacée, motif notifié ; « + Nouvel article » proposé au membre. L'admin (seul) supprime un fil depuis
// À valider et l'article refusé depuis sa page (versions, adresse et commentaires compris).
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

export const titre = 'Contributions : fil et article d\'un membre en attente, annonce Contact, À valider, acceptation, refus';

export default async function (n) {
  const { evaluer, attendre, capture, verifier, aller, connecter, pause } = n;
  process.env.FIREBASE_AUTH_EMULATOR_HOST ||= '127.0.0.1:9099';
  process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8085';
  const app = getApps()[0] || initializeApp({ projectId: 'demo-alfamous1' });
  const db = getFirestore(app);
  const membre = (await getAuth(app).getUserByEmail('membre@essai.local')).uid;
  const k = Date.now().toString(36);
  const attendreQue = async (f, ms = 60000) => {
    const t0 = Date.now();
    for (;;) {
      const r = await f();
      if (r || Date.now() - t0 > ms) return r;
      await pause(400);
    }
  };
  const deconnecter = () => evaluer("const m = await import('./js/firebase.js'); const { auth, A } = await m.firebase(); await A.signOut(auth); return 1;");

  // 1. Le membre publie un fil : fenêtre d'explication, puis fil en attente.
  await aller('#/');
  await connecter('membre@essai.local');
  await attendre("document.querySelector('#compte .cloche')", 15000);
  await aller('#/note/nouvelle');
  await attendre("document.querySelector('.zone-note')", 15000);
  const titreFil = `Question sur la racine ḥ-m-d ${k}`;
  await evaluer(`const f = document.querySelector('#editeur'); f.titre.value = ${JSON.stringify(titreFil)};
    const z = document.querySelector('.zone-note'); z.innerHTML = '<p>Que veut dire ḥamd dans 1:2 ?</p>'; z.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('[data-note=publier]').click(); return 1;`);
  await attendre("document.querySelector('#fenetre[open] [data-publier-ok]')", 10000);
  verifier('publier (membre) : la fenêtre dit membres tout de suite, visiteurs après acceptation',
    /membres connectés/.test(await evaluer("return document.querySelector('#fenetre').textContent;")) && /visiteurs non connectés/.test(await evaluer("return document.querySelector('#fenetre').textContent;")));
  await capture('contrib-1-fenetre');
  await evaluer("document.querySelector('[data-publier-ok]').click(); return 1;");
  await attendre("location.hash.startsWith('#/discussion/')", 20000);
  const idFil = (await evaluer('return location.hash;')).slice('#/discussion/'.length);
  const fil = (await db.doc(`notes/${idFil}`).get()).data();
  verifier('fil du membre : publié, en attente', fil?.publie === true && fil.attente === true, JSON.stringify({ publie: fil?.publie, attente: fil?.attente }));
  await attendre("document.querySelector('.fil-tete .pastille-attente')", 15000);
  verifier('page du fil : mention « En attente de validation »', /En attente de validation/.test(await evaluer("return document.querySelector('.fil-tete .pastille-attente').textContent;")));

  // 2. Annonce « Alfamous » dans Contact (Cloud Function), vue par les membres.
  const annonce = await attendreQue(async () => (await db.doc(`messages/annonce~notes~${idFil}~nouveau`).get()).data());
  verifier('annonce écrite par le serveur : à tous les membres, signée Alfamous', annonce?.a === 1 && annonce.auteurNom === 'Alfamous' && annonce.objet.includes(titreFil) && annonce.annonce?.lien === `#/discussion/${idFil}`,
    JSON.stringify(annonce && { a: annonce.a, objet: annonce.objet }));
  await aller('#/contact');
  await attendre(`[...document.querySelectorAll('.fil-ligne.annonce')].some((a) => a.getAttribute('href') === '#/discussion/${idFil}')`, 15000);
  verifier('Contact : l\'annonce mène au fil', true);
  await capture('contrib-2-contact');

  // 3. Visiteur : ni dans le forum, ni par l'adresse du fil.
  await deconnecter();
  await pause(800);
  await aller('#/discussions');
  await attendre("document.querySelector('.liste-fils')", 15000);
  await pause(800);
  verifier('visiteur : le fil en attente n\'est pas dans le forum', !(await evaluer(`return document.querySelector('.liste-fils').textContent.includes(${JSON.stringify(titreFil)});`)));
  await aller(`#/discussion/${idFil}`);
  await pause(2500);
  verifier('visiteur : le fil en attente ne s\'ouvre pas par son adresse', !(await evaluer(`return (document.querySelector('#contenu h1')?.textContent || '').includes(${JSON.stringify(titreFil)});`)));

  // 4. Modérateur : Contact › À valider, Accepter.
  await connecter('modo@essai.local');
  await pause(1000);
  await aller('#/contact');
  await attendre("document.querySelector('[data-onglet=valider]')", 15000);
  await evaluer("document.querySelector('[data-onglet=valider]').click(); return 1;");
  await attendre(`document.querySelector('.decision-modo[data-decision-id=${JSON.stringify(idFil)}]')`, 15000);
  verifier('À valider : le fil du membre y est, avec Accepter / Refuser', true);
  verifier('À valider : pas de « Supprimer… » pour un modérateur', !(await evaluer("return !!document.querySelector('[data-decision=supprimer]');")));
  await capture('contrib-3-a-valider');
  await evaluer(`document.querySelector('.decision-modo[data-decision-id=${JSON.stringify(idFil)}] [data-decision=accepte]').click(); return 1;`);
  const accepte = await attendreQue(async () => { const d = (await db.doc(`notes/${idFil}`).get()).data(); return d?.attente === false ? d : null; }, 15000);
  verifier('accepté : attente levée, décision signée du modérateur', accepte?.validation?.parNom === 'Modo Essai', JSON.stringify(accepte?.validation));
  const notifOk = await attendreQue(async () => (await db.doc(`notifications/${membre}/recues/moderation~notes~${idFil}`).get()).data());
  verifier('notification au membre : fil accepté', notifOk?.type === 'moderation' && /a accepté la discussion/.test(notifOk.phrase), notifOk?.phrase);

  // 5. Visiteur : le fil accepté est lisible.
  await deconnecter();
  await pause(800);
  await aller(`#/discussion/${idFil}`);
  await attendre(`(document.querySelector('#contenu h1')?.textContent || '').includes(${JSON.stringify(titreFil)})`, 15000);
  verifier('visiteur : le fil accepté se lit, sans mention d\'attente', !(await evaluer("return !!document.querySelector('.fil-tete .pastille-attente');")));

  // 6. Article d'un membre (niveau 1) : « + Nouvel article », publication en attente, refus avec motif.
  await connecter('membre@essai.local');
  await pause(1000);
  await aller('#/articles');
  await attendre("document.querySelector('#contenu .titre')", 15000);
  await pause(800);
  verifier('Articles : « + Nouvel article » proposé au membre', await evaluer("return !!document.querySelector('a[href=\"#/articles/nouveau\"]');"));
  const idArt = `contrib-${k}`;
  const slug = `article-membre-${k}`;
  const publierArticle = `const m = await import('./js/firebase.js'); const { db, F, auth } = await m.firebase(); const u = auth.currentUser;
    const nom = (await u.getIdTokenResult()).claims.nom; const ts = F.serverTimestamp();
    const c = { titre: 'Le mot ṣabr ${k}', famille: 'racines', libelles: [], resume: 'Patience', image: null, corps: '<p>Texte</p>', versets: [], sourates: [], racines: [], lexique: [], sources: [], liens: [] };
    await F.setDoc(F.doc(db, 'articles/${idArt}'), { ...c, titre: '', slug: null, statut: 'brouillon', auteurUid: u.uid, auteurNom: nom, creeLe: ts, modifieLe: ts, publieLe: null, republieLe: null, nbVersions: 0 });
    const l = F.writeBatch(db);
    l.update(F.doc(db, 'articles/${idArt}'), { ...c, statut: 'attente', slug: '${slug}', publieLe: ts, modifieLe: ts, nbVersions: 1 });
    l.set(F.doc(db, 'articles/${idArt}/versions/1'), { titre: c.titre, corps: c.corps, resume: c.resume, famille: c.famille, libelles: c.libelles, le: ts, parUid: u.uid, parNom: nom, publiee: true });
    l.set(F.doc(db, 'slugs/${slug}'), { article: '${idArt}' });
    await l.commit(); return 1;`;
  await evaluer(publierArticle);
  verifier('article du membre : publié en attente', (await db.doc(`articles/${idArt}`).get()).data()?.statut === 'attente');
  await aller(`#/article/${slug}`);
  await attendre("document.querySelector('.art-page .pastille-attente')", 15000);
  verifier('article en attente : lu par son auteur avec la mention', true);
  const annArt = await attendreQue(async () => (await db.doc(`messages/annonce~articles~${idArt}~nouveau`).get()).exists);
  verifier('annonce de l\'article écrite', annArt);

  await connecter('modo@essai.local');
  await pause(1000);
  await aller(`#/article/${slug}`);
  await attendre(`document.querySelector('.decision-modo[data-decision-id=${JSON.stringify(idArt)}] [data-decision=refuse]')`, 15000);
  await evaluer(`document.querySelector('.decision-modo [data-decision=refuse]').click(); return 1;`);
  await attendre("document.querySelector('#fenetre[open] .form-refus')", 10000);
  await evaluer("const f = document.querySelector('#fenetre .form-refus'); f.motif.value = 'Citez vos sources, merci.'; f.querySelector('.danger').click(); return 1;");
  const refuse = await attendreQue(async () => { const d = (await db.doc(`articles/${idArt}`).get()).data(); return d?.statut === 'retire' ? d : null; }, 15000);
  verifier('refusé : article retiré, motif gardé', refuse?.refus?.motif === 'Citez vos sources, merci.', JSON.stringify(refuse?.refus));
  const annEffacee = await attendreQue(async () => !(await db.doc(`messages/annonce~articles~${idArt}~nouveau`).get()).exists);
  verifier('refusé : l\'annonce disparaît de Contact', annEffacee);
  const notifRefus = await attendreQue(async () => (await db.doc(`notifications/${membre}/recues/moderation~articles~${idArt}`).get()).data());
  verifier('notification au membre : refus avec motif', /a refusé l'article/.test(notifRefus?.phrase || '') && /Citez vos sources/.test(notifRefus?.phrase || ''), notifRefus?.phrase);
  await capture('contrib-4-refus');

  // 7. Admin : supprimer un fil en attente depuis À valider, puis l'article refusé depuis sa page.
  const idFil2 = `contrib-fil2-${k}`;
  const le = Timestamp.now();
  await db.doc(`notes/${idFil2}`).set({ titre: `Fil à effacer ${k}`, texte: 'Indésirable', auteurUid: membre, auteurNom: 'Membre Essai',
    publie: true, attente: true, publieLe: le, activiteLe: le, creeLe: le, nbReponses: 0, masque: null });
  await db.doc(`notes/${idFil2}/versions/1`).set({ texte: 'Indésirable', le });
  const idCom = `com-${k}`;
  await db.doc(`commentaires/${idCom}`).set({ type: 'article', cle: idArt, auteurUid: membre, auteurNom: 'Membre Essai', texte: 'Commentaire',
    creeLe: le, modifieLe: null, nbVersions: 1, masque: null });
  await db.doc(`commentaires/${idCom}/versions/1`).set({ texte: 'Commentaire', le });
  await connecter('admin@essai.local');
  await pause(1000);
  await aller('#/contact');
  await attendre("document.querySelector('[data-onglet=valider]')", 15000);
  await evaluer("document.querySelector('[data-onglet=valider]').click(); return 1;");
  const boutonSuppr = `.decision-modo[data-decision-id=${JSON.stringify(idFil2)}] [data-decision=supprimer]`;
  await attendre(`document.querySelector(${JSON.stringify(boutonSuppr)})`, 15000);
  verifier('À valider (admin) : « Supprimer… » à côté d\'Accepter et Refuser', true);
  await evaluer(`document.querySelector(${JSON.stringify(boutonSuppr)}).click(); return 1;`);
  await attendre("document.querySelector('#fenetre[open] [data-suppr-ok]')", 10000);
  await capture('contrib-5-supprimer');
  await evaluer("document.querySelector('#fenetre [data-suppr-ok]').click(); return 1;");
  const filParti = await attendreQue(async () => !(await db.doc(`notes/${idFil2}`).get()).exists
    && (await db.collection(`notes/${idFil2}/versions`).get()).empty, 15000);
  verifier('admin : fil supprimé avec son historique', filParti);
  await attendre(`!document.querySelector(${JSON.stringify(boutonSuppr)})`, 15000);
  verifier('À valider : la ligne supprimée disparaît', true);

  await aller(`#/article/${idArt}`);
  await attendre("document.querySelector('[data-supprimer-art]')", 15000);
  await evaluer("document.querySelector('[data-supprimer-art]').click(); return 1;");
  await attendre("document.querySelector('#fenetre[open] [data-suppr-art]')", 10000);
  await evaluer("document.querySelector('#fenetre [data-suppr-art]').click(); return 1;");
  const artParti = await attendreQue(async () => !(await db.doc(`articles/${idArt}`).get()).exists, 15000);
  verifier('admin : article supprimé', artParti);
  const restes = { versions: (await db.collection(`articles/${idArt}/versions`).get()).size, slug: (await db.doc(`slugs/${slug}`).get()).exists,
    com: (await db.doc(`commentaires/${idCom}`).get()).exists, comVersions: (await db.collection(`commentaires/${idCom}/versions`).get()).size };
  verifier('article supprimé : versions, adresse et commentaires effacés', !restes.versions && !restes.slug && !restes.com && !restes.comVersions, JSON.stringify(restes));
  await attendre("location.hash === '#/articles'", 10000);
  verifier('après la suppression : retour à la liste des articles', true);

  // 8. FAQ : l'ancienne adresse de la Méthode mène à Aide › FAQ.
  await aller('#/tafsir/methode');
  await attendre("location.hash === '#/aide/faq' && /FAQ/.test(document.querySelector('#contenu h1')?.textContent || '')", 10000);
  verifier('FAQ : #/tafsir/methode → #/aide/faq', true);
  await deconnecter();
}
