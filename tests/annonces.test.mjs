// Annonces « Alfamous » dans Contact et décisions de modération (functions/annonces-outils.js, 13 déc. 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  evenement, decision, jourMontreal, contenuAnnonce, idAnnonce, texteAnnonce, messageAnnonce, phraseDecision,
} from '../functions/annonces-outils.js';

const fil = (x = {}) => ({ publie: true, masque: null, nbVersions: 1, titre: 'Question', auteurNom: 'Tiziri', attente: true, ...x });

test('notes : nouveau, modifié, retiré ; compteurs et acceptation ne sont pas des modifications', () => {
  assert.equal(evenement('notes', null, fil()), 'nouveau');
  assert.equal(evenement('notes', fil({ publie: false }), fil()), 'nouveau');
  assert.equal(evenement('notes', null, fil({ publie: false })), null);
  assert.equal(evenement('notes', fil(), fil({ nbVersions: 2 })), 'modifie');
  assert.equal(evenement('notes', fil(), fil({ nbReponses: 3 })), null);
  assert.equal(evenement('notes', fil(), fil({ attente: false })), null);
  assert.equal(evenement('notes', fil(), fil({ publie: false })), 'retire');
  assert.equal(evenement('notes', fil(), fil({ masque: { par: 'modo' } })), 'retire');
  assert.equal(evenement('notes', fil(), null), 'retire');
});

test('articles : publication (en attente comprise), republication, retrait', () => {
  const a = (x = {}) => ({ statut: 'brouillon', titre: 'Le mot ṣabr', auteurNom: 'Yidir', republieLe: null, ...x });
  assert.equal(evenement('articles', a(), a({ statut: 'attente' })), 'nouveau');
  assert.equal(evenement('articles', a(), a({ statut: 'publie' })), 'nouveau');
  assert.equal(evenement('articles', a({ statut: 'attente' }), a({ statut: 'publie' })), null); // accepté
  assert.equal(evenement('articles', a({ statut: 'publie' }), a({ statut: 'publie', republieLe: 1000 })), 'modifie');
  assert.equal(evenement('articles', a({ statut: 'publie', republieLe: 1000 }), a({ statut: 'publie', republieLe: 1000, nbVersions: 3 })), null);
  assert.equal(evenement('articles', a({ statut: 'attente' }), a({ statut: 'retire' })), 'retire');
});

test('biblio : proposition, publication directe, modification, refus', () => {
  const b = (x = {}) => ({ statut: 'privee', type: 'livre', titre: 'Les Berbères', proposeParNom: 'Massinissa', nbVersions: 1, ...x });
  assert.equal(evenement('biblio', null, b({ statut: 'proposee' })), 'nouveau');
  assert.equal(evenement('biblio', b(), b({ statut: 'publiee' })), 'nouveau');
  assert.equal(evenement('biblio', b({ statut: 'proposee' }), b({ statut: 'publiee' })), null);
  assert.equal(evenement('biblio', b({ statut: 'publiee' }), b({ statut: 'publiee', nbVersions: 2 })), 'modifie');
  assert.equal(evenement('biblio', b({ statut: 'proposee' }), b({ statut: 'refusee' })), 'retire');
  assert.equal(evenement('inconnu', null, {}), null);
});

test('décisions : acceptation et refus des ajouts en attente', () => {
  assert.equal(decision('notes', fil(), fil({ attente: false, validation: {} })), 'accepte');
  assert.equal(decision('notes', fil(), fil({ publie: false, attente: false, refus: { motif: 'x' } })), 'refuse');
  assert.equal(decision('notes', fil(), fil({ publie: false })), null); // dépublié par son auteur
  assert.equal(decision('notes', fil({ attente: false }), fil({ attente: false, nbVersions: 2 })), null);
  assert.equal(decision('articles', { statut: 'attente' }, { statut: 'publie' }), 'accepte');
  assert.equal(decision('articles', { statut: 'attente' }, { statut: 'retire', refus: { motif: 'x' } }), 'refuse');
  assert.equal(decision('articles', { statut: 'attente' }, { statut: 'retire' }), null); // retiré par son auteur
  assert.equal(decision('biblio', { statut: 'proposee' }, { statut: 'publiee' }), 'accepte');
  assert.equal(decision('biblio', { statut: 'proposee' }, { statut: 'refusee' }), 'refuse');
  assert.equal(decision('biblio', { statut: 'privee' }, { statut: 'publiee' }), null);
  assert.equal(decision('notes', null, fil()), null);
});

