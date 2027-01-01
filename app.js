// Badgeuse Web App with Robust Central User Deletion & Workplaces Sync

const MASTER_CENTRAL_URL = "https://script.google.com/macros/s/AKfycbwdWgTNxuZ0mkl5zWT-GtHkd9ELqzY5zTfGuZVhQ2i-mjULi6DlghLn0UIphK3_Bt9j/exec";

let auth = {
    email: localStorage.getItem('badgeuse_email') || '',
    token: localStorage.getItem('badgeuse_token') || '',
    url: localStorage.getItem('badgeuse_mode') === 'central' ? MASTER_CENTRAL_URL : (localStorage.getItem('badgeuse_url') || ''),
    mode: localStorage.getItem('badgeuse_mode') || 'independent'
};

let rawEvents = [];
let processedSessions = [];
let filteredSessions = [];
let cloudWorkplaces = [];
let currentPeriodStart = null;
let currentPeriodEnd = null;
let weeklyChartInstance = null;
let editingEmail = null;

document.addEventListener('DOMContentLoaded', () => {
    if (auth.mode === 'central') {
        auth.url = MASTER_CENTRAL_URL;
    }
    checkAuthState();
    updateGeneratedScript();
});

function checkAuthState() {
    const setupView = document.getElementById('setup-view');
    const dashboard = document.getElementById('app-dashboard');

    if (auth.email && auth.token && auth.url) {
        setupView.classList.add('hidden');
        dashboard.classList.remove('hidden');
        document.getElementById('user-email-display').textContent = `${auth.email} (${auth.mode === 'central' ? 'Serveur Central' : 'Indépendant'})`;
        refreshData();
    } else {
        let profiles = JSON.parse(localStorage.getItem('badgeuse_profiles')) || [];
        if (profiles.length > 0) {
            selectProfile(profiles[0].email);
        } else {
            setupView.classList.remove('hidden');
            dashboard.classList.add('hidden');
            updateGeneratedScript();
        }
    }
}

function switchSetupMode(mode) {
    const tabCentral = document.getElementById('mode-tab-central');
    const tabIndependent = document.getElementById('mode-tab-independent');
    const panelCentral = document.getElementById('setup-panel-central');
    const panelIndependent = document.getElementById('setup-panel-independent');

    if (mode === 'central') {
        tabCentral.className = 'flex-1 py-3 text-center font-bold text-xs border-b-2 border-indigo-600 text-indigo-600 transition flex items-center justify-center gap-2';
        tabIndependent.className = 'flex-1 py-3 text-center font-bold text-xs border-b-2 border-transparent text-slate-400 hover:text-slate-600 transition flex items-center justify-center gap-2';
        panelCentral.classList.remove('hidden');
        panelIndependent.classList.add('hidden');
    } else {
        tabIndependent.className = 'flex-1 py-3 text-center font-bold text-xs border-b-2 border-indigo-600 text-indigo-600 transition flex items-center justify-center gap-2';
        tabCentral.className = 'flex-1 py-3 text-center font-bold text-xs border-b-2 border-transparent text-slate-400 hover:text-slate-600 transition flex items-center justify-center gap-2';
        panelIndependent.classList.remove('hidden');
        panelCentral.classList.add('hidden');
    }
}

async function handleCentralLogin(event) {
    event.preventDefault();
    const email = document.getElementById('central-email').value.trim();
    const token = document.getElementById('central-token').value.trim();
    const url = MASTER_CENTRAL_URL;

    if (!email || !token) {
        alert('Veuillez remplir tous les champs.');
        return;
    }

    try {
        const checkUrl = `${url}?action=login&email=${encodeURIComponent(email)}&token=${encodeURIComponent(token)}`;
        const response = await fetch(checkUrl);
        const result = await response.json();

        if (result.error) {
            throw new Error(result.error);
        }

        saveAuthAndLogin(email, token, url, 'central');
    } catch (err) {
        alert('Erreur de connexion : ' + err.message);
    }
}

async function handleCentralRegister() {
    const email = document.getElementById('central-email').value.trim();
    const token = document.getElementById('central-token').value.trim();
    const url = MASTER_CENTRAL_URL;

    if (!email || !token) {
        alert('Veuillez remplir votre e-mail et choisir un mot de passe.');
        return;
    }

    try {
        const regUrl = `${url}?action=register&email=${encodeURIComponent(email)}&token=${encodeURIComponent(token)}`;
        const response = await fetch(regUrl);
        const result = await response.json();

        if (result.error) {
            throw new Error(result.error);
        }

        alert('Compte créé avec succès ! Connexion en cours...');
        saveAuthAndLogin(email, token, url, 'central');
    } catch (err) {
        alert('Erreur lors de la création du compte : ' + err.message);
    }
}

function saveAuthAndLogin(email, token, url, mode) {
    auth.email = email;
    auth.token = token;
    auth.url = mode === 'central' ? MASTER_CENTRAL_URL : url;
    auth.mode = mode;

    localStorage.setItem('badgeuse_email', email);
    localStorage.setItem('badgeuse_token', token);
    localStorage.setItem('badgeuse_url', auth.url);
    localStorage.setItem('badgeuse_mode', mode);

    let profiles = JSON.parse(localStorage.getItem('badgeuse_profiles')) || [];
    if (!profiles.some(p => p.email === email)) {
        profiles.push({ email, token, url: auth.url, mode, username: email, employer: 'Mon Employeur', address: '', lunchEnabled: false, lunchDuration: 45 });
        localStorage.setItem('badgeuse_profiles', JSON.stringify(profiles));
    }

    document.getElementById('setup-view').classList.add('hidden');
    checkAuthState();
}

function openAccountsModal() {
    cancelEditProfile();
    renderModalProfiles();
    loadProfileDetailsIntoForm();
    document.getElementById('accounts-modal').classList.remove('hidden');
}

function closeAccountsModal() {
    document.getElementById('accounts-modal').classList.add('hidden');
}

function openExportModal() {
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
    const printBtnContainer = document.getElementById('print-button-container');
    if (printBtnContainer) {
        if (isIOS) {
            printBtnContainer.classList.add('hidden');
        } else {
            printBtnContainer.classList.remove('hidden');
        }
    }
    document.getElementById('export-options-modal').classList.remove('hidden');
}

function closeExportModal() {
    document.getElementById('export-options-modal').classList.add('hidden');
}

