// Noms de thèmes doublés en arabe (30 déc. 2026) : « Ṣalāt (صلاة) ». Les 39 noms de la mise à jour 4 sont les données d'essai.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { htmlNom, texteNom, sansArabe } from '../src/js/themes-noms.js';
import { lireFichierCarte, ecrireFichierCarte, construireCarte } from '../src/js/themes-outils.js';
import { trouverNom, decouperSaisie, adresseCarteDepuis, nomsDeLaCarte, composesDeLaCarte, plierNom } from '../src/js/themes-index.js';
import { suggererCles, ajouterTexte } from '../src/js/suggestions-outils.js';
import { themesFiltres } from '../src/js/themes-table-outils.js';
import { groupesThemes, filtrerGroupes } from '../src/js/themes-selecteur-outils.js';
import { puceTheme, puceGrand, puces } from '../src/js/themes-puces.js';
import { ampouleTheme, ampouleGrand } from '../src/js/themes-ampoules.js';
import { analyserRequete } from '../src/js/recherche.js';

const lu = lireFichierCarte(readFileSync(new URL('./fixtures/carte-themes-mise-a-jour-4.txt', import.meta.url), 'utf8'));
const themes = Object.fromEntries(Object.entries(lu.themes).map(([k, t]) => [k, { ...t, desc: 'Une description.' }]));
const c = { themes, grands: { ...lu.grands } };
const sansAccents = (t) => t.normalize('NFD').replace(/[\u0300-\u036F]/g, '').replace(/[ʿʾ]/g, '').normalize('NFC'); // le latin seulement
const AR = /[\u0600-\u06FF]/;

test('le fichier de la mise à jour 4 : 39 thèmes et un grand thème, sans erreur', () => {
  assert.deepEqual(lu.erreurs, []);
  assert.equal(Object.keys(themes).length, 39);
  assert.equal(Object.keys(lu.grands).length, 1);
});

test('chaque nom est reconnu avec et sans l’arabe, avec et sans accents', () => {
  for (const [code, t] of Object.entries(themes)) {
    for (const forme of [t.nom, sansArabe(t.nom)]) {
      for (const saisie of [forme, sansAccents(forme)]) assert.equal(trouverNom(c, saisie)?.code, code, saisie);
    }
    assert.ok(!AR.test(sansArabe(t.nom)), sansArabe(t.nom));
  }
  assert.equal(sansArabe('Al-āḫira (الآخرة) : la mort et l\'après'), 'Al-āḫira : la mort et l\'après');
  assert.equal(sansArabe('Grand thème (provisoire)'), 'Grand thème (provisoire)'); // des parenthèses en français restent
  assert.equal(trouverNom(c, 'صلاة'), null); // l'arabe seul reste un mot à chercher
});

test('« Ibrahim جرم » : le thème et la racine', () => {
  assert.deepEqual(decouperSaisie(c, 'Ibrahim جرم'), { criteres: [{ genre: 'theme', code: 'ibr', texte: 'Ibrāhīm (إبراهيم)' }], reste: 'جرم' });
  assert.equal(adresseCarteDepuis(c, 'Ibrahim جرم'), `#/themes?q=${encodeURIComponent('جرم')}&t=ibr`);
  assert.equal(decouperSaisie(c, 'Ibrāhīm (إبراهيم) جرم').criteres[0].code, 'ibr');
});

test('suggestions et filtres : un nom à plusieurs mots se trouve sans son arabe', () => {
  const { themes: noms, grands } = nomsDeLaCarte(c);
  const s = suggererCles([], 'Hud et Ad', 9, { themes: noms, grands });
  assert.deepEqual(s.themes, ['Hūd (هود) et ʿĀd (عاد)']);
  assert.deepEqual(suggererCles([], 'Salat', 5, { themes: noms }).themes, ['Ṣalāt (صلاة)']); // une seule fois malgré les deux formes
  assert.ok(suggererCles([], 'صلاة', 4, { themes: noms }).themes.includes('Ṣalāt (صلاة)'));
  assert.deepEqual(themesFiltres(c, 'Hud et Ad'), ['hud']);
  const g = filtrerGroupes(groupesThemes(construireCarte({ themes: c.themes, grands: { ...c.grands, D: 'Récits' }, sourates: {}, versets: {} })), 'Hud et Ad');
  assert.deepEqual(g.flatMap((x) => x.themes.map((t) => t.code)), ['hud']);
});

test('champ principal : la ligne remplit le champ sans l’arabe, sans recherche en arabe ni doublon', () => {
  const texte = sansArabe('Ibrāhīm (إبراهيم)');
  const r = ajouterTexte('Ibra', 0, 4, texte, { composes: composesDeLaCarte(nomsDeLaCarte(c)) });
  assert.equal(r.valeur, 'Ibrāhīm');
  assert.notEqual(analyserRequete(r.valeur).langue, 'ar');
  const deja = ajouterTexte('Hūd et ʿĀd nuh', null, null, sansArabe('Hūd (هود) et ʿĀd (عاد)'), { composes: composesDeLaCarte(nomsDeLaCarte(c)) });
  assert.deepEqual(deja.retires, ['Hūd et ʿĀd']);
});

