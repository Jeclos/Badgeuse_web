// Badgeuse Web App with Cloud-Synced Edits via Google Sheets, PDF Print & Advanced Stats

let auth = {
    email: localStorage.getItem('badgeuse_email') || '',
    token: localStorage.getItem('badgeuse_token') || '',
    url: localStorage.getItem('badgeuse_url') || ''
};

let rawEvents = [];
let processedSessions = [];
let filteredSessions = [];
let currentPeriodStart = null;
let currentPeriodEnd = null;
let weeklyChartInstance = null;
let editingEmail = null;

document.addEventListener('DOMContentLoaded', () => {
    checkAuthState();
    updateGeneratedScript();
});

function checkAuthState() {
    const setupView = document.getElementById('setup-view');
    const dashboard = document.getElementById('app-dashboard');

    if (auth.email && auth.token && auth.url) {
        setupView.classList.add('hidden');
        dashboard.classList.remove('hidden');
        document.getElementById('user-email-display').textContent = auth.email;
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
    document.getElementById('export-options-modal').classList.remove('hidden');
}

function closeExportModal() {
    document.getElementById('export-options-modal').classList.add('hidden');
}

async function executeExportAction(actionType) {
    closeExportModal();
    if (actionType === 'download-pdf') {
        printOrExportPDF(true);
    } else if (actionType === 'google-drive') {
        await shareReportFile();
    } else if (actionType === 'print') {
        printOrExportPDF(false);
    }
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
    profiles.push({ email: newEmail, token: newToken, url: newUrl, username, employer, address, lunchEnabled, lunchDuration });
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

        localStorage.setItem('badgeuse_email', found.email);
        localStorage.setItem('badgeuse_token', found.token);
        localStorage.setItem('badgeuse_url', found.url);

        checkAuthState();
    }
}

function deleteProfile(email) {
    if (confirm(`Voulez-vous supprimer le compte ${email} ?`)) {
        let profiles = JSON.parse(localStorage.getItem('badgeuse_profiles')) || [];
        profiles = profiles.filter(p => p.email !== email);
        localStorage.setItem('badgeuse_profiles', JSON.stringify(profiles));

        if (auth.email === email) {
            localStorage.removeItem('badgeuse_email');
            localStorage.removeItem('badgeuse_token');
            localStorage.removeItem('badgeuse_url');
            auth = { email: '', token: '', url: '' };
        }
        renderModalProfiles();
        checkAuthState();
    }
}

