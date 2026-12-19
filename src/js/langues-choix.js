// Sélecteur de langue : un seul composant pour toute l'application (langue parlée d'un enregistrement ou d'une dictée,
// langue d'une fiche de la Biblio, filtre de langue, langue d'une prise de la banque de voix).
// Les noms sont écrits dans leur propre langue ; le code est la valeur enregistrée.
import { langueChoisie, retenirLangue } from './dictee-outils.js';

export const LANGUES_CHOIX = [
  { code: 'fr', nom: 'Français' },
  { code: 'ar', nom: 'العربية' },
  { code: 'en', nom: 'English' },
  { code: 'ber', nom: 'Kabyle (tamazight)' },
];
export const LANGUE_AUTRE = { code: 'autre', nom: 'Autre langue' };

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// <option>… de la liste. valeur : la sélection ; vide : texte d'une première option sans valeur (filtre) ;
// avecAutre : ajoute « Autre langue » ; avecCode : « Français (fr) » ; langues : autre liste [{ code, nom }].
export function optionsLangues({ langues = LANGUES_CHOIX, valeur = '', vide = '', avecAutre = false, avecCode = false } = {}) {
  const liste = avecAutre ? [...langues, LANGUE_AUTRE] : langues;
  return (vide ? `<option value=""${valeur ? '' : ' selected'}>${esc(vide)}</option>` : '')
    + liste.map((l) => `<option value="${esc(l.code)}"${l.code === valeur ? ' selected' : ''}>${esc(l.nom)}${avecCode ? ` (${esc(l.code)})` : ''}</option>`).join('');
}

// <select> complet. nom : attribut name ; classe, titre (aria-label et title), attrs (autres attributs, texte fixe).
export function selecteurLangue({ nom = '', classe = '', titre = 'Langue', attrs = '', ...options } = {}) {
  return `<select${nom ? ` name="${esc(nom)}"` : ''}${classe ? ` class="${esc(classe)}"` : ''} aria-label="${esc(titre)}" title="${esc(titre)}"${attrs ? ` ${attrs}` : ''}>${optionsLangues(options)}</select>`;
}

// Langue parlée (enregistrement, dictée) : départ = celle retenue sur l'appareil, sinon la première langue du système,
// sinon `depart` ; chaque changement est retenu pour tous les enregistreurs et dictées. Retourne { lire() }.
export function lierLangueParlee(select, { depart = 'fr', surChangement = () => {} } = {}) {
  let langue = langueChoisie(depart);
  if (!LANGUES_CHOIX.some((l) => l.code === langue)) langue = 'fr';
  select.value = langue;
  surChangement(langue);
  select.addEventListener('change', () => { langue = select.value; retenirLangue(langue); surChangement(langue); });
  return { lire: () => langue };
}
