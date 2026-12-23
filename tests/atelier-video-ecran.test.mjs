// Atelier de posts, format « Vidéo » : fonctions pures du navigateur et règles de l'écran (src/js/atelier-video*.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  motsDe, dureeSec, coutVideo, mmss, scenesDepuisScript, totaux, sceneAvecArabe, problemesScript, promptVideoPourClaude, MOTS_MAX,
} from '../src/js/atelier-video-outils.js';
import * as serveur from '../functions/atelier-video-outils.js';

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const mots = (n) => Array.from({ length: n }, (_, i) => `mot${i}`).join(' ');

test('le calcul de durée et de coût affiché est le même que celui du serveur (qui fait foi)', () => {
  for (const n of [1, 9, 75, 150, 156, 400, 1500]) {
    assert.equal(dureeSec(n), serveur.dureeSec(n, serveur.CONFIG_VIDEO_DEFAUT), `durée ${n} mots`);
    assert.equal(coutVideo(dureeSec(n), 4.83), serveur.coutVideo(dureeSec(n), serveur.CONFIG_VIDEO_DEFAUT), `coût ${n} mots`);
  }
  assert.equal(MOTS_MAX, serveur.CONFIG_VIDEO_DEFAUT.motsMax);
  assert.equal(motsDe(' a  b\nc '), serveur.motsDe(' a  b\nc '));
});

test('scenesDepuisScript : un paragraphe par scène ; totaux et durée', () => {
  const s = scenesDepuisScript('Accroche.\n\nDéveloppement\nsur deux lignes.\r\n\r\n  \nFin ?');
  assert.deepEqual(s, ['Accroche.', 'Développement sur deux lignes.', 'Fin ?']);
  assert.deepEqual(totaux([mots(150)]), { mots: 150, sec: 60 });
  assert.deepEqual(totaux([]), { mots: 0, sec: 0 });
  assert.equal(mmss(62), '1 min 02 s');
  assert.equal(mmss(37), '37 s');
});

test('problemesScript : script vide, trop long (jamais coupé) ou avec de l’arabe signalé ; sinon rien', () => {
  assert.deepEqual(problemesScript(['Bonjour tout le monde.']), []);
  assert.match(problemesScript([])[0], /vide/);
  assert.match(problemesScript([' '])[0], /vide/);
  assert.match(problemesScript([mots(500), mots(500), mots(501)]).join(' '), /1501 mots.*pas coupé/);
  assert.match(problemesScript(['Le verset dit : فَبَشِّرْ عِبَادِ']).join(' '), /Scène 1 : l’avatar ne lit pas l’arabe/);
  assert.equal(sceneAvecArabe('ʿabd, ʿibād'), false, 'la translittération latine est permise');
});

test('promptVideoPourClaude : durée en mots, pas d’arabe, pas de verset inventé', () => {
  const p = promptVideoPourClaude({ titre: 'ʿAbd', texte: 'Mon texte', duree: 60 });
  assert.match(p, /environ 150 mots en tout \(60 secondes\)/);
  assert.match(p, /AUCUN texte arabe/);
  assert.match(p, /n'invente rien/);
  assert.match(p, /Titre : ʿAbd/);
  assert.match(p, /Mon texte$/);
});

test('écran vidéo : réservé à ce que le serveur autorise ; aucun alert/confirm ; coût confirmé par le serveur avant l’envoi', () => {
  const js = lire('src/js/atelier-video.js');
  assert.ok(!/\b(alert|confirm|prompt)\(/.test(js), 'jamais les fenêtres du navigateur');
  assert.match(js, /mode: 'estimer'/);
  assert.match(js, /mode: 'lancer'[\s\S]{0,80}coutConfirme: est\.cout/);
  const iEst = js.indexOf("mode: 'estimer'"); const iConf = js.indexOf('await confirmer(est)'); const iLancer = js.indexOf("mode: 'lancer'");
  assert.ok(iEst > 0 && iConf > iEst && iLancer > iConf, 'estimer, puis confirmer, puis lancer');
  assert.match(js, /if \(!ev\.valide \|\| pb\.length\)/, 'pas de génération sans validation');
  assert.ok(!/api\.heygen\.com|x-api-key|HEYGEN_API_KEY/i.test(js), 'aucune clé ni adresse HeyGen dans le navigateur');
});

test('le menu : « 4 · Résultat » reste grisé tant qu’aucune vidéo n’est lancée ; le format Vidéo est proposé', () => {
  const js = lire('src/js/atelier.js');
  assert.match(js, /k === 'resultat' && !\(etat\.format === 'video' && V\.ev\.videoId\)/);
  assert.match(js, /data-format="video">Vidéo/);
});

test('toute classe employée par l’écran vidéo a une règle', () => {
  const js = lire('src/js/atelier-video.js'); const css = lire('src/css/app.css');
  for (const c of new Set([...js.matchAll(/class="(atelier-[a-z-]+)/g)].map((m) => m[1]))) assert.match(css, new RegExp(`\\.${c}\\b`), `.${c}`);
});

test('la maquette docs/maquettes/atelier-video.html existe et le script de l’écran la suit (scènes, validation, coût confirmé)', () => {
  const m = lire('docs/maquettes/atelier-video.html');
  assert.match(m, /Je valide ce script/);
  assert.match(m, /Arrêter d’attendre/);
});
