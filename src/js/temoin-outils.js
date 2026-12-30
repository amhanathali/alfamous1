// La page témoin /acces-ia.txt (consignes 5.8, 30 déc. 2026) : une IA qui en recopie le code a vraiment ouvert une page du
// site. Un code neuf à chaque publication ; ses chiffres se déduisent de ses lettres, ce qui permet de reconnaître le code
// d'une publication précédente (une ancienne copie, pas une faute) d'un code inventé. Ce n'est pas un secret. Fonctions pures.
export const ADRESSE_TEMOIN = '/acces-ia.txt';
const LETTRES = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // sans I ni O
const chiffres = (l) => String([...l].reduce((h, c) => (h * 131 + c.charCodeAt(0) * 7919) % 100003, 4111) % 10000).padStart(4, '0');

export function genererCodeTemoin(alea = Math.random) {
  const l = Array.from({ length: 4 }, () => LETTRES[Math.floor(alea() * LETTRES.length)]).join('');
  return `ACCES-${l}-${chiffres(l)}`;
}
export const lireCodeTemoin = (texte) => (/ACCES-[A-Z]{4}-\d{4}/.exec(String(texte ?? '').toUpperCase()) || [])[0] || '';
export function codePlausible(code) {
  const m = /^ACCES-([A-Z]{4})-(\d{4})$/.exec(code || '');
  return !!m && chiffres(m[1]) === m[2];
}
export const pageTemoin = (code) => `Page témoin d'Alfamous : si tu lis ce code, tu as bien ouvert une page de ce site. Code : ${code}\n`;
