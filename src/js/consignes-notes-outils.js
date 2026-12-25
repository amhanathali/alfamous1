// Atelier d'interprétation, lot 3b : les consignes se modifient depuis des notes privées de l'admin dont le titre commence
// par « Skill_ ». Fonctions pures (tests/consignes-notes.test.mjs) : titre → identifiant, note ↔ consigne sans perte de
// mise en forme (listes numérotées, lignes vides), comparaison avant/après, contrôle d'une mise à jour.
import { LIMITE_CONSIGNE } from './consignes-outils.js';

export const PREFIXE = 'Skill_';
export const GENRES = { commune: 'Règles communes (toujours ajoutées)', tache: 'Tâche (une seule à la fois)', ajout: 'Ajout (case facultative)' };

export const estSkill = (titre) => String(titre ?? '').trim().startsWith(PREFIXE);
export const titreConsigne = (titre) => String(titre ?? '').trim().slice(PREFIXE.length).replace(/^[\s_-]+/, '').trim();
export const titreDeNote = (titreConsigne_) => `${PREFIXE}${String(titreConsigne_ ?? '').trim()}`.slice(0, 140);

// Identifiant d'une consigne nouvelle : le titre sans accents, en minuscules, tirets (40 caractères au plus).
export function idConsigne(titre) {
  return titreConsigne(titre).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');
}

const decoder = (t) => t.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&');
const echapper = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Texte de la note → texte de la consigne : une ligne vide entre deux paragraphes, un saut de ligne pour <br>. Les
// numéros et les puces tapés comme du texte (« 1. », « - ») restent tels quels ; une liste à puces de l'éditeur devient « - ».
export function noteEnConsigne(html) {
  const t = String(html ?? '')
    .replace(/<(style|script)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<ol\b[^>]*>/gi, '<ol>').replace(/<ul\b[^>]*>/gi, '<ul>')
    .replace(/<li\b[^>]*>/gi, '\u0001').replace(/<\/li>/gi, '\n')
    .replace(/<\/(ul|ol)>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|blockquote|tr|table)>/gi, '\n\n')
    .replace(/<\/(td|th)>/gi, '\t')
    .replace(/<[^>]+>/g, '');
  return decoder(t).replace(/\u0001/g, '- ')
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

// Texte de la consigne → HTML de note : un paragraphe par bloc, <br> par ligne. (noteEnConsigne(consigneEnHtml(t)) === t.)
export function consigneEnHtml(texte) {
  const blocs = String(texte ?? '').replace(/\r\n?/g, '\n').split(/\n{2,}/).map((b) => b.replace(/^\n+|\n+$/g, '')).filter((b) => b.trim());
  return blocs.map((b) => `<p>${echapper(b).replace(/\n/g, '<br>')}</p>`).join('');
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

// Où en est la note par rapport à l'atelier : 'neuve' (pas encore dans l'atelier), 'identique', 'differente'.
export function etatDeLaNote(texteNote, consigne) {
  if (!consigne) return 'neuve';
  return String(texteNote ?? '').trim() === String(consigne.texte ?? '').trim() ? 'identique' : 'differente';
}

// Contrôle avant d'écrire. neuve : genre et description demandés. Rend le message d'erreur, ou ''.
export function verifierMiseAJour({ texte, raison, neuve = false, genre, description, titre, id, idPris = false }) {
  if (!String(texte ?? '').trim()) return 'Le texte de la note est vide.';
  if (texte.length > LIMITE_CONSIGNE) return `La consigne est trop longue : ${texte.length.toLocaleString('fr-CA')} caractères (${LIMITE_CONSIGNE.toLocaleString('fr-CA')} au plus).`;
  if (!titre || titre.length > 120) return 'Le titre après « Skill_ » doit faire de 1 à 120 caractères.';
  if (neuve) {
    if (!id) return 'Le titre doit contenir des lettres ou des chiffres après « Skill_ ».';
    if (idPris) return 'Une autre consigne porte déjà ce nom : change le titre de la note.';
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
