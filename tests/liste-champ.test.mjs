// Liste de suggestions sous un champ (31 déc. 2026) : une fois la recherche lancée, elle ne revient pas par-dessus les résultats,
// même si elle était encore en préparation au moment d'Entrée.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const element = (extra = {}) => {
  const ecoutes = {};
  return { ...extra, ecoutes, addEventListener: (t, f) => { (ecoutes[t] ||= []).push(f); }, setAttribute() {}, querySelectorAll: () => [],
    emettre(t, e = {}) { for (const f of ecoutes[t] || []) f({ preventDefault() {}, ...e }); } };
};
const attendre = () => new Promise((r) => setTimeout(r, 30));

for (const [nom, lancer] of [
  ['Entrée', (champ) => champ.emettre('keydown', { key: 'Enter' })],
  ['le bouton Chercher', (champ) => champ.form.emettre('submit')],
]) {
  test(`la liste ne s’ouvre pas après ${nom}`, async () => {
    const { creerListeChamp } = await import('../src/js/liste-champ.js');
    const champ = element({ value: 'كتب', selectionStart: 3, form: element() });
    const zone = element({ id: 'z', hidden: true, innerHTML: '' });
    globalThis.document = { activeElement: champ };
    let repondre;
    const lente = new Promise((r) => { repondre = r; });
    creerListeChamp({ champ, zone, fournir: () => lente });
    champ.emettre('input', {});
    await attendre();
    lancer(champ);
    repondre({ titre: 'Suggestions', groupes: [{ titre: 'x', genre: 'x', lignes: [{ texte: 'كتاب' }] }] });
    await attendre();
    assert.equal(zone.hidden, true);
  });
}
