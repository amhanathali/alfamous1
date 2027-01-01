// Page « Consignes » : comparaison avant/après, contrôle d'une mise à jour, identifiant et ordre d'une consigne ajoutée.
// Fonctions pures (tests/consignes-version.test.mjs).
import { LIMITE_CONSIGNE } from './consignes-outils.js';

export const GENRES = { commune: 'Règles communes (toujours ajoutées)', tache: 'Tâche (une seule à la fois)', ajout: 'Ajout (case facultative)' };

// Identifiant d'une consigne nouvelle : le titre sans accents, en minuscules, tirets (40 caractères au plus).
export function idConsigne(titre) {
  return String(titre ?? '').trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');
}

// Comparaison ligne à ligne (plus longue suite commune) : [{ t: '=' | '+' | '-', texte }].
export function comparer(avant, apres) {
  const a = String(avant ?? '').split('\n'); const b = String(apres ?? '').split('\n');
  const n = a.length; const m = b.length;
  const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const r = []; let i = 0; let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { r.push({ t: '=', texte: a[i] }); i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) r.push({ t: '-', texte: a[i++] });
    else r.push({ t: '+', texte: b[j++] });
  }
  while (i < n) r.push({ t: '-', texte: a[i++] });
  while (j < m) r.push({ t: '+', texte: b[j++] });
  return r;
}
export const nbChangements = (cmp) => ({ ajoutes: cmp.filter((x) => x.t === '+').length, retires: cmp.filter((x) => x.t === '-').length });

// Contrôle avant d'écrire. neuve : titre, genre et description demandés. Rend le message d'erreur, ou ''.
export function verifierMiseAJour({ texte, raison, neuve = false, genre, description, titre, id, idPris = false }) {
  if (!String(texte ?? '').trim()) return 'Le texte est vide.';
  if (texte.length > LIMITE_CONSIGNE) return `La consigne est trop longue : ${texte.length.toLocaleString('fr-CA')} caractères (${LIMITE_CONSIGNE.toLocaleString('fr-CA')} au plus).`;
  if (!titre || titre.length > 120) return 'Le titre doit faire de 1 à 120 caractères.';
  if (neuve) {
    if (!id) return 'Le titre doit contenir des lettres ou des chiffres.';
    if (idPris) return 'Une autre consigne porte déjà ce nom : change le titre.';
    if (!Object.keys(GENRES).includes(genre)) return 'Choisis le genre de la consigne.';
    if (String(description ?? '').length > 300) return 'La description est trop longue (300 caractères au plus).';
    return '';
  }
  const r = String(raison ?? '').trim();
  if (!r) return 'Dis en quelques mots pourquoi tu changes cette consigne.';
  if (r.length > 300) return 'La raison est trop longue (300 caractères au plus).';
  return '';
}

// Ordre d'une consigne nouvelle : après la dernière du même genre (0 à 100).
export const ordreSuivant = (liste, genre) => Math.min(100, Math.max(0, ...(liste || []).filter((c) => c.genre === genre).map((c) => c.ordre ?? 0)) + 1);