test('jour à Montréal : la journée change à minuit heure de l\'Est', () => {
  assert.equal(jourMontreal(Date.UTC(2026, 11, 14, 4, 30)), '2026-12-13'); // 23 h 30 à Montréal
  assert.equal(jourMontreal(Date.UTC(2026, 11, 14, 5, 30)), '2026-12-14');
  assert.equal(jourMontreal({ toMillis: () => Date.UTC(2026, 11, 14, 12) }), '2026-12-14');
});

test('contenu, identifiant et texte des annonces', () => {
  const c = contenuAnnonce('articles', 'a1', { titre: 'Le mot ṣabr', auteurNom: 'Yidir', slug: 'le-mot-sabr' }, 'nouveau');
  assert.equal(c.objet, 'Nouvel article : « Le mot ṣabr »');
  assert.equal(c.lien, '#/article/le-mot-sabr');
  assert.equal(contenuAnnonce('articles', 'a1', { titre: 'T' }, 'modifie').objet, 'Article modifié : « T »');
  assert.equal(contenuAnnonce('notes', 'n1', { titre: 'Q', auteurNom: 'Tiziri' }, 'nouveau').lien, '#/discussion/n1');
  const b = contenuAnnonce('biblio', 'b1', { titre: 'Les Berbères', type: 'livre', proposeParNom: 'Massinissa' }, 'nouveau');
  assert.equal(b.objet, 'Nouveau livre dans Biblio : « Les Berbères »');
  assert.equal(b.auteurNom, 'Massinissa');
  assert.equal(idAnnonce('notes', 'n1', 'nouveau'), 'annonce~notes~n1~nouveau');
  assert.equal(idAnnonce('notes', 'n1', 'modifie', '2026-12-13'), 'annonce~notes~n1~2026-12-13');
  assert.equal(texteAnnonce(c, 'nouveau'), 'par Yidir');
  assert.equal(texteAnnonce(c, 'modifie', 1), 'par Yidir');
  assert.equal(texteAnnonce(c, 'modifie', 3), 'par Yidir · 3 fois aujourd\'hui');
});

test('message d\'annonce : public « Membres connectés », signé Alfamous, modifications du jour comptées', () => {
  const c = contenuAnnonce('notes', 'n1', fil(), 'modifie');
  const m1 = messageAnnonce({ type: 'notes', id: 'n1', genre: 'modifie', c, maintenant: 'T1' });
  assert.equal(m1.a, 1);
  assert.equal(m1.auteurNom, 'Alfamous');
  assert.equal(m1.auteurUid, null);
  assert.equal(m1.annonce.nb, 1);
  assert.equal(m1.annonce.source, 'notes/n1');
  assert.equal(m1.creeLe, 'T1');
  const m2 = messageAnnonce({ type: 'notes', id: 'n1', genre: 'modifie', c, ancien: m1, maintenant: 'T2' });
  assert.equal(m2.annonce.nb, 2);
  assert.equal(m2.creeLe, 'T1'); // date du premier message du jour
  assert.equal(m2.activiteLe, 'T2'); // remis en « non lu »
  assert.match(m2.texte, /2 fois aujourd'hui/);
  assert.ok(messageAnnonce({ type: 'notes', id: 'n1', genre: 'nouveau', c: { ...c, objet: 'x'.repeat(300) }, maintenant: 0 }).objet.length <= 140);
});

test('phrase de la notification de modération', () => {
  const c = contenuAnnonce('notes', 'n1', fil(), 'nouveau');
  assert.equal(phraseDecision(c, 'accepte'), 'a accepté la discussion « Question » , désormais visible de tous');
  assert.equal(phraseDecision(c, 'refuse', 'Texte protégé'), 'a refusé la discussion « Question » (motif : Texte protégé)');
  assert.equal(phraseDecision(c, 'refuse'), 'a refusé la discussion « Question »');
});