async function executeExportAction(actionType) {
    closeExportModal();
    if (actionType === 'save-pdf') {
        await generateAndSavePDF();
    } else if (actionType === 'print') {
        printReportDirectly();
    }
}

// Generate True PDF
async function generateAndSavePDF() {
    let profiles = JSON.parse(localStorage.getItem('badgeuse_profiles')) || [];
    const found = profiles.find(p => p.email === auth.email) || {};
    const userName = found.username || found.email || '-';
    const userEmail = found.email || '-';
    const employerName = found.employer || 'Mon Employeur';
    const employerAddress = found.address || '-';

    const startStr = currentPeriodStart ? formatDateNumeric(currentPeriodStart) : '-';
    const endStr = currentPeriodEnd ? formatDateNumeric(currentPeriodEnd) : '-';
    const periodSummary = `Période du ${startStr} au ${endStr}`;
    const totalHours = formatHoursMinutes(filteredSessions.reduce((acc, s) => acc + s.durationMinutes, 0));

    try {
        if (window.jspdf && window.jspdf.jsPDF) {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF();

            doc.setFont("helvetica", "bold");
            doc.setFontSize(16);
            doc.text("RAPPORT DE TEMPS DE PRÉSENCE", 105, 20, { align: "center" });

            doc.setFontSize(12);
            doc.setTextColor(79, 70, 229);
            doc.text(periodSummary, 105, 28, { align: "center" });

            doc.setFontSize(10);
            doc.setTextColor(30, 41, 59);
            doc.setFillColor(248, 250, 252);
            doc.roundedRect(14, 35, 182, 25, 3, 3, "F");

            doc.setFont("helvetica", "bold");
            doc.text("SALARIÉ :", 18, 43);
            doc.setFont("helvetica", "normal");
            doc.text(`${userName} (${userEmail})`, 45, 43);

            doc.setFont("helvetica", "bold");
            doc.text("EMPLOYEUR :", 18, 51);
            doc.setFont("helvetica", "normal");
            doc.text(`${employerName} - ${employerAddress}`, 45, 51);

            doc.setFont("helvetica", "bold");
            doc.text(`Total heures travaillées : ${totalHours}`, 14, 68);

            let y = 76;
            doc.setFillColor(241, 245, 249);
            doc.rect(14, y, 182, 8, "F");
            doc.setFont("helvetica", "bold");
            doc.setFontSize(9);
            doc.text("Date", 18, y + 6);
            doc.text("Lieu", 55, y + 6);
            doc.text("Arrivée", 105, y + 6);
            doc.text("Départ", 135, y + 6);
            doc.text("Durée", 170, y + 6);

            y += 10;
            doc.setFont("helvetica", "normal");

            filteredSessions.forEach(s => {
                if (y > 270) {
                    doc.addPage();
                    y = 20;
                }
                doc.text(s.date, 18, y);
                doc.text(s.place, 55, y);
                doc.text(s.entryTime ? formatTime(s.entryTime) : '-', 105, y);
                doc.text(s.exitTime ? formatTime(s.exitTime) : '-', 135, y);
                doc.setFont("helvetica", "bold");
                doc.text(formatHoursMinutes(s.durationMinutes), 170, y);
                doc.setFont("helvetica", "normal");
                y += 8;
            });

            if (y > 240) doc.addPage();
            y += 20;
            doc.setFont("helvetica", "bold");
            doc.text("Signature du Salarié :", 14, y);
            doc.text("Signature de l'Employeur :", 110, y);
            doc.rect(14, y + 5, 80, 25);
            doc.rect(110, y + 5, 80, 25);

            const pdfBlob = doc.output("blob");
            const fileName = `Rapport_Presence_${userName.replace(/\s+/g, '_')}_${startStr.replace(/\//g, '-')}_au_${endStr.replace(/\//g, '-')}.pdf`;
            const pdfFile = new File([pdfBlob], fileName, { type: "application/pdf" });

            if (navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
                try {
                    await navigator.share({
                        files: [pdfFile],
                        title: 'Rapport de Présence',
                        text: `Rapport de temps de présence (${periodSummary})`
                    });
                    return;
                } catch (err) {
                    if (err.name !== 'AbortError') console.log('Partage non disponible');
                }
            }

            const blobUrl = URL.createObjectURL(pdfBlob);
            const a = document.createElement('a');
            a.href = blobUrl;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
            return;
        }
    } catch (err) {
        console.warn('Erreur jsPDF :', err);
    }

    printReportDirectly();
}

