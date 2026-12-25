// Une nouvelle version d'Alfamous a été installée pendant que cette page restait ouverte : la page tourne encore avec l'ancien
// code. hors-ligne.js le note ici ; l'Atelier le dit au moment de « Rassembler le dossier » (les nouvelles consignes iraient avec l'ancien code).
let attente = false;
export const marquerNouvelleVersion = () => { attente = true; };
export const nouvelleVersionAttend = () => attente;
