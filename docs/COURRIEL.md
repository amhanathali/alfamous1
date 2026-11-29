# Courriels : Contact et infolettre

Envoi par **Brevo** (relais SMTP `smtp-relay.brevo.com`, port 587), expéditeur **contact@alfamous.ca** (décisions de
l'auteur, 28 nov. 2026). contact@alfamous.ca est une redirection Squarespace (Mailgun) vers la boîte Gmail de l'auteur :
les réponses des destinataires y arrivent. Code : `functions/contact.js` (fonctions), `functions/contact-outils.js`
(gabarits, tests `tests/contact.test.mjs`), `src/js/contact.js` (onglet). Maquette : `docs/maquettes/contact.html`.

## État (chantier `courriel/envoi`)
`ENVOI_COURRIEL = true` (`src/js/courriel-config.js`) : l'application envoie elle-même l'avis de chaque message de
Contact (à contact@alfamous.ca), les réponses des modérateurs et l'infolettre automatique du lundi. Le secret
`CONFIG_COURRIEL` doit être rempli **avant** de déployer cette version dans un projet : tant qu'il vaut `{}`, les
réponses échouent (« Envoi de courriels pas encore configuré ») et l'infolettre automatique ne part pas.
Retour à la solution provisoire (réponse écrite dans Gmail, infolettre envoyée à la main) : `ENVOI_COURRIEL = false`.

Brevo gratuit : **300 courriels par jour** pour tout le compte (avis, réponses et infolettre). L'infolettre en envoie
280 par jour au plus (`parJour` du secret pour changer), la suite le lendemain à 9 h.

## Mise en place, pas à pas (une fois)
### 1. Compte Brevo
1. https://www.brevo.com → « S'inscrire gratuitement » (plan gratuit, sans carte). Profil de l'entreprise : nom
   Alfamous ; adresse : la même adresse postale que celle de l'infolettre.
2. Brevo peut demander de faire valider le compte avant le premier envoi : répondre au formulaire (usage : courriels
   de contact et infolettre d'un site, abonnés qui ont coché une case). Compter jusqu'à un jour ouvrable.

### 2. Domaine alfamous.ca dans Brevo
1. Brevo → menu du compte (en haut à droite) → **Expéditeurs, domaines et IP dédiées** → onglet **Domaines** →
   « Ajouter un domaine » → `alfamous.ca` → choisir d'**authentifier soi-même** (pas l'option automatique).
2. Brevo affiche les enregistrements à créer : garder cet onglet ouvert pour l'étape 3.

### 3. Enregistrements DNS dans Squarespace
Squarespace → **Domaines** → `alfamous.ca` → **Paramètres DNS** → **Enregistrements personnalisés** → « Ajouter un
enregistrement ». Dans « Hôte », taper **seulement le préfixe** (`@` pour le domaine lui-même, `brevo1._domainkey`…),
jamais `….alfamous.ca` en entier. Copier les valeurs **exactes** affichées par Brevo :

| Type | Hôte | Valeur (celle de Brevo) | Rôle |
|---|---|---|---|
| TXT | `@` | `brevo-code:…` | prouve que le domaine est à vous ; s'ajoute, ne remplace rien |
| CNAME | `brevo1._domainkey` | `b1.alfamous-ca.dkim.brevo.com` (par exemple) | DKIM : signature des courriels |
| CNAME | `brevo2._domainkey` | `b2.alfamous-ca.dkim.brevo.com` (par exemple) | DKIM (second) |

Si Brevo propose un seul enregistrement DKIM de type TXT (`mail._domainkey`) au lieu des deux CNAME, créer celui-là.

**À ne pas casser** (état relevé le 28 nov. 2026) :
- **SPF** — il existe déjà : `v=spf1 include:mailgun.org include:_spf.google.com ~all` (Mailgun = la redirection de
  contact@alfamous.ca). Il ne doit y avoir **qu'un seul** enregistrement `v=spf1`. Brevo n'exige plus de SPF ; s'il
  en réclame un, **modifier** celui qui existe (ne pas en créer un second), en gardant `include:mailgun.org` :
  `v=spf1 include:mailgun.org include:_spf.google.com include:spf.brevo.com ~all`.
- **DMARC** — il existe déjà sur `_dmarc` (`v=DMARC1; p=none; …`, rapports vers Mailgun et OnDMARC). Ne **pas**
  ajouter le DMARC que propose Brevo : deux enregistrements DMARC rendent les deux invalides. Le `p=none` actuel suffit
  (les courriels passent DMARC par la signature DKIM d'alfamous.ca). Si Brevo affiche quand même une alerte DMARC,
  ajouter `,mailto:rua@dmarc.brevo.com` à la fin de la liste `rua=` de l'enregistrement **existant**.
- **MX** (`mxa.mailgun.org`, `mxb.mailgun.org`) : ne pas toucher, sinon la redirection de contact@alfamous.ca s'arrête.

Revenir dans Brevo → « Authentifier ce domaine » / « Vérifier ». Les DNS de Squarespace prennent de quelques minutes à
quelques heures. Le domaine doit passer à **Authentifié** (coches vertes).

### 4. Expéditeur contact@alfamous.ca
Brevo → **Expéditeurs, domaines et IP dédiées** → onglet **Expéditeurs** → « Ajouter un expéditeur » : nom
`Alfamous`, adresse `contact@alfamous.ca`. Si Brevo envoie un code de vérification, il arrive dans Gmail par la
redirection. L'expéditeur doit apparaître comme vérifié.

### 5. Clé SMTP
Brevo → menu du compte → **SMTP et API** → onglet **SMTP** :
- noter l'**identifiant** (« Connexion » / *Login*, souvent de la forme `xxxxxx@smtp-brevo.com`, sinon l'adresse du
  compte Brevo) ;
- « Générer une nouvelle clé SMTP » → nom `Alfamous1` → copier la clé (`xsmtpsib-…`) : elle ne s'affiche qu'une fois.
  C'est la clé **SMTP**, pas une clé API.

Ne jamais coller la clé dans un fichier du dépôt, un courriel ou une conversation : elle va seulement dans le secret.

### 6. Secret `CONFIG_COURRIEL` (saisi par l'auteur)
Dans un terminal ouvert dans le dossier Alfamous1 (essai d'abord) :
```
npx firebase functions:secrets:set CONFIG_COURRIEL --project essai
```
Firebase demande la valeur (rien ne s'affiche quand on colle, c'est normal). Coller **une seule ligne**, en remplaçant
IDENTIFIANT, CLÉ et l'adresse :
```
{"hote":"smtp-relay.brevo.com","port":587,"utilisateur":"IDENTIFIANT","motDePasse":"CLÉ","adressePostale":"C.P. …, ville (Québec) code postal"}
```
Facultatif : `"parJour":280` (courriels d'infolettre par jour). Sans `adressePostale` (exigée par la LCAP),
l'infolettre automatique ne part pas ; Contact et les réponses marchent. Changer la valeur plus tard : même commande,
puis redéployer les fonctions (le secret n'est relu qu'au déploiement).

### 7. Essai sur alfamous-essai, puis production
1. Claude déploie la branche sur `alfamous-essai` (avec l'accord de l'auteur) : fonctions et Hosting.
2. Sur https://alfamous-essai.web.app : écrire un message par Contact → l'avis arrive dans Gmail, de
   « Alfamous <contact@alfamous.ca> » ; y répondre depuis « Messages reçus » → la réponse arrive au compte qui a écrit ;
   page Infolettre → « M'envoyer un essai ». Dans Gmail, « Afficher l'original » : `DKIM: PASS` (alfamous.ca),
   `DMARC: PASS`, `SPF: PASS`. Vérifier aussi les indésirables.
3. Si tout est bon : même secret en production
   (`npx firebase functions:secrets:set CONFIG_COURRIEL --project prod`), fusion de la PR, déploiement sur
   `alfamous-atelier` (avec l'accord de l'auteur).

Problèmes fréquents : `535 Authentication failed` → identifiant ou clé SMTP faux (ou clé API à la place de la clé
SMTP) ; « sender not valid » → expéditeur ou domaine pas encore validé dans Brevo ; compte Brevo en attente de
validation → aucun envoi tant qu'il n'est pas activé. Journaux : console Firebase → Functions → Journaux.

## Fonctionnement
- **Contact** : `envoyerMessage` (compte au courriel vérifié) enregistre le message (`contact/{id}`), prévient
  contact@alfamous.ca (« Répondre » y répond au visiteur) ; 3 messages par heure au plus par adresse IP et par
  courriel ; champ piège contre les robots.
- **Réponses** : `repondreMessage` (niveau ≥ 2) envoie la réponse et la garde dans `contact/{id}/reponses`.
- **Abonnement** (LCAP) : case jamais précochée ; le courriel du compte vérifié vaut confirmation (sinon confirmation
  par courriel) ; trace dans `abonnes/{empreinte}.consentement` (date, source, texte de la case).
- **Infolettre** : `infolettreAuto` chaque jour à 9 h (Montréal). Le lundi, s'il y a des articles publiés depuis le
  dernier envoi, un envoi commence ; 280 courriels par jour au plus (Brevo gratuit : 300 par jour), la suite le
  lendemain. Le premier lundi fixe seulement le point de départ (les anciens articles ne sont pas renvoyés).
- **Désabonnement** : lien de chaque envoi (`/infolettre/desabonner?j=…`, réécriture Hosting vers la fonction
  `infolettre`) et en-têtes `List-Unsubscribe` / `List-Unsubscribe-Post` (bouton des messageries, un clic).
  Les liens ouverts (GET) montrent un bouton ; seul le clic (POST) agit, pour que les robots des messageries ne
  confirment ni ne désabonnent rien. Sans lien : `/infolettre/desabonner` (on tape son adresse) ou décocher la case.
- **Essai local** : aucun courriel ne part ; chacun est écrit dans `courrielsEssai` (console http://localhost:4000).
  La page Infolettre (admin) a un bouton « lancer la tâche du lundi ».

## Plus tard
Au-delà de 300 courriels par jour : plan payant de Brevo, puis augmenter `parJour` dans le secret (aucun code à
changer). Gmail reste possible (secret sans `hote` : `smtp.gmail.com`, port 465, mot de passe d'application ; 450 par
jour).
