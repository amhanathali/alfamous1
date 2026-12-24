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
    for (const s of SERVICES.filter((x) => permis(x, etat.niveau) && x.menu !== false)) assert.ok(menu.has(s.adr), `${s.titre} absent du menu (niveau ${etat.niveau})`);
    for (const h of liens(tuilesHtml({ ...etat, comptes: { biblio: 1 } }))) assert.ok(menu.has(h), `tuile hors menu : ${h}`);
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

test('La bibliothèque : une seule entrée pour toutes les ressources, avec « N à moi »', () => {
  // La bibliothèque est toujours là ; son nombre (« à moi ») n'apparaît que s'il y a quelque chose.
  assert.ok(liens(tuilesHtml(membre)).includes('#/biblio'));
  assert.doesNotMatch(tuilesHtml({ ...membre, comptes: { biblio: 0 } }), /à moi/);
  assert.match(tuilesHtml({ ...membre, comptes: { biblio: 2 } }), /class="acc-nb">2 à moi</);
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
  assert.equal(t('#/biblio?type=livre'), 'La bibliothèque', 'les livres sont dans La bibliothèque');
  assert.equal(t('#/biblio/livre/abc'), 'La bibliothèque');
  assert.equal(t('#/tafsir/donnees/recitation'), 'Ma récitation');
  assert.equal(t('#/contact?onglet=valider'), 'À valider');
  assert.equal(t('#/contact?onglet=valider', 1), 'Contact', 'membre : À valider réservé aux modérateurs');
  const h = arianeHtml('#/notes', 1);
  assert.match(h, /<a href="#\/">Accueil<\/a> › <button[^>]*data-menu-ouvrir>Écrire et échanger<\/button> › <span aria-current="page">Mes notes<\/span>/);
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

// Menu ☰ en sections dépliables (21 déc. 2026) : tout est ouvert, sauf « Réglages et aide » (ouverte avec sa page).
test('menu ☰ : trois verbes ; sections fermées sauf celle de la page ouverte', () => {
  const ouvertes = (m) => [...m.matchAll(/<details class="tiroir-famille" data-famille="(\w+)" open>/g)].map((x) => x[1]);
  const notes = { niveau: 1, connecte: true, hash: '#/notes' };
  assert.deepEqual(ouvertes(menuHtml(notes)), ['autres']);
  assert.equal((menuHtml(notes).match(/<details class="tiroir-famille"/g) || []).length, 5, 'membre : cinq familles (sans Modération)');
  assert.deepEqual(ouvertes(menuHtml({ ...notes, hash: '#/' })), [], 'accueil : tout fermé');
  assert.deepEqual(Object.values(FAMILLES).slice(0, 2), ['📖 Lire', '✍️ Écrire et échanger']);
  // Réglages et Info+ sont séparés ; Info+ réunit À propos, Aide, FAQ et Contact.
  assert.equal(FAMILLES.reglages, '⚙️ Réglages');
  assert.equal(FAMILLES.aide, 'ℹ️ Info+');
  assert.deepEqual(SERVICES.filter((s) => s.f === 'aide').map((s) => s.titre), ['À propos', 'Aide', 'FAQ', 'Contact']);
  // Ce que la personne ouvre ou replie est gardé ; une section peut être repliée même sur sa page.
  assert.deepEqual(ouvertes(menuHtml({ ...notes, ouvertes: ['coran'] })), ['coran', 'autres']);
  assert.deepEqual(ouvertes(menuHtml({ ...notes, repliees: ['autres'] })), []);
  // Section repliée : le total de ses pastilles sur son titre.
  assert.match(menuHtml({ niveau: 1, connecte: true, hash: '#/', nbContact: 2 }), /data-famille="aide"><summary>.*?<span class="onglet-nb tiroir-nb-famille">2<\/span><\/summary>/);
});

test('structure des pages : mêmes noms partout, une seule bibliothèque, plus de « Partager une ressource » au menu', () => {
  const menu = menuHtml(membre);
  assert.match(menu, />Les interprétations</);
  assert.doesNotMatch(menu + tuilesHtml(membre) + piedHtml(), /Les versets interprétés|Mon atelier|Mes livres|Mes audios|Mes vidéos|Mes sites|Mes ressources|Partager une ressource/);
  assert.ok(!liens(menu).includes('#/biblio/proposer'));
  // La page existe toujours : fil d'Ariane et récents la connaissent.
  assert.equal(SERVICES.find((s) => s.adr === '#/biblio/proposer')?.menu, false);
  // La bibliothèque est marquée ouverte pour ses types (audio, vidéo, site), pas pour Mes livres.
  for (const h of ['#/biblio', '#/biblio?type=audio', '#/biblio?type=video', '#/biblio?type=site']) {
    assert.match(menuHtml({ ...membre, hash: h }), /href="#\/biblio"[^>]*class="actif"/, h);
  }
  assert.match(menuHtml({ ...membre, hash: '#/biblio?type=livre' }), /href="#\/biblio"[^>]*class="actif"/);
  const t = tuilesHtml(membre);
  for (const nom of ['📖 Lire', '✍️ Écrire et échanger']) assert.ok(t.includes(`<h2>${nom}</h2>`), nom);
});

// ---------- Récents du menu ☰ (19 déc. 2026) ----------
import { noterRecent, recentsServices, recentsHtml, fusionnerRecents, normaliserRecents, RECENTS_DEFAUT } from '../src/js/services.js';
const adrs = (l) => l.map((s) => s.adr);

test('récents : par défaut Notes, La bibliothèque, Lexique (membre)', () => {
  assert.deepEqual(adrs(recentsServices([], 1)), RECENTS_DEFAUT);
});

test('récents : visiteur sans « Mes notes » : défauts permis, complétés par des pages publiques jusqu\'à trois', () => {
  const l = adrs(recentsServices([], 0));
  assert.equal(l.length, 3);
  assert.ok(!l.includes('#/notes') && l.includes('#/biblio'));
  assert.ok(l.includes('#/lexique'));
  assert.ok(!l.includes('#/biblio/proposer'));
});

test('récents : la page ouverte passe en tête, sans doublon ; accueil et résultats ne comptent pas', () => {
  let h = noterRecent([], '#/lexique', 1, 100);
  h = noterRecent(h, '#/discussions', 1, 200);
  h = noterRecent(h, '#/lexique', 1, 300);
  assert.deepEqual(h.map((x) => x.a), ['#/lexique', '#/discussions']);
  assert.equal(h[0].t, 300);
  assert.deepEqual(noterRecent(h, '#/', 1), h);
  assert.deepEqual(noterRecent(h, '#/q/sabr', 1), h);
  // Déjà en tête : l'horodatage ne bouge pas (pas d'écriture inutile).
  assert.deepEqual(noterRecent(h, '#/lexique', 1, 999), h);
});

test('récents : l\'historique prime, les défauts complètent jusqu\'à trois, cinq au plus', () => {
  assert.deepEqual(adrs(recentsServices([{ a: '#/lexique', t: 5 }], 1)), ['#/lexique', '#/notes', '#/biblio']);
  const six = ['#/sourates', '#/lexique', '#/discussions', '#/discussions', '#/temoignages', '#/stats'].map((a, i) => ({ a, t: 100 - i }));
  assert.equal(recentsServices(six, 0).length, 5);
});

test('récents : fusion de deux appareils — la dernière ouverture de chaque page l\'emporte', () => {
  const telephone = [{ a: '#/notes', t: 300 }, { a: '#/lexique', t: 100 }];
  const ordinateur = [{ a: '#/lexique', t: 400 }, { a: '#/discussions', t: 200 }];
  assert.deepEqual(fusionnerRecents(telephone, ordinateur), [
    { a: '#/lexique', t: 400 }, { a: '#/notes', t: 300 }, { a: '#/discussions', t: 200 }]);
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

test('Articles : sous-page de La bibliothèque, sans entrée au menu', async () => {
  const { serviceOuvert } = await import('../src/js/services.js');
  assert.ok(!SERVICES.some((s) => s.titre === 'Articles'));
  for (const h of ['#/articles', '#/article/abc', '#/articles?famille=x']) assert.equal(serviceOuvert(h, 1)?.titre, 'La bibliothèque', h);
});

test('Atelier d’interprétation : famille Apprendre, après « Apprendre à lire », visible du visiteur', () => {
  const i = SERVICES.findIndex((x) => x.adr === '#/atelier');
  assert.ok(i > 0);
  assert.equal(SERVICES[i].f, 'apprendre');
  assert.equal(SERVICES[i - 1].adr, '#/apprendre');
  assert.ok(permis(SERVICES[i], 0));
  assert.ok(estActif(SERVICES[i], '#/atelier?article=abc'));
});
