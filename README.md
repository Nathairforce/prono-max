# Prono Max

Le jeu de pronos foot entre potes : 5 championnats (Ligue 1, Premier League, LaLiga, Serie A, Bundesliga) et 3 coupes d'Europe.
Gratuit, sans argent ni paris. Connexion avec un compte Google.

## Comment c'est construit

| Partie | Service | Prix |
|---|---|---|
| Le site | GitHub Pages (dossier `docs/`) | gratuit |
| Connexion Google + base de données | Firebase (Authentication + Firestore), offre gratuite « Spark » | gratuit, sans carte |
| Scores en direct, résultats, classements (5 championnats + Ligue des champions) | football-data.org, offre gratuite, toutes les 5 min via GitHub Actions (`sync/run.mjs`) | gratuit |
| Buteurs, Europa League, Conference League, forme | Tâche Claude programmée qui met à jour `data/patch.json` | inclus |

Limites de l'offre gratuite Firebase : 50 000 lectures et 20 000 écritures par jour. C'est large pour un groupe de potes (quelques dizaines de joueurs).

## Mise en route (une seule fois)

> Il faut un compte Google et un compte GitHub. Si ton compte Google est géré par tes parents (Family Link), demande-leur de t'aider pour l'étape Firebase.

### 1. GitHub
1. Crée un compte sur https://github.com (gratuit).
2. Crée un dépôt **public** nommé `prono-max`, vide (sans README).
3. Mets-y les fichiers de ce dossier (Claude peut le faire si tu connectes GitHub à Claude).

### 2. Firebase (https://console.firebase.google.com)
1. **Ajouter un projet** → nom `prono-max` → tu peux désactiver Google Analytics.
2. **Créer → Authentication → Commencer → Google → Activer** → choisis ton e-mail d'assistance → Enregistrer.
3. **Créer → Firestore Database → Créer une base de données** → emplacement en Europe (ex. `eur3`) → **mode production**.
4. Onglet **Règles** de Firestore : efface tout, colle le contenu du fichier `firestore.rules`, puis **Publier**.
5. ⚙️ **Paramètres du projet → Général → Tes applications → icône Web `</>`** → nom « Prono Max » (pas besoin de Hosting) → copie l'objet `firebaseConfig` dans `docs/config.js` (ces valeurs ne sont pas secrètes).
6. ⚙️ **Paramètres du projet → Cloud Messaging → Certificats Web Push → Générer une paire de clés** → copie la clé dans `vapidKey` de `docs/config.js` (pour les rappels).
7. **Authentication → Paramètres → Domaines autorisés → Ajouter un domaine** : `TON-PSEUDO-GITHUB.github.io`.
8. ⚙️ **Paramètres du projet → Comptes de service → Générer une nouvelle clé privée** → un fichier `.json` se télécharge.
   ⚠️ **Ce fichier est secret** : ne l'envoie à personne (même pas à Claude), ne le mets pas dans le dépôt. Il va seulement dans un secret GitHub (étape 4).

### 3. football-data.org
1. Inscris-toi gratuitement sur https://www.football-data.org/client/register.
2. Tu reçois une clé (« API token ») par e-mail. Elle est secrète aussi.

### 4. Les secrets GitHub
Dans ton dépôt : **Settings → Secrets and variables → Actions**.
- Onglet **Secrets → New repository secret** :
  - `FIREBASE_SA` : colle tout le contenu du fichier `.json` de l'étape 2.8.
  - `FOOTBALL_DATA_TOKEN` : la clé football-data.org.
  - `ADMIN_EMAIL` : ton adresse Gmail (celle avec laquelle tu te connecteras au site). Ce compte aura l'onglet Admin.
- Onglet **Variables → New repository variable** :
  - `SITE_URL` : `https://TON-PSEUDO-GITHUB.github.io/prono-max/`

### 5. Mettre le site en ligne
1. **Settings → Pages → Source : Deploy from a branch → Branch : `main`, dossier `/docs` → Save.**
2. Après 1 ou 2 minutes, le site est sur `https://TON-PSEUDO-GITHUB.github.io/prono-max/`.
3. Onglet **Actions** : si GitHub le demande, active les workflows, puis lance **« Synchro des matchs » → Run workflow**.
4. Ouvre le site, connecte-toi avec ton compte Google (celui de `ADMIN_EMAIL`). Après la synchro suivante (5 min), recharge : l'onglet **Admin** apparaît.

## Comment ça marche ensuite
- **Toutes les 5 minutes** (GitHub peut avoir quelques minutes de retard) : scores en direct et résultats des 5 championnats et de la Ligue des champions, nouveaux matchs des 7 prochains jours. Sur l'offre gratuite de football-data.org, les scores arrivent avec un peu de retard.
- **Toutes les 2 heures** et après chaque match : classements et meilleurs buteurs.
- **Toutes les heures** : forme des équipes, archivage des matchs terminés depuis plus de 4 jours.
- **Lundi, jeudi et vendredi** : la tâche Claude met à jour `data/patch.json` (buteurs, Europa League, Conference League). La synchro l'applique tout de suite.
- **1 h avant un match** : rappel aux joueurs qui ont activé les rappels et n'ont pas fait leur prono.
- **Sécurité** : un prono ne peut plus être modifié après le coup d'envoi, c'est le serveur qui le vérifie (`firestore.rules`).

## Fichiers
- `docs/` : le site (appli, configuration, appli installable, icônes).
- `firestore.rules` : règles de sécurité de la base.
- `sync/` : synchro automatique (`run.mjs`, correspondance des noms d'équipes dans `teams.mjs`).
- `data/patch.json` : données ajoutées par la tâche Claude.
- `.github/workflows/sync.yml` : lancement automatique toutes les 5 minutes.
