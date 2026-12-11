// Partager un contenu public ou l'application elle-même (demande de l'auteur, 11 déc. 2026) : fonctions pures (npm test).
// L'interface (bouton, feuille de partage de l'appareil, fenêtre de secours) est dans partage.js.

// Adresse complète d'un contenu : chemin (« /articles/slug/ ») ou adresse interne (« #/temoignage/id ») sur l'origine donnée.
export function adresseComplete(origine, cible = '') {
  const base = String(origine || '').replace(/\/+$/, '');
  if (!cible) return `${base}/`;
  if (/^https?:\/\//.test(cible)) return cible;
  return cible.startsWith('#') ? `${base}/${cible}` : `${base}${cible.startsWith('/') ? '' : '/'}${cible}`;
}

// Liens des services de partage (ouverts dans un nouvel onglet). titre : nom du contenu ; url : adresse complète.
export function liensPartage({ titre = '', url }) {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(titre);
  const tu = encodeURIComponent(titre ? `${titre} — ${url}` : url);
  return [
    { id: 'whatsapp', nom: 'WhatsApp', href: `https://wa.me/?text=${tu}` },
    { id: 'facebook', nom: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { id: 'x', nom: 'X', href: `https://x.com/intent/post?text=${t}&url=${u}` },
    { id: 'telegram', nom: 'Telegram', href: `https://t.me/share/url?url=${u}&text=${t}` },
    { id: 'courriel', nom: 'Courriel', href: `mailto:?subject=${t}&body=${tu}` },
  ];
}

// Texte d'accompagnement de l'application.
export const PARTAGE_APP = {
  titre: 'Alfamous — l\'atelier du codex',
  texte: 'Lire le Coran par lui-même : recherche par verset, mot et racine, mot à mot, lexique et interprétations signées.',
};
