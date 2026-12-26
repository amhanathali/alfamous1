// File d'attente hors connexion (robustesse, 7 déc. 2026) : registre sur l'appareil, motifs de refus, compteur.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { creerRegistre, messageRefus, libelleCompteur, NON_CONFIRME, registreChange, CLE_REGISTRE } from '../src/js/file-attente-outils.js';

const stockageMemoire = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };

test('registre : ajouter, marquer refusé, retirer ; le texte reste jusqu’au retrait', () => {
  const r = creerRegistre(stockageMemoire());
  const a = r.ajouter({ genre: 'note', libelle: 'Nouvelle note : essai', chemin: 'notes/x', texte: 'Mon texte' }, 1000);
  r.ajouter({ genre: 'commentaire', libelle: 'Commentaire sur 1:1', chemin: 'commentaires/y', texte: 'Autre' }, 2000);
  assert.deepEqual(r.compter(), { attente: 2, refuses: 0 });
  r.marquer(a.id, 'refuse', 'motif');
  assert.deepEqual(r.compter(), { attente: 1, refuses: 1 });
  const gardee = r.lire().find((e) => e.id === a.id);
  assert.equal(gardee.texte, 'Mon texte');
  assert.equal(gardee.erreur, 'motif');
  r.retirer(a.id);
  assert.equal(r.lire().length, 1);
});

test('registre : stockage illisible ou absent → liste vide, sans erreur', () => {
  const s = stockageMemoire(); s.setItem('alfamous-file-attente', '{pas du json');
  assert.deepEqual(creerRegistre(s).lire(), []);
  const r = creerRegistre(null);
  assert.deepEqual(r.lire(), []);
  r.ajouter({ libelle: 'x' }); // ne lève pas
});

test('motifs de refus lisibles', () => {
  assert.match(messageRefus({ code: 'permission-denied' }), /20 publications par heure/);
  assert.match(messageRefus({ code: 'not-found' }), /n’existe plus/);
  assert.match(messageRefus({ code: 'failed-precondition' }), /modifié ailleurs/);
  assert.match(messageRefus(new Error('boum')), /boum/);
  assert.match(NON_CONFIRME, /non confirmé/);
});

test('compteur de l’en-tête', () => {
  assert.equal(libelleCompteur({ attente: 0, refuses: 0 }), '');
  assert.equal(libelleCompteur({ attente: 2, refuses: 0 }), '2 en attente d’envoi');
  assert.equal(libelleCompteur({ attente: 1, refuses: 2 }), '1 en attente d’envoi · 2 refusés');
});

test('deux onglets : le nouvel onglet retire l’entrée de l’ancien, l’ancien relit son compteur', () => {
  const commun = stockageMemoire(); // même localStorage pour les deux onglets
  const ancien = creerRegistre(commun);
  const nouveau = creerRegistre(commun);
  const e = ancien.ajouter({ genre: 'note', libelle: 'Note', chemin: 'notes/x', texte: 'T' });
  assert.equal(libelleCompteur(ancien.compter()), '1 en attente d’envoi');
  nouveau.retirer(e.id); // le nouvel onglet a envoyé l'écriture à sa place
  assert.equal(libelleCompteur(ancien.compter()), '', 'le compteur revient à zéro');
  assert.equal(registreChange({ key: CLE_REGISTRE }), true, 'l’ancien onglet est averti par « storage »');
  assert.equal(registreChange({ key: null }), true);
  assert.equal(registreChange({ key: 'autre-cle' }), false);
});

test('file-attente.js relit le compteur quand un autre onglet change le registre', () => {
  const src = readFileSync(new URL('../src/js/file-attente.js', import.meta.url), 'utf8');
  assert.match(src, /addEventListener\('storage',[^\n]*registreChange\(ev\)[^\n]*majCompteur\(\)/);
});
