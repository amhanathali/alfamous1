// Liste unique des services (lot J, étape 1, 14 déc. 2026) : tuiles, menu ☰ et pied de page viennent de la même liste.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SERVICES, FAMILLES, permis, estActif, tuilesHtml, menuHtml, piedHtml, texteCompte,
  RUBRIQUES, PIED, rubriqueCourante, serviceOuvert, arianeHtml } from '../src/js/services.js';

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

test('chaque service est dans une rubrique ; le menu et le pied ne citent que des services', () => {
  const connues = new Set(SERVICES.map((s) => s.adr));
  for (const a of [...RUBRIQUES.flatMap((r) => r.cmds), ...PIED.flatMap(([, l]) => l)]) assert.ok(connues.has(a), a);
  for (const s of SERVICES) assert.ok(RUBRIQUES.some((r) => r.cmds.includes(s.adr)), `${s.titre} sans rubrique`);
  for (const etat of [visiteur, membre, modo, admin]) {
    const menu = new Set(liens(menuHtml(etat)));
    for (const s of SERVICES.filter((x) => permis(x, etat.niveau) && !(x.verrou && etat.niveau < 1))) assert.ok(menu.has(s.adr), `${s.titre} absent du menu (niveau ${etat.niveau})`);
    for (const h of liens(tuilesHtml({ ...etat, comptes: { biblio: 1 } })).filter((a) => !(etat.niveau < 1 && SERVICES.some((s) => s.verrou && s.adr === a)))) assert.ok(menu.has(h), `tuile hors menu : ${h}`);
  }
});

test('huit rubriques, dans l\'ordre de la maquette', () => {
  assert.deepEqual(RUBRIQUES.map((r) => r.nom), ['Chercher', 'Étudier', 'Lire', 'Écrire et échanger', 'Apprendre l’arabe',
    'Mon compte et réglages', 'Comprendre', 'Modération']);
});