test('bascule : un seul mot une fois l’arabe ôté', () => {
  for (const code of ['ibr', 'nuh', 'yus', 'lut', 'sal']) assert.ok(!/\s/.test(sansArabe(themes[code].nom)), code);
  assert.ok(/\s/.test(sansArabe(themes.hud.nom)));
});

test('un nom s’écrit dans un seul span : un <bdi> n’est jamais enfant direct d’une puce', () => {
  const carte = { themes, grands: c.grands };
  const html = [...Object.keys(themes).map((k) => puceTheme(carte, k, { principal: true })), puceGrand(carte, 'L'), puces(carte, ['dau'], { grands: ['L'] })].join('');
  assert.ok(html.includes('<bdi'));
  assert.ok(!/class="puce-theme[^"]*"[^>]*>\s*<bdi/.test(html) && !/<\/bdi>\s*<\/a>/.test(html));
  assert.match(htmlNom('Nūḥ (نوح)'), /^<span class="nom-theme">Nūḥ \(<bdi class="police-ar">نوح<\/bdi>\)<\/span>$/);
  assert.equal(htmlNom('<i>'), '<span class="nom-theme">&lt;i&gt;</span>');
});

test('nom à plusieurs mots arabes suivi d’un nombre : toute la suite arabe est isolée', () => {
  assert.equal(`${htmlNom(themes.bim.nom)} 12`.includes('<bdi class="police-ar">بني إسرائيل</bdi>)</span> 12'), true);
  assert.equal(`${texteNom(themes.ahl.nom)} 12`.includes('\u2068أهل الكتاب\u2069)'), true);
});

test('ampoule au titre arabe : le titre va dans des attributs, sans balise', () => {
  const carte = { themes, grands: { L: { nom: lu.grands.L, desc: 'x' } }, refsTheme: new Map(), passageDe: () => null };
  for (const html of [ampouleTheme(carte, 'sal'), ampouleGrand(carte, 'L')]) {
    for (const attribut of html.match(/(aria-label|data-titre)="[^"]*"/g)) { assert.ok(!attribut.includes('<'), attribut); assert.ok(attribut.includes('\u2068'), attribut); }
  }
});

test('export puis import : les noms sont bruts et identiques', () => {
  const data = { grands: { ...lu.grands }, themes: lu.themes, sourates: {}, versets: {}, relu: {}, version: 5 };
  const texte = ecrireFichierCarte(data);
  assert.ok(!/[\u2066-\u2069<>]/.test(texte));
  const relu = lireFichierCarte(texte);
  assert.deepEqual(relu.themes, lu.themes);
  assert.deepEqual(relu.grands, lu.grands);
});

test('les anciens noms, sans arabe, marchent encore (la production garde la version 4 jusqu’à l’import)', () => {
  const v4 = { themes: { ibr: { nom: 'Ibrāhīm', grand: 'D' }, hud: { nom: 'Hūd et ʿĀd', grand: 'D' } }, grands: { D: 'Récits' } };
  assert.equal(trouverNom(v4, 'ibrahim')?.code, 'ibr');
  assert.equal(trouverNom(v4, 'Hud et Ad')?.code, 'hud');
  assert.equal(htmlNom('Ibrāhīm'), '<span class="nom-theme">Ibrāhīm</span>');
});

test('règle : aucun écran des thèmes n’écrit un nom de thème sans passer par themes-noms.js', () => {
  const dossier = new URL('../src/js/', import.meta.url);
  const fautes = [];
  for (const f of readdirSync(dossier).filter((x) => /^themes.*\.js$/.test(x))) {
    readFileSync(new URL(f, dossier), 'utf8').split('\n').forEach((l, i) => { if (/echapper\((?:T\.)?(nomGrand\(|[\w.?[\]]*\.nom\b)/.test(l)) fautes.push(`${f}:${i + 1}`); });
  }
  assert.deepEqual(fautes, []);
});

test('règle : les listes des fenêtres de correction ne débordent pas (le plus long nom ferait 467 px à 390 px)', () => {
  const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  assert.match(lire('src/css/themes.css'), /\.fenetre form\[data-th-form\] select \{ max-width: 100%; \}/);
  const dossier = new URL('../src/js/', import.meta.url);
  for (const f of readdirSync(dossier).filter((x) => /^themes.*\.js$/.test(x) && x !== 'themes-corriger.js')) {
    assert.ok(!lire(`src/js/${f}`).includes('<select'), `${f} : une liste hors des fenêtres de correction, à couvrir par la règle`);
  }
  const corriger = lire('src/js/themes-corriger.js');
  assert.match(corriger, /<form data-th-form>\$\{corps\}/); // toutes les fenêtres à listes passent par fenetreCorrection
});
