// Atelier de posts, format « Vidéo » (HeyGen) : fonctions pures et parcours complet en MODE SIMULÉ (aucun réseau, aucune dépense),
// avec une base Firestore factice en mémoire (functions/atelier-video.js, functions/atelier-video-outils.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CONFIG_VIDEO_DEFAUT, configVideoDe, validerScript, validerChoix, autoriserVideo, corpsHeygen, lireEtatHeygen, erreurHeygen, etatSimule,
  catalogueDe, nomFichierVideo, dureeSec, coutVideo, motsDe, DUREE_SIMULEE_MS,
} from '../functions/atelier-video-outils.js';
import { gererVideo } from '../functions/atelier-video.js';
import { ErreurIA } from '../functions/atelier-ia-outils.js';

const cfg = CONFIG_VIDEO_DEFAUT;
const mots = (n) => Array.from({ length: n }, (_, i) => `mot${i}`).join(' ');

test('configVideoDe : mode simulé par défaut, admins seulement, plafond 15 $ ; réglages invalides ignorés', () => {
  assert.equal(cfg.simule, true);
  assert.equal(cfg.ouvertMembres, false);
  assert.equal(cfg.plafondUsd, 15);
  assert.equal(configVideoDe({ simule: false, plafondUsd: 20 }).plafondUsd, 20);
  assert.equal(configVideoDe({ simule: 'non' }).simule, true);
  assert.equal(configVideoDe({ plafondUsd: -3 }).plafondUsd, 15);
  assert.equal(configVideoDe({ motsParMinute: 5 }).motsParMinute, 150, 'un rythme absurde est ignoré');
});

test('coût : 150 mots = 1 minute ; au moins 1 cent ; arrondi au cent', () => {
  assert.equal(dureeSec(150, cfg), 60);
  assert.equal(coutVideo(60, cfg), 4.83);
  assert.equal(coutVideo(62, cfg), 4.99);
  assert.equal(coutVideo(1, cfg), 0.08);
  assert.equal(coutVideo(0.1, cfg), 0.01);
  assert.equal(motsDe('  un  deux\ntrois '), 3);
});

test('validerScript : scènes vides retirées ; script vide ou trop long refusé (jamais coupé) ; durée et coût calculés', () => {
  const s = validerScript({ scenes: ['Bonjour tout le monde.', '  ', mots(146)] }, cfg); // 4 + 146 = 150 mots
  assert.equal(s.scenes.length, 2);
  assert.equal(s.mots, 150);
  assert.equal(s.sec, 60);
  assert.equal(s.cout, 4.83);
  assert.throws(() => validerScript({ scenes: [' '] }, cfg), /vide/);
  assert.throws(() => validerScript({}, cfg), /vide/);
  assert.throws(() => validerScript({ scenes: [mots(500), mots(500), mots(501)] }, cfg), /1501 mots.*jamais coupé/);
  assert.equal(validerScript({ scenes: [mots(500), mots(500), mots(500)] }, cfg).mots, 1500);
  assert.throws(() => validerScript({ scenes: ['a'.repeat(4001)] }, cfg), /trop longue/);
});

test('validerChoix : format connu, identifiants sûrs seulement', () => {
  assert.deepEqual(validerChoix({ format: 'carre', avatarId: 'abc_1-2', voiceId: 'v 1;DROP', titre: ' T ' }), { format: 'carre', aspect: '1:1', avatarId: 'abc_1-2', voiceId: '', titre: 'T' });
  assert.equal(validerChoix({ format: 'bizarre' }).aspect, '9:16');
});