function printReportDirectly() {
    let profiles = JSON.parse(localStorage.getItem('badgeuse_profiles')) || [];
    const found = profiles.find(p => p.email === auth.email) || {};
    const userName = found.username || found.email || '-';
    const userEmail = found.email || '-';
    const employerName = found.employer || 'Mon Employeur';
    const employerAddress = found.address || '-';

    const startStr = currentPeriodStart ? formatDateNumeric(currentPeriodStart) : '-';
    const endStr = currentPeriodEnd ? formatDateNumeric(currentPeriodEnd) : '-';
    const periodSummary = `Période du ${startStr} au ${endStr}`;
    const totalHours = formatHoursMinutes(filteredSessions.reduce((acc, s) => acc + s.durationMinutes, 0));

    let rowsHtml = filteredSessions.map(s => `
        <tr>
            <td style="border: 1px solid #cbd5e1; padding: 6px;">${s.date}</td>
            <td style="border: 1px solid #cbd5e1; padding: 6px;">${s.place}</td>
            <td style="border: 1px solid #cbd5e1; padding: 6px;">${s.entryTime ? formatTime(s.entryTime) : '-'}</td>
            <td style="border: 1px solid #cbd5e1; padding: 6px;">${s.exitTime ? formatTime(s.exitTime) : '-'}</td>
            <td style="border: 1px solid #cbd5e1; padding: 6px; font-weight: bold;">${formatHoursMinutes(s.durationMinutes)}</td>
        </tr>
    `).join('');

    const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head><title>Impression - ${userName}</title></head>
        <body>
            <h1>RAPPORT DE TEMPS DE PRÉSENCE</h1>
            <div style="text-align:center; font-weight:bold; color:#4f46e5; margin-bottom:20px;">${periodSummary}</div>
            <table width="100%" border="1" cellspacing="0" cellpadding="6" style="border-collapse:collapse; font-size:12px;">
                <thead><tr style="background:#f1f5f9;"><th>Date</th><th>Lieu</th><th>Arrivée</th><th>Départ</th><th>Durée</th></tr></thead>
                <tbody>${rowsHtml}</tbody>
            </table>
            <script>window.onload = function() { setTimeout(function() { window.print(); }, 300); };</script>
        </body>
        </html>
    `;

    const existingIframe = document.getElementById('print-iframe');
    if (existingIframe) existingIframe.remove();

    const iframe = document.createElement('iframe');
    iframe.id = 'print-iframe';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(htmlContent);
    doc.close();

    setTimeout(() => {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
    }, 500);
}

function toggleLunchInputs(checkbox) {
    const box = document.getElementById('lunch-duration-box');
    if (checkbox.checked) {
        box.classList.remove('hidden');
    } else {
        box.classList.add('hidden');
    }
}

function loadProfileDetailsIntoForm() {
    let profiles = JSON.parse(localStorage.getItem('badgeuse_profiles')) || [];
    const found = profiles.find(p => p.email === auth.email);
    if (found) {
        editingEmail = found.email;
        document.getElementById('edit-email').value = found.email;
        document.getElementById('edit-token').value = found.token;
        document.getElementById('edit-url').value = found.url;
        document.getElementById('edit-username').value = found.username || '';
        document.getElementById('edit-employer').value = found.employer || '';
        document.getElementById('edit-address').value = found.address || '';
        document.getElementById('edit-lunch-enabled').checked = found.lunchEnabled || false;
        document.getElementById('edit-lunch-duration').value = found.lunchDuration || 45;
        toggleLunchInputs(document.getElementById('edit-lunch-enabled'));

        document.getElementById('edit-form-title').innerHTML = `<i class="fa-solid fa-pen-to-square"></i> Modifier : ${found.email}`;
        document.getElementById('edit-profile-section').classList.remove('hidden');
    }
}

function renderModalProfiles() {
    const list = document.getElementById('modal-profiles-list');
    let profiles = JSON.parse(localStorage.getItem('badgeuse_profiles')) || [];

    if (profiles.length === 0) {
        list.innerHTML = `<p class="text-xs text-slate-400">Aucun compte enregistré.</p>`;
        return;
    }

    list.innerHTML = profiles.map(p => {
        const isCurrent = p.email === auth.email;
        const activeClass = isCurrent ? 'bg-indigo-50 border-indigo-300 text-indigo-900 font-bold' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50';
        return `
            <div class="flex items-center justify-between p-3 rounded-xl border ${activeClass} transition shadow-sm">
                <div class="flex items-center gap-2 truncate">
                    <i class="fa-solid fa-user-circle text-lg ${isCurrent ? 'text-indigo-600' : 'text-slate-400'}"></i>
                    <div class="truncate">
                        <p class="text-xs font-semibold truncate">${p.email}</p>
                        <p class="text-[10px] text-slate-400 truncate">${p.employer || p.url}</p>
                    </div>
                </div>
                <div class="flex items-center gap-1.5">
                    ${!isCurrent ? `<button onclick="selectProfile('${p.email}'); closeAccountsModal();" class="bg-indigo-600 hover:bg-indigo-700 text-white text-xs px-2.5 py-1.5 rounded-lg font-medium transition whitespace-nowrap">Activer</button>` : `<span class="text-xs text-emerald-600 font-bold px-1">Actif</span>`}
                    <button onclick="startEditProfile('${p.email}')" class="bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs px-2.5 py-1.5 rounded-lg font-medium transition whitespace-nowrap" title="Modifier"><i class="fa-solid fa-pen"></i></button>
                    <button onclick="deleteProfile('${p.email}')" class="text-slate-400 hover:text-rose-600 p-1.5 transition" title="Supprimer"><i class="fa-solid fa-trash-can"></i></button>
                </div>
            </div>
        `;
    }).join('');
}

function startEditProfile(email) {
    let profiles = JSON.parse(localStorage.getItem('badgeuse_profiles')) || [];
    const found = profiles.find(p => p.email === email);
    if (found) {
        editingEmail = email;
        document.getElementById('edit-email').value = found.email;
        document.getElementById('edit-token').value = found.token;
        document.getElementById('edit-url').value = found.url;
        document.getElementById('edit-username').value = found.username || '';
        document.getElementById('edit-employer').value = found.employer || '';
        document.getElementById('edit-address').value = found.address || '';
        document.getElementById('edit-lunch-enabled').checked = found.lunchEnabled || false;
        document.getElementById('edit-lunch-duration').value = found.lunchDuration || 45;
        toggleLunchInputs(document.getElementById('edit-lunch-enabled'));

        document.getElementById('edit-form-title').innerHTML = `<i class="fa-solid fa-pen-to-square"></i> Modifier : ${email}`;
        document.getElementById('edit-profile-section').classList.remove('hidden');
    }
}

function cancelEditProfile() {
    document.getElementById('edit-profile-section').classList.add('hidden');
}

function handleEditProfile(event) {
    event.preventDefault();
    const newEmail = document.getElementById('edit-email').value.trim();
    const newToken = document.getElementById('edit-token').value.trim();
    const newUrl = document.getElementById('edit-url').value.trim();
    const username = document.getElementById('edit-username').value.trim();
    const employer = document.getElementById('edit-employer').value.trim();
    const address = document.getElementById('edit-address').value.trim();
    const lunchEnabled = document.getElementById('edit-lunch-enabled').checked;
    const lunchDuration = parseInt(document.getElementById('edit-lunch-duration').value) || 45;

    if (!newEmail || !newToken || !newUrl) {
        alert('Veuillez remplir les champs obligatoires.');
        return;
    }

    let profiles = JSON.parse(localStorage.getItem('badgeuse_profiles')) || [];
    profiles = profiles.filter(p => p.email !== editingEmail);
    profiles.push({ email: newEmail, token: newToken, url: newUrl, username, employer, address, lunchEnabled, lunchDuration, mode: auth.mode });
    localStorage.setItem('badgeuse_profiles', JSON.stringify(profiles));

    auth.email = newEmail;
    auth.token = newToken;
    auth.url = newUrl;

    localStorage.setItem('badgeuse_email', newEmail);
    localStorage.setItem('badgeuse_token', newToken);
    localStorage.setItem('badgeuse_url', newUrl);

    cancelEditProfile();
    renderModalProfiles();
    checkAuthState();
    processEvents();
    alert('Paramètres enregistrés avec succès !');
}

function selectProfile(email) {
    let profiles = JSON.parse(localStorage.getItem('badgeuse_profiles')) || [];
    const found = profiles.find(p => p.email === email);
    if (found) {
        auth.email = found.email;
        auth.token = found.token;
        auth.url = found.url;
        auth.mode = found.mode || 'independent';

        localStorage.setItem('badgeuse_email', found.email);
        localStorage.setItem('badgeuse_token', found.token);
        localStorage.setItem('badgeuse_url', found.url);
        localStorage.setItem('badgeuse_mode', auth.mode);

        checkAuthState();
    }
}

async function deleteProfile(email) {
    if (confirm(`Voulez-vous supprimer le compte ${email} ?`)) {
        if (auth.mode === 'central') {
            try {
                let profiles = JSON.parse(localStorage.getItem('badgeuse_profiles')) || [];
                const target = profiles.find(p => p.email === email);
                const tokenToDelete = target ? target.token : auth.token;

                let delUrl = `${MASTER_CENTRAL_URL}?action=delete_user&email=${encodeURIComponent(email)}&token=${encodeURIComponent(tokenToDelete)}`;
                await fetch(delUrl);
            } catch (err) {
                console.error('Erreur suppression utilisateur central :', err);
            }
        }

        let profiles = JSON.parse(localStorage.getItem('badgeuse_profiles')) || [];
        profiles = profiles.filter(p => p.email !== email);
        localStorage.setItem('badgeuse_profiles', JSON.stringify(profiles));

        if (auth.email === email) {
            localStorage.removeItem('badgeuse_email');
            localStorage.removeItem('badgeuse_token');
            localStorage.removeItem('badgeuse_url');
            localStorage.removeItem('badgeuse_mode');
            auth = { email: '', token: '', url: '', mode: 'independent' };
        }
        renderModalProfiles();
        checkAuthState();
    }
}

function resetAllAccounts() {
    if (confirm('Voulez-vous effacer tous les comptes enregistrés et recommencer la configuration ?')) {
        localStorage.clear();
        auth = { email: '', token: '', url: '', mode: 'independent' };
        closeAccountsModal();
        checkAuthState();
    }
}

function openWizardForNewAccount() {
    closeAccountsModal();
    document.getElementById('setup-view').classList.remove('hidden');
}

function cancelWizard() {
    document.getElementById('setup-view').classList.add('hidden');
}

function updateGeneratedScript() {
    const scriptCode = `const TOKEN = 'VOTRE_MOT_DE_PASSE';
function doGet(e) {
  const p = e.parameter || {};
  if (p.token !== TOKEN) return ContentService.createTextOutput(JSON.stringify({ error: 'token' }));
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Presences') || SpreadsheetApp.getActiveSpreadsheet().insertSheet('Presences');
  if (p.action === 'read') {
    const data = sh.getDataRange().getValues();
    const rows = data.slice(1).map((r, idx) => ({ rowIndex: idx + 2, time: new Date(r[0]).toISOString(), event: r[1], place: r[2] }));
    return ContentService.createTextOutput(JSON.stringify(rows)).setMimeType(ContentService.MimeType.JSON);
  }
  if (p.action === 'update_event') {
    const rIdx = parseInt(p.rowIndex);
    if (rIdx > 1) sh.getRange(rIdx, 1, 1, 3).setValues([[new Date(p.time), p.event, p.place]]);
    return ContentService.createTextOutput(JSON.stringify({ ok: true }));
  }
  if (p.action === 'delete_event') {
    const rIdx = parseInt(p.rowIndex);
    if (rIdx > 1) sh.deleteRow(rIdx);
    return ContentService.createTextOutput(JSON.stringify({ ok: true }));
  }
  sh.appendRow([new Date(), p.event || 'entree', p.place || 'Bureau']);
  return ContentService.createTextOutput(JSON.stringify({ ok: true }));
}
function doPost(e) { return doGet(e); }`;
    const box = document.getElementById('script-code-box');
    if (box) box.innerText = scriptCode;
}

function copyScriptCode() {
    const codeText = document.getElementById('script-code-box').innerText;
    navigator.clipboard.writeText(codeText).then(() => {
        alert('Code du script copié !');
    });
}

function handleWizardLogin(event) {
    event.preventDefault();
    const email = document.getElementById('setup-email').value.trim();
    const token = document.getElementById('setup-token').value.trim();
    const url = document.getElementById('setup-url').value.trim();

    if (!email || !token || !url) {
        alert('Veuillez remplir tous les champs.');
        return;
    }

    saveAuthAndLogin(email, token, url, 'independent');
}

async function handleCentralLogin(event) {
    event.preventDefault();
    const email = document.getElementById('central-email').value.trim();
    const token = document.getElementById('central-token').value.trim();
    const url = MASTER_CENTRAL_URL;

    if (!email || !token) {
        alert('Veuillez renseigner votre e-mail et votre mot de passe.');
        return;
    }

    try {
        const checkUrl = `${url}?action=login&email=${encodeURIComponent(email)}&token=${encodeURIComponent(token)}`;
        const response = await fetch(checkUrl);
        const result = await response.json();

        if (result.error) {
            throw new Error(result.error);
        }

        saveAuthAndLogin(email, token, url, 'central');
    } catch (err) {
        alert('Erreur de connexion : ' + err.message);
    }
}

async function handleCentralRegister() {
    const email = document.getElementById('central-email').value.trim();
    const token = document.getElementById('central-token').value.trim();
    const url = MASTER_CENTRAL_URL;

    if (!email || !token) {
        alert('Veuillez renseigner votre e-mail et choisir un mot de passe.');
        return;
    }

    try {
        const regUrl = `${url}?action=register&email=${encodeURIComponent(email)}&token=${encodeURIComponent(token)}`;
        const response = await fetch(regUrl);
        const result = await response.json();

        if (result.error) {
            throw new Error(result.error);
        }

        alert('Compte créé avec succès ! Connexion en cours...');
        saveAuthAndLogin(email, token, url, 'central');
    } catch (err) {
        alert('Erreur lors de la création du compte : ' + err.message);
    }
}

function openHelpModal() {
    const workplace = document.getElementById('workplace-select').value || 'Anjou Etude';
    const entreeUrl = `${auth.url}?token=${encodeURIComponent(auth.token)}&event=entree&place=${encodeURIComponent(workplace)}${auth.mode === 'central' ? '&email=' + encodeURIComponent(auth.email) : ''}`;
    const sortieUrl = `${auth.url}?token=${encodeURIComponent(auth.token)}&event=sortie&place=${encodeURIComponent(workplace)}${auth.mode === 'central' ? '&email=' + encodeURIComponent(auth.email) : ''}`;

    document.getElementById('auto-url-entree').value = entreeUrl;
    document.getElementById('auto-url-sortie').value = sortieUrl;
    document.getElementById('help-modal').classList.remove('hidden');
}

function closeHelpModal() {
    document.getElementById('help-modal').classList.add('hidden');
}

function switchTab(platform) {
    const tabIos = document.getElementById('tab-ios');
    const tabAndroid = document.getElementById('tab-android');
    const panelIos = document.getElementById('panel-ios');
    const panelAndroid = document.getElementById('panel-android');

    if (platform === 'ios') {
        tabIos.className = 'flex-1 py-3 text-center font-bold text-sm border-b-2 border-indigo-600 text-indigo-600 transition flex items-center justify-center gap-2';
        tabAndroid.className = 'flex-1 py-3 text-center font-bold text-sm border-b-2 border-transparent text-slate-400 hover:text-slate-600 transition flex items-center justify-center gap-2';
        panelIos.classList.remove('hidden');
        panelAndroid.classList.add('hidden');
    } else {
        tabAndroid.className = 'flex-1 py-3 text-center font-bold text-sm border-b-2 border-indigo-600 text-indigo-600 transition flex items-center justify-center gap-2';
        tabIos.className = 'flex-1 py-3 text-center font-bold text-sm border-b-2 border-transparent text-slate-400 hover:text-slate-600 transition flex items-center justify-center gap-2';
        panelAndroid.classList.remove('hidden');
        panelIos.classList.add('hidden');
    }
}

function copyAutoUrl(type) {
    const inputId = type === 'entree' ? 'auto-url-entree' : 'auto-url-sortie';
    const inputEl = document.getElementById(inputId);
    inputEl.select();
    inputEl.setSelectionRange(0, 99999);

    navigator.clipboard.writeText(inputEl.value).then(() => {
        alert(`URL d'${type === 'entree' ? 'Arrivée' : 'Départ'} copiée dans le presse-papier !`);
    }).catch(err => {
        alert('Erreur lors de la copie : ' + err);
    });
}

