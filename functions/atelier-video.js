// Atelier de posts, format « Vidéo » : fonction atelierVideo (modes etat, catalogue, estimer, lancer, suivre).
// Admin seulement pour l'instant. Le coût est COMPTÉ à l'envoi (compteur du mois, plafond) et rendu si HeyGen ne crée pas la vidéo
// ou la déclare en échec. Mode simulé (par défaut) : aucun appel à HeyGen. Résultat : fiche PRIVÉE de la Biblio (type vidéo),
// le fichier est copié dans Storage (le lien de HeyGen n'est pas durable). Aucun texte de script n'est journalisé.
import { FieldValue } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { ErreurIA, moisDe } from './atelier-ia-outils.js';
import * as V from './atelier-video-outils.js';

const ENCOURS = ['creation', 'en_cours', 'rangement'];

async function heygen(chemin, { cle, methode = 'GET', corps = null, idem = '' }) {
  let rep;
  try {
    rep = await fetch(`https://api.heygen.com${chemin}`, {
      method: methode,
      headers: { 'x-api-key': cle, ...(corps ? { 'content-type': 'application/json' } : {}), ...(idem ? { 'Idempotency-Key': idem } : {}) },
      body: corps ? JSON.stringify(corps) : undefined,
      signal: AbortSignal.timeout(45000),
    });
  } catch { throw new ErreurIA('unavailable', 'HeyGen ne répond pas. Rien n’est compté : réessaie dans une minute.'); }
  const json = await rep.json().catch(() => null);
  if (!rep.ok) { logger.warn('atelierVideo : HeyGen', { statut: rep.status, code: json?.error?.code }); throw V.erreurHeygen(rep.status, json); }
  return json?.data ?? json;
}

const cleValide = (cle) => typeof cle === 'string' && cle.length >= 20;