test('autoriserVideo : interrupteur, admins seulement, un envoi à la fois, plafond du mois (reste exact)', () => {
  const base = { cfg, niveau: 3, mois: { cout: 9.66 }, cout: 4.99, enCours: false };
  assert.equal(autoriserVideo(base).ok, true);
  assert.equal(autoriserVideo({ ...base, cfg: { ...cfg, actif: false } }).code, 'failed-precondition');
  assert.equal(autoriserVideo({ ...base, niveau: 1 }).code, 'permission-denied');
  assert.equal(autoriserVideo({ ...base, niveau: 1, cfg: { ...cfg, ouvertMembres: true } }).ok, true);
  assert.equal(autoriserVideo({ ...base, enCours: true }).code, 'already-exists');
  const r = autoriserVideo({ ...base, cout: 5.35 });
  assert.equal(r.code, 'resource-exhausted');
  assert.match(r.message, /5,35 \$.*5,34 \$/);
  assert.equal(autoriserVideo({ ...base, cout: 5.34 }).ok, true, '15 − 9,66 = 5,34 : pile au plafond, accepté');
});

test('corpsHeygen : avatar et voix obligatoires, rien d’inventé ; la clé n’y est jamais', () => {
  assert.throws(() => corpsHeygen({ avatarId: '', voiceId: 'v', texte: 't', aspect: '9:16' }), /avatar/);
  assert.throws(() => corpsHeygen({ avatarId: 'a', voiceId: '', texte: 't', aspect: '9:16' }), /voix/);
  const c = corpsHeygen({ avatarId: 'a', voiceId: 'v', texte: 'Bonjour', titre: '', aspect: '9:16' });
  assert.deepEqual(c, { type: 'avatar', avatar_id: 'a', script: 'Bonjour', voice_id: 'v', aspect_ratio: '9:16', resolution: '720p', title: 'Alfamous' });
});

test('lireEtatHeygen : pending, processing, completed (https seulement), failed', () => {
  assert.equal(lireEtatHeygen({ status: 'pending' }).statut, 'en_cours');
  assert.equal(lireEtatHeygen({ status: 'processing' }).pourcent, 50);
  assert.deepEqual(lireEtatHeygen({ status: 'completed', video_url: 'https://x/v.mp4', duration: 61.5 }), { statut: 'prete', url: 'https://x/v.mp4', duree: 61.5 });
  assert.equal(lireEtatHeygen({ status: 'completed', video_url: 'http://x' }).statut, 'echec');
  assert.equal(lireEtatHeygen({ status: 'completed' }).statut, 'echec');
  const e = lireEtatHeygen({ status: 'failed', failure_code: 'x'.repeat(200) });
  assert.equal(e.statut, 'echec');
  assert.match(e.erreur, /Rien n’est compté/);
  assert.ok(e.erreur.length < 200);
});

test('erreurHeygen : messages lisibles, crédits insuffisants distingués, jamais la réponse brute', () => {
  assert.match(erreurHeygen(401, null).message, /HEYGEN_API_KEY/);
  assert.match(erreurHeygen(402, { error: { code: 'insufficient_credit' } }).message, /crédits API/);
  assert.match(erreurHeygen(402, { error: { code: 'usage_limit_reached' } }).message, /limite de dépense/);
  assert.equal(erreurHeygen(429, null).code, 'unavailable');
  assert.equal(erreurHeygen(409, null).code, 'unavailable');
  assert.ok(erreurHeygen(500, { error: { message: 'secret interne' } }) instanceof ErreurIA);
  assert.ok(!/secret interne/.test(erreurHeygen(500, { error: { message: 'secret interne' } }).message));
});

test('etatSimule, catalogueDe, nomFichierVideo', () => {
  assert.equal(etatSimule(0, 100).pourcent, 16);
  assert.equal(etatSimule(0, DUREE_SIMULEE_MS).statut, 'prete');
  const c = catalogueDe([{ id: 'l1', name: 'Amha', preview_image_url: 'https://i/x.png' }, { id: 'l2' }, null], [{ voice_id: 'v1', name: 'Ma voix', language: 'French' }, { voice_id: 'v2', name: 'X', status: 'FAILED' }]);
  assert.deepEqual(c.avatars, [{ id: 'l1', nom: 'Amha', apercu: 'https://i/x.png' }]);
  assert.deepEqual(c.voix, [{ id: 'v1', nom: 'Ma voix', langue: 'French' }]);
  assert.equal(nomFichierVideo('ʿAbd : le chercheur !'), 'Abd-le-chercheur.mp4');
});