function updateWorkplacesDropdown() {
    const select = document.getElementById('workplace-select');
    if (!select) return;

    let placesSet = new Set(['Anjou Etude', 'Bureau Secondaire', 'Télétravail']);

    cloudWorkplaces.forEach(p => placesSet.add(p));

    rawEvents.forEach(ev => {
        if (ev.place) placesSet.add(ev.place.trim());
    });

    let customPlaces = JSON.parse(localStorage.getItem(`badgeuse_places_${auth.email}`)) || [];
    customPlaces.forEach(p => placesSet.add(p));

    const currentVal = select.value;
    select.innerHTML = Array.from(placesSet).map(place => `
        <option value="${place}" class="text-slate-800" ${place === currentVal ? 'selected' : ''}>${place}</option>
    `).join('');
}

async function addCustomWorkplace() {
    const newPlace = prompt('Entrez le nom du nouveau lieu de travail :', '');
    if (!newPlace || !newPlace.trim()) return;

    const placeName = newPlace.trim();

    let customPlaces = JSON.parse(localStorage.getItem(`badgeuse_places_${auth.email}`)) || [];
    if (!customPlaces.includes(placeName)) {
        customPlaces.push(placeName);
        localStorage.setItem(`badgeuse_places_${auth.email}`, JSON.stringify(customPlaces));
    }

    if (auth.mode === 'central' && auth.url && auth.token) {
        try {
            if (!cloudWorkplaces.includes(placeName)) {
                cloudWorkplaces.push(placeName);
            }
            const allPlacesStr = cloudWorkplaces.join(',');
            const url = `${auth.url}?token=${encodeURIComponent(auth.token)}&action=save_workplaces&email=${encodeURIComponent(auth.email)}&workplaces=${encodeURIComponent(allPlacesStr)}`;
            await fetch(url);
        } catch (err) {
            console.error('Erreur enregistrement lieu central :', err);
        }
    }

    updateWorkplacesDropdown();
    document.getElementById('workplace-select').value = placeName;
}

