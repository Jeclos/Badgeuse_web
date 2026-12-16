# Badgeuse 1-Clic & Statistiques (PWA)

Application web ultra-simple, 100% autonome et sans configuration, conçue pour être hébergée sur GitHub Pages et utilisée instantanément sur **iPhone** et **Android**.

---

## ✨ Fonctionnalités

- **Zéro Configuration :** Pas de Google Sheet, pas de clé API, pas de token secret. Tout fonctionne immédiatement.
- **Pointage 1-Clic :** Deux gros boutons **🟢 Arrivée** et **🔴 Départ** en haut de l'écran pour pointer instantanément en arrivant ou en quittant le lieu de travail.
- **Statistiques en temps réel :** 
  - Heures travaillées aujourd'hui.
  - Cumul de la semaine vs Objectif (ex: 35h).
  - Calcul automatique des heures supplémentaires ou du solde.
  - Graphique hebdomadaire interactif (Chart.js).
- **Mode PWA (Application mobile) :** Ajoutez la page à l'écran d'accueil de votre iPhone (Safari) ou Android (Chrome) pour l'utiliser comme une application native, même hors-ligne.
- **Sauvegarde et Export :** Exportez et importez vos données en un clic (fichier JSON) pour les sauvegarder ou les transférer d'un appareil à l'autre.

---

## 🚀 Déploiement sur GitHub Pages

1. Créez un dépôt GitHub public (ex: `badgeuse-web`).
2. Poussez les fichiers suivants à la racine :
   - `index.html`
   - `app.js`
   - `manifest.json`
   - `README.md`
3. Sur GitHub, allez dans **Settings > Pages**.
4. Sous **Build and deployment**, sélectionnez la branche `main` (ou `master`) / dossier `/ (root)` et sauvegardez.
5. Ouvrez le lien GitHub Pages fourni sur votre téléphone.

---

## 📱 Utilisation sur iPhone et Android

1. Ouvrez l'URL de votre site GitHub Pages sur votre navigateur mobile.
2. Ajoutez la page à votre **Écran d'accueil** :
   - **iPhone (Safari) :** Appuyez sur l'icône de partage <i class="fa-solid fa-arrow-up-from-bracket"></i> > *Sur l'écran d'accueil*.
   - **Android (Chrome) :** Appuyez sur le menu (3 points) > *Ajouter à l'écran d'accueil*.
3. Lancez l'application depuis votre écran d'accueil : touchez **Arrivée** en arrivant au travail, et **Départ** en partant !
