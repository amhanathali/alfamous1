// Espace disque par membre (17 déc. 2026) : fonctions pures, testées par npm test (tests/quota.test.mjs).
// Les dossiers personnels d'un membre (biblio/, notes/, livres/) sont comptés ; articles et sons ne le sont pas.
// Le total est dans stockage/{uid}.utilise (tenu à jour par stockageMembre, recalculé chaque nuit par menageFichiers),
// le plafond dans stockage/{uid}.max (absent = ESPACE_DEFAUT, réglé par l'admin dans l'onglet Membres).
// Les règles Storage (storage.rules, quotaOk) reprennent ESPACE_DEFAUT : tests/quota.test.mjs vérifie qu'elles concordent.

export const ESPACE_DEFAUT = 1024 ** 3; // 1 Gio
export const ESPACE_MAX = 50 * 1024 ** 3; // 50 Gio : plafond qu'un admin peut régler
export const DOSSIERS_MEMBRE = ['notes', 'biblio', 'livres'];

// uid du membre à qui appartient un chemin Storage, ou null.
export function uidDeChemin(nom) {
  const p = String(nom || '').split('/');
  return DOSSIERS_MEMBRE.includes(p[0]) && p.length > 2 && p[1] ? p[1] : null;
}

// fichiers : [{ name, size }] → Map uid → octets utilisés.
export function utiliseParMembre(fichiers) {
  const total = new Map();
  for (const f of fichiers || []) {
    const uid = uidDeChemin(f.name);
    if (uid) total.set(uid, (total.get(uid) || 0) + (Number(f.size) || 0));
  }
  return total;
}

// Valeur saisie par l'admin, en octets : entier entre 0 et ESPACE_MAX.
export function espaceValide(octets) {
  return Number.isInteger(octets) && octets >= 0 && octets <= ESPACE_MAX;
}

// Gio saisis (ex. 2,5) → octets entiers.
export function octetsDeGio(gio) {
  return Math.round(Number(gio) * 1024 ** 3);
}
