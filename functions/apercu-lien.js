// Lecture d'une page https pour apercuLien (voir apercu-lien-outils.js pour les protections et leurs raisons).
import https from 'node:https';
import dns from 'node:dns';
import { ErreurMembres } from './membres-outils.js';
import { adresseInterdite, validerUrl, MAX_OCTETS, DELAI_MS, MAX_REDIRECTIONS } from './apercu-lien-outils.js';

// Résolution d'adresse de la connexion elle-même : l'adresse vérifiée est celle qui est jointe (pas de contournement
// en changeant la réponse du DNS entre le contrôle et la connexion).
function chercherAdresse(hote, options, rappel) {
  dns.lookup(hote, { ...options, all: true }, (err, adresses) => {
    if (err) return rappel(err);
    if (!adresses.length || adresses.some((a) => adresseInterdite(a.address))) return rappel(new Error('adresse refusée'));
    if (options.all) return rappel(null, adresses);
    return rappel(null, adresses[0].address, adresses[0].family);
  });
}

const demander = (url, signal) => new Promise((ok, ko) => {
  const req = https.request(url, {
    method: 'GET', lookup: chercherAdresse, signal,
    // YouTube depuis un serveur d'Amérique du Nord : sans ce témoin, la page de consentement remplace la vidéo (description générale sans rapport).
    headers: { 'user-agent': 'AlfamousBot/1.0 (+https://alfamous.ca)', accept: 'text/html,application/xhtml+xml', 'accept-language': 'fr,en;q=0.8', 'accept-encoding': 'identity', ...(/(^|\.)youtube\.com$/i.test(url.hostname) ? { cookie: 'SOCS=CAI; CONSENT=YES+cb' } : {}) },
  }, ok);
  req.on('error', ko);
  req.end();
});

function lireCorps(res, signal) {
  return new Promise((ok, ko) => {
    const morceaux = [];
    let total = 0;
    res.on('data', (c) => {
      total += c.length;
      morceaux.push(c);
      if (total >= MAX_OCTETS) res.destroy(); // le début de la page suffit (balises meta de l'en-tête)
    });
    res.on('end', () => ok(Buffer.concat(morceaux)));
    res.on('close', () => ok(Buffer.concat(morceaux)));
    res.on('error', () => ok(Buffer.concat(morceaux)));
    signal.addEventListener('abort', () => ko(new Error('délai dépassé')), { once: true });
  });
}

function decoderPage(octets, enTete) {
  const cs = (/charset=["']?([\w-]+)/i.exec(enTete || '') || /<meta[^>]+charset=["']?([\w-]+)/i.exec(octets.subarray(0, 4096).toString('latin1')) || [])[1] || 'utf-8';
  try { return new TextDecoder(cs).decode(octets); } catch { return new TextDecoder('utf-8').decode(octets); }
}

// Renvoie { html, url } ; ErreurMembres si la page n'est pas lisible.
export async function lirePage(texte) {
  let url = validerUrl(texte);
  const signal = AbortSignal.timeout(DELAI_MS);
  try {
    for (let i = 0; i <= MAX_REDIRECTIONS; i++) {
      const res = await demander(url, signal);
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
        res.resume();
        url = validerUrl(new URL(res.headers.location, url).href); // chaque redirection est revalidée
        continue;
      }
      if (res.statusCode !== 200) { res.resume(); throw new ErreurMembres('not-found', `La page répond « ${res.statusCode} ».`); }
      if (!/html|xml/i.test(String(res.headers['content-type'] || ''))) { res.resume(); throw new ErreurMembres('failed-precondition', 'Ce lien ne mène pas à une page web.'); }
      return { html: decoderPage(await lireCorps(res, signal), res.headers['content-type']), url: url.href };
    }
    throw new ErreurMembres('failed-precondition', 'Trop de redirections.');
  } catch (e) {
    if (e instanceof ErreurMembres) throw e;
    throw new ErreurMembres('unavailable', 'Page illisible.');
  }
}