function resetAllAccounts() {
    if (confirm('Voulez-vous effacer tous les comptes enregistrés et recommencer la configuration ?')) {
        localStorage.clear();
        auth = { email: '', token: '', url: '' };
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
    const t1 = document.getElementById('gen-token').value;
    const t2 = document.getElementById('gen-token-confirm').value;
    const warning = document.getElementById('token-match-warning');

    let activeToken = 'VOTRE_MOT_DE_PASSE';

    if (t1 || t2) {
        if (t1 !== t2) {
            warning.classList.remove('hidden');
        } else {
            warning.classList.add('hidden');
            activeToken = t1;
        }
    }

    const scriptCode = `const TOKEN = '${activeToken}';

function doGet(e) {
  const p = e.parameter || {};
  if (p.token !== TOKEN) return ContentService.createTextOutput(JSON.stringify({ error: 'token' }));

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName('Presences') || ss.insertSheet('Presences');
  const editsSh = ss.getSheetByName('Edits') || ss.insertSheet('Edits');

  if (p.action === 'read') {
    const rows = sh.getDataRange().getValues().slice(1).map(r => ({ time: new Date(r[0]).toISOString(), event: r[1], place: r[2] }));
    const editsRows = editsSh.getDataRange().getValues().slice(1).map(r => ({ index: r[0], place: r[1], entryTime: r[2], exitTime: r[3] }));

    const result = { events: rows, edits: editsRows };
    return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
  }

  if (p.action === 'save_edit') {
    const index = p.index;
    const place = p.place || '';
    const entryTime = p.entryTime || '';
    const exitTime = p.exitTime || '';

    const data = editsSh.getDataRange().getValues();
    let foundRow = -1;
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]) === String(index)) {
        foundRow = i + 1;
        break;
      }
    }

    if (foundRow > 0) {
      editsSh.getRange(foundRow, 1, 1, 4).setValues([[index, place, entryTime, exitTime]]);
    } else {
      editsSh.appendRow([index, place, entryTime, exitTime]);
    }

    return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
  }

  sh.appendRow([new Date(), p.event || 'entree', p.place || 'Bureau']);
  return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) { return doGet(e); }`;

    document.getElementById('script-code-box').innerText = scriptCode;
}

function copyScriptCode() {
    const t1 = document.getElementById('gen-token').value;
    const t2 = document.getElementById('gen-token-confirm').value;

    if (!t1 || t1 !== t2) {
        alert('Veuillez d\'abord saisir et confirmer votre mot de passe secret (TOKEN) à l\'étape 2.');
        document.getElementById('gen-token').focus();
        return;
    }

    const codeText = document.getElementById('script-code-box').innerText;
    navigator.clipboard.writeText(codeText).then(() => {
        alert('Code du script copié avec votre mot de passe personnel ! Vous pouvez le coller dans Apps Script.');
    }).catch(err => {
        alert('Erreur lors de la copie : ' + err);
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

    let profiles = JSON.parse(localStorage.getItem('badgeuse_profiles')) || [];
    const existingIndex = profiles.findIndex(p => p.email === email);
    if (existingIndex >= 0) {
        profiles[existingIndex] = { ...profiles[existingIndex], email, token, url };
    } else {
        profiles.push({ email, token, url, username: email, employer: 'Mon Employeur', address: '', lunchEnabled: false, lunchDuration: 45 });
    }
    localStorage.setItem('badgeuse_profiles', JSON.stringify(profiles));

    localStorage.setItem('badgeuse_email', email);
    localStorage.setItem('badgeuse_token', token);
    localStorage.setItem('badgeuse_url', url);

    auth.email = email;
    auth.token = token;
    auth.url = url;

    document.getElementById('setup-view').classList.add('hidden');
    checkAuthState();
}

function openHelpModal() {
    const workplace = document.getElementById('workplace-select').value || 'Anjou Etude';
    const entreeUrl = `${auth.url}?token=${encodeURIComponent(auth.token)}&event=entree&place=${encodeURIComponent(workplace)}`;
    const sortieUrl = `${auth.url}?token=${encodeURIComponent(auth.token)}&event=sortie&place=${encodeURIComponent(workplace)}`;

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

function addCustomWorkplace() {
    const newPlace = prompt('Entrez le nom du nouveau lieu de travail :', '');
    if (!newPlace || !newPlace.trim()) return;

    const placeName = newPlace.trim();
    let customPlaces = JSON.parse(localStorage.getItem(`badgeuse_places_${auth.email}`)) || [];
    if (!customPlaces.includes(placeName)) {
        customPlaces.push(placeName);
        localStorage.setItem(`badgeuse_places_${auth.email}`, JSON.stringify(customPlaces));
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
        const fetchUrl = `${auth.url}?action=read&token=${encodeURIComponent(auth.token)}`;
        const response = await fetch(fetchUrl);
        const data = await response.json();

        if (data.error) {
            throw new Error(data.error);
        }

        // Support both old array format and new { events, edits } format
        if (Array.isArray(data)) {
            rawEvents = data.sort((a, b) => new Date(a.time) - new Date(b.time));
        } else {
            rawEvents = (data.events || []).sort((a, b) => new Date(a.time) - new Date(b.time));
            if (data.edits) {
                let localEdits = {};
                data.edits.forEach(ed => {
                    localEdits[ed.index] = {
                        place: ed.place,
                        entryTime: ed.entryTime || null,
                        exitTime: ed.exitTime || null
                    };
                });
                localStorage.setItem(`badgeuse_edits_${auth.email}`, JSON.stringify(localEdits));
            }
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
        const targetUrl = `${auth.url}?token=${encodeURIComponent(auth.token)}&event=${eventType}&place=${encodeURIComponent(place)}&time=${encodeURIComponent(now)}`;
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

                // Lunch break automatic deduction check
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
            date: formatDate(new Date(currentEntry.time)),
            rawDate: new Date(currentEntry.time),
            place: currentEntry.place || 'Bureau',
            entryTime: currentEntry.time,
            exitTime: null,
            durationMinutes: 0,
            status: 'En cours'
        });
    }

    let localEdits = JSON.parse(localStorage.getItem(`badgeuse_edits_${auth.email}`)) || {};
    processedSessions.forEach(s => {
        if (localEdits[s.index]) {
            const ed = localEdits[s.index];
            if (ed.place) s.place = ed.place;
            if (ed.entryTime) {
                s.entryTime = ed.entryTime;
                s.date = formatDate(ed.entryTime);
                s.rawDate = new Date(ed.entryTime);
            }
            if (ed.exitTime) s.exitTime = ed.exitTime;
            if (s.entryTime && s.exitTime) {
                const diff = new Date(s.exitTime) - new Date(s.entryTime);
                let dur = diff > 0 ? Math.floor(diff / 60000) : 0;

                if (lunchEnabled && dur > 0) {
                    const entryDate = new Date(s.entryTime);
                    const exitDate = new Date(s.exitTime);
                    const midStart = new Date(entryDate);
                    midStart.setHours(12, 0, 0, 0);
                    const midEnd = new Date(entryDate);
                    midEnd.setHours(14, 0, 0, 0);
                    if (entryDate.getTime() <= (midStart.getTime() + 30*60000) && exitDate.getTime() >= (midEnd.getTime() - 30*60000)) {
                        dur = Math.max(0, dur - lunchMinutes);
                    }
                }
                s.durationMinutes = dur;
                s.status = 'Terminé (Modifié)';
            }
        }
    });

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

// Session Editing & Deletion with Cloud Sync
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

    const entryISO = entryTime ? new Date(entryTime).toISOString() : '';
    const exitISO = exitTime ? new Date(exitTime).toISOString() : '';

    // Save locally
    let localEdits = JSON.parse(localStorage.getItem(`badgeuse_edits_${auth.email}`)) || {};
    localEdits[index] = {
        place,
        entryTime: entryISO || null,
        exitTime: exitISO || null
    };
    localStorage.setItem(`badgeuse_edits_${auth.email}`, JSON.stringify(localEdits));

    closeSessionModal();

    // Sync to Google Sheets Cloud
    if (auth.url && auth.token) {
        try {
            const syncUrl = `${auth.url}?token=${encodeURIComponent(auth.token)}&action=save_edit&index=${index}&place=${encodeURIComponent(place)}&entryTime=${encodeURIComponent(entryISO)}&exitTime=${encodeURIComponent(exitISO)}`;
            await fetch(syncUrl);
        } catch (err) {
            console.error('Erreur de synchronisation cloud de l\'édition :', err);
        }
    }

    processEvents();
}

async function deleteSessionItem(index) {
    if (confirm('Voulez-vous supprimer ce pointage ?')) {
        let localEdits = JSON.parse(localStorage.getItem(`badgeuse_edits_${auth.email}`)) || {};
        localEdits[index] = {
            place: 'Supprimé',
            entryTime: '',
            exitTime: ''
        };
        let s = processedSessions.find(item => item.index === index);
        if (s) s.durationMinutes = 0;

        localStorage.setItem(`badgeuse_edits_${auth.email}`, JSON.stringify(localEdits));

        // Sync deletion to Google Sheets Cloud
        if (auth.url && auth.token) {
            try {
                const syncUrl = `${auth.url}?token=${encodeURIComponent(auth.token)}&action=save_edit&index=${index}&place=${encodeURIComponent('Supprimé')}&entryTime=&exitTime=`;
                await fetch(syncUrl);
            } catch (err) {
                console.error('Erreur de synchronisation cloud de la suppression :', err);
            }
        }

        processEvents();
    }
}

async function printOrExportPDF(downloadMode) {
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
        <head>
            <title>Rapport de Temps de Présence - ${userName}</title>
            <style>
                body { font-family: Arial, sans-serif; padding: 20px; color: #1e293b; }
                h1 { text-align: center; font-size: 18px; margin-bottom: 5px; }
                .period { text-align: center; font-size: 14px; font-weight: bold; color: #4f46e5; margin-bottom: 20px; }
                .grid { display: flex; justify-content: space-between; margin-bottom: 20px; background: #f8fafc; padding: 15px; border-radius: 8px; font-size: 12px; }
                .total { font-size: 14px; font-weight: bold; margin-bottom: 15px; }
                table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 30px; }
                th { background: #f1f5f9; border: 1px solid #cbd5e1; padding: 8px; text-align: left; }
                td { border: 1px solid #cbd5e1; padding: 6px; }
                .signatures { display: flex; justify-content: space-between; margin-top: 40px; font-size: 12px; }
                .sig-box { width: 40%; border-top: 1px solid #1e293b; padding-top: 5px; height: 80px; }
            </style>
        </head>
        <body>
            <h1>RAPPORT DE TEMPS DE PRÉSENCE</h1>
            <div class="period">${periodSummary}</div>
            <div class="grid">
                <div>
                    <strong>SALARIÉ (UTILISATEUR) :</strong><br>
                    ${userName}<br>
                    ${userEmail}
                </div>
                <div>
                    <strong>EMPLOYEUR / SOCIÉTÉ :</strong><br>
                    ${employerName}<br>
                    ${employerAddress}
                </div>
            </div>
            <div class="total">Total heures travaillées sur la période : <span style="color: #4f46e5;">${totalHours}</span></div>
            <table>
                <thead>
                    <tr>
                        <th>Date</th>
                        <th>Lieu</th>
                        <th>Arrivée</th>
                        <th>Départ</th>
                        <th>Durée</th>
                    </tr>
                </thead>
                <tbody>
                    ${rowsHtml}
                </tbody>
            </table>
            <div class="signatures">
                <div class="sig-box">Signature du Salarié :</div>
                <div class="sig-box">Signature de l'Employeur :</div>
            </div>
        </body>
        </html>
    `;

    if (downloadMode) {
        const blob = new Blob([htmlContent], { type: 'text/html' });
        const file = new File([blob], `Rapport_Presence_${userName.replace(/\s+/g, '_')}_${startStr.replace(/\//g, '-')}_au_${endStr.replace(/\//g, '-')}.html`, { type: 'text/html' });

        if (navigator.canShare && navigator.canShare({ files: [file] })) {
            try {
                await navigator.share({
                    files: [file],
                    title: 'Rapport de Présence',
                    text: `Rapport de temps de présence (${periodSummary})`
                });
                return;
            } catch (err) {
                if (err.name !== 'AbortError') console.error('Partage annulé ou erreur:', err);
            }
        }

        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = file.name;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    } else {
        const printWindow = window.open('', '_blank');
        if (!printWindow) {
            alert('Veuillez autoriser les fenêtres pop-up.');
            return;
        }
        printWindow.document.write(htmlContent);
        printWindow.document.close();
        printWindow.focus();
        setTimeout(() => {
            printWindow.print();
        }, 300);
    }
}

async function shareReportFile() {
    await printOrExportPDF(true);
}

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