// Period handling
function handlePeriodChange() {
    const val = document.getElementById('period-select').value;
    const customBox = document.getElementById('custom-dates-box');
    if (val === 'custom') {
        customBox.classList.remove('hidden');
    } else {
        customBox.classList.add('hidden');
    }
    updateStatistics();
}

function updateStatistics() {
    processEvents();
}

function getPeriodFilteredSessions() {
    const val = document.getElementById('period-select').value;
    const now = new Date();
    let start = new Date();
    let end = new Date();
    let label = 'Période';

    if (val === 'current-week') {
        const dayOfWeek = now.getDay() === 0 ? 6 : now.getDay() - 1;
        start = new Date(now);
        start.setDate(now.getDate() - dayOfWeek);
        start.setHours(0,0,0,0);
        end = new Date(now);
        end.setHours(23,59,59,999);
        label = 'Semaine en cours';
    } else if (val === 'prev-week') {
        const dayOfWeek = now.getDay() === 0 ? 6 : now.getDay() - 1;
        start = new Date(now);
        start.setDate(now.getDate() - dayOfWeek - 7);
        start.setHours(0,0,0,0);
        end = new Date(now);
        end.setDate(now.getDate() - dayOfWeek - 1);
        end.setHours(23,59,59,999);
        label = 'Semaine précédente';
    } else if (val === 'current-month') {
        start = new Date(now.getFullYear(), now.getMonth(), 1);
        end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
        label = 'Mois en cours';
    } else if (val === 'prev-month') {
        start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
        label = 'Mois précédent';
    } else if (val === 'custom') {
        const sInput = document.getElementById('custom-start').value;
        const eInput = document.getElementById('custom-end').value;
        start = sInput ? new Date(sInput) : new Date(0);
        start.setHours(0,0,0,0);
        end = eInput ? new Date(eInput) : new Date();
        end.setHours(23,59,59,999);
        label = `Du ${formatDateNumeric(start)} au ${formatDateNumeric(end)}`;
    }

    currentPeriodStart = start;
    currentPeriodEnd = end;

    const periodLabelEl = document.getElementById('kpi-period-label');
    if (periodLabelEl) periodLabelEl.textContent = label;

    return processedSessions.filter(s => {
        const d = new Date(s.rawDate);
        return d >= start && d <= end;
    });
}

