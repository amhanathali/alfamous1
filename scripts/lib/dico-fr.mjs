// Dictionnaire français pour les « mots douteux » des livres (maquette docs/maquettes/livres-pdf-suite.html, vue 2).
// Source : dictionnaire « classique » de Grammalecte / Dicollecte (paquet npm dictionary-fr, licence MPL 2.0), au format
// Hunspell (racines + affixes). On en tire la liste de toutes les formes (suffixes développés, élisions l' d' qu' laissées
// au découpage des mots), en minuscules, une par ligne, triée : servie comme vendor/dico-fr/mots.txt, chargée à la demande.
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';

const lireFlags = (s) => (s ? s.match(/../g) || [] : []); // FLAG long : deux caractères par drapeau

export function developper(aff, dic) {
  const sfx = new Map(); let needaffix = '()'; let forbidden = '{}';
  const lignes = aff.split(/\r?\n/);
  for (let i = 0; i < lignes.length; i++) {
    const l = lignes[i].replace(/\s+#.*$/, '').trim();
    if (l.startsWith('NEEDAFFIX ')) needaffix = l.split(/\s+/)[1];
    if (l.startsWith('FORBIDDENWORD ')) forbidden = l.split(/\s+/)[1];
    const m = l.match(/^SFX\s+(\S+)\s+([YN])\s+(\d+)\s*$/);
    if (!m) continue;
    const regles = [];
    for (let k = 0; k < Number(m[3]); k++) {
      const p = lignes[++i].trim().split(/\s+/);
      const [ajout, flags] = (p[3] === '0' ? '' : p[3]).split('/');
      const cond = p[4] && p[4] !== '.' ? new RegExp(`${p[4]}$`) : null;
      regles.push({ strip: p[2] === '0' ? '' : p[2], ajout: ajout === '0' ? '' : (ajout || ''), flags: lireFlags(flags), cond });
    }
    sfx.set(m[1], regles);
  }
  const formes = new Set();
  const appliquer = (mot, flags, profondeur) => {
    for (const f of flags) {
      for (const r of sfx.get(f) || []) {
        if (r.cond && !r.cond.test(mot)) continue;
        if (r.strip && !mot.endsWith(r.strip)) continue;
        const nouveau = mot.slice(0, mot.length - r.strip.length) + r.ajout;
        if (r.flags.includes(forbidden)) continue;
        if (!r.flags.includes(needaffix)) formes.add(nouveau.toLowerCase());
        if (profondeur < 1 && r.flags.length) appliquer(nouveau, r.flags, profondeur + 1);
      }
    }
  };
  for (const ligne of dic.split(/\r?\n/).slice(1)) {
    if (!ligne || /^\s/.test(ligne)) continue;
    const brut = ligne.split(/\s/)[0];
    const j = brut.search(/\/(?=[^/]*$)/);
    const mot = j > 0 ? brut.slice(0, j) : brut; const flags = j > 0 ? lireFlags(brut.slice(j + 1)) : [];
    if (flags.includes(forbidden)) continue;
    if (!flags.includes(needaffix)) formes.add(mot.toLowerCase());
    appliquer(mot, flags, 0);
  }
  return [...formes].filter((m) => m && !/\s/.test(m)).sort();
}

// Fichier construit une fois (cache dans node_modules/.cache), refait si le paquet change.
export function fichierDicoFr(racine) {
  const src = join(racine, 'node_modules/dictionary-fr');
  const sortie = join(racine, 'node_modules/.cache/alfamous1/dico-fr-mots.txt');
  const t = Math.max(statSync(join(src, 'index.dic')).mtimeMs, statSync(join(src, 'index.aff')).mtimeMs);
  if (!existsSync(sortie) || statSync(sortie).mtimeMs < t) {
    mkdirSync(dirname(sortie), { recursive: true });
    writeFileSync(sortie, developper(readFileSync(join(src, 'index.aff'), 'utf8'), readFileSync(join(src, 'index.dic'), 'utf8')).join('\n'));
  }
  return sortie;
}
