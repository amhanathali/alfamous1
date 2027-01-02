// Liste unique des services (lot J, étape 1, 14 déc. 2026) : les lignes de l'accueil, le menu ☰ et le pied de page viennent de la même liste.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SERVICES, ACCUEIL_CARTES, ACCUEIL_BLOCS, accueilHtml, serviceDAdresse, permis, estActif, menuHtml, piedHtml,
  RUBRIQUES, PIED, rubriqueCourante, serviceOuvert, arianeHtml } from '../src/js/services.js';

const liens = (html) => [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
const visiteur = { niveau: 0, connecte: false };
const membre = { niveau: 1, connecte: true };
const modo = { niveau: 2, connecte: true };
const admin = { niveau: 3, connecte: true };

test('chaque service a une icône, un titre et une adresse unique', () => {
  const adresses = new Set();
  for (const s of SERVICES) {
    assert.ok(s.ico && s.titre && s.adr.startsWith('#/'), s.titre);
    assert.ok(!adresses.has(s.adr), `adresse en double : ${s.adr}`);
    adresses.add(s.adr);
  }
});

test('chaque service est dans une rubrique ; le menu et le pied ne citent que des services', () => {
  const connues = new Set(SERVICES.map((s) => s.adr));
  for (const a of [...RUBRIQUES.flatMap((r) => r.cmds), ...PIED]) assert.ok(connues.has(a), a);
  for (const s of SERVICES) assert.ok(RUBRIQUES.some((r) => r.cmds.includes(s.adr)), `${s.titre} sans rubrique`);
  for (const etat of [visiteur, membre, modo, admin]) {
    const menu = new Set(liens(menuHtml(etat)));
    for (const s of SERVICES.filter((x) => permis(x, etat.niveau) && !(x.verrou && etat.niveau < 1))) assert.ok(menu.has(s.adr), `${s.titre} absent du menu (niveau ${etat.niveau})`);
    for (const h of liens(accueilHtml(etat)).filter((a) => a !== '#/aide/faq?pourquoi')) assert.ok(menu.has(serviceDAdresse(h).adr), `accueil hors menu : ${h}`);
  }
});

test('huit rubriques, calées sur l\'accueil, chaque page dans une seule', () => {
  assert.deepEqual(RUBRIQUES.map((r) => r.nom), ['Chercher et lire', 'Interpréter', 'Écrire et créer', 'Partager', 'Apprendre l’arabe',
    'Mon compte et réglages', 'Comprendre', 'Modération']);
  const cmds = RUBRIQUES.flatMap((r) => r.cmds);
  assert.deepEqual([...cmds].sort(), SERVICES.map((s) => s.adr).sort(), 'aucune perdue, aucune en double');
  for (const [nom] of ACCUEIL_BLOCS) assert.ok(RUBRIQUES.some((r) => r.nom === nom), nom);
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

const lignesAccueil = [...ACCUEIL_CARTES, ...ACCUEIL_BLOCS.flatMap(([, l]) => l)];

test('accueil : deux cartes, « Je peux aussi… », trois blocs dans l\'ordre de la maquette', () => {
  const h = accueilHtml(membre);
  assert.deepEqual(ACCUEIL_CARTES.map(([a, t]) => [a, t]), [['#/apprendre', 'Apprendre l’arabe'], ['#/sourates', 'Lire le Coran']]);
  assert.deepEqual([...h.matchAll(/<h3>([^<]+)<\/h3>/g)].map((m) => m[1]), ['Interpréter', 'Écrire et créer', 'Partager']);
  assert.deepEqual(ACCUEIL_BLOCS.map(([, l]) => l.length), [5, 4, 4]);
  assert.match(h, /Je peux aussi…<\/h2>\s*<p>interpréter le Coran et partager ce que je trouve\.<\/p>\s*<p><a href="#\/aide\/faq\?pourquoi">Pourquoi moi aussi \? Voir la FAQ<\/a>/);
  assert.deepEqual(liens(h).filter((a) => a !== '#/aide/faq?pourquoi'), lignesAccueil.map(([a]) => a));
  for (const [a] of lignesAccueil) assert.ok(serviceDAdresse(a), a);
});

test('accueil : le visiteur voit les lignes de membre avec un cadenas, jamais un lien', () => {
  const v = accueilHtml(visiteur);
  for (const a of ['#/atelier', '#/notes', '#/atelier?projets']) assert.ok(!liens(v).includes(a), a);
  assert.equal((v.match(/<button type="button" class="acc-ligne" data-compte="connexion"/g) || []).length, 4);
  assert.doesNotMatch(accueilHtml(membre), /data-compte=/);
  assert.match(accueilHtml({ niveau: 0, connecte: true }), /data-compte="verifier"/);
});

test('une seule entrée « Discussions », et plus aucun « Forum » (C2, décision 7)', () => {
  const menu = menuHtml(admin);
  assert.equal((menu.match(/href="#\/discussions"/g) || []).length, 1);
  assert.doesNotMatch(menu + accueilHtml(admin) + piedHtml(), /Forum/);
});

test('visiteur : « Créer mon compte » ; membre : non', () => {
  assert.match(accueilHtml(visiteur), /data-compte="inscription"/);
  assert.doesNotMatch(accueilHtml(membre), /data-compte="inscription"/);
  assert.match(menuHtml(visiteur), /data-compte="connexion"/);
});

test('menu : l\'entrée ouverte est marquée ; pastille Contact', () => {
  assert.match(menuHtml({ ...membre, hash: '#/lexique/رحم' }), /href="#\/lexique"[^>]*class="actif"/);
  assert.match(menuHtml({ ...membre, hash: '#/tafsir/2:255' }), /href="#\/tafsir\/versets"[^>]*class="actif"/);
  assert.doesNotMatch(menuHtml({ ...membre, hash: '#/tafsir/donnees' }), /href="#\/tafsir\/versets"[^>]*class="actif"/);
  assert.match(menuHtml({ ...membre, nbContact: 2 }), /href="#\/contact"[^>]*>(?:(?!<\/a>).)*<span class="onglet-nb">2<\/span>/);
  assert.ok(estActif(SERVICES.find((s) => s.adr === '#/discussions'), '#/discussion/abc'));
});

test('pied de page : une ligne « À propos, Aide, FAQ, Contact », puis « Partager »', () => {
  const p = piedHtml();
  assert.deepEqual(liens(p), ['#/apropos', '#/aide', '#/aide/faq', '#/contact']);
  assert.deepEqual(liens(p), PIED);
  assert.doesNotMatch(p, /<h3>|pied-verrou/);
  assert.match(p, /<p class="pied-partage"><button[^>]*data-partager="@page"/);
});

test('accueil : une icône par carte et par ligne, celle du menu quand la ligne mène à cette page', () => {
  const h = accueilHtml(membre);
  assert.equal((h.match(/class="acc-picto/g) || []).length, 15);
  assert.ok(h.includes(`aria-hidden="true">${SERVICES.find((s) => s.adr === '#/lexique').ico}</span><span class="acc-ligne-texte">Explorer`));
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
  assert.match(h, /<a href="#\/">Accueil<\/a> › <button[^>]*data-menu-ouvrir>Écrire et créer<\/button> › <span aria-current="page">Mes notes<\/span>/);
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

test('menu ☰ : la rubrique de la page ouverte, sinon Chercher et lire', () => {
  const lex = { ...membre, hash: '#/lexique' };
  assert.deepEqual(ouvertesDe(menuHtml(lex)), ['interpreter']);
  // Origine gardée avant le 2 janv. 2027 (rubrique disparue) ou d'une autre page : oubliée.
  assert.deepEqual(ouvertesDe(menuHtml({ ...lex, origine: { adr: '#/lexique', id: 'lire' } })), ['interpreter']);
  assert.deepEqual(ouvertesDe(menuHtml({ ...lex, origine: { adr: '#/notes', id: 'ecrire' } })), ['interpreter']);
  assert.deepEqual(ouvertesDe(menuHtml({ ...membre, hash: '#/moi' })), ['compte']);
  assert.deepEqual(ouvertesDe(menuHtml({ ...membre, hash: '#/' })), ['chercher']);
  assert.equal(rubriqueCourante('#/projet/abc', 1), 'ecrire');
  // Ce que la personne ouvre ou referme.
  assert.deepEqual(ouvertesDe(menuHtml({ ...lex, ouverte: 'arabe' })), ['arabe']);
  assert.deepEqual(ouvertesDe(menuHtml({ ...lex, ouverte: null })), []);
  // Rubrique refermée : le total de ses pastilles sur son titre.
  assert.match(menuHtml({ ...membre, hash: '#/', nbContact: 2 }), /data-rubrique="comprendre"><summary>(?:(?!<\/summary>).)*tiroir-nb-famille">2</);
});

test('mêmes noms partout : « Les articles » et « Mes projets » ont leur entrée', () => {
  const menu = menuHtml(membre);
  assert.doesNotMatch(menu + accueilHtml(membre) + piedHtml(membre), /Les versets interprétés|Mon atelier|Mes audios|Mes vidéos|Mes sites|Mes ressources|Partager une ressource/);
  assert.equal(serviceOuvert('#/article/abc', 1)?.titre, 'Les articles');
  assert.equal(serviceOuvert('#/biblio?type=livre', 1)?.titre, 'La bibliothèque');
  assert.equal(serviceOuvert('#/projet/abc', 1)?.titre, 'Mes projets');
  assert.equal(serviceOuvert('#/atelier?projets', 1)?.titre, 'Mes projets');
  assert.equal(serviceOuvert('#/atelier?article=x', 1)?.titre, 'Atelier d’interprétation');
  assert.match(arianeHtml('#/biblio/proposer', 1), /Partager[\s\S]*Nouvelle ressource/);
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

test('Atelier d’interprétation : après « Apprendre à lire », visible du visiteur', () => {
  const i = SERVICES.findIndex((x) => x.adr === '#/atelier');
  assert.ok(i > 0);
  assert.equal(SERVICES[i - 1].adr, '#/apprendre');
  assert.ok(permis(SERVICES[i], 0));
  assert.ok(estActif(SERVICES[i], '#/atelier?article=abc'));
});