async function refreshData() {
    if (!auth.url || !auth.token) return;

    const icon = document.getElementById('refresh-icon');
    if (icon) icon.classList.add('fa-spin');

    try {
        let fetchUrl = `${auth.url}?action=read&token=${encodeURIComponent(auth.token)}`;
        if (auth.mode === 'central') {
            fetchUrl += `&email=${encodeURIComponent(auth.email)}`;
        }
        const response = await fetch(fetchUrl);
        const data = await response.json();

        if (data.error) {
            throw new Error(data.error);
        }

        if (Array.isArray(data)) {
            rawEvents = data.map(r => ({
                rowIndex: r.rowIndex,
                time: r.time,
                event: r.event,
                place: r.place
            })).sort((a, b) => new Date(a.time) - new Date(b.time));
            cloudWorkplaces = [];
        } else {
            rawEvents = (data.events || []).map(r => ({
                rowIndex: r.rowIndex,
                time: r.time,
                event: r.event,
                place: r.place
            })).sort((a, b) => new Date(a.time) - new Date(b.time));
            cloudWorkplaces = data.workplaces || [];
        }

        updateWorkplacesDropdown();
        processEvents();
    } catch (error) {
        console.error('Erreur de synchronisation :', error);
        alert('Erreur lors de la récupération des données : ' + error.message);
    } finally {
        if (icon) icon.classList.remove('fa-spin');
    }
}

async function sendEvent(eventType) {
    if (!auth.url || !auth.token) return;

    const place = document.getElementById('workplace-select').value;
    const now = new Date().toISOString();

    try {
        let targetUrl = `${auth.url}?token=${encodeURIComponent(auth.token)}&event=${eventType}&place=${encodeURIComponent(place)}&time=${encodeURIComponent(now)}`;
        if (auth.mode === 'central') {
            targetUrl += `&email=${encodeURIComponent(auth.email)}`;
        }
        const response = await fetch(targetUrl);
        const result = await response.json();

        if (result.error) {
            throw new Error(result.error);
        }

        alert(`Événement "${eventType}" (${place}) enregistré avec succès !`);
        refreshData();
    } catch (error) {
        console.error('Erreur d\'envoi :', error);
        alert('Erreur lors de l\'enregistrement : ' + error.message);
    }
}

function processEvents() {
    processedSessions = [];
    let currentEntry = null;

    let profiles = JSON.parse(localStorage.getItem('badgeuse_profiles')) || [];
    const currentProfile = profiles.find(p => p.email === auth.email) || {};
    const lunchEnabled = currentProfile.lunchEnabled || false;
    const lunchMinutes = parseInt(currentProfile.lunchDuration) || 45;

    rawEvents.forEach((ev, idx) => {
        if (!ev.time) return;
        const evTime = new Date(ev.time);
        const eventType = (ev.event || '').toLowerCase().trim();

        if (eventType.includes('entree') || eventType.includes('in') || eventType.includes('arrivée')) {
            if (currentEntry) {
                processedSessions.push({
                    index: processedSessions.length,
                    entryEvent: currentEntry,
                    exitEvent: null,
                    date: formatDate(currentEntry.time),
                    rawDate: new Date(currentEntry.time),
                    place: currentEntry.place || 'Bureau',
                    entryTime: currentEntry.time,
                    exitTime: null,
                    durationMinutes: 0,
                    status: 'Incomplet'
                });
            }
            currentEntry = ev;
        } else if (eventType.includes('sortie') || eventType.includes('out') || eventType.includes('départ')) {
            if (currentEntry) {
                const entryTime = new Date(currentEntry.time);
                const exitTime = evTime;
                let diffMs = exitTime - entryTime;
                let durationMinutes = diffMs > 0 ? Math.floor(diffMs / 60000) : 0;

                if (lunchEnabled && durationMinutes > 0) {
                    const entryDate = new Date(currentEntry.time);
                    const exitDate = evTime;

                    const midStart = new Date(entryDate);
                    midStart.setHours(12, 0, 0, 0);
                    const midEnd = new Date(entryDate);
                    midEnd.setHours(14, 0, 0, 0);

                    if (entryDate.getTime() <= (midStart.getTime() + 30*60000) && exitDate.getTime() >= (midEnd.getTime() - 30*60000)) {
                        let leftDuringLunch = false;
                        rawEvents.forEach(otherEv => {
                            if (otherEv !== currentEntry && otherEv !== ev) {
                                const oTime = new Date(otherEv.time);
                                const oType = (otherEv.event || '').toLowerCase().trim();
                                if (oTime.toDateString() === entryDate.toDateString() &&
                                    (oType.includes('sortie') || oType.includes('out') || oType.includes('départ')) &&
                                    oTime.getHours() >= 12 && oTime.getHours() < 14) {
                                    leftDuringLunch = true;
                                }
                            }
                        });

                        if (!leftDuringLunch) {
                            durationMinutes = Math.max(0, durationMinutes - lunchMinutes);
                        }
                    }
                }

                processedSessions.push({
                    index: processedSessions.length,
                    entryEvent: currentEntry,
                    exitEvent: ev,
                    date: formatDate(entryTime),
                    rawDate: entryTime,
                    place: currentEntry.place || ev.place || 'Bureau',
                    entryTime: currentEntry.time,
                    exitTime: ev.time,
                    durationMinutes: durationMinutes,
                    status: 'Terminé'
                });
                currentEntry = null;
            } else {
                processedSessions.push({
                    index: processedSessions.length,
                    entryEvent: null,
                    exitEvent: ev,
                    date: formatDate(evTime),
                    rawDate: evTime,
                    place: ev.place || 'Bureau',
                    entryTime: null,
                    exitTime: ev.time,
                    durationMinutes: 0,
                    status: 'Sortie isolée'
                });
            }
        }
    });

    if (currentEntry) {
        processedSessions.push({
            index: processedSessions.length,
            entryEvent: currentEntry,
            exitEvent: null,
            date: formatDate(new Date(currentEntry.time)),
            rawDate: new Date(currentEntry.time),
            place: currentEntry.place || 'Bureau',
            entryTime: currentEntry.time,
            exitTime: null,
            durationMinutes: 0,
            status: 'En cours'
        });
    }

    processedSessions.sort((a, b) => b.rawDate - a.rawDate);
    updateUI();
}

