// Essai de bout en bout : contributions des membres vérifiés, modèle « modération simple » (19 déc. 2026), avec les
// vraies Cloud Functions dans l'émulateur.
// Un membre publie un fil : tout de suite lu des visiteurs, annonce « Alfamous » dans Contact. Le modérateur le masque
// (annonce effacée, visiteur : « masquée »), puis le démasque. Un article d'un membre publié : le modérateur le signale
// puis le masque (retiré des visiteurs, annonce effacée), l'auteur le lit encore, puis le démasque. Le modérateur bloque
// puis débloque le membre depuis son profil. L'admin supprime un fil depuis sa page et l'article depuis sa page.
// Chemin des ajouts déjà en attente (avant le 19 déc.) : le modérateur accepte ou refuse dans Contact › À valider,
// l'admin supprime depuis À valider.
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

export const titre = 'Contributions : publication directe, masquer, signaler, bloquer, supprimer ; anciens ajouts en attente (À valider)';

export const options = { delai: 420_000 }; // annonces du serveur : l'émulateur traite d'abord l'arriéré des données d'essai

export default async function (n) {
  const { evaluer, attendre, capture, verifier, aller, connecter, pause } = n;
  process.env.FIREBASE_AUTH_EMULATOR_HOST ||= '127.0.0.1:9099';
  process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8085';
  const app = getApps()[0] || initializeApp({ projectId: 'demo-alfamous1' });
  const db = getFirestore(app);
  const auth = getAuth(app);
  const membre = (await auth.getUserByEmail('membre@essai.local')).uid;
  const modo = (await auth.getUserByEmail('modo@essai.local')).uid;
  const k = Date.now().toString(36);
  const attendreQue = async (f, ms = 180000) => {
    const t0 = Date.now();
    for (;;) {
      const r = await f();
      if (r || Date.now() - t0 > ms) return r;
      await pause(400);
    }
  };
  const deconnecter = () => evaluer("const m = await import('./js/firebase.js'); const { auth, A } = await m.firebase(); await A.signOut(auth); return 1;");
  const clic = (sel) => evaluer(`document.querySelector(${JSON.stringify(sel)}).click(); return 1;`);

  // 1. Le membre publie un fil : aucune fenêtre d'attente, lu tout de suite, sans mention « En attente ».
  await aller('#/');
  await connecter('membre@essai.local');
  await attendre("document.querySelector('#compte .cloche')", 15000);
  await aller('#/note/nouvelle');
  await attendre("document.querySelector('.zone-note')", 15000);
  const titreFil = `Question sur la racine ḥ-m-d ${k}`;
  await evaluer(`const f = document.querySelector('#editeur'); f.titre.value = ${JSON.stringify(titreFil)};
    const z = document.querySelector('.zone-note'); z.innerHTML = '<p>Que veut dire ḥamd dans 1:2 ?</p>'; z.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('[data-note=publier]').click(); return 1;`);
  await attendre("location.hash.startsWith('#/discussion/')", 20000);
  const idFil = (await evaluer('return location.hash;')).slice('#/discussion/'.length);
  const fil = (await db.doc(`notes/${idFil}`).get()).data();
  verifier('fil du membre : publié tout de suite (attente: false)', fil?.publie === true && fil.attente === false, JSON.stringify({ publie: fil?.publie, attente: fil?.attente }));
  await attendre(`(document.querySelector('#contenu h1')?.textContent || document.querySelector('.fil-tete')?.textContent || '').includes(${JSON.stringify(titreFil)})`, 15000);
  verifier('page du fil : aucune mention « En attente de validation »', !(await evaluer("return !!document.querySelector('.pastille-attente');")));
  await capture('contrib-1-fil-publie');

  // 2. Annonce « Alfamous » dans Contact (Cloud Function), vue par les membres.
  const annonce = await attendreQue(async () => (await db.doc(`messages/annonce~notes~${idFil}~nouveau`).get()).data());
  verifier('annonce écrite par le serveur : à tous les membres, signée Alfamous', annonce?.a === 1 && annonce.auteurNom === 'Alfamous' && annonce.objet.includes(titreFil) && annonce.annonce?.lien === `#/discussion/${idFil}`,
    JSON.stringify(annonce ? { a: annonce.a, objet: annonce.objet } : { cherche: idFil, trouvees: (await db.collection('messages').where('annonce.type', '==', 'notes').get()).docs.map((d) => d.id) }));
  await aller('#/contact');
  await attendre(`[...document.querySelectorAll('.fil-ligne.annonce')].some((a) => a.getAttribute('href') === '#/discussion/${idFil}')`, 15000);
  verifier('Contact : l\'annonce mène au fil', true);

  // 3. Visiteur : le fil est dans le forum et s'ouvre par son adresse.
  await deconnecter();
  await pause(800);
  await aller('#/discussions');
  await attendre(`document.querySelector('.liste-fils')?.textContent.includes(${JSON.stringify(titreFil)})`, 15000);
  verifier('visiteur : le fil publié est dans le forum', true);
  await aller(`#/discussion/${idFil}`);
  await attendre(`(document.querySelector('#contenu h1')?.textContent || '').includes(${JSON.stringify(titreFil)})`, 15000);
  verifier('visiteur : le fil se lit par son adresse', true);

  // 4. Modérateur : masquer la discussion, puis la démasquer.
  await connecter('modo@essai.local');
  await pause(1000);
  await aller(`#/discussion/${idFil}`);
  await attendre("document.querySelector('[data-fil-act=masquer][data-cible=note]')", 15000);
  verifier('page du fil (modérateur) : Masquer proposé, pas de « Supprimer… »', !(await evaluer("return !!document.querySelector('[data-fil-act=supprimer]');")));
  await clic('[data-fil-act=masquer][data-cible=note]');
  const masque = await attendreQue(async () => { const d = (await db.doc(`notes/${idFil}`).get()).data(); return d?.masque ? d : null; }, 15000);
  verifier('masqué : signature du modérateur, titre mis à part', masque?.masque?.parNom === 'Modo Essai' && masque.titre === '', JSON.stringify(masque?.masque));
  const annEffacee = await attendreQue(async () => !(await db.doc(`messages/annonce~notes~${idFil}~nouveau`).get()).exists, 90000);
  verifier('masqué : l\'annonce disparaît de Contact', annEffacee);
  await deconnecter();
  await pause(800);
  await aller('#/discussions');
  await attendre("document.querySelector('.liste-fils')", 15000);
  await pause(800);
  verifier('visiteur : la discussion masquée ne montre plus son titre', !(await evaluer(`return document.querySelector('.liste-fils').textContent.includes(${JSON.stringify(titreFil)});`)));
  await connecter('modo@essai.local');
  await pause(1000);
  await aller(`#/discussion/${idFil}`);
  await attendre("document.querySelector('[data-fil-act=demasquer][data-cible=note]')", 15000);
  await clic('[data-fil-act=demasquer][data-cible=note]');
  const demasque = await attendreQue(async () => { const d = (await db.doc(`notes/${idFil}`).get()).data(); return d && !d.masque ? d : null; }, 15000);
  verifier('démasqué : titre remis', demasque?.titre === titreFil, demasque?.titre);

  // 5. Article d'un membre (niveau 1) : publié tout de suite ; le modérateur le signale, le masque, puis le démasque.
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
    l.update(F.doc(db, 'articles/${idArt}'), { ...c, statut: 'publie', slug: '${slug}', publieLe: ts, modifieLe: ts, nbVersions: 1 });
    l.set(F.doc(db, 'articles/${idArt}/versions/1'), { titre: c.titre, corps: c.corps, resume: c.resume, famille: c.famille, libelles: c.libelles, le: ts, parUid: u.uid, parNom: nom, publiee: true });
    l.set(F.doc(db, 'slugs/${slug}'), { article: '${idArt}' });
    await l.commit(); return 1;`;
  await evaluer(publierArticle);
  verifier('article du membre : publié tout de suite', (await db.doc(`articles/${idArt}`).get()).data()?.statut === 'publie');
  await aller(`#/article/${slug}`);
  await attendre("document.querySelector('.art-page h1, .art-page .titre')", 15000);
  verifier('article publié : aucune mention d\'attente, pas de bouton Signaler pour son auteur',
    !(await evaluer("return !!document.querySelector('.art-page .pastille-attente');")) && !(await evaluer("return !!document.querySelector('[data-signaler-art]');")));
  const annArt = await attendreQue(async () => (await db.doc(`messages/annonce~articles~${idArt}~nouveau`).get()).exists);
  verifier('annonce de l\'article écrite', annArt);

  await connecter('modo@essai.local');
  await pause(1000);
  await aller(`#/article/${slug}`);
  await attendre("document.querySelector('[data-signaler-art]')", 15000);
  await clic('[data-signaler-art]');
  const signal = await attendreQue(async () => (await db.doc(`articles/${idArt}/signalements/${modo}`).get()).exists, 15000);
  verifier('signalement : enregistré une seule fois, par le modérateur', signal);
  await attendre("document.querySelector('[data-masquer-art]')", 15000);
  await clic('[data-masquer-art]');
  const artMasque = await attendreQue(async () => { const d = (await db.doc(`articles/${idArt}`).get()).data(); return d?.statut === 'masque' ? d : null; }, 15000);
  verifier('article masqué : statut « masque », réversible', !!artMasque);
  const annArtEffacee = await attendreQue(async () => !(await db.doc(`messages/annonce~articles~${idArt}~nouveau`).get()).exists, 90000);
  verifier('article masqué : l\'annonce disparaît de Contact', annArtEffacee);
  await attendre("/masqué/.test(document.querySelector('#contenu').textContent) && /Démasquer/.test(document.querySelector('[data-masquer-art]')?.textContent || '')", 15000);
  verifier('page de l\'article (modérateur) : mention « masqué » et bouton Démasquer', true);
  await capture('contrib-2-article-masque');

  await deconnecter();
  await pause(800);
  await aller(`#/article/${slug}`);
  await pause(2500);
  verifier('visiteur : l\'article masqué ne s\'ouvre pas', !(await evaluer("return /Le mot ṣabr/.test(document.querySelector('#contenu')?.textContent || '');")));

  await connecter('modo@essai.local');
  await pause(1000);
  await aller(`#/article/${slug}`);
  await attendre("/Démasquer/.test(document.querySelector('[data-masquer-art]')?.textContent || '')", 15000);
  await clic('[data-masquer-art]');
  const artRepublie = await attendreQue(async () => (await db.doc(`articles/${idArt}`).get()).data()?.statut === 'publie', 15000);
  verifier('article démasqué : de nouveau publié', artRepublie);

  // 6. Blocage : le modérateur bloque puis débloque le membre depuis son profil (lecture seule, contenus gardés).
  await aller(`#/profil/${membre}`);
  await attendre("document.querySelector('[data-profil=blocage]:not([hidden])')", 20000);
  verifier('profil du membre : bouton « Bloquer ce membre »', /Bloquer/.test(await evaluer("return document.querySelector('[data-profil=blocage]').textContent;")));
  try {
    await clic('[data-profil=blocage]');
    await clic('.fenetre-confirmer .principal'); // la demande de l'application (lot F)
    const bloque = await attendreQue(async () => (await auth.getUser(membre)).customClaims?.niveau === 0, 20000);
    verifier('membre bloqué : niveau 0, lecture seule', bloque);
    await attendre("/Débloquer/.test(document.querySelector('[data-profil=blocage]')?.textContent || '')", 15000);
    await clic('[data-profil=blocage]');
    const debloque = await attendreQue(async () => ((await auth.getUser(membre)).customClaims?.niveau ?? 1) === 1, 20000); // niveau 1 = aucune revendication « niveau »
    verifier('membre débloqué : niveau 1 rétabli', debloque);
  } finally {
    // Dans tous les cas, le compte d'essai retrouve son niveau (les autres scénarios s'en servent).
    const c = (await auth.getUser(membre)).customClaims || {};
    if (c.niveau !== undefined) { const { niveau, ...autres } = c; await auth.setCustomUserClaims(membre, autres); }
  }
  await capture('contrib-3-blocage');

  // 7. Admin : supprimer un fil depuis sa page, puis l'article depuis sa page (versions, adresse et commentaires compris).
  const le = Timestamp.now();
  const idFil2 = `contrib-fil2-${k}`;
  await db.doc(`notes/${idFil2}`).set({ titre: `Fil à effacer ${k}`, texte: 'Indésirable', auteurUid: membre, auteurNom: 'Membre Essai',
    publie: true, attente: false, publieLe: le, activiteLe: le, creeLe: le, nbReponses: 0, nbReponsesAutrui: 0, nbVersions: 1, masque: null });
  await db.doc(`notes/${idFil2}/versions/1`).set({ texte: 'Indésirable', le });
  const idCom = `com-${k}`;
  await db.doc(`commentaires/${idCom}`).set({ type: 'article', cle: idArt, auteurUid: membre, auteurNom: 'Membre Essai', texte: 'Commentaire',
    creeLe: le, modifieLe: null, nbVersions: 1, masque: null });
  await db.doc(`commentaires/${idCom}/versions/1`).set({ texte: 'Commentaire', le });
  await connecter('admin@essai.local');
  await pause(1000);
  await aller(`#/discussion/${idFil2}`);
  await attendre("document.querySelector('[data-fil-act=supprimer][data-cible=note]')", 15000);
  await clic('[data-fil-act=supprimer][data-cible=note]');
  await attendre("document.querySelector('#fenetre[open] [data-suppr-fil]')", 10000);
  await capture('contrib-4-supprimer');
  await clic('#fenetre [data-suppr-fil]');
  const filParti = await attendreQue(async () => !(await db.doc(`notes/${idFil2}`).get()).exists
    && (await db.collection(`notes/${idFil2}/versions`).get()).empty, 15000);
  verifier('admin : fil supprimé avec son historique', filParti);
  await attendre("location.hash === '#/discussions'", 15000); // la page revient à la liste : ne pas naviguer avant

  await aller(`#/article/${idArt}`);
  await attendre("document.querySelector('[data-supprimer-art]')", 15000);
  await clic('[data-supprimer-art]');
  await attendre("document.querySelector('#fenetre[open] [data-suppr-art]')", 10000);
  await clic('#fenetre [data-suppr-art]');
  const artParti = await attendreQue(async () => !(await db.doc(`articles/${idArt}`).get()).exists, 15000);
  verifier('admin : article supprimé', artParti);
  const restes = { versions: (await db.collection(`articles/${idArt}/versions`).get()).size, slug: (await db.doc(`slugs/${slug}`).get()).exists,
    com: (await db.doc(`commentaires/${idCom}`).get()).exists, comVersions: (await db.collection(`commentaires/${idCom}/versions`).get()).size,
    signalements: (await db.collection(`articles/${idArt}/signalements`).get()).size };
  verifier('article supprimé : versions, adresse, commentaires et signalements effacés', !restes.versions && !restes.slug && !restes.com && !restes.comVersions && !restes.signalements, JSON.stringify(restes));
  await attendre("location.hash === '#/articles'", 10000);
  verifier('après la suppression : retour à la liste des articles', true);

  // 8. Anciens ajouts encore en attente (avant le 19 déc.) : toujours traitables dans Contact › À valider.
  const idVieux = `contrib-vieux-${k}`;
  const idVieux2 = `contrib-vieux2-${k}`;
  for (const [id, titreVieux] of [[idVieux, `Ancien fil à accepter ${k}`], [idVieux2, `Ancien fil à effacer ${k}`]]) {
    await db.doc(`notes/${id}`).set({ titre: titreVieux, texte: 'Texte', auteurUid: membre, auteurNom: 'Membre Essai',
      publie: true, attente: true, publieLe: le, activiteLe: le, creeLe: le, nbReponses: 0, nbReponsesAutrui: 0, nbVersions: 1, masque: null });
    await db.doc(`notes/${id}/versions/1`).set({ texte: 'Texte', le });
  }
  await connecter('modo@essai.local');
  await pause(1000);
  await aller('#/contact');
  await attendre("document.querySelector('[data-onglet=valider]')", 15000);
  await clic('[data-onglet=valider]');
  await attendre(`document.querySelector('.decision-modo[data-decision-id=${JSON.stringify(idVieux)}]')`, 15000);
  verifier('À valider : l\'ancien fil y est, sans « Supprimer… » pour un modérateur',
    !(await evaluer("return !!document.querySelector('[data-decision=supprimer]');")));
  await clic(`.decision-modo[data-decision-id=${JSON.stringify(idVieux)}] [data-decision=accepte]`);
  const accepte = await attendreQue(async () => { const d = (await db.doc(`notes/${idVieux}`).get()).data(); return d?.attente === false ? d : null; }, 15000);
  verifier('accepté : attente levée, décision signée du modérateur', accepte?.validation?.parNom === 'Modo Essai', JSON.stringify(accepte?.validation));
  const notifOk = await attendreQue(async () => (await db.doc(`notifications/${membre}/recues/moderation~notes~${idVieux}`).get()).data());
  verifier('notification au membre : fil accepté', notifOk?.type === 'moderation' && /a accepté la discussion/.test(notifOk.phrase), notifOk?.phrase);

  await connecter('admin@essai.local');
  await pause(1000);
  await aller('#/contact');
  await attendre("document.querySelector('[data-onglet=valider]')", 15000);
  await clic('[data-onglet=valider]');
  const boutonSuppr = `.decision-modo[data-decision-id=${JSON.stringify(idVieux2)}] [data-decision=supprimer]`;
  await attendre(`document.querySelector(${JSON.stringify(boutonSuppr)})`, 15000);
  verifier('À valider (admin) : « Supprimer… » à côté d\'Accepter et Refuser', true);
  await clic(boutonSuppr);
  await attendre("document.querySelector('#fenetre[open] [data-suppr-ok]')", 10000);
  await clic('#fenetre [data-suppr-ok]');
  const vieuxParti = await attendreQue(async () => !(await db.doc(`notes/${idVieux2}`).get()).exists
    && (await db.collection(`notes/${idVieux2}/versions`).get()).empty, 15000);
  verifier('admin : ancien fil supprimé depuis À valider', vieuxParti);

  // 9. FAQ : l'ancienne adresse de la Méthode mène à Aide › FAQ.
  await aller('#/tafsir/methode');
  await attendre("location.hash === '#/aide/faq' && /FAQ/.test(document.querySelector('#contenu h1')?.textContent || '')", 10000);
  verifier('FAQ : #/tafsir/methode → #/aide/faq', true);
  await deconnecter();
}
