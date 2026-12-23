// Atelier de posts, format « Vidéo » avec HeyGen (23 déc. 2026) : fonctions pures de la fonction atelierVideo (atelier-video.js).
// Règles de l'auteur : script corrigé et validé avant toute génération ; coût confirmé avant chaque vidéo, compteur et plafond
// mensuel (15 $) ; admin seulement pour commencer ; clé dans le secret HEYGEN_API_KEY ; essais sans dépense (mode simulé,
// ACTIF PAR DÉFAUT tant que l'auteur ne le coupe pas dans atelierVideo/config).
// Le texte du script est une donnée envoyée à l'avatar : jamais une consigne pour le serveur, jamais journalisé.
import { ErreurIA } from './atelier-ia-outils.js';

// Réglages par défaut, modifiables dans le document atelierVideo/config (jamais côté navigateur).
// tarifMinuteUsd : EXEMPLE tiré de sites tiers (4,83 $ la minute d'avatar de studio) ; l'auteur le remplace par le prix réel de son
// compte (HeyGen › Developers › API › Pricing). Il sert à estimer, à confirmer et à plafonner : un coût sous-estimé ferait dépasser.
export const CONFIG_VIDEO_DEFAUT = {
  actif: true, // interrupteur de retrait rapide
  simule: true, // réponses simulées, aucun appel à HeyGen, aucune dépense
  ouvertMembres: false, // admins seulement
  plafondUsd: 15, // par mois
  tarifMinuteUsd: 4.83,
  motsParMinute: 150, // rythme de lecture d'un avatar
  motsMax: 1500, // ~10 minutes
  avatarId: '', // look d'avatar par défaut (id HeyGen), choisi à l'écran
  voiceId: '',
};

export const configVideoDe = (doc) => {
  const c = { ...CONFIG_VIDEO_DEFAUT };
  for (const k of Object.keys(CONFIG_VIDEO_DEFAUT)) {
    const v = doc?.[k];
    if (typeof v === typeof CONFIG_VIDEO_DEFAUT[k] && (typeof v !== 'number' || (Number.isFinite(v) && v >= 0))) c[k] = v;
  }
  if (c.motsParMinute < 60) c.motsParMinute = CONFIG_VIDEO_DEFAUT.motsParMinute; // garde-fou : un rythme absurde fausserait le coût
  return c;
};

export const FORMATS_VIDEO = { vertical: '9:16', carre: '1:1', horizontal: '16:9' };
export const DELAI_VERROU_VIDEO_MS = 5 * 60 * 1000; // un seul envoi à la fois ; un verrou oublié tombe après 5 minutes
export const DUREE_SIMULEE_MS = 8000;

export const motsDe = (t) => String(t ?? '').trim().split(/\s+/).filter(Boolean).length;
export const dureeSec = (mots, cfg) => Math.max(1, Math.round(mots / (cfg.motsParMinute / 60)));
export const coutVideo = (sec, cfg) => Math.max(0.01, Math.round(sec / 60 * cfg.tarifMinuteUsd * 100) / 100);
export const arrondi = (x) => Math.round(x * 100) / 100;

// Scènes reçues du navigateur → { scenes, texte, mots, sec, cout } ou ErreurIA. Jamais coupé : trop long = refusé.
export function validerScript(d, cfg) {
  const scenes = (Array.isArray(d?.scenes) ? d.scenes : []).map((t) => (typeof t === 'string' ? t.replace(/\r\n?/g, '\n').trim() : '')).filter(Boolean);
  if (!scenes.length) throw new ErreurIA('invalid-argument', 'Le script est vide.');
  if (scenes.length > 40 || scenes.some((t) => t.length > 4000)) throw new ErreurIA('invalid-argument', 'Une scène est trop longue ou il y en a trop : raccourcis le script.');
  const texte = scenes.join('\n\n');
  const mots = motsDe(texte);
  if (mots > cfg.motsMax) throw new ErreurIA('invalid-argument', `Le script compte ${mots} mots ; ${cfg.motsMax} au plus. Il n’est jamais coupé : raccourcis-le.`);
  const sec = dureeSec(mots, cfg);
  return { scenes, texte, mots, sec, cout: coutVideo(sec, cfg) };
}

export function validerChoix(d) {
  const format = Object.hasOwn(FORMATS_VIDEO, d?.format) ? d.format : 'vertical';
  const id = (x) => (typeof x === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(x) ? x : '');
  const titre = typeof d?.titre === 'string' ? d.titre.trim().slice(0, 200) : '';
  return { format, aspect: FORMATS_VIDEO[format], avatarId: id(d?.avatarId), voiceId: id(d?.voiceId), titre };
}

// Peut-on lancer cette vidéo ? { ok: true } ou { ok: false, code, message }. mois : { cout } ; enCours : un envoi récent existe.
export function autoriserVideo({ cfg, niveau, mois, cout, enCours }) {
  const non = (code, message) => ({ ok: false, code, message });
  if (!cfg.actif) return non('failed-precondition', 'Les vidéos sont coupées pour le moment. Les pages (carrousel, image) restent disponibles.');
  if (niveau < 3 && !cfg.ouvertMembres) return non('permission-denied', 'Les vidéos sont réservées aux admins pour l’instant.');
  if (enCours) return non('already-exists', 'Une vidéo est déjà en préparation : attends sa fin.');
  const reste = arrondi(cfg.plafondUsd - (mois?.cout || 0));
  if (cout > reste + 1e-9) return non('resource-exhausted', `Cette vidéo coûterait ${cout.toFixed(2).replace('.', ',')} $ ; il ne reste que ${Math.max(0, reste).toFixed(2).replace('.', ',')} $ ce mois-ci sur ${cfg.plafondUsd} $. Raccourcis le script, ou reviens le mois prochain.`);
  return { ok: true };
}