function updateUI() {
    filteredSessions = getPeriodFilteredSessions();
    updateKPIs();
    updateTable(filteredSessions);
    updateWeeklyChart();
}

function updateKPIs() {
    const todayStr = new Date().toDateString();
    let todayMinutes = 0;
    let periodMinutes = 0;
    let isCurrentlyPresent = false;
    let lastEvent = rawEvents.length > 0 ? rawEvents[rawEvents.length - 1] : null;

    processedSessions.forEach(s => {
        if (new Date(s.rawDate).toDateString() === todayStr) {
            todayMinutes += s.durationMinutes;
            if (s.status === 'En cours') {
                isCurrentlyPresent = true;
                const start = new Date(s.entryTime);
                const now = new Date();
                const diff = Math.floor((now - start) / 60000);
                if (diff > 0) todayMinutes += diff;
            }
        }
    });

    filteredSessions.forEach(s => {
        periodMinutes += s.durationMinutes;
    });

    const stateBadge = document.getElementById('current-state-badge');
    const actionTitle = document.getElementById('current-action-title');
    const todayStatusEl = document.getElementById('kpi-today-status');

    if (isCurrentlyPresent) {
        if (stateBadge) {
            stateBadge.textContent = 'Statut : Présent(e) 🟢';
            stateBadge.className = 'text-xs uppercase tracking-wider bg-emerald-500/30 text-emerald-100 px-3 py-1 rounded-full font-medium';
        }
        if (actionTitle) actionTitle.textContent = 'Vous êtes actuellement sur site';
        if (todayStatusEl) {
            todayStatusEl.textContent = 'Statut : Présent(e)';
            todayStatusEl.className = 'text-xs text-emerald-600 font-semibold mt-1';
        }
    } else {
        if (stateBadge) {
            stateBadge.textContent = 'Statut : Absent(e) 🔴';
            stateBadge.className = 'text-xs uppercase tracking-wider bg-rose-500/30 text-rose-100 px-3 py-1 rounded-full font-medium';
        }
        if (actionTitle) actionTitle.textContent = 'Pointage Rapide';
        if (todayStatusEl) {
            todayStatusEl.textContent = 'Statut : Absent(e)';
            todayStatusEl.className = 'text-xs text-slate-500 mt-1';
        }
    }

    const kpiToday = document.getElementById('kpi-today');
    if (kpiToday) kpiToday.textContent = formatHoursMinutes(todayMinutes);

    const kpiPeriodTotal = document.getElementById('kpi-period-total');
    if (kpiPeriodTotal) kpiPeriodTotal.textContent = formatHoursMinutes(periodMinutes);

    const targetMinutes = 35 * 60;
    const overtimeMinutes = periodMinutes - targetMinutes;
    const overtimeEl = document.getElementById('kpi-overtime');
    if (overtimeEl) {
        if (overtimeMinutes >= 0) {
            overtimeEl.textContent = '+' + formatHoursMinutes(overtimeMinutes);
            overtimeEl.className = 'text-2xl font-bold text-emerald-600 mt-1';
        } else {
            overtimeEl.textContent = '-' + formatHoursMinutes(Math.abs(overtimeMinutes));
            overtimeEl.className = 'text-2xl font-bold text-rose-600 mt-1';
        }
    }

    if (lastEvent) {
        const kpiLast = document.getElementById('kpi-last');
        const kpiLastPlace = document.getElementById('kpi-last-place');
        if (kpiLast) kpiLast.textContent = (lastEvent.event || '').toUpperCase();
        if (kpiLastPlace) kpiLastPlace.textContent = `${lastEvent.place || 'Bureau'} (${formatTime(lastEvent.time)})`;
    }
}

