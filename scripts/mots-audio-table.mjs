#!/usr/bin/env node
// Table de correspondance entre les mots d'Alfamous et les fichiers audio mot à mot de Quran Foundation
// (audio.qurancdn.com). Leur numérotation compte aussi les signes de pause : la table garde, par verset, les rangs
// sautés. Aucun son n'est téléchargé ni gardé ; on lit seulement la découpe des mots (api.quran.com).
//   node scripts/mots-audio-table.mjs → réécrit src/js/mots-audio-table.js et affiche les versets à exclure.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { FUSIONS, ABSENTS } from '../src/js/mots-audio-outils.js';

const racine = new URL('..', import.meta.url);
const sauts = {};
const exclus = [];
for (let s = 1; s <= 114; s++) {
  const f = String(s).padStart(3, '0');
  const mots = JSON.parse(await readFile(new URL(`donnees/mots/${f}.json`, racine))).versets;
  for (let page = 1; page;) {
    const r = await fetch(`https://api.quran.com/api/v4/verses/by_chapter/${s}?words=true&per_page=50&page=${page}`);
    if (!r.ok) throw new Error(`Sourate ${s}, page ${page} : ${r.status}`);
    const j = await r.json();
    for (const verset of j.verses) {
      const v = verset.verse_number;
      const qf = verset.words.filter((w) => w.char_type_name === 'word');
      const cle = `${s}:${v}`;
      const attendu = mots[v]?.length - (cle in FUSIONS ? 1 : 0);
      if (qf.length !== attendu) exclus.push(`${cle} (mots : ${mots[v]?.length} ici, ${qf.length} chez eux : FUSIONS)`);
      const absents = qf.flatMap((w, i) => (w.audio_url ? [] : [i]));
      if (String(absents) !== String(ABSENTS[cle] || [])) exclus.push(`${cle} (sans son, rangs ${absents} : ABSENTS)`);
      const prefixe = `wbw/${f}_${String(v).padStart(3, '0')}_`;
      let prec = 0;
      const manque = [];
      for (const w of qf) {
        if (!w.audio_url) { prec += 1; continue; }
        const k = Number(w.audio_url.slice(prefixe.length, -4));
        if (!w.audio_url.startsWith(prefixe) || !(k > prec)) throw new Error(`${s}:${v} : numérotation inattendue (${w.audio_url})`);
        for (let x = prec + 1; x < k; x++) manque.push(x);
        prec = k;
      }
      if (manque.length) sauts[`${s}:${v}`] = manque;
    }
    page = j.pagination.next_page;
  }
}
await writeFile(fileURLToPath(new URL('src/js/mots-audio-table.js', racine)),
  `// Fichier produit par scripts/mots-audio-table.mjs : ne pas modifier à la main.\n// « sourate:verset » → rangs que la numérotation des fichiers de Quran Foundation saute.\nexport const SAUTS = ${JSON.stringify(sauts)};\n`);
console.log(`${Object.keys(sauts).length} versets avec des rangs sautés.\nÉcarts non prévus (src/js/mots-audio-outils.js) :\n${exclus.join('\n') || 'aucun'}`);