export async function gererVideo(req, { cle, db, bucket, maintenant = Date.now() }) {
  if (!req.auth) throw new ErreurIA('unauthenticated', 'Connecte-toi.');
  if (req.auth.token?.email_verified !== true) throw new ErreurIA('permission-denied', 'Vérifie ton courriel.');
  const uid = req.auth.uid;
  const niveau = Number.isInteger(req.auth.token?.niveau) ? req.auth.token.niveau : 1;
  const nom = String(req.auth.token?.nom || req.auth.token?.name || '').slice(0, 100);
  const d = req.data || {};
  const cfgDoc = await db.doc('atelierVideo/config').get();
  const cfg = V.configVideoDe(cfgDoc.exists ? cfgDoc.data() : null);
  const refMois = db.doc(`atelierVideo/usage-${moisDe(maintenant)}`);
  const colVideos = db.collection(`ateliers/${uid}/videos`);
  const ouvert = niveau >= 3 || cfg.ouvertMembres;

  const usage = async () => { const m = await refMois.get(); const utilise = V.arrondi(Number(m.data()?.cout) || 0); return { utilise, reste: V.arrondi(Math.max(0, cfg.plafondUsd - utilise)), videos: Number(m.data()?.appels) || 0 }; };
  const exiger = () => { if (!ouvert) throw new ErreurIA('permission-denied', 'Les vidéos sont réservées aux admins pour l’instant.'); };
  const enCoursRecent = async (lecture) => (await lecture(colVideos.where('statut', 'in', ENCOURS).limit(5))).docs.some((x) => maintenant - (x.data().creeLeMs || 0) < V.DELAI_VERROU_VIDEO_MS);

  if (d.mode === 'etat') {
    const u = await usage();
    const vivantes = await colVideos.where('statut', 'in', ENCOURS).limit(1).get();
    return { actif: cfg.actif, ouvert, simule: cfg.simule, plafond: cfg.plafondUsd, ...u, tarifMinuteUsd: cfg.tarifMinuteUsd, motsParMinute: cfg.motsParMinute, motsMax: cfg.motsMax,
      avatarId: cfg.avatarId, voiceId: cfg.voiceId, enCoursId: vivantes.docs[0]?.id || '' };
  }

  exiger();

  if (d.mode === 'catalogue') {
    if (cfg.simule) return V.catalogueSimule();
    if (!cleValide(cle)) throw new ErreurIA('failed-precondition', 'La clé HeyGen n’est pas configurée (secret HEYGEN_API_KEY).');
    const [looks, privees, publiques] = await Promise.all([
      heygen('/v3/avatars/looks?ownership=private&limit=50', { cle }),
      heygen('/v3/models/audio/voices?language=fr&type=private&limit=50', { cle }),
      heygen('/v3/models/audio/voices?language=fr&type=public&limit=50', { cle }),
    ]);
    return V.catalogueDe(looks, [...(Array.isArray(privees) ? privees : []), ...(Array.isArray(publiques) ? publiques : [])]);
  }

  if (d.mode === 'estimer') {
    const s = V.validerScript(d, cfg);
    const u = await usage();
    const v = V.autoriserVideo({ cfg, niveau, mois: { cout: u.utilise }, cout: s.cout, enCours: await enCoursRecent((q) => q.get()) });
    return { mots: s.mots, sec: s.sec, cout: s.cout, plafond: cfg.plafondUsd, ...u, simule: cfg.simule, autorise: v.ok, raison: v.ok ? '' : v.message };
  }

  if (d.mode === 'lancer') {
    const s = V.validerScript(d, cfg);
    const choix = V.validerChoix(d);
    if (!(Math.abs(s.cout - Number(d.coutConfirme)) <= 0.005)) throw new ErreurIA('failed-precondition', 'Le prix a changé depuis ta confirmation : relis-le et confirme de nouveau.');
    // Tout ce qui peut échouer SANS frais est contrôlé avant de compter quoi que ce soit.
    const corps = cfg.simule ? null : V.corpsHeygen({ ...choix, texte: s.texte });
    if (!cfg.simule && !cleValide(cle)) throw new ErreurIA('failed-precondition', 'La clé HeyGen n’est pas configurée (secret HEYGEN_API_KEY).');
    const ref = colVideos.doc();
    await db.runTransaction(async (tr) => {
      const m = await tr.get(refMois);
      const v = V.autoriserVideo({ cfg, niveau, mois: { cout: Number(m.data()?.cout) || 0 }, cout: s.cout, enCours: await enCoursRecent((q) => tr.get(q)) });
      if (!v.ok) throw new ErreurIA(v.code, v.message);
      tr.set(refMois, { cout: FieldValue.increment(s.cout), appels: FieldValue.increment(1) }, { merge: true });
      tr.set(ref, { titre: choix.titre || 'Vidéo', statut: 'creation', simule: cfg.simule, format: choix.format, mots: s.mots, sec: s.sec, cout: s.cout, scenes: s.scenes,
        creeLe: FieldValue.serverTimestamp(), creeLeMs: maintenant, pourcent: 0 });
    });
    const rendre = (erreur) => db.runTransaction(async (tr) => {
      tr.set(refMois, { cout: FieldValue.increment(-s.cout), appels: FieldValue.increment(-1) }, { merge: true });
      tr.set(ref, { statut: 'echec', erreur, rembourse: true }, { merge: true });
    });
    try {
      let heygenId = 'simule';
      if (!cfg.simule) heygenId = String((await heygen('/v3/videos', { cle, methode: 'POST', corps, idem: ref.id })).video_id || '');
      if (!heygenId) throw new ErreurIA('internal', 'HeyGen n’a pas donné d’identifiant de vidéo.');
      await ref.set({ statut: 'en_cours', heygenId, pourcent: 15 }, { merge: true });
    } catch (e) {
      await rendre(e instanceof ErreurIA ? e.message : 'Échec de l’envoi.').catch((x) => logger.error('atelierVideo : remboursement non fait', { erreur: String(x.message || x).slice(0, 100) }));
      throw e;
    }
    logger.info('atelierVideo : lancée', { niveau, mots: s.mots, sec: s.sec, cout: s.cout, simule: cfg.simule });
    return { id: ref.id, cout: s.cout, simule: cfg.simule };
  }

  if (d.mode === 'suivre') {
    const id = typeof d.id === 'string' && /^[A-Za-z0-9]{1,40}$/.test(d.id) ? d.id : '';
    if (!id) throw new ErreurIA('invalid-argument', 'Vidéo inconnue.');
    const ref = colVideos.doc(id);
    const snap = await ref.get();
    if (!snap.exists) throw new ErreurIA('not-found', 'Cette vidéo n’existe pas.');
    const v = snap.data();
    const rendu = (x) => ({ id, statut: x.statut, pourcent: x.pourcent || 0, erreur: x.erreur || '', ficheId: x.ficheId || '', duree: x.duree || 0, cout: x.cout || 0, simule: !!x.simule });
    if (v.statut === 'prete' || v.statut === 'echec') return rendu(v);
    if (v.statut === 'rangement' && maintenant - (v.rangementMs || 0) < V.DELAI_VERROU_VIDEO_MS) return rendu(v);

    let etat;
    if (v.simule) etat = V.etatSimule(v.creeLeMs || 0, maintenant);
    else {
      if (!cleValide(cle)) throw new ErreurIA('failed-precondition', 'La clé HeyGen n’est pas configurée (secret HEYGEN_API_KEY).');
      etat = V.lireEtatHeygen(await heygen(`/v3/videos/${encodeURIComponent(v.heygenId)}`, { cle }));
    }
    if (etat.statut === 'en_cours') { await ref.set({ pourcent: etat.pourcent }, { merge: true }); return rendu({ ...v, pourcent: etat.pourcent }); }
    if (etat.statut === 'echec') {
      await db.runTransaction(async (tr) => {
        const s = await tr.get(ref);
        if (s.data().statut === 'echec') return;
        tr.set(refMois, { cout: FieldValue.increment(-(v.cout || 0)), appels: FieldValue.increment(-1) }, { merge: true });
        tr.set(ref, { statut: 'echec', erreur: etat.erreur, rembourse: true }, { merge: true });
      });
      return rendu({ ...v, statut: 'echec', erreur: etat.erreur });
    }

    // Prête : un seul rangement à la fois (deux pages ouvertes ne doivent pas créer deux fiches).
    const pris = await db.runTransaction(async (tr) => {
      const s = (await tr.get(ref)).data();
      if (s.statut === 'prete' || (s.statut === 'rangement' && maintenant - (s.rangementMs || 0) < V.DELAI_VERROU_VIDEO_MS)) return false;
      tr.set(ref, { statut: 'rangement', rangementMs: maintenant }, { merge: true });
      return true;
    });
    if (!pris) return rendu((await ref.get()).data());
    const ficheRef = db.collection('biblio').doc();
    let fichier = null;
    try {
      if (!v.simule) {
        const rep = await fetch(etat.url, { signal: AbortSignal.timeout(120000) });
        if (!rep.ok) throw new Error(`téléchargement ${rep.status}`);
        const octets = Buffer.from(await rep.arrayBuffer());
        if (!octets.length || octets.length > V.TAILLE_MAX_VIDEO) throw new ErreurIA('internal', 'La vidéo est vide ou dépasse 100 Mo : elle n’a pas été copiée.');
        const nomFichier = V.nomFichierVideo(v.titre);
        const chemin = `biblio/${uid}/${ficheRef.id}/${nomFichier}`;
        await bucket.file(chemin).save(octets, { contentType: 'video/mp4', metadata: { contentDisposition: 'inline' }, resumable: false });
        fichier = { chemin, nom: nomFichier, type: 'video/mp4', taille: octets.length };
      }
      await ficheRef.set({
        titre: v.titre || 'Vidéo', type: 'video', auteurs: nom, langue: 'fr', annee: String(new Date(maintenant).getUTCFullYear()), url: '',
        resume: v.simule ? 'Vidéo simulée (essai sans dépense) : aucun fichier.' : '', utilite: '', liens: [], origine: 'creee', fichier, gratuit: true, statut: 'privee', motifRefus: '',
        proposeParUid: uid, proposeParNom: nom, valideParNom: '', valideLe: null, creeLe: FieldValue.serverTimestamp(), modifieLe: null, nbVersions: 1,
      });
    } catch (e) {
      if (fichier) await bucket.file(fichier.chemin).delete().catch(() => {});
      await ref.set({ statut: 'en_cours', rangementMs: 0 }, { merge: true }); // la prochaine lecture réessaie
      logger.error('atelierVideo : copie non faite', { erreur: String(e.message || e).slice(0, 120) });
      return { ...rendu(v), statut: 'en_cours', pourcent: 95, erreur: 'La copie dans la Bibliothèque a échoué : nouvelle tentative à la prochaine lecture.' };
    }
    await ref.set({ statut: 'prete', ficheId: ficheRef.id, duree: etat.duree || v.sec || 0, pourcent: 100, erreur: '' }, { merge: true });
    return rendu({ ...v, statut: 'prete', ficheId: ficheRef.id, duree: etat.duree || v.sec || 0, pourcent: 100 });
  }

  throw new ErreurIA('invalid-argument', 'Demande inconnue.');
}
