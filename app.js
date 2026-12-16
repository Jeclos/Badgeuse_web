// Badgeuse 1-Clic Local PWA App Logic

let events = JSON.parse(localStorage.getItem('badgeuse_events')) || [];
let weeklyTarget = parseInt(localStorage.getItem('badgeuse_target')) || 35;
let processedSessions = [];
let weeklyChartInstance = null;

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('weekly-target-hours').value = weeklyTarget;
    document.getElementById('weekly-target-hours').addEventListener('change', (e) => {
        weeklyTarget = parseInt(e.target.value) || 35;
        localStorage.setItem('badgeuse_target', weeklyTarget);
        updateUI();
    });

    processEvents();
    updateUI();
});

function recordEvent(type) {
    const place = document.getElementById('workplace-select').value;
    const now = new Date().toISOString();

    events.push({
        id: Date.now().toString(),
        time: now,
        event: type,
        place: place
    });

    saveAndRefresh();
}

function saveAndRefresh() {
    localStorage.setItem('badgeuse_events', JSON.stringify(events));
    processEvents();
    updateUI();
}

function processEvents() {
    // Sort events ascending by time
    events.sort((a, b) => new Date(a.time) - new Date(b.time));

    processedSessions = [];
    let currentEntry = null;

    events.forEach(ev => {
        const evTime = new Date(ev.time);
        const eventType = (ev.event || '').toLowerCase().trim();

        if (eventType === 'entree') {
            if (currentEntry) {
                // Unclosed previous entry -> close it as open/incomplete
                processedSessions.push({
                    id: currentEntry.id,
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
        } else if (eventType === 'sortie') {
            if (currentEntry) {
                const entryTime = new Date(currentEntry.time);
                const exitTime = evTime;
                const diffMs = exitTime - entryTime;
                const durationMinutes = diffMs > 0 ? Math.floor(diffMs / 60000) : 0;

                processedSessions.push({
                    id: currentEntry.id,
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
                // Sortie without entry
                processedSessions.push({
                    id: ev.id,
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
            id: currentEntry.id,
            date: formatDate(new Date(currentEntry.time)),
            rawDate: new Date(currentEntry.time),
            place: currentEntry.place || 'Bureau',
            entryTime: currentEntry.time,
            exitTime: null,
            durationMinutes: 0,
            status: 'En cours'
        });
    }

    // Sort descending by date for display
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
    let lastEvent = events.length > 0 ? events[events.length - 1] : null;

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

    // Update Header Status Badge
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
        actionTitle.textContent = 'Prêt à pointer';
        todayStatusEl.textContent = 'Statut : Absent(e)';
        todayStatusEl.className = 'text-xs text-slate-500 mt-1';
    }

    document.getElementById('kpi-today').textContent = formatHoursMinutes(todayMinutes);

    // This week's minutes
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
    document.getElementById('kpi-week-target').textContent = `Objectif : ${weeklyTarget}h 00m`;

    // Overtime
    const targetMinutes = weeklyTarget * 60;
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
        tbody.innerHTML = `<tr><td colspan="7" class="py-8 text-center text-slate-400">Aucun pointage enregistré. Cliquez sur "Arrivée" pour commencer.</td></tr>`;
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
                <td class="py-3.5 px-6 text-right">
                    <button onclick="deleteSession('${s.id}')" class="text-slate-400 hover:text-rose-600 p-1.5 transition" title="Supprimer">
                        <i class="fa-solid fa-trash-can"></i>
                    </button>
                </td>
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

function deleteSession(id) {
    if (confirm('Voulez-vous supprimer cet événement ?')) {
        events = events.filter(e => e.id !== id);
        saveAndRefresh();
    }
}

function addManualEntryPrompt() {
    const place = prompt('Lieu du pointage :', 'Anjou Etude');
    if (!place) return;
    const type = prompt('Type (entree ou sortie) :', 'entree');
    if (!type || (type !== 'entree' && type !== 'sortie')) return;
    const dateStr = prompt('Date et heure (AAAA-MM-JJTHH:MM ou laisser vide pour maintenant) :', '');

    const time = dateStr ? new Date(dateStr).toISOString() : new Date().toISOString();

    events.push({
        id: Date.now().toString(),
        time: time,
        event: type,
        place: place
    });

    saveAndRefresh();
}

function exportData() {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(events, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `badgeuse_backup_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
}

function importData(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const imported = JSON.parse(e.target.result);
            if (Array.isArray(imported)) {
                events = imported;
                saveAndRefresh();
                alert('Données importées avec succès !');
            } else {
                alert('Format de fichier invalide.');
            }
        } catch (err) {
            alert('Erreur lors de la lecture du fichier : ' + err.message);
        }
    };
    reader.readAsText(file);
}

function clearAllData() {
    if (confirm('Êtes-vous sûr de vouloir effacer toutes vos données de pointage ?')) {
        events = [];
        localStorage.removeItem('badgeuse_events');
        processEvents();
        updateUI();
        closeSettings();
    }
}

function openSettings() {
    document.getElementById('settings-modal').classList.remove('hidden');
}

function closeSettings() {
    document.getElementById('settings-modal').classList.add('hidden');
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
