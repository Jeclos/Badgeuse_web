# Badgeuse Automatique & Statistiques (PWA + Google Sheets)

Application web hébergée sur GitHub Pages pour compiler et analyser automatiquement les temps de présence sur les lieux de travail, connectée à un Google Sheet via un script Google Apps Script, avec automatisation en arrière-plan sur **iPhone** et **Android**.

---

## 🛠️ Guide d'installation complet (Étape par étape)

### 📊 Étape 1 : Créer le Google Sheet et le Script de liaison
1. Ouvrez [sheets.google.com](https://sheets.new) pour créer un nouveau Google Sheet vierge (nommez-le *Badgeuse* par exemple).
2. Dans le menu du haut, cliquez sur **Extensions > Apps Script**.
3. Effacez le code existant et collez le script ci-dessous (en personnalisant votre mot de passe secret `TOKEN`) :

```javascript
const TOKEN = 'VOTRE_MOT_DE_PASSE_SECRET';

function doGet(e) {
  const p = e.parameter || {};
  if (p.token !== TOKEN) return ContentService.createTextOutput(JSON.stringify({ error: 'token' }));
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Presences') || SpreadsheetApp.getActiveSpreadsheet().insertSheet('Presences');
  if (p.action === 'read') {
    const rows = sh.getDataRange().getValues().slice(1).map(r => ({ time: new Date(r[0]).toISOString(), event: r[1], place: r[2] }));
    return ContentService.createTextOutput(JSON.stringify(rows)).setMimeType(ContentService.MimeType.JSON);
  }
  sh.appendRow([new Date(), p.event || 'entree', p.place || 'Bureau']);
  return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
}
function doPost(e) { return doGet(e); }
```

4. Enregistrez le script (`Ctrl + S`).
5. Cliquez sur **Déployer > Nouveau déploiement** :
   * **Type :** Application Web
   * **Exécuter en tant que :** Moi (*votre e-mail*)
   * **Qui a accès :** Tout le monde (*Anyone*)
6. Cliquez sur **Déployer**, autorisez l'accès Google, puis copiez l'**URL de l'application web** (qui se termine par `/exec`).

---

### 🌐 Étape 2 : Configurer l'application web (GitHub Pages)
1. Ouvrez votre application web en ligne (ex: `https://jeclos.github.io/Badgeuse_web/`).
2. Sur l'assistant de configuration initial :
   * Entrez votre **E-mail**.
   * Entrez votre **Mot de passe secret (TOKEN)** (le même que dans le script).
   * Collez l'**URL Apps Script (`/exec`)**.
3. Validez : votre tableau de bord et vos graphiques s'affichent !

---

### 📱 Étape 3 : Automatisation en arrière-plan sur les téléphones

#### 🍏 Sur iPhone (Application Raccourcis)
1. Ouvrez l'app **Raccourcis** > onglet **Automatisation** > touchez **+** (Créer une automatisation personnelle).
2. Choisissez **Lieu** > Entrez l'adresse de votre lieu de travail et définissez un rayon de 100m.
3. Cochez **Quand j'arrive** > Choisissez **Exécuter immédiatement** > Suivant.
4. Ajoutez l'action **Obtenir le contenu de l'URL**.
5. Dans le champ URL, collez :
   `https://script.google.com/macros/s/VOTRE_URL_EXEC/exec?token=VOTRE_TOKEN&event=entree&place=Bureau`
6. Validez.
7. *Répétez l'opération pour le départ* en créant une seconde automatisation sur le **Lieu** avec **Quand je pars** et l'URL se terminant par `event=sortie`.

#### 🤖 Sur Android (Application MacroDroid)
1. Ouvrez **MacroDroid** > **Ajouter une macro**.
2. **Déclencheur :** *Lieu* > **Zone de géolocalisation** > Entrez l'adresse du travail > **Entrée de zone**.
3. **Actions :** *Connectivité* > **Requête HTTP (HTTP Get)** > Collez l'URL de votre script avec `&event=entree&place=Bureau`.
4. Sauvegardez la macro.
5. Créez une seconde macro identique avec le déclencheur **Sortie de zone** et l'URL avec `&event=sortie`.
