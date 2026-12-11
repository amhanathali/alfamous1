// Bouton « Installer Alfamous » selon l'appareil (11 déc. 2026, demande de l'auteur) : bandeau de l'accueil, À propos et réglages
// des notifications (tout élément [data-installer-app]). Jamais dans l'application installée.
//  - Chrome, Edge, Android : invitation du navigateur (hors-ligne.js) ;
//  - iPhone, iPad : pas d'invitation possible, une fenêtre montre le chemin (Partager › Sur l'écran d'accueil) ;
//  - autres navigateurs : rien.
import { ouvrirFenetre, fermerFenetre } from './compte.js';
import { estInstallee, peutInstaller, installer, surChangementHorsLigne } from './hors-ligne.js';
import { modeInstallation, bandeauVisible } from './installation-outils.js';

const CLE = 'alfamous1.installer';
let refus = ''; // sans stockage (navigation privée), vaut jusqu'à la fermeture
try { refus = localStorage.getItem(CLE) ?? ''; } catch { /* navigation privée */ }
const refuser = (v) => { refus = String(v); try { localStorage.setItem(CLE, refus); } catch { /* navigation privée */ } maj(); };

export const modeActuel = () => modeInstallation({ installee: estInstallee(), invitation: peutInstaller(), ua: navigator.userAgent, points: navigator.maxTouchPoints });
// Bouton à poser dans une page ; vide s'il n'y a rien à proposer.
export const boutonInstaller = () => (['', 'installee'].includes(modeActuel()) ? ''
  : '<button type="button" class="btn" data-installer-app><span aria-hidden="true">📲</span> Installer Alfamous</button>');

const ICONE_PARTAGER = '<svg class="icone-ios" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 15V3M8 7l4-4 4 4"/><path d="M8 10H6v11h12V10h-2"/></svg>';
const ICONE_AJOUTER = '<svg class="icone-ios" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg>';
function fenetreIos(integre) {
  ouvrirFenetre(`<h2>Installer Alfamous</h2>
    ${integre ? '<p>Cette page est ouverte dans une autre application. Ouvrez-la d\'abord dans <b>Safari</b>, puis :</p>' : ''}
    <ol class="etapes-installer">
      <li>Touchez <b>Partager</b> ${ICONE_PARTAGER} <small>(en bas dans Safari, parfois sous <b>···</b> ; en haut, à droite de l'adresse, dans Chrome)</small></li>
      <li>Faites défiler, puis touchez <b>Sur l'écran d'accueil</b> ${ICONE_AJOUTER}</li>
      <li>Touchez <b>Ajouter</b>, puis ouvrez Alfamous depuis sa nouvelle icône.</li>
    </ol>
    <p class="aide">L'application demande de se connecter une fois de plus. Elle seule reçoit les notifications (iOS 16.4 ou plus récent).</p>
    <div class="fenetre-bas"><button type="button" class="btn" data-installer-refus="tard">Plus tard</button><button type="button" class="btn principal" data-installer-refus="jamais">C'est fait</button></div>`);
}

function maj() {
  const zone = document.querySelector('#installation');
  if (!zone) return;
  const visible = bandeauVisible({ mode: modeActuel(), hash: location.hash, refus });
  zone.hidden = !visible;
  if (visible && !zone.firstChild) {
    zone.innerHTML = `<span><span aria-hidden="true">📲</span> <b>Installer Alfamous</b> <span class="discret">une icône sur l'appareil, et le Coran sans réseau</span></span>
      <span class="installer-boutons"><button type="button" class="btn principal" data-installer-app>Installer</button><button type="button" class="btn" data-installer-refus="tard">Plus tard</button></span>`;
  }
}

export function initInstallation() {
  document.addEventListener('click', async (e) => {
    const r = e.target.closest('[data-installer-refus]');
    if (r) {
      if (r.closest('dialog')) fermerFenetre();
      refuser(r.dataset.installerRefus === 'jamais' ? 'jamais' : Date.now());
      return;
    }
    if (!e.target.closest('[data-installer-app]')) return;
    const mode = modeActuel();
    if (mode === 'native') { if (!await installer().catch(() => false)) refuser(Date.now()); } else if (mode.startsWith('ios')) fenetreIos(mode === 'ios-integre');
  });
  window.addEventListener('hashchange', maj);
  window.matchMedia?.('(display-mode: standalone)').addEventListener?.('change', maj); // ordinateur : la fenêtre devient l'application
  surChangementHorsLigne(maj);
  maj();
}
