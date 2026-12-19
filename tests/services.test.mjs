// Liste unique des services (lot J, étape 1, 14 déc. 2026) : tuiles, menu ☰ et pied de page viennent de la même liste.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SERVICES, FAMILLES, permis, estActif, tuilesHtml, menuHtml, piedHtml, texteCompte } from '../src/js/services.js';

const liens = (html) => [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
const visiteur = { niveau: 0, connecte: false };
const membre = { niveau: 1, connecte: true };
const modo = { niveau: 2, connecte: true };
const admin = { niveau: 3, connecte: true };

test('chaque service a une famille connue, une icône, un titre et une adresse unique', () => {
  const adresses = new Set();
  for (const s of SERVICES) {
    assert.ok(FAMILLES[s.f], `${s.titre} : famille ${s.f}`);
    assert.ok(s.ico && s.titre && s.adr.startsWith('#/'), s.titre);
    assert.ok(!adresses.has(s.adr), `adresse en double : ${s.adr}`);
    adresses.add(s.adr);
  }
});

test('chaque service visible est dans le menu ☰ ; les tuiles en sont un sous-ensemble', () => {
  for (const etat of [visiteur, membre, modo, admin]) {
    const menu = new Set(liens(menuHtml(etat)));
    for (const s of SERVICES.filter((x) => permis(x, etat.niveau))) assert.ok(menu.has(s.adr), `${s.titre} absent du menu (niveau ${etat.niveau})`);
    for (const h of liens(tuilesHtml({ ...etat, comptes: { audio: 1, video: 1, site: 1 } }))) assert.ok(menu.has(h), `tuile hors menu : ${h}`);
  }
});

test('droits : rien de membre pour un visiteur, À valider pour les modérateurs, Membres pour les admins seulement', () => {
  const m = (etat) => liens(menuHtml(etat));
  assert.ok(!m(visiteur).includes('#/notes') && !m(visiteur).includes('#/moi'));
  assert.ok(m(membre).includes('#/notes') && !m(membre).includes('#/contact?onglet=valider'));
  assert.ok(m(modo).includes('#/contact?onglet=valider') && !m(modo).includes('#/membres'));
  assert.ok(m(admin).includes('#/membres'));
  // Compte non vérifié (niveau 0) : comme un visiteur.
  assert.ok(!liens(menuHtml({ niveau: 0, connecte: true })).includes('#/notes'));
});

test('réglages et aide : dans le menu, jamais en tuiles (décision 6)', () => {
  const tuiles = liens(tuilesHtml({ ...admin, comptes: {} }));
  for (const s of SERVICES.filter((x) => x.f === 'reglages' || x.f === 'aide')) assert.ok(!tuiles.includes(s.adr), s.titre);
  assert.ok(liens(menuHtml(visiteur)).includes('#/tafsir/donnees/traductions'), 'Choisir mes traductions');
});

test('une seule entrée « Discussions », et plus aucun « Forum » (C2, décision 7)', () => {
  const menu = menuHtml(admin);
  assert.equal((menu.match(/>Discussions</g) || []).length, 1);
  assert.doesNotMatch(menu + tuilesHtml(admin) + piedHtml(), /Forum/);
});

test('tuiles cachées tant qu\'elles sont vides ; elles reviennent dès qu\'il y a quelque chose', () => {
  assert.ok(!liens(tuilesHtml(membre)).includes('#/biblio?type=audio'));
  assert.ok(!liens(tuilesHtml({ ...membre, comptes: { audio: 0 } })).includes('#/biblio?type=audio'));
  assert.ok(liens(tuilesHtml({ ...membre, comptes: { audio: 2 } })).includes('#/biblio?type=audio'));
});

test('nombres : toujours ceux des données, rien d\'écrit en dur (C3)', () => {
  // Sans compteurs connus, aucune tuile ne porte de nombre.
  assert.doesNotMatch(tuilesHtml({ ...admin, comptes: {} }), /class="acc-nb">[^<]/);
  const html = tuilesHtml({ ...membre, comptes: { lexique: { total: 7, moi: 2 }, versets: { total: 1, moi: 0 }, notes: 3 } });
  assert.match(html, /7 définitions · dont 2 à moi/);
  assert.match(html, /1 interprétation</);
  assert.match(html, /class="acc-nb">3</);
  assert.equal(texteCompte('valider', 0), 'rien en attente');
  assert.equal(texteCompte('valider', 4), '4 en attente');
  assert.equal(texteCompte('lexique', { total: null }), '');
  // Aucun nombre dans la liste elle-même.
  assert.doesNotMatch(readFileSync(new URL('../src/js/services.js', import.meta.url), 'utf8'), /\bnb(Moi)?:\s*'/);
});

test('visiteur : tuile « Créer mon compte » ; membre : non', () => {
  assert.match(tuilesHtml(visiteur), /data-compte="inscription"/);
  assert.doesNotMatch(tuilesHtml(membre), /data-compte="inscription"/);
  assert.match(menuHtml(visiteur), /data-compte="connexion"/);
});

test('Apprendre à lire : repliée quand le parcours est fini, avec « rouvrir » (décision 5)', () => {
  assert.doesNotMatch(tuilesHtml(membre), /acc-replie/);
  assert.match(tuilesHtml({ ...membre, apprendreFini: true }), /acc-replie[\s\S]*data-apprendre-rouvrir/);
  assert.doesNotMatch(tuilesHtml({ ...membre, apprendreFini: true, apprendreOuvert: true }), /acc-replie/);
});

test('menu : l\'entrée ouverte est marquée ; pastille Contact', () => {
  assert.match(menuHtml({ ...membre, hash: '#/lexique/رحم' }), /href="#\/lexique"[^>]*class="actif"/);
  assert.match(menuHtml({ ...membre, hash: '#/tafsir/2:255' }), /href="#\/tafsir\/versets"[^>]*class="actif"/);
  assert.doesNotMatch(menuHtml({ ...membre, hash: '#/tafsir/donnees' }), /href="#\/tafsir\/versets"[^>]*class="actif"/);
  assert.match(menuHtml({ ...membre, nbContact: 2 }), /href="#\/contact"[\s\S]*?<span class="onglet-nb">2<\/span>/);
  assert.ok(estActif(SERVICES.find((s) => s.adr === '#/discussions'), '#/discussion/abc'));
});

test('pied de page : Comprendre, Apprendre, Parler', () => {
  const p = piedHtml();
  assert.deepEqual([...p.matchAll(/<h3>([^<]+)<\/h3>/g)].map((m) => m[1]), ['Comprendre', 'Apprendre', 'Parler']);
  for (const h of ['#/apropos', '#/aide', '#/aide/faq', '#/apprendre', '#/discussions', '#/contact']) assert.ok(liens(p).includes(h), h);
  assert.match(p, /Parler<\/h3>[\s\S]*data-partager="@page"[\s\S]*Partager cette page/, 'Partager cette page, colonne Parler');
});

// Lot J, étape 3 : le fil d'Ariane remplace les bandeaux de sous-pages.
test('fil d\'Ariane : page ouverte, sous-pages, droits', async () => {
  const { serviceOuvert, arianeHtml } = await import('../src/js/services.js');
  const t = (h, n = 3) => serviceOuvert(h, n)?.titre;
  assert.equal(t('#/'), undefined);
  assert.equal(t('#/q/112%3A1'), undefined);
  assert.equal(t('#/note/abc'), 'Mes notes');
  assert.equal(t('#/discussion/x'), 'Discussions');
  assert.equal(t('#/biblio/xyz'), 'La bibliothèque');
  assert.equal(t('#/biblio?type=livre'), 'Mes livres');
  assert.equal(t('#/biblio?type=livre', 0), 'La bibliothèque', 'visiteur : pas de « Mes livres »');
  assert.equal(t('#/tafsir/donnees/recitation'), 'Ma récitation');
  assert.equal(t('#/contact?onglet=valider'), 'À valider');
  assert.equal(t('#/contact?onglet=valider', 1), 'Contact', 'membre : À valider réservé aux modérateurs');
  const h = arianeHtml('#/notes', 1);
  assert.match(h, /<a href="#\/">Accueil<\/a> › <button[^>]*data-menu-ouvrir>Mon atelier<\/button> › <span aria-current="page">Mes notes<\/span>/);
  assert.match(arianeHtml('#/note/abc', 1), /<a href="#\/notes">Mes notes<\/a>/);
  assert.equal(arianeHtml('#/', 1), '');
});

// Lot J, étape 4 : les anciennes adresses du forum renvoient aux Discussions.
test('anciennes adresses #/forum et #/fil/<id> renvoyées', async () => {
  const { adresseDiscussions } = await import('../src/js/services.js');
  assert.equal(adresseDiscussions('#/forum'), '#/discussions');
  assert.equal(adresseDiscussions('#/forum?cle=112:1'), '#/discussions?cle=112:1');
  assert.equal(adresseDiscussions('#/fil/abc'), '#/discussion/abc');
  assert.equal(adresseDiscussions('#/fil/abc?q=peur'), '#/discussion/abc?q=peur');
  assert.equal(adresseDiscussions('#/discussions'), null);
  assert.equal(adresseDiscussions('#/forums'), null);
});

// Menu ☰ en sections dépliables (14 déc. 2026) : seule la famille de la page ouverte est dépliée.
test('menu ☰ : une section dépliable par famille, celle de la page ouverte dépliée', () => {
  const m = menuHtml({ niveau: 1, connecte: true, hash: '#/notes' });
  const ouvertes = [...m.matchAll(/<details class="tiroir-famille" data-famille="(\w+)" name="menu-familles" open>/g)].map((x) => x[1]);
  assert.deepEqual(ouvertes, ['atelier']);
  assert.equal((m.match(/<details class="tiroir-famille"/g) || []).length, 6, 'membre : six familles (sans Modération)');
  assert.deepEqual([...menuHtml({ niveau: 1, connecte: true, hash: '#/' }).matchAll(/ open>/g)], [], 'accueil : tout replié');
  // Une seule ouverte : celle que la personne a choisie l'emporte sur celle de la page ; '' = toutes repliées.
  const choix = menuHtml({ niveau: 1, connecte: true, hash: '#/notes', ouverte: 'aide' });
  assert.deepEqual([...choix.matchAll(/data-famille="(\w+)" name="menu-familles" open>/g)].map((x) => x[1]), ['aide']);
  assert.doesNotMatch(menuHtml({ niveau: 1, connecte: true, hash: '#/notes', ouverte: '' }), / open>/);
  assert.match(choix, /<details class="tiroir-famille" data-famille="atelier" name="menu-familles"><summary>/, 'même nom : exclusives dans le navigateur');
  // Section repliée : le total de ses pastilles sur son titre.
  assert.match(menuHtml({ niveau: 1, connecte: true, hash: '#/', nbContact: 2 }), /data-famille="aide" name="menu-familles"><summary>.*?<span class="onglet-nb tiroir-nb-famille">2<\/span><\/summary>/);
});

// ---------- Récents du menu ☰ (19 déc. 2026) ----------
import { noterRecent, recentsServices, recentsHtml, fusionnerRecents, normaliserRecents, RECENTS_DEFAUT } from '../src/js/services.js';
const adrs = (l) => l.map((s) => s.adr);

test('récents : par défaut Notes, Audio, Partager (membre)', () => {
  assert.deepEqual(adrs(recentsServices([], 1)), RECENTS_DEFAUT);
});

test('récents : visiteur sans « Mes notes » : défauts permis, complétés par des pages publiques jusqu\'à trois', () => {
  const l = adrs(recentsServices([], 0));
  assert.equal(l.length, 3);
  assert.ok(!l.includes('#/notes') && !l.includes('#/biblio?type=audio'));
  assert.ok(l.includes('#/biblio/proposer'));
});

test('récents : la page ouverte passe en tête, sans doublon ; accueil et résultats ne comptent pas', () => {
  let h = noterRecent([], '#/lexique', 1, 100);
  h = noterRecent(h, '#/articles', 1, 200);
  h = noterRecent(h, '#/lexique', 1, 300);
  assert.deepEqual(h.map((x) => x.a), ['#/lexique', '#/articles']);
  assert.equal(h[0].t, 300);
  assert.deepEqual(noterRecent(h, '#/', 1), h);
  assert.deepEqual(noterRecent(h, '#/q/sabr', 1), h);
  // Déjà en tête : l'horodatage ne bouge pas (pas d'écriture inutile).
  assert.deepEqual(noterRecent(h, '#/lexique', 1, 999), h);
});

test('récents : l\'historique prime, les défauts complètent jusqu\'à trois, cinq au plus', () => {
  assert.deepEqual(adrs(recentsServices([{ a: '#/lexique', t: 5 }], 1)), ['#/lexique', '#/notes', '#/biblio?type=audio']);
  const six = ['#/sourates', '#/lexique', '#/articles', '#/discussions', '#/temoignages', '#/stats'].map((a, i) => ({ a, t: 100 - i }));
  assert.equal(recentsServices(six, 0).length, 5);
});

test('récents : fusion de deux appareils — la dernière ouverture de chaque page l\'emporte', () => {
  const telephone = [{ a: '#/notes', t: 300 }, { a: '#/lexique', t: 100 }];
  const ordinateur = [{ a: '#/lexique', t: 400 }, { a: '#/articles', t: 200 }];
  assert.deepEqual(fusionnerRecents(telephone, ordinateur), [
    { a: '#/lexique', t: 400 }, { a: '#/notes', t: 300 }, { a: '#/articles', t: 200 }]);
  // Entrées invalides ignorées ; ancien format (adresses seules) toléré.
  assert.deepEqual(normaliserRecents(['#/notes', { a: 'http://x', t: 1 }, { a: '#/lexique' }, null]), [{ a: '#/notes', t: 0 }]);
});

test('récents : une page réservée n\'est jamais montrée à qui n\'y a pas droit', () => {
  assert.ok(!adrs(recentsServices([{ a: '#/membres', t: 2 }, { a: '#/notes', t: 1 }], 1)).some((a) => a === '#/membres'));
  assert.ok(adrs(recentsServices([{ a: '#/membres', t: 2 }], 3)).includes('#/membres'));
});

test('récents : html — section avec liens, page ouverte marquée ; rien si vide', () => {
  const h = recentsHtml(recentsServices([], 1), '#/notes');
  assert.match(h, /Récents/);
  assert.deepEqual(liens(h), RECENTS_DEFAUT);
  assert.match(h, /class="actif"/);
  assert.equal(recentsHtml([], ''), '');
});
