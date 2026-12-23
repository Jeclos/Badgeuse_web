// Badgeuse Web App with Dynamic Workplaces Extracted from Google Sheet & Multi-Account Support

let auth = {
    email: localStorage.getItem('badgeuse_email') || '',
    token: localStorage.getItem('badgeuse_token') || '',
    url: localStorage.getItem('badgeuse_url') || ''
};

let rawEvents = [];
let processedSessions = [];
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
    document.getElementById('accounts-modal').classList.remove('hidden');
}

function closeAccountsModal() {
    document.getElementById('accounts-modal').classList.add('hidden');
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
                        <p class="text-[10px] text-slate-400 truncate">${p.url}</p>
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
        document.getElementById('edit-form-title').innerHTML = `<i class="fa-solid fa-pen-to-square"></i> Modifier le compte : ${email}`;
        document.getElementById('edit-profile-section').classList.remove('hidden');
    }
}

function cancelEditProfile() {
    editingEmail = null;
    document.getElementById('edit-profile-section').classList.add('hidden');
}

function handleEditProfile(event) {
    event.preventDefault();
    const newEmail = document.getElementById('edit-email').value.trim();
    const newToken = document.getElementById('edit-token').value.trim();
    const newUrl = document.getElementById('edit-url').value.trim();

    if (!newEmail || !newToken || !newUrl) {
        alert('Veuillez remplir tous les champs.');
        return;
    }

    let profiles = JSON.parse(localStorage.getItem('badgeuse_profiles')) || [];
    profiles = profiles.filter(p => p.email !== editingEmail);
    profiles.push({ email: newEmail, token: newToken, url: newUrl });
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
    alert('Compte mis à jour avec succès !');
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
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Presences') || SpreadsheetApp.getActiveSpreadsheet().insertSheet('Presences');
  if (p.action === 'read') {
    const rows = sh.getDataRange().getValues().slice(1).map(r => ({ time: new Date(r[0]).toISOString(), event: r[1], place: r[2] }));
    return ContentService.createTextOutput(JSON.stringify(rows)).setMimeType(ContentService.MimeType.JSON);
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
        profiles[existingIndex] = { email, token, url };
    } else {
        profiles.push({ email, token, url });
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

    // Collect unique places from rawEvents + saved custom places for this user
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

        rawEvents = (data || []).sort((a, b) => new Date(a.time) - new Date(b.time));
        updateWorkplacesDropdown();
        processEvents();
        updateUI();
    } catch (error) {
        console.error('Erreur de synchronisation :', error);
        alert('Erreur lors de la récupération des données : ' + error.message + '\nVérifiez votre URL et votre mot de passe.');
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

    rawEvents.forEach(ev => {
        if (!ev.time) return;
        const evTime = new Date(ev.time);
        const eventType = (ev.event || '').toLowerCase().trim();

        if (eventType.includes('entree') || eventType.includes('in') || eventType.includes('arrivée')) {
            if (currentEntry) {
                processedSessions.push({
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
                const diffMs = exitTime - entryTime;
                const durationMinutes = diffMs > 0 ? Math.floor(diffMs / 60000) : 0;

                processedSessions.push({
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
}

function updateUI() {
    updateKPIs();
    updateTable(processedSessions);
    updateWeeklyChart();
}

function updateKPIs() {
    const todayStr = new Date().toDateString();
    let todayMinutes = 0;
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

    const stateBadge = document.getElementById('current-state-badge');
    const actionTitle = document.getElementById('current-action-title');
    const todayStatusEl = document.getElementById('kpi-today-status');

    if (isCurrentlyPresent) {
        stateBadge.textContent = 'Statut : Présent(e) 🟢';
        stateBadge.className = 'text-xs uppercase tracking-wider bg-emerald-500/30 text-emerald-100 px-3 py-1 rounded-full font-medium';
        actionTitle.textContent = 'Vous êtes actuellement sur site';
        todayStatusEl.textContent = 'Statut : Présent(e)';
        todayStatusEl.className = 'text-xs text-emerald-600 font-semibold mt-1';
    } else {
        stateBadge.textContent = 'Statut : Absent(e) 🔴';
        stateBadge.className = 'text-xs uppercase tracking-wider bg-rose-500/30 text-rose-100 px-3 py-1 rounded-full font-medium';
        actionTitle.textContent = 'Pointage Rapide';
        todayStatusEl.textContent = 'Statut : Absent(e)';
        todayStatusEl.className = 'text-xs text-slate-500 mt-1';
    }

    document.getElementById('kpi-today').textContent = formatHoursMinutes(todayMinutes);

    // Week minutes
    const now = new Date();
    const dayOfWeek = now.getDay() === 0 ? 6 : now.getDay() - 1;
    const monday = new Date(now);
    monday.setDate(now.getDate() - dayOfWeek);
    monday.setHours(0, 0, 0, 0);

    let weekMinutes = 0;
    processedSessions.forEach(s => {
        if (new Date(s.rawDate) >= monday) {
            weekMinutes += s.durationMinutes;
        }
    });

    document.getElementById('kpi-week').textContent = formatHoursMinutes(weekMinutes);

    // Overtime vs 35h
    const targetMinutes = 35 * 60;
    const overtimeMinutes = weekMinutes - targetMinutes;
    const overtimeEl = document.getElementById('kpi-overtime');
    if (overtimeMinutes >= 0) {
        overtimeEl.textContent = '+' + formatHoursMinutes(overtimeMinutes);
        overtimeEl.className = 'text-2xl font-bold text-emerald-600 mt-1';
    } else {
        overtimeEl.textContent = '-' + formatHoursMinutes(Math.abs(overtimeMinutes));
        overtimeEl.className = 'text-2xl font-bold text-rose-600 mt-1';
    }

    if (lastEvent) {
        document.getElementById('kpi-last').textContent = (lastEvent.event || '').toUpperCase();
        document.getElementById('kpi-last-place').textContent = `${lastEvent.place || 'Bureau'} (${formatTime(lastEvent.time)})`;
    }
}

function updateTable(sessions) {
    const tbody = document.getElementById('sessions-table-body');
    if (sessions.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="py-8 text-center text-slate-400">Aucun pointage trouvé dans le Google Sheet.</td></tr>`;
        return;
    }

    tbody.innerHTML = sessions.map(s => {
        const badgeColor = s.status === 'Terminé'
            ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
            : s.status === 'En cours'
            ? 'bg-amber-50 text-amber-700 border border-amber-100'
            : 'bg-slate-100 text-slate-700';

        return `
            <tr class="hover:bg-slate-50/50 transition">
                <td class="py-3.5 px-6 font-medium text-slate-800">${s.date}</td>
                <td class="py-3.5 px-6 text-slate-600">${s.place}</td>
                <td class="py-3.5 px-6 text-slate-600">${s.entryTime ? formatTime(s.entryTime) : '-'}</td>
                <td class="py-3.5 px-6 text-slate-600">${s.exitTime ? formatTime(s.exitTime) : '<span class="text-amber-600 font-medium">En cours...</span>'}</td>
                <td class="py-3.5 px-6 font-semibold text-slate-800">${formatHoursMinutes(s.durationMinutes)}</td>
                <td class="py-3.5 px-6"><span class="px-2.5 py-1 rounded-full text-xs font-medium ${badgeColor}">${s.status}</span></td>
            </tr>
        `;
    }).join('');
}

function filterTable() {
    const query = document.getElementById('search-input').value.toLowerCase();
    const filtered = processedSessions.filter(s =>
        s.date.toLowerCase().includes(query) ||
        s.place.toLowerCase().includes(query) ||
        s.status.toLowerCase().includes(query)
    );
    updateTable(filtered);
}

function updateWeeklyChart() {
    const ctx = document.getElementById('weeklyChart').getContext('2d');
    const days = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
    const dailyHours = [0, 0, 0, 0, 0, 0, 0];

    const now = new Date();
    const dayOfWeek = now.getDay() === 0 ? 6 : now.getDay() - 1;
    const monday = new Date(now);
    monday.setDate(now.getDate() - dayOfWeek);
    monday.setHours(0, 0, 0, 0);

    processedSessions.forEach(s => {
        const sDate = new Date(s.rawDate);
        if (sDate >= monday) {
            let dIndex = sDate.getDay() === 0 ? 6 : sDate.getDay() - 1;
            dailyHours[dIndex] += s.durationMinutes / 60;
        }
    });

    if (weeklyChartInstance) {
        weeklyChartInstance.destroy();
    }

    weeklyChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: days,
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
                    max: 10,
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

function formatDate(dateObj) {
    const d = new Date(dateObj);
    return d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

function formatHoursMinutes(totalMinutes) {
    if (!totalMinutes || totalMinutes <= 0) return '0h 00m';
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    return `${hours}h ${mins.toString().padStart(2, '0')}m`;
}
