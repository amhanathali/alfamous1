#!/usr/bin/env node
// Vérifie que chaque verset a chez Quran Foundation exactement un fichier par mot : le dernier existe, le suivant non.
// Rien n'est téléchargé (requêtes HEAD). Environ 5 minutes.
//   node scripts/mots-audio-verifier.mjs
import { readFile } from 'node:fs/promises';
import { FUSIONS, adresseFichier } from '../src/js/mots-audio-outils.js';

async function statut(adresse) {
  for (let essai = 1; ; essai++) {
    const r = await fetch(adresse, { method: 'HEAD' }).catch(() => null);
    if (r && [200, 403, 404].includes(r.status)) return r.status;
    if (essai === 5) throw new Error(`${adresse} : ${r?.status ?? 'injoignable'}`);
    await new Promise((suite) => setTimeout(suite, 1000 * essai));
  }
}
const versets = [];
for (let s = 1; s <= 114; s++) {
  const mots = JSON.parse(await readFile(new URL(`../donnees/mots/${String(s).padStart(3, '0')}.json`, import.meta.url))).versets;
  for (const [v, liste] of Object.entries(mots)) versets.push([s, Number(v), liste.length - (`${s}:${v}` in FUSIONS ? 1 : 0)]);
}
let i = 0;
const ecarts = [];
await Promise.all(Array.from({ length: 8 }, async () => {
  while (i < versets.length) {
    const [s, v, n] = versets[i++];
    const [dernier, apres] = await Promise.all([statut(adresseFichier(s, v, n)), statut(adresseFichier(s, v, n + 1))]);
    if (dernier !== 200 || apres === 200) ecarts.push(`${s}:${v} (${n} mots)`);
  }
}));
console.log(`${versets.length} versets ; écarts : ${ecarts.join(', ') || 'aucun'}`);
