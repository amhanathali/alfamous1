// Fichiers d'interprétations (export et import du Lexique et des Versets), 10 déc. 2026 : fonctions pures, testées par
// npm test (tests/fichiers-auteur.test.mjs). Décision de l'auteur : le fichier exporté porte le nom de son auteur, et un
// fichier ne s'importe que s'il porte le nom exact du compte (après un import fait sous un autre compte, les
// interprétations se trouvaient en double).
export const GENRES = { versets: 'Versets', lexique: 'Lexique' };

// Nom tel qu'il peut s'écrire dans un nom de fichier : forme unique des accents, caractères interdits remplacés.
const propre = (t) => String(t ?? '').normalize('NFC').replace(/[\u0000-\u001f\\/:*?"<>|]/g, '-').replace(/[\s ]+/g, ' ').trim();

// « Amha Nathali - Versets.txt »
export const nomFichierAuteur = (nom, genre) => `${propre(nom) || 'membre'} - ${GENRES[genre]}.txt`;

// Le fichier appartient-il à cet auteur, et est-il du bon genre ? → null, ou le message de refus.
// Nom accepté : « <nom exact>.txt » ou « <nom exact> - <genre>.txt », avec « (1) » ajouté par le navigateur ou non.
export function refusFichier({ fichier, texte = '', auteur, genre }) {
  const nom = propre(auteur);
  const base = propre(String(fichier ?? '').replace(/\.txt$/i, ''));
  const candidats = [base, base.replace(/ ?\(\d+\)$/, '')].map((x) => {
    const m = x.match(/^(.*) - (Versets|Lexique)$/);
    return m ? { nom: m[1], genre: m[2] } : { nom: x, genre: null };
  });
  // En-tête écrit par l'export : il dit l'auteur et le genre, même si le fichier a été renommé.
  const tete = String(texte ?? '').replace(/^﻿/, '').match(/^# (Interprétations|Lexique) de (.+) \(Alfamous\) — format/m);
  const bon = candidats.find((c) => c.nom === nom);
  const autreGenre = (bon?.genre && bon.genre !== GENRES[genre]) || (tete && (tete[1] === 'Lexique') !== (genre === 'lexique'));
  if (!bon) return `Fichier refusé : « ${fichier} » ne porte pas votre nom. Il doit s'appeler exactement « ${nomFichierAuteur(auteur, genre)} » (ou « ${nom}.txt »).`;
  if (autreGenre) return `Fichier refusé : c'est un fichier ${genre === 'lexique' ? 'de versets (bloc Versets)' : 'du lexique (bloc Lexique)'}.`;
  if (tete && propre(tete[2]) !== nom) return `Fichier refusé : il contient les interprétations de « ${tete[2]} », pas les vôtres.`;
  return null;
}

// Bloc « Exporter » (10 déc. 2026, décision de l'auteur) : un membre n'exporte que les siennes ; un admin choisit le membre.
// membres : [{ uid, nom }] (admin seulement). champ : id du menu ; attribut : celui du bouton ; msg : id du message.
export function blocExporter({ membres = null, uid, nom, champ, attribut, msg, echapper }) {
  const liste = membres && [...(membres.some((m) => m.uid === uid) ? [] : [{ uid, nom }]), ...membres];
  return `<div class="tafsir-ligne">${liste ? `<label>Interprétations de <select id="${champ}">${liste.map((m) => `<option value="${echapper(m.uid)}" data-nom="${echapper(m.nom)}">${echapper(m.nom)}${m.uid === uid ? ' (vous)' : ''}</option>`).join('')}</select></label>` : ''}
      <button type="button" class="btn principal" ${attribut}="exporter">Télécharger ${liste ? 'le fichier' : 'mon fichier'}</button></div>
    <p class="form-msg" id="${msg}" role="status"></p>`;
}
// Après le téléchargement : n = nombre d'interprétations (0 : modèle vide).
export const messageExport = (fichier, compte, n) => (n ? `Fichier ${fichier} : ${compte}.`
  : `Fichier ${fichier} : encore aucune interprétation, c'est un modèle à remplir puis à importer.`);

// Export sans aucune interprétation (10 déc. 2026, demande de l'auteur) : un fichier vide, prêt à remplir et à importer.
export const modeleVide = (bloc, exemples) => [
  "# Modèle à remplir : écrivez sous ces lignes, une interprétation par ligne, sans « # » au début. Exemples :",
  ...exemples.map((x) => `#   ${x}`),
  `# Puis Tafsir › Mes données › ${bloc} › Importer. Gardez le nom de ce fichier.`,
];

// Interprétations déjà publiées sous la même signature par un autre compte : importer créerait des doublons.
export const signeesAilleurs = (docs, nom, uid) => docs.filter((d) => d.auteurNom === nom && d.auteurUid !== uid);
export const messageAilleurs = (n, nom) => `Import refusé : ${n} interprétation${n > 1 ? 's' : ''} signée${n > 1 ? 's' : ''} « ${nom} » ${n > 1 ? 'appartiennent' : 'appartient'} à un autre compte. Importer créerait des doublons : demandez à un admin de les rattacher à votre compte.`;