// Corps de POST /v3/videos (type avatar, script texte). Aucune voix ni avatar inventés : ils viennent du choix de l'auteur.
export function corpsHeygen({ avatarId, voiceId, texte, titre, aspect }) {
  if (!avatarId) throw new ErreurIA('failed-precondition', 'Choisis un avatar avant de générer la vidéo.');
  if (!voiceId) throw new ErreurIA('failed-precondition', 'Choisis une voix avant de générer la vidéo.');
  return { type: 'avatar', avatar_id: avatarId, script: texte, voice_id: voiceId, aspect_ratio: aspect, resolution: '720p', title: titre || 'Alfamous' };
}

// Réponse de GET /v3/videos/{id} → état de l'application. Statuts HeyGen : pending, processing, completed, failed.
export function lireEtatHeygen(data) {
  const s = data?.status;
  if (s === 'completed') {
    if (typeof data.video_url !== 'string' || !/^https:\/\//.test(data.video_url)) return { statut: 'echec', erreur: 'HeyGen annonce la vidéo prête, sans fichier à copier.' };
    return { statut: 'prete', url: data.video_url, duree: Number(data.duration) || 0 };
  }
  if (s === 'failed') return { statut: 'echec', erreur: `HeyGen n’a pas pu faire la vidéo${data.failure_code ? ` (${String(data.failure_code).slice(0, 60)})` : ''}. Rien n’est compté : réessaie.` };
  return { statut: 'en_cours', pourcent: s === 'processing' ? 50 : 15 };
}

// Erreur HTTP de HeyGen → message lisible (jamais le contenu complet de la réponse ni la clé).
export function erreurHeygen(statut, json) {
  const code = String(json?.error?.code || '');
  if (statut === 401 || code === 'unauthorized') return new ErreurIA('failed-precondition', 'La clé HeyGen n’est pas acceptée : prévenir l’administrateur du site (secret HEYGEN_API_KEY).');
  if (statut === 402) {
    return code === 'usage_limit_reached'
      ? new ErreurIA('resource-exhausted', 'La limite de dépense fixée dans HeyGen est atteinte. Rien n’est compté ici.')
      : new ErreurIA('resource-exhausted', 'Le compte HeyGen n’a plus assez de crédits API : ajoutes-en sur HeyGen, puis réessaie. Rien n’est compté ici.');
  }
  if (statut === 403) return new ErreurIA('failed-precondition', 'La clé HeyGen n’a pas le droit de faire cela (droits de la clé).');
  if (statut === 404) return new ErreurIA('not-found', 'HeyGen ne trouve pas l’avatar, la voix ou la vidéo : choisis-les de nouveau.');
  if (statut === 409) return new ErreurIA('unavailable', 'L’avatar est encore en préparation chez HeyGen. Réessaie dans quelques minutes.');
  if (statut === 429) return new ErreurIA('unavailable', 'HeyGen est occupé. Réessaie dans une minute.');
  if (statut === 400) return new ErreurIA('invalid-argument', `HeyGen a refusé la demande${code ? ` (${code.slice(0, 40)})` : ''}. Vérifie l’avatar, la voix et le script.`);
  return new ErreurIA('internal', 'HeyGen n’a pas répondu comme prévu. Rien n’est compté : réessaie.');
}

// Avancement d'une vidéo simulée : un faux décompte de 8 secondes, sans réseau.
export function etatSimule(creeLeMs, maintenant) {
  const ecoule = Math.max(0, maintenant - creeLeMs);
  if (ecoule >= DUREE_SIMULEE_MS) return { statut: 'prete' };
  return { statut: 'en_cours', pourcent: Math.min(95, 15 + Math.floor(ecoule / DUREE_SIMULEE_MS * 80)) };
}

export const catalogueSimule = () => ({
  avatars: [{ id: 'simule-avatar-1', nom: 'Avatar d’essai (simulé)', apercu: '' }, { id: 'simule-avatar-2', nom: 'Présentateur d’essai (simulé)', apercu: '' }],
  voix: [{ id: 'simule-voix-1', nom: 'Voix d’essai française (simulée)', langue: 'fr' }],
});

// Catalogue HeyGen → listes courtes pour les menus de l'écran (id, nom, aperçu). Entrées incomplètes ignorées.
export function catalogueDe(looks, voix) {
  const t = (x, n = 80) => String(x ?? '').slice(0, n);
  return {
    avatars: (Array.isArray(looks) ? looks : []).filter((l) => l?.id && l?.name).slice(0, 50).map((l) => ({ id: t(l.id, 100), nom: t(l.name), apercu: /^https:\/\//.test(l.preview_image_url || '') ? l.preview_image_url : '' })),
    voix: (Array.isArray(voix) ? voix : []).filter((v) => v?.voice_id && v?.name && v?.status !== 'FAILED').slice(0, 100).map((v) => ({ id: t(v.voice_id, 100), nom: t(v.name), langue: t(v.language, 10) })),
  };
}

export const nomFichierVideo = (titre) => `${String(titre || 'video').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'video'}.mp4`;
export const TAILLE_MAX_VIDEO = 100 * 1024 * 1024; // comme la règle Storage des fichiers de la Biblio
