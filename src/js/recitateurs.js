// Catalogue des récitateurs (chantier « Choisir sa récitation », 20 déc. 2026 ; liste validée par l'auteur le même jour,
// maquette docs/maquettes/recitation.html). Fonctions pures, sans DOM : testées par tests/recitation.test.mjs.
// Chaque entrée porte sa source et son adresse de base : les fichiers officiels du Complexe du roi Fahd pourront
// s'ajouter plus tard sans toucher au lecteur. Lecture Hafs seulement ; les 6 236 fichiers SSSVVV.mp3 de chaque dossier
// ont été contrôlés le 20 déc. 2026 (jamais copiés : lus sur place, verset par verset).
//
// RETRAIT RAPIDE (l'auteur s'engage à arrêter en cas d'objection) :
//   - retirer un récitateur = supprimer son entrée de RECITATEURS (ses membres retombent sur le défaut) ;
//   - couper tout EveryAyah = mettre EVERYAYAH_ACTIF à false (les membres retombent sur leur récitation personnelle
//     ou la voix de l'appareil).
export const EVERYAYAH_ACTIF = true;

const BASE = 'https://everyayah.com/data/';
const fiche = (id, nom, nomArabe, dossier, debit, extra = '') => ({
  id, nom, nomArabe, style: 'Murattal', debit, extra, source: 'EveryAyah', base: `${BASE}${dossier}/`,
});

export const RECITATEURS = [
  fiche('ayyoub', 'Muhammad Ayyoub', 'محمد أيوب', 'Muhammad_Ayyoub_128kbps', 'moyen'),
  fiche('hudhaify', 'Ali al-Hudhaify', 'علي الحذيفي', 'Hudhaify_128kbps', 'posé'),
  fiche('muaiqly', 'Maher al-Muaiqly', 'ماهر المعيقلي', 'MaherAlMuaiqly128kbps', 'moyen'),
  fiche('husary', 'Mahmoud Khalil al-Husary', 'محمود خليل الحصري', 'Husary_128kbps', 'posé'),
  fiche('minshawi', 'Muhammad Siddiq al-Minshawi', 'محمد صديق المنشاوي', 'Minshawy_Murattal_128kbps', 'posé'),
  fiche('abdulbasit', 'Abdul Basit Abdus-Samad', 'عبد الباسط عبد الصمد', 'Abdul_Basit_Murattal_192kbps', 'moyen'),
  fiche('alafasy', 'Mishary Alafasy', 'مشاري العفاسي', 'Alafasy_128kbps', 'moyen'),
  fiche('ghamadi', 'Saad al-Ghamadi', 'سعد الغامدي', 'Ghamadi_40kbps', 'rapide', 'qualité légère (40 kbps)'),
];
export const DEFAUT = 'ayyoub';
// Choix « ma propre récitation » : appareil et lien personnel, aucune requête vers EveryAyah.
export const PERSO = 'perso';

// Entrée du catalogue pour un identifiant ; inconnu, retiré ou vide : le récitateur par défaut.
export function recitateurParId(id) {
  return RECITATEURS.find((r) => r.id === id) || RECITATEURS.find((r) => r.id === DEFAUT) || RECITATEURS[0];
}
// Identifiant à garder pour un choix enregistré : « perso », un identifiant du catalogue, sinon le défaut.
export function choixValide(id) {
  if (id === PERSO) return PERSO;
  return RECITATEURS.some((r) => r.id === id) ? id : DEFAUT;
}
// Récitateur d'EveryAyah à utiliser pour ce choix, ou null (« perso », ou EveryAyah coupé).
export function recitateurActif(choix) {
  if (!EVERYAYAH_ACTIF || choix === PERSO) return null;
  return recitateurParId(choix);
}