function updateTable(sessions) {
    const tbody = document.getElementById('sessions-table-body');
    if (!tbody) return;
    if (sessions.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="py-8 text-center text-slate-400">Aucun pointage trouvé pour cette période.</td></tr>`;
        return;
    }

    tbody.innerHTML = sessions.map((s, idx) => {
        const badgeColor = s.status.includes('Terminé')
            ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
            : s.status === 'En cours'
            ? 'bg-amber-50 text-amber-700 border border-amber-100'
            : 'bg-slate-100 text-slate-700';

        return `
            <tr class="hover:bg-slate-50/50 transition">
                <td class="py-3.5 px-6"><span class="px-2.5 py-1 rounded-full text-xs font-medium ${badgeColor}">${s.status}</span></td>
                <td class="py-3.5 px-6 font-medium text-slate-800">${s.date}</td>
                <td class="py-3.5 px-6 text-slate-600">${s.place}</td>
                <td class="py-3.5 px-6 text-slate-600">${s.entryTime ? formatDateTimeLocalDisplay(s.entryTime) : '-'}</td>
                <td class="py-3.5 px-6 text-slate-600">${s.exitTime ? formatDateTimeLocalDisplay(s.exitTime) : '<span class="text-amber-600 font-medium">En cours...</span>'}</td>
                <td class="py-3.5 px-6 font-semibold text-slate-800">${formatHoursMinutes(s.durationMinutes)}</td>
                <td class="py-3.5 px-6 text-right">
                    <button onclick="openEditSessionModal(${s.index})" class="text-indigo-600 hover:text-indigo-800 p-1.5 transition" title="Modifier"><i class="fa-solid fa-pen"></i></button>
                    <button onclick="deleteSessionItem(${s.index})" class="text-slate-400 hover:text-rose-600 p-1.5 transition" title="Supprimer"><i class="fa-solid fa-trash-can"></i></button>
                </td>
            </tr>
        `;
    }).join('');
}

function filterTable() {
    const query = document.getElementById('search-input').value.toLowerCase();
    const filtered = filteredSessions.filter(s =>
        s.date.toLowerCase().includes(query) ||
        s.place.toLowerCase().includes(query) ||
        s.status.toLowerCase().includes(query)
    );
    updateTable(filtered);
}

// Session Editing & Deletion updating Google Sheet directly via rowIndex
async function openEditSessionModal(index) {
    const s = processedSessions.find(item => item.index === index);
    if (!s) return;

    document.getElementById('edit-session-index').value = index;
    document.getElementById('modal-session-place').value = s.place;
    document.getElementById('modal-session-entry').value = s.entryTime ? toDatetimeLocalString(new Date(s.entryTime)) : '';
    document.getElementById('modal-session-exit').value = s.exitTime ? toDatetimeLocalString(new Date(s.exitTime)) : '';
    document.getElementById('edit-session-modal').classList.remove('hidden');
}

function closeSessionModal() {
    document.getElementById('edit-session-modal').classList.add('hidden');
}

async function saveSessionEdit() {
    const index = parseInt(document.getElementById('edit-session-index').value);
    const place = document.getElementById('modal-session-place').value.trim();
    const entryTime = document.getElementById('modal-session-entry').value;
    const exitTime = document.getElementById('modal-session-exit').value;

    const s = processedSessions.find(item => item.index === index);
    if (!s) return;

    closeSessionModal();

    if (!auth.url || !auth.token) {
        alert('Paramètres de connexion manquants.');
        return;
    }

    try {
        if (s.entryEvent && s.entryEvent.rowIndex && entryTime) {
            const entryISO = new Date(entryTime).toISOString();
            let url = `${auth.url}?token=${encodeURIComponent(auth.token)}&action=update_event&rowIndex=${s.entryEvent.rowIndex}&time=${encodeURIComponent(entryISO)}&event=entree&place=${encodeURIComponent(place)}`;
            if (auth.mode === 'central') url += `&email=${encodeURIComponent(auth.email)}`;
            await fetch(url);
        }

        if (s.exitEvent && s.exitEvent.rowIndex && exitTime) {
            const exitISO = new Date(exitTime).toISOString();
            let url = `${auth.url}?token=${encodeURIComponent(auth.token)}&action=update_event&rowIndex=${s.exitEvent.rowIndex}&time=${encodeURIComponent(exitISO)}&event=sortie&place=${encodeURIComponent(place)}`;
            if (auth.mode === 'central') url += `&email=${encodeURIComponent(auth.email)}`;
            await fetch(url);
        }

        alert('Modification enregistrée dans le Google Sheet !');
        refreshData();
    } catch (err) {
        console.error('Erreur lors de la modification dans le Google Sheet :', err);
        alert('Erreur lors de la mise à jour : ' + err.message);
    }
}

async function deleteSessionItem(index) {
    if (!confirm('Voulez-vous supprimer ce pointage du Google Sheet ?')) return;

    const s = processedSessions.find(item => item.index === index);
    if (!s) return;

    if (!auth.url || !auth.token) {
        alert('Paramètres de connexion manquants.');
        return;
    }

    try {
        if (s.entryEvent && s.entryEvent.rowIndex) {
            let url = `${auth.url}?token=${encodeURIComponent(auth.token)}&action=delete_event&rowIndex=${s.entryEvent.rowIndex}`;
            if (auth.mode === 'central') url += `&email=${encodeURIComponent(auth.email)}`;
            await fetch(url);
        }
        if (s.exitEvent && s.exitEvent.rowIndex) {
            let url = `${auth.url}?token=${encodeURIComponent(auth.token)}&action=delete_event&rowIndex=${s.exitEvent.rowIndex}`;
            if (auth.mode === 'central') url += `&email=${encodeURIComponent(auth.email)}`;
            await fetch(url);
        }

        alert('Pointage supprimé du Google Sheet !');
        refreshData();
    } catch (err) {
        console.error('Erreur lors de la suppression dans le Google Sheet :', err);
        alert('Erreur lors de la suppression : ' + err.message);
    }
}

// Update weekly chart
function updateWeeklyChart() {
    const ctx = document.getElementById('weeklyChart');
    if (!ctx) return;
    const dayLabels = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
    const dailyHours = [0, 0, 0, 0, 0, 0, 0];

    filteredSessions.forEach(s => {
        const sDate = new Date(s.rawDate);
        let dIndex = sDate.getDay() === 0 ? 6 : sDate.getDay() - 1;
        dailyHours[dIndex] += s.durationMinutes / 60;
    });

    if (weeklyChartInstance) {
        weeklyChartInstance.destroy();
    }

    weeklyChartInstance = new Chart(ctx.getContext('2d'), {
        type: 'bar',
        data: {
            labels: dayLabels,
            datasets: [{
                label: 'Heures travaillées',
                data: dailyHours,
                backgroundColor: 'rgba(99, 102, 241, 0.8)',
                hoverBackgroundColor: 'rgba(79, 70, 229, 1)',
                borderRadius: 8,
                barThickness: 28
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const hours = Math.floor(context.raw);
                            const minutes = Math.round((context.raw - hours) * 60);
                            return ` ${hours}h ${minutes}m`;
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    max: 12,
                    grid: { color: 'rgba(241, 245, 249, 1)' },
                    ticks: { font: { size: 11 } }
                },
                x: {
                    grid: { display: false },
                    ticks: { font: { size: 11, weight: '600' } }
                }
            }
        }
    });
}

// Helpers
function formatTime(isoString) {
    if (!isoString) return '-';
    const d = new Date(isoString);
    return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function formatDateTimeLocalDisplay(isoString) {
    if (!isoString) return '-';
    const d = new Date(isoString);
    return `${d.toLocaleDateString('fr-FR')} ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
}

function formatDate(dateObj) {
    const d = new Date(dateObj);
    return d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

function formatDateNumeric(dateObj) {
    const d = new Date(dateObj);
    return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function toDatetimeLocalString(date) {
    const pad = (n) => n < 10 ? '0' + n : n;
    return date.getFullYear() + '-' +
        pad(date.getMonth() + 1) + '-' +
        pad(date.getDate()) + 'T' +
        pad(date.getHours()) + ':' +
        pad(date.getMinutes());
}

function formatHoursMinutes(totalMinutes) {
    if (!totalMinutes || totalMinutes <= 0) return '0h 00m';
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    return `${hours}h ${mins.toString().padStart(2, '0')}m`;
}
