// ----- FILTERMENUE & LOGIK -----

document.addEventListener('DOMContentLoaded', () => {
    setupFilterMenu();
});

function setupFilterMenu() {
    const toggleBtn = document.getElementById('toggleFilterMenuBtn');
    const filterForm = document.getElementById('filterForm');
    const resetBtn = document.getElementById('resetFilterBtn');

    if (!filterForm || !toggleBtn || !resetBtn) return;

    const mobile = window.matchMedia('(max-width: 760px)');
    let mobileOpen = false;
    let desktopOpen = true;
    toggleBtn.setAttribute('aria-controls', filterForm.id);
    const syncVisibility = () => {
        const open = mobile.matches ? mobileOpen : desktopOpen;
        filterForm.hidden = !open;
        toggleBtn.setAttribute('aria-expanded', String(open));
    };
    syncVisibility();
    mobile.addEventListener('change', syncVisibility);

    toggleBtn.addEventListener('click', () => {
        if (mobile.matches) mobileOpen = !mobileOpen;
        else desktopOpen = !desktopOpen;
        syncVisibility();
    });

    // Checkbox Events
    filterForm.querySelectorAll('input[type="checkbox"]').forEach(box => {
        box.addEventListener('change', () => {
            updatePillState(box.id.replace('filter', 'pillFilter'));
            // Spezialfall für Nicht-in-Liga
            if (box.id === 'filterHideNonLeague') {
                updatePillState('pillHideNonLeague');
            }
            applyAllFilters();
        });
    });

    // Pill Button Events
    filterForm.querySelectorAll('.pill').forEach(pill => {
        pill.addEventListener('click', () => {
            const checkboxId = pill.id === 'pillHideNonLeague' ? 'filterHideNonLeague' : pill.id.replace('pillFilter', 'filter');
            const checkbox = document.getElementById(checkboxId);
            if (checkbox) {
                checkbox.checked = !checkbox.checked;
                updatePillState(pill.id);
                applyAllFilters();
            }
        });
    });

    resetBtn.addEventListener('click', () => {
        filterForm.reset();
        filterForm.querySelectorAll('input[type="checkbox"]').forEach(cb => cb.checked = false);
        filterForm.querySelectorAll('.pill').forEach(p => {
            p.classList.remove('pill--active');
            p.setAttribute('aria-pressed', 'false');
        });
        applyAllFilters();
    });
}

/**
 * Aktualisiert den Pill-Zustand basierend auf der Checkbox
 */
function updatePillState(pillId) {
    const checkboxId = pillId.replace('pillFilter', 'filter');
    const checkbox = document.getElementById(checkboxId);
    const pill = document.getElementById(pillId);
    if (checkbox && pill) {
        const checked = checkbox.checked;
        pill.classList.toggle('pill--active', checked);
        pill.classList.toggle('pill--inactive', !checked);
        pill.setAttribute('aria-pressed', String(checked));
        pill.setAttribute('aria-checked', String(checked));
    }
}

// Pruef-Funktionen fuer einzelne Filter
function matchesComputerOwner(item) {
    const ownerName = (ownersMap.get(item.playerID) || ownersMap.get(Number(item.playerID)) || "Computer").toString().trim();
    return ownerName === "Computer";
}
function matchesPrice160000(item) {
    return Number(item.preis) === 160000;
}
function matchesNotStatusAktiv(item) {
    const statusData = getPlayerStatusEntry(item.playerID);
    let statusValue = statusData?.status || item.status || item.playerStatus || 'AKTIV';
    if (!statusValue || String(statusValue).toLowerCase() === 'unbekannt' || statusValue === '') {
        statusValue = 'AKTIV';
    }
    return statusValue.toString().trim().toUpperCase() !== 'AKTIV';
}
function matchesPriceBelowValue(item) {
    return Number(item.preis) < Number(item.wert);
}
function matchesHideNonLeague(item) {
    return true;
}

// Kombiniere alle Filter und rendere die gefilterte Tabelle
function applyAllFilters() {
    const isComputerOwner = document.getElementById('filterComputerOwner')?.checked || false;
    const isPrice160000 = document.getElementById('filterPrice160000')?.checked || false;
    const isNotStatusAktiv = document.getElementById('filterNotStatusAktiv')?.checked || false;
    const isPriceBelowValue = document.getElementById('filterPriceBelowValue')?.checked || false;

    // 1. Die Haupt-Gefilterte Liste (Intersektion aller AKTIVEN Filter)
    // Grund-Filter: Abgelaufene Angebote IMMER ausblenden
    const filteredData = originalData.filter(item => {
        // Zeit-Check
        if (calculateRemainingTime(item.remainingDate) === '0h 0m') return false;
        
        // Aktive Pill-Filter
        if (isComputerOwner && !matchesComputerOwner(item)) return false;
        if (isPrice160000 && !matchesPrice160000(item)) return false;
        if (isNotStatusAktiv && !matchesNotStatusAktiv(item)) return false;
        if (isPriceBelowValue && !matchesPriceBelowValue(item)) return false;
        return true;
    });

    // 2. Zaehler berechnen (bezogen auf die Liste OHNE abgelaufene Angebote)
    const baseList = originalData.filter(item => calculateRemainingTime(item.remainingDate) !== '0h 0m');

    const countComputerOwner = isComputerOwner ? filteredData.length : filteredData.filter(matchesComputerOwner).length;
    const countPrice160000 = isPrice160000 ? filteredData.length : filteredData.filter(matchesPrice160000).length;
    const countNotStatusAktiv = isNotStatusAktiv ? filteredData.length : filteredData.filter(matchesNotStatusAktiv).length;
    const countPriceBelowValue = isPriceBelowValue ? filteredData.length : filteredData.filter(matchesPriceBelowValue).length;

    // Wenn KEIN Filter aktiv ist, zeigen wir die absoluten Zahlen aus baseList
    const noneActive = !isComputerOwner && !isPrice160000 && !isNotStatusAktiv && !isPriceBelowValue;
    document.getElementById('transferFilterLabel').textContent = noneActive ? 'Filter' : 'Filter · aktiv';
    
    if (noneActive) {
        updatePillCount('pillFilterComputerOwner', baseList.filter(matchesComputerOwner).length);
        updatePillCount('pillFilterPrice160000', baseList.filter(matchesPrice160000).length);
        updatePillCount('pillFilterNotStatusAktiv', baseList.filter(matchesNotStatusAktiv).length);
        updatePillCount('pillFilterPriceBelowValue', baseList.filter(matchesPriceBelowValue).length);
    } else {
        updatePillCount('pillFilterComputerOwner', countComputerOwner);
        updatePillCount('pillFilterPrice160000', countPrice160000);
        updatePillCount('pillFilterNotStatusAktiv', countNotStatusAktiv);
        updatePillCount('pillFilterPriceBelowValue', countPriceBelowValue);
    }

    const infoCount = document.getElementById('infoCount');
    if (infoCount) {
        infoCount.textContent = filteredData.length;
    }

    if (typeof renderTable === 'function') {
        renderTable(sortedData(filteredData));
    }
}

function updatePillCount(pillId, count) {
    const pill = document.getElementById(pillId);
    if (!pill) return;
    const countSpan = pill.querySelector('.pill__count');
    if (countSpan) {
        countSpan.textContent = count;
    }
}