test('visiteur : commandes de membre grisées avec cadenas ; modération masquée sous son niveau', () => {
  const v = menuHtml(visiteur);
  for (const a of ['#/notes', '#/moi', '#/atelier?projets', '#/propositions', '#/biblio/proposer']) {
    assert.ok(!liens(v).includes(a), a);
    assert.ok(v.includes(`data-verrou="${a}"`), a);
  }
  assert.match(v, /tiroir-indice" hidden><p>[^<]+<\/p><button[^>]*data-compte="connexion"/);
  assert.match(menuHtml({ ...visiteur, indice: '#/notes' }), /data-verrou="#\/notes" aria-expanded="true"/);
  assert.doesNotMatch(v + menuHtml(membre), /data-rubrique="moderation"/);
  assert.ok(liens(menuHtml(modo)).includes('#/contact?onglet=valider') && !menuHtml(modo).includes('#/membres'));
  assert.ok(liens(menuHtml(admin)).includes('#/membres'));
  // Compte non vérifié (niveau 0) : cadenas aussi, mais on propose de vérifier le courriel.
  assert.match(menuHtml({ niveau: 0, connecte: true }), /data-compte="verifier"/);
});

test('tuiles : ni réglages ni aide (décision 6)', () => {
  const tuiles = liens(tuilesHtml({ ...admin, comptes: {} }));
  for (const s of SERVICES.filter((x) => x.f === 'reglages' || x.f === 'aide')) assert.ok(!tuiles.includes(s.adr), s.titre);
});

test('une seule entrée « Discussions », et plus aucun « Forum » (C2, décision 7)', () => {
  const menu = menuHtml(admin);
  assert.equal((menu.match(/href="#\/discussions"/g) || []).length, 1);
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
  assert.match(menuHtml({ ...membre, nbContact: 2 }), /href="#\/contact"[^>]*>(?:(?!<\/a>).)*<span class="onglet-nb">2<\/span>/);
  assert.ok(estActif(SERVICES.find((s) => s.adr === '#/discussions'), '#/discussion/abc'));
});

test('pied de page : quatre colonnes de commandes sans tuile à l\'accueil, puis « Partager »', () => {
  const p = piedHtml(membre);
  assert.deepEqual([...p.matchAll(/<h3>([^<]+)<\/h3>/g)].map((m) => m[1]), ['Comprendre', 'Apprendre l’arabe', 'Mes travaux', 'Mon compte']);
  assert.deepEqual(liens(p), PIED.flatMap(([, l]) => l));
  const tuiles = liens(tuilesHtml({ ...admin, comptes: { biblio: 1 } }));
  for (const a of liens(p)) assert.ok(!tuiles.includes(a), `${a} a déjà sa tuile`);
  assert.match(p, /<p class="pied-partage"><button[^>]*data-partager="@page"/);
  const v = piedHtml(visiteur);
  assert.ok(!liens(v).includes('#/moi') && /class="pied-verrou" data-compte="connexion"/.test(v));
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
  assert.match(h, /<a href="#\/">Accueil<\/a> › <button[^>]*data-menu-ouvrir>Étudier<\/button> › <span aria-current="page">Mes notes<\/span>/);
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

// Menu ☰ en rubriques : une seule ouverte (31 déc. 2026).
const ouvertesDe = (m) => [...m.matchAll(/<details class="tiroir-famille" data-rubrique="(\w+)" open>/g)].map((x) => x[1]);

test('menu ☰ : la rubrique d\'où la page a été ouverte, sinon la première qui la contient, sinon Chercher', () => {
  const lex = { ...membre, hash: '#/lexique' };
  assert.deepEqual(ouvertesDe(menuHtml(lex)), ['chercher']);
  assert.deepEqual(ouvertesDe(menuHtml({ ...lex, origine: { adr: '#/lexique', id: 'lire' } })), ['lire']);
  // Origine d'une autre page : oubliée.
  assert.deepEqual(ouvertesDe(menuHtml({ ...lex, origine: { adr: '#/notes', id: 'ecrire' } })), ['chercher']);
  assert.deepEqual(ouvertesDe(menuHtml({ ...membre, hash: '#/moi' })), ['compte']);
  assert.deepEqual(ouvertesDe(menuHtml({ ...membre, hash: '#/' })), ['chercher']);
  assert.equal(rubriqueCourante('#/projet/abc', 1), 'etudier');
  // Ce que la personne ouvre ou referme.
  assert.deepEqual(ouvertesDe(menuHtml({ ...lex, ouverte: 'arabe' })), ['arabe']);
  assert.deepEqual(ouvertesDe(menuHtml({ ...lex, ouverte: null })), []);
  // Rubrique refermée : le total de ses pastilles sur son titre.
  assert.match(menuHtml({ ...membre, hash: '#/', nbContact: 2 }), /data-rubrique="comprendre"><summary>(?:(?!<\/summary>).)*tiroir-nb-famille">2</);
});

test('mêmes noms partout : « Les articles » et « Mes projets » ont leur entrée', () => {
  const menu = menuHtml(membre);
  assert.doesNotMatch(menu + tuilesHtml(membre) + piedHtml(membre), /Les versets interprétés|Mon atelier|Mes audios|Mes vidéos|Mes sites|Mes ressources|Partager une ressource/);
  assert.equal(serviceOuvert('#/article/abc', 1)?.titre, 'Les articles');
  assert.equal(serviceOuvert('#/biblio?type=livre', 1)?.titre, 'La bibliothèque');
  assert.equal(serviceOuvert('#/projet/abc', 1)?.titre, 'Mes projets');
  assert.equal(serviceOuvert('#/atelier?projets', 1)?.titre, 'Mes projets');
  assert.equal(serviceOuvert('#/atelier?article=x', 1)?.titre, 'Atelier d’interprétation');
  assert.match(arianeHtml('#/biblio/proposer', 1), /Écrire et échanger[\s\S]*Nouvelle ressource/);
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

test('récents : l\'historique prime, les défauts complètent jusqu\'à trois, trois au plus', () => {
  assert.deepEqual(adrs(recentsServices([{ a: '#/lexique', t: 5 }], 1)), ['#/lexique', '#/notes', '#/biblio']);
  const six = ['#/sourates', '#/lexique', '#/discussions', '#/discussions', '#/temoignages', '#/stats'].map((a, i) => ({ a, t: 100 - i }));
  assert.equal(recentsServices(six, 0).length, 3);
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

test('Atelier d’interprétation : famille Apprendre, après « Apprendre à lire », visible du visiteur', () => {
  const i = SERVICES.findIndex((x) => x.adr === '#/atelier');
  assert.ok(i > 0);
  assert.equal(SERVICES[i].f, 'apprendre');
  assert.equal(SERVICES[i - 1].adr, '#/apprendre');
  assert.ok(permis(SERVICES[i], 0));
  assert.ok(estActif(SERVICES[i], '#/atelier?article=abc'));
});
