// Atelier de posts, format « Vidéo » (HeyGen) : fonctions pures du côté navigateur (le serveur, qui fait foi pour le coût, est
// functions/atelier-video-outils.js). Ici : scènes ↔ script, durée et coût AFFICHÉS (le montant confirmé est celui du serveur),
// demande à copier pour claude.ai.
import { LIMITES_ATELIER } from './atelier-outils.js';

export const MOTS_PAR_MINUTE = 150;
export const MOTS_MAX = 1500;
export const DUREES_VISEES = [[30, '30 secondes'], [60, '1 minute'], [90, '1 min 30']];
export const FORMATS_IMAGE = [['vertical', 'Vertical 9:16 (téléphone)'], ['carre', 'Carré 1:1'], ['horizontal', 'Horizontal 16:9']];

export const motsDe = (t) => String(t ?? '').trim().split(/\s+/).filter(Boolean).length;
export const dureeSec = (mots, parMinute = MOTS_PAR_MINUTE) => Math.max(1, Math.round(mots / (parMinute / 60)));
export const coutVideo = (sec, tarifMinute) => Math.max(0.01, Math.round(sec / 60 * tarifMinute * 100) / 100);
export const mmss = (s) => (s >= 60 ? `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s` : `${s} s`);

// Texte collé ou reçu → scènes : un paragraphe (séparé par une ligne vide) par scène. Les lignes « Verset 39:17-18 » (format
// du carrousel) ne servent pas à une vidéo : elles sont gardées telles quelles pour que l'auteur les remplace par une phrase.
export function scenesDepuisScript(texte) {
  return String(texte ?? '').replace(/\r\n?/g, '\n').split(/\n[ \t]*\n/).map((b) => b.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);
}

export const totaux = (scenes, parMinute = MOTS_PAR_MINUTE) => {
  const mots = scenes.reduce((a, t) => a + motsDe(t), 0);
  return { mots, sec: mots ? dureeSec(mots, parMinute) : 0 };
};

// Une scène ne doit pas contenir d'arabe : l'avatar ne récite pas le Coran (décision de l'auteur, 23 déc. 2026).
export const sceneAvecArabe = (t) => /[\u0600-\u06FF]/.test(String(t ?? ''));

// Problèmes à montrer avant de valider : rien n'est corrigé en silence.
export function problemesScript(scenes, motsMax = MOTS_MAX) {
  const p = [];
  const pleines = scenes.filter((t) => t.trim());
  if (!pleines.length) p.push('Le script est vide.');
  const { mots } = totaux(pleines);
  if (mots > motsMax) p.push(`Le script compte ${mots} mots ; ${motsMax} au plus : raccourcis-le, il ne sera pas coupé tout seul.`);
  pleines.forEach((t, i) => {
    if (sceneAvecArabe(t)) p.push(`Scène ${i + 1} : l’avatar ne lit pas l’arabe. Écris la référence en français (« sourate 39, versets 17 et 18 »).`);
    if (t.length > 4000) p.push(`Scène ${i + 1} : trop longue (4 000 caractères au plus).`);
  });
  return p;
}

// Demande à copier dans claude.ai (voie gratuite) : même consigne que le serveur (voie automatique).
export function promptVideoPourClaude({ titre = '', texte = '', duree = 60 } = {}) {
  const mots = Math.round(duree * MOTS_PAR_MINUTE / 60);
  return `Fais le script PARLÉ d'une vidéo à partir du texte ci-dessous : une personne le lira à la caméra, en français.
Règles : environ ${mots} mots en tout (${duree} secondes), jamais plus de ${Math.round(mots * 1.2)} ; 3 à 6 scènes séparées par une ligne vide (une accroche, le développement, puis une question ou une invitation) ;
style oral, phrases courtes ; ni titre, ni numérotation, ni indication de scène, ni émoji. Ne recopie AUCUN texte arabe : pour un verset, dis sa référence en toutes lettres
(« dans la sourate 39, versets 17 et 18 »). Ne cite que des versets du texte, n'invente rien. Réponds avec le script seul, sans commentaire.

Titre : ${String(titre).trim() || '(à proposer)'}

Texte :
${String(texte).trim()}`;
}

export const LIMITE_TITRE = LIMITES_ATELIER.titre;