// ---------- Parcours complet en mode simulé, avec une base factice ----------
function baseFactice() {
  const donnees = new Map();
  const appliquer = (ancien = {}, patch, fusion) => {
    const r = fusion ? { ...ancien } : {};
    for (const [k, v] of Object.entries(patch)) {
      if (v?.constructor?.name === 'NumericIncrementTransform') r[k] = (Number(r[k]) || 0) + v.operand;
      else if (v?.constructor?.name === 'ServerTimestampTransform') r[k] = 'horodatage';
      else r[k] = v;
    }
    return r;
  };
  const doc = (chemin) => ({
    id: chemin.split('/').pop(), chemin,
    get: async () => ({ exists: donnees.has(chemin), id: chemin.split('/').pop(), data: () => donnees.get(chemin) }),
    set: async (v, o) => { donnees.set(chemin, appliquer(donnees.get(chemin), v, o?.merge)); },
  });
  let n = 0;
  const collection = (chemin) => ({
    doc: (id) => doc(`${chemin}/${id || `auto${++n}`}`),
    where: (champ, _op, valeurs) => ({ limit: () => ({ requete: { chemin, champ, valeurs } }) }),
  });
  const lireRequete = async ({ requete: q }) => ({ docs: [...donnees].filter(([c, v]) => c.startsWith(`${q.chemin}/`) && !c.slice(q.chemin.length + 1).includes('/') && q.valeurs.includes(v[q.champ]))
    .map(([c, v]) => ({ id: c.split('/').pop(), data: () => v })) });
  const get = async (x) => (x.requete ? lireRequete(x) : x.get());
  const db = { doc, collection,
    runTransaction: async (f) => f({ get, set: (r, v, o) => r.set(v, o) }) };
  return { db, donnees };
}
// Les requêtes factices doivent aussi répondre à .get() : on les enveloppe.
function avecGetSurRequetes(fab) {
  const { db } = fab; const col = db.collection;
  db.collection = (c) => { const k = col(c); const w = k.where; k.where = (...a) => { const r = w(...a); const l = r.limit; r.limit = (...b) => { const q = l(...b); q.get = () => lireDirect(fab, q); return q; }; return r; }; return k; };
  return fab;
}
const lireDirect = async ({ db, donnees }, q) => {
  const { chemin, champ, valeurs } = q.requete;
  return { docs: [...donnees].filter(([c, v]) => c.startsWith(`${chemin}/`) && !c.slice(chemin.length + 1).includes('/') && valeurs.includes(v[champ])).map(([c, v]) => ({ id: c.split('/').pop(), data: () => v })) };
};

const admin = { uid: 'u1', token: { email_verified: true, niveau: 3, nom: 'Amha Essai' } };
const script = { scenes: ['Et si ʿabd ne voulait pas dire esclave ?', mots(141)] }; // 9 + 141 = 150 mots = 1 minute

