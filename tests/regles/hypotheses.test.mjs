// Règles des hypothèses partagées et du statut de l'épreuve (lot G, 25 déc. 2026) : npm run test:regles
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { lotAvecLimite } from './limite.mjs';
import { doc, getDoc, getDocs, collection, query, where, setDoc, updateDoc, deleteDoc, serverTimestamp, setLogLevel, deleteField, writeBatch } from 'firebase/firestore';

setLogLevel('silent');
let env;
before(async () => { env = await initializeTestEnvironment({ projectId: 'demo-alfamous1', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8085 } }); });
after(async () => { await env?.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); });

const PROFILS = {
  membre: { uid: 'membre', name: 'Membre Essai', nom: 'Membre Essai', email_verified: true },
  autre: { uid: 'autre', name: 'Autre Membre', nom: 'Autre Membre', email_verified: true },
  nonVerifie: { uid: 'nv', name: 'Non Vérifié', nom: 'Non Vérifié', email_verified: false },
  modo: { uid: 'modo', name: 'Modo Essai', nom: 'Modo Essai', email_verified: true, niveau: 2 },
  admin: { uid: 'admin', name: 'Admin Essai', nom: 'Admin Essai', email_verified: true, niveau: 3 },
};
const db = (p) => { if (!p) return env.unauthenticatedContext().firestore(); const { uid, ...j } = PROFILS[p]; return env.authenticatedContext(uid, j).firestore(); };
const semer = (chemin, data) => env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), chemin), data));
const creer = (p, chemin, data) => { const d = db(p); return lotAvecLimite(d, p ? PROFILS[p].uid : null, (b) => b.set(doc(d, chemin), data)); };

// ---------- Hypothèses ----------
const A = 'جرم'; const B = 'سلم'; const [P, Q] = [A, B].sort();
const idDe = (uid) => `${uid}_${P}_${Q}`;
const nouvelle = (p = 'membre', extra = {}) => ({ uid: PROFILS[p].uid, auteurNom: PROFILS[p].name, racines: [P, Q], marque: 'proche', creeLe: serverTimestamp(), modifieLe: serverTimestamp(), ...extra });
const existante = (p = 'membre', extra = {}) => semer(`hypotheses/${idDe(PROFILS[p].uid)}`, { uid: PROFILS[p].uid, auteurNom: PROFILS[p].name, racines: [P, Q], marque: 'proche', creeLe: new Date('2026-12-20'), modifieLe: new Date('2026-12-20'), ...extra });

test('hypothèse : un membre crée la sienne (signée, paire triée, compteur dans le même lot)', async () => {
  await assertSucceeds(creer('membre', `hypotheses/${idDe('membre')}`, nouvelle()));
});
test('hypothèse : refus sans compte, non vérifié, ou au nom d\'un autre', async () => {
  await assertFails(creer(null, `hypotheses/${idDe('membre')}`, nouvelle()));
  await assertFails(creer('nonVerifie', `hypotheses/nv_${P}_${Q}`, nouvelle('nonVerifie')));
  await assertFails(creer('membre', `hypotheses/${idDe('membre')}`, nouvelle('membre', { uid: 'autre' })));
  await assertFails(creer('membre', `hypotheses/${idDe('membre')}`, nouvelle('membre', { auteurNom: 'Quelqu\'un d\'autre' })));
  await assertFails(creer('membre', `hypotheses/${idDe('autre')}`, nouvelle()));
});
test('hypothèse : paire non triée, identifiant qui ne correspond pas, marque inconnue, champ en trop → refus', async () => {
  await assertFails(creer('membre', `hypotheses/membre_${Q}_${P}`, nouvelle('membre', { racines: [Q, P] })));
  await assertFails(creer('membre', `hypotheses/membre_x_y`, nouvelle()));
  await assertFails(creer('membre', `hypotheses/${idDe('membre')}`, nouvelle('membre', { marque: 'synonyme' })));
  await assertFails(creer('membre', `hypotheses/${idDe('membre')}`, nouvelle('membre', { extra: 1 })));
  await assertFails(creer('membre', `hypotheses/membre_${P}_${P}`, nouvelle('membre', { racines: [P, P] })));
});
test('hypothèse : sans le compteur de limite, refus (comme un commentaire)', async () => {
  await assertFails(setDoc(doc(db('membre'), `hypotheses/${idDe('membre')}`), nouvelle()));
});
test('hypothèse : lecture réservée aux membres', async () => {
  await existante('membre');
  await assertSucceeds(getDoc(doc(db('autre'), `hypotheses/${idDe('membre')}`)));
  await assertSucceeds(getDocs(query(collection(db('autre'), 'hypotheses'), where('racines', 'array-contains', P))));
  await assertFails(getDoc(doc(db(null), `hypotheses/${idDe('membre')}`)));
  await assertFails(getDoc(doc(db('nonVerifie'), `hypotheses/${idDe('membre')}`)));
});
test('hypothèse : seul son auteur change sa marque, sans toucher au nom ni à la paire', async () => {
  await existante('membre');
  const chemin = `hypotheses/${idDe('membre')}`;
  await assertSucceeds(updateDoc(doc(db('membre'), chemin), { marque: 'opposé', modifieLe: serverTimestamp() }));
  await assertFails(updateDoc(doc(db('autre'), chemin), { marque: 'opposé', modifieLe: serverTimestamp() }));
  await assertFails(updateDoc(doc(db('admin'), chemin), { marque: 'opposé', modifieLe: serverTimestamp() }));
  await assertFails(updateDoc(doc(db('membre'), chemin), { auteurNom: 'Autre', modifieLe: serverTimestamp() }));
  await assertFails(updateDoc(doc(db('membre'), chemin), { racines: [P, 'x'], modifieLe: serverTimestamp() }));
  await assertFails(updateDoc(doc(db('membre'), chemin), { marque: 'nimporte', modifieLe: serverTimestamp() }));
});
test('hypothèse : retirée par son auteur ou par l\'administrateur, pas par un autre membre ni un modérateur', async () => {
  const chemin = `hypotheses/${idDe('membre')}`;
  await existante('membre'); await assertFails(deleteDoc(doc(db('autre'), chemin))); await assertFails(deleteDoc(doc(db('modo'), chemin)));
  await assertSucceeds(deleteDoc(doc(db('membre'), chemin)));
  await existante('membre'); await assertSucceeds(deleteDoc(doc(db('admin'), chemin)));
});

