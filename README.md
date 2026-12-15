# TRÉSORIA

Logiciels de gestion internes de TRÉSORIA : gestion des TPE abonnées (comptabilité sur WhatsApp) et gestion de l'affacturage.

**Application :** https://macaintyrsossoukpe-cyber.github.io/tresoria/

- Gestion des TPE : `tpe/`
- Affacturage : `aff/`

Application web installable (PWA) :

- **Android (Chrome)** : menu ⋮ → « Installer l'application ».
- **iPhone (Safari)** : Partager → « Sur l'écran d'accueil ».
- **Ordinateur (Chrome ou Edge)** : icône « Installer » dans la barre d'adresse.

## Fonctionnement hors connexion

Une fois connecté une première fois sur un appareil, le logiciel s'ouvre et fonctionne sans internet. Les registres sont gardés sur l'appareil, et chaque ajout, modification ou suppression est appliqué immédiatement puis mis en file d'attente. Le bandeau d'état indique « Hors connexion · n modification(s) en attente ». Dès que la connexion revient, les modifications sont envoyées au serveur dans l'ordre et les données des deux associés sont réunies.

- La session reste ouverte 30 jours, et ce délai est prolongé à chaque utilisation.
- La déconnexion est bloquée tant que des modifications n'ont pas été envoyées.
- Si les deux associés modifient la même fiche hors connexion, la dernière modification envoyée l'emporte.

## Données partagées entre les associés

Les pages sont hébergées ici, sur GitHub Pages. Les données ne sont pas enregistrées sur GitHub. Elles se trouvent dans un classeur Google Sheets privé, auquel les pages accèdent par un petit serveur Google Apps Script (`serveur/Code.gs`). L'accès se fait par identifiant et mot de passe ; il y a un compte par associé.

### Mise en place du serveur (une seule fois)

1. Créez un classeur Google Sheets « TRÉSORIA – Données », puis ouvrez **Extensions > Apps Script**.
2. Remplacez le contenu de `Code.gs` par celui de `serveur/Code.gs`, puis enregistrez.
3. Sélectionnez la fonction `installer` et cliquez sur **Exécuter**. Acceptez les autorisations : Paramètres avancés → Accéder au projet → Autoriser.
4. Cliquez sur **Déployer > Nouveau déploiement > Application Web**. Choisissez « Exécuter en tant que : Moi » et « Qui a accès : Tout le monde ». Copiez l'adresse qui se termine par `/exec`.
5. Ouvrez l'application. À la première ouverture, collez l'adresse du serveur, puis créez les deux comptes.

Pour configurer l'appareil d'un associé en un clic, envoyez-lui ce lien :

`https://macaintyrsossoukpe-cyber.github.io/tresoria/tpe/?serveur=ADRESSE_EXEC`

L'adresse du serveur est alors enregistrée sur son appareil, puis retirée de la barre d'adresse.

### Maintenance

- **Mot de passe perdu** : exécutez `reinitialiserComptes` dans l'éditeur Apps Script. Les données sont conservées.
- **Mise à jour du serveur** : collez le nouveau code, puis ouvrez **Déployer > Gérer les déploiements**. Avec l'icône crayon, choisissez **Nouvelle version**. L'adresse `/exec` ne change pas.
- **Sauvegarde** : dans le classeur, **Fichier > Télécharger > Microsoft Excel**.

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | Page d'accueil |
| `tpe/index.html`, `aff/index.html` | Applications monopage (configuration, moteur, adaptateur serveur) |
| `serveur/Code.gs` | Serveur Apps Script : API JSON `doPost`, comptes (SHA-256 salé, sessions de 6 h, blocage après 5 échecs), lecture et écriture des registres |
| `sw.js`, `manifest.webmanifest`, `icons/` | Installation et cache hors ligne de l'interface |
