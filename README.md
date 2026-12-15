# TRÉSORIA

Logiciels de gestion internes de TRÉSORIA : gestion des TPE abonnées (comptabilité sur WhatsApp) et gestion de l'affacturage.

**Application :** https://macaintyrsossoukpe-cyber.github.io/tresoria/

- Gestion des TPE : `tpe/`
- Affacturage : `aff/`

Application web installable (PWA) :

- **Android (Chrome)** : menu ⋮ → « Installer l'application ».
- **iPhone (Safari)** : Partager → « Sur l'écran d'accueil ».
- **Ordinateur (Chrome ou Edge)** : icône « Installer » dans la barre d'adresse.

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