// ---------- Statut de l'épreuve (champ « epreuve » des interprétations du lexique) ----------
const lex = (extra = {}) => ({ type: 'lexique', cle: 'سلم', auteurUid: 'membre', auteurNom: 'Membre Essai', texte: 'Un sens', creeLe: new Date('2026-12-01'), modifieLe: null, nbVersions: 1, masque: null, ...extra });
const ep = (extra = {}) => ({ statut: 'provisoire', total: 127, etudies: 47, classes: 47, resistent: ['2:1'], par: 'Membre Essai', le: serverTimestamp(), ...extra });
const nouveauLex = (extra = {}) => ({ type: 'lexique', cle: 'سلم', auteurUid: 'membre', auteurNom: 'Membre Essai', texte: 'Un sens', creeLe: serverTimestamp(), modifieLe: null, nbVersions: 1, masque: null, ...extra });

test('épreuve : publier une interprétation avec un statut provisoire', async () => {
  await assertSucceeds(creer('membre', 'commentaires/c1', nouveauLex({ epreuve: ep() })));
});
test('épreuve : publier sans statut reste permis', async () => {
  await assertSucceeds(creer('membre', 'commentaires/c1', nouveauLex()));
});
test('épreuve : « éprouvé » refusé tant que tous les versets ne sont pas classés', async () => {
  await assertFails(creer('membre', 'commentaires/c1', nouveauLex({ epreuve: ep({ statut: 'eprouve' }) })));
  await assertSucceeds(creer('membre', 'commentaires/c1', nouveauLex({ epreuve: ep({ statut: 'eprouve', etudies: 127, classes: 127, resistent: [] }) })));
});
test('épreuve : forme refusée (nom d\'un autre, chiffres incohérents, trop de références, champ en trop, mauvais type)', async () => {
  await assertFails(creer('membre', 'commentaires/c1', nouveauLex({ epreuve: ep({ par: 'Autre Membre' }) })));
  await assertFails(creer('membre', 'commentaires/c1', nouveauLex({ epreuve: ep({ etudies: 200 }) })));
  await assertFails(creer('membre', 'commentaires/c1', nouveauLex({ epreuve: ep({ classes: 99 }) })));
  await assertFails(creer('membre', 'commentaires/c1', nouveauLex({ epreuve: ep({ resistent: Array.from({ length: 61 }, (_, i) => `2:${i + 1}`) }) })));
  await assertFails(creer('membre', 'commentaires/c1', nouveauLex({ epreuve: ep({ plus: 1 }) })));
  await assertFails(creer('membre', 'commentaires/c1', nouveauLex({ epreuve: 'éprouvé' })));
  await assertFails(creer('membre', 'commentaires/c1', nouveauLex({ type: 'son', cle: 'b', epreuve: ep() })));
});
test('épreuve : l\'auteur note le statut sans toucher au texte ; un autre membre ne le peut pas', async () => {
  await semer('commentaires/c1', lex());
  await assertSucceeds(updateDoc(doc(db('membre'), 'commentaires/c1'), { epreuve: ep() }));
  await assertSucceeds(updateDoc(doc(db('membre'), 'commentaires/c1'), { epreuve: ep({ statut: 'eprouve', etudies: 127, classes: 127, resistent: [] }) }));
  await assertFails(updateDoc(doc(db('autre'), 'commentaires/c1'), { epreuve: ep({ par: 'Autre Membre' }) }));
  await assertFails(updateDoc(doc(db('membre'), 'commentaires/c1'), { epreuve: ep({ statut: 'eprouve' }) }));
  await assertFails(updateDoc(doc(db('membre'), 'commentaires/c1'), { epreuve: ep(), texte: 'Autre texte' }));
});
test('épreuve : un texte modifié fait retomber « éprouvé » (statut retiré ou provisoire, jamais éprouvé)', async () => {
  const eprouve = { statut: 'eprouve', total: 4, etudies: 4, classes: 4, resistent: [], par: 'Membre Essai', le: new Date('2026-12-10') };
  const modifier = (extra) => {
    const d = db('membre'); const b = writeBatch(d);
    b.set(doc(d, 'commentaires/c1/versions/1'), { texte: 'Un sens', le: new Date('2026-12-01') });
    b.update(doc(d, 'commentaires/c1'), { texte: 'Un autre sens', modifieLe: serverTimestamp(), nbVersions: 2, ...extra });
    return b.commit();
  };
  await semer('commentaires/c1', lex({ epreuve: eprouve }));
  await assertFails(modifier({}));                         // le statut éprouvé resterait : refus
  await assertSucceeds(modifier({ epreuve: deleteField() })); // statut retiré
  await semer('commentaires/c1', lex({ epreuve: eprouve, nbVersions: 1, modifieLe: null, texte: 'Un sens' }));
  await env.withSecurityRulesDisabled((c) => deleteDoc(doc(c.firestore(), 'commentaires/c1/versions/1')));
  await assertSucceeds(modifier({ epreuve: ep() }));        // ou provisoire
});