test('parcours simulé : état → catalogue → estimer → lancer (coût compté) → suivre → fiche privée ; aucun réseau', async () => {
  const fab = avecGetSurRequetes(baseFactice());
  const t0 = 1_800_000_000_000;
  const appel = (data, auth = admin, maintenant = t0) => gererVideo({ auth, data }, { cle: '', db: fab.db, bucket: null, maintenant });
  const globalFetch = globalThis.fetch; globalThis.fetch = () => { throw new Error('aucun réseau en mode simulé'); };
  try {
    const e = await appel({ mode: 'etat' });
    assert.deepEqual([e.simule, e.ouvert, e.plafond, e.utilise, e.reste, e.enCoursId], [true, true, 15, 0, 15, '']);
    assert.equal((await appel({ mode: 'catalogue' })).avatars.length, 2);

    const est = await appel({ mode: 'estimer', ...script });
    assert.equal(est.cout, 4.83); assert.equal(est.autorise, true); assert.equal(est.reste, 15);
    await assert.rejects(appel({ mode: 'lancer', ...script, coutConfirme: 1 }), /prix a changé/);
    assert.equal((await appel({ mode: 'etat' })).utilise, 0, 'rien n’est compté quand la confirmation ne correspond pas');

    const l = await appel({ mode: 'lancer', ...script, coutConfirme: est.cout, titre: 'ʿAbd', avatarId: 'simule-avatar-1', voiceId: 'simule-voix-1' });
    assert.equal(l.simule, true);
    const e2 = await appel({ mode: 'etat' });
    assert.deepEqual([e2.utilise, e2.reste, e2.videos, e2.enCoursId], [4.83, 10.17, 1, l.id]);
    await assert.rejects(appel({ mode: 'lancer', ...script, coutConfirme: est.cout }), /déjà en préparation/);

    const s1 = await appel({ mode: 'suivre', id: l.id }, admin, t0 + 1000);
    assert.equal(s1.statut, 'en_cours'); assert.ok(s1.pourcent >= 15 && s1.pourcent < 100);
    const s2 = await appel({ mode: 'suivre', id: l.id }, admin, t0 + DUREE_SIMULEE_MS + 1);
    assert.equal(s2.statut, 'prete'); assert.ok(s2.ficheId);
    const fiche = fab.donnees.get(`biblio/${s2.ficheId}`);
    assert.equal(fiche.type, 'video'); assert.equal(fiche.statut, 'privee'); assert.equal(fiche.proposeParUid, 'u1'); assert.equal(fiche.fichier, null);
    const s3 = await appel({ mode: 'suivre', id: l.id }, admin, t0 + 99999);
    assert.equal(s3.ficheId, s2.ficheId, 'une seule fiche, même si on relit la vidéo');
    assert.equal([...fab.donnees.keys()].filter((c) => c.startsWith('biblio/')).length, 1);
    assert.equal((await appel({ mode: 'etat' })).enCoursId, '');
  } finally { globalThis.fetch = globalFetch; }
});

test('parcours simulé : le plafond de 15 $ refuse la 4e vidéo, et un membre est refusé', async () => {
  const fab = avecGetSurRequetes(baseFactice());
  fab.donnees.set('atelierVideo/usage-2027-01', { cout: 10.2, appels: 2 });
  const t0 = Date.UTC(2027, 0, 15);
  const appel = (data, auth = admin) => gererVideo({ auth, data }, { cle: '', db: fab.db, bucket: null, maintenant: t0 });
  const est = await appel({ mode: 'estimer', ...script });
  assert.equal(est.reste, 4.8);
  assert.equal(est.autorise, false);
  assert.match(est.raison, /4,83 \$.*4,80 \$/);
  await assert.rejects(appel({ mode: 'lancer', ...script, coutConfirme: 4.83 }), /ne reste que 4,80/);
  assert.equal(fab.donnees.get('atelierVideo/usage-2027-01').cout, 10.2, 'refus : rien n’est compté');
  await assert.rejects(appel({ mode: 'estimer', ...script }, { uid: 'm', token: { email_verified: true } }), /réservées aux admins/);
  await assert.rejects(appel({ mode: 'estimer', ...script }, null), /Connecte-toi/);
});

test('la clé HeyGen n’est jamais dans le dépôt : secret Firebase seulement ; aucune dépendance ajoutée', () => {
  const index = readFileSync(new URL('../functions/index.js', import.meta.url), 'utf8');
  const sources = ['atelier-video.js', 'atelier-video-outils.js'].map((f) => readFileSync(new URL(`../functions/${f}`, import.meta.url), 'utf8')).join('\n');
  assert.match(index, /defineSecret\('HEYGEN_API_KEY'\)/);
  assert.ok(!/x-api-key['"]?:\s*['"][A-Za-z0-9]/i.test(sources));
  const pkg = JSON.parse(readFileSync(new URL('../functions/package.json', import.meta.url), 'utf8'));
  assert.deepEqual(Object.keys(pkg.dependencies).sort(), ['firebase-admin', 'firebase-functions', 'web-push']);
});
