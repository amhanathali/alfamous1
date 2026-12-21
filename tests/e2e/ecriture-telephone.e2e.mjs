// Essai de bout en bout : écrire sans peine sur téléphone (20 déc. 2026 ; maquette docs/maquettes/ecrire-telephone.html).
// Réponse dans une discussion, à 390 px : barre avec 🎤 Dicter (reconnaissance vocale simulée), cibles de 44 px, champ haut,
// police de 16 px, correction et majuscules activées ; brouillon gardé sur l'appareil, repris, effacé à la publication.
export const titre = 'Écrire sur téléphone : dictée, cibles de 44 px, champ haut, brouillon local';

export default async function (n) {
  const { cmd, evaluer, attendre, capture, pause, verifier, aller, connecter } = n;
  await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  // Reconnaissance vocale simulée (le navigateur d'essai n'a pas de micro) : on lui « fait dire » des phrases.
  await aller('#/');
  await evaluer(`window.SpeechRecognition = window.webkitSpeechRecognition = class {
    constructor() { window.__rec = this; }
    start() { window.__recActif = true; }
    stop() { window.__recActif = false; setTimeout(() => this.onend && this.onend(), 0); }
  }; return 1;`);
  await connecter('membre@essai.local');
  await aller('#/discussion/essai-f1');
  const CHAMP = '#repondre textarea[name=texte]';
  await attendre(`document.querySelector('${CHAMP}') && document.querySelector('#repondre .ed-dictee:not([hidden])')`, 15000);
  await pause(300);

  verifier('barre : 🎤 Dicter, langue parlée et ampoule', await evaluer("const g = document.querySelector('#repondre .ed-dictee'); return !!g.querySelector('[data-ed=\"dicter\"]') && !!g.querySelector('select.ed-langue') && !!g.querySelector('[data-ampoule]');"));
  verifier('boutons de la barre : au moins 44 px', await evaluer("return [...document.querySelectorAll('#repondre .ed-barre-simple button')].filter((b) => b.offsetParent).every((b) => b.getBoundingClientRect().height >= 43.5 && b.getBoundingClientRect().width >= 43.5);"));
  verifier('champ : police de 16 px au moins, 4 lignes de haut, défile au-delà', await evaluer(`const c = document.querySelector('${CHAMP}'); const s = getComputedStyle(c); const h = c.getBoundingClientRect().height; return parseFloat(s.fontSize) >= 16 && h >= 80 && h <= 0.36 * innerHeight && s.overflowY === 'auto';`), await evaluer(`const c = document.querySelector('${CHAMP}'); const s = getComputedStyle(c); return [c.getBoundingClientRect().height, s.fontSize, s.overflowY, innerHeight].join(' / ');`));
  verifier('correction automatique, majuscules et orthographe activées', await evaluer(`const c = document.querySelector('${CHAMP}'); return c.getAttribute('autocapitalize') === 'sentences' && c.getAttribute('autocorrect') === 'on' && c.getAttribute('spellcheck') === 'true';`));
  verifier('le bouton Répondre fait 44 px', await evaluer("const b = document.querySelector('#repondre .btn.principal'); return b.getBoundingClientRect().height >= 43.5;"));
  await capture('t1-reponse');

  // Dictée : « Bonjour » puis une phrase provisoire, puis une phrase définitive ; la langue ne change plus pendant l'écoute.
  await evaluer("document.querySelector('#repondre [data-ed=\"dicter\"]').click(); return 1;");
  await attendre('window.__recActif === true', 5000);
  verifier('dictée en cours : bouton « Arrêter », langue verrouillée', await evaluer("const g = document.querySelector('#repondre .ed-dictee'); return /Arrêter/.test(g.querySelector('[data-ed=\"dicter\"]').textContent) && g.querySelector('select').disabled;"));
  const dire = (texte, final) => evaluer(`const r = [${JSON.stringify({ transcript: texte })}]; r.isFinal = ${final}; window.__rec.onresult({ resultIndex: 0, results: [r] }); return 1;`);
  await dire('merci pour', false);
  verifier('phrase en cours : affichée sous la barre, pas encore dans le champ', await evaluer(`return /merci pour/.test(document.querySelector('#repondre .ed-dictee-etat').textContent) && document.querySelector('${CHAMP}').value === '';`));
  await dire('Merci pour cette réponse', true);
  await dire('et bonne journée', true);
  verifier('phrases définitives : écrites au bout du champ', (await evaluer(`return document.querySelector('${CHAMP}').value;`)) === 'Merci pour cette réponse et bonne journée ', await evaluer(`return document.querySelector('${CHAMP}').value;`));
  await capture('t2-dictee');
  await evaluer("document.querySelector('#repondre [data-ed=\"dicter\"]').click(); return 1;");
  await attendre("/Dicter/.test(document.querySelector('#repondre [data-ed=\"dicter\"]').textContent) && !document.querySelector('#repondre .ed-dictee select').disabled", 5000);
  verifier('arrêt : bouton « Dicter » rétabli', true);

  // Brouillon : on quitte la page, on revient ; le texte est repris.
  await pause(700);
  await aller('#/discussions');
  await attendre("document.querySelector('.liste-fils')", 15000);
  await aller('#/discussion/essai-f1');
  await attendre(`document.querySelector('${CHAMP}')`, 15000);
  await pause(300);
  verifier('brouillon repris avec son bandeau', await evaluer(`return document.querySelector('${CHAMP}').value === 'Merci pour cette réponse et bonne journée ' && !document.querySelector('#repondre .ed-brouillon').hidden && /Brouillon repris/.test(document.querySelector('#repondre .ed-brouillon').textContent);`));
  await capture('t3-brouillon');
  await evaluer("document.querySelector('#repondre [data-ed=\"brouillon-non\"]').click(); return 1;");
  verifier('« Effacer le brouillon » : champ vide, bandeau caché', await evaluer(`return document.querySelector('${CHAMP}').value === '' && document.querySelector('#repondre .ed-brouillon').hidden;`));
  await pause(700);
  await aller('#/discussions');
  await attendre("document.querySelector('.liste-fils')", 15000);
  await aller('#/discussion/essai-f1');
  await attendre(`document.querySelector('${CHAMP}')`, 15000);
  await pause(300);
  verifier('brouillon effacé : rien à reprendre', await evaluer(`return document.querySelector('${CHAMP}').value === '' && document.querySelector('#repondre .ed-brouillon').hidden;`));

  // Reconnaissance qui s'arrête aussitôt (cas de l'app installée sur iPhone) : trois échecs, puis un message clair, pas de boucle.
  await evaluer(`window.SpeechRecognition = window.webkitSpeechRecognition = class {
    constructor() { window.__essais = (window.__essais || 0) + 1; }
    start() { setTimeout(() => this.onend && this.onend(), 30); }
    stop() {}
  }; return 1;`);
  await evaluer("document.querySelector('#repondre [data-ed=\"dicter\"]').click(); return 1;");
  await attendre("/ne démarre pas|s'arrête aussitôt/.test(document.querySelector('#repondre .ed-dictee-etat').textContent) && !document.querySelector('#repondre .ed-dictee-etat').hidden", 8000);
  const essais = await evaluer('return window.__essais;');
  verifier('dictée coupée aussitôt : message clair après trois essais, sans boucle', essais === 3 && /Dicter/.test(await evaluer("return document.querySelector('#repondre [data-ed=\"dicter\"]').textContent;")), String(essais));
  await capture('t4-dictee-coupee');
}