test('épreuve : sens (400 au plus), vrais nombres, mis à l\'épreuve et éprouvé (corrections du 25 déc.)', async () => {
  const tout = { total: 127, etudies: 127, classes: 127 };
  await assertSucceeds(creer('membre', 'commentaires/c1', nouveauLex({ epreuve: ep({ ...tout, statut: 'mise', resistent: ['2:1'], nbResistent: 35, nbNeSaisPas: 2, sens: 'un sens' }) })));
  await env.clearFirestore();
  await assertFails(creer('membre', 'commentaires/c2', nouveauLex({ epreuve: ep({ sens: 'a'.repeat(401) }) })));
  await assertFails(creer('membre', 'commentaires/c3', nouveauLex({ epreuve: ep({ nbResistent: 500 }) })));
  await assertFails(creer('membre', 'commentaires/c4', nouveauLex({ epreuve: ep({ nbNeSaisPas: -1 }) })));
  await assertFails(creer('membre', 'commentaires/c5', nouveauLex({ epreuve: ep({ sens: 5 }) })));
  await assertFails(creer('membre', 'commentaires/c6', nouveauLex({ epreuve: ep({ statut: 'mise' }) })));                                   // pas tout classé
  await assertFails(creer('membre', 'commentaires/c7', nouveauLex({ epreuve: ep({ ...tout, statut: 'eprouve', resistent: ['2:1'] }) })));   // des versets résistent
  await assertFails(creer('membre', 'commentaires/c8', nouveauLex({ epreuve: ep({ ...tout, statut: 'eprouve', nbResistent: 35 }) })));
  await assertFails(creer('membre', 'commentaires/c9', nouveauLex({ epreuve: ep({ ...tout, statut: 'eprouve', nbNeSaisPas: 1 }) })));
  await assertSucceeds(creer('membre', 'commentaires/c10', nouveauLex({ epreuve: ep({ ...tout, statut: 'eprouve', resistent: [], nbResistent: 0, nbNeSaisPas: 0, sens: 'un sens' }) })));
});
test('hypothèse : retirer un document qui n\'existe pas est refusé pour un membre (le client ne l\'envoie jamais)', async () => {
  await assertFails(deleteDoc(doc(db('membre'), `hypotheses/${idDe('membre')}`)));
});
