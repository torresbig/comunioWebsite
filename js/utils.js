/**
 * Zugriffsschutz: Finanzdaten (Guthaben, Verkaufswert, Kaufwert, Punkte-Geld)
 * sind nur sichtbar, wenn der URL-Parameter ?access=torresbig gesetzt ist.
 */
window.ACCESS_KEY = 'torresbig';
window.hasFinanceAccess = function() {
    try {
        const params = new URLSearchParams(window.location.search);
        return params.get('access') === window.ACCESS_KEY;
    } catch (e) {
        return false;
    }
};

/**
 * Sammlung von Hilfsfunktionen
 */

/**
 * Debug-Ausgabefunktion, hier über die Konsole.
 * Du kannst sie anpassen, um Debug-Informationen z.B. in die Seite zu schreiben.
 * @param {string} message Text für Debug-Zwecke
 */
function addDebug(message) {
  const debugDiv = document.getElementById('floatingDebugContent');
  if (!debugDiv) {
    // Fallback: Debug-Ausgabe in die Konsole, wenn das Element nicht existiert
    console.log('[Debug]', message);
    return;
  }
  debugDiv.innerHTML += `<div>${new Date().toLocaleTimeString()}: ${message}</div>`;
  debugDiv.scrollTop = debugDiv.scrollHeight;
}

/**
 * Funktion zum Umschalten der Sichtbarkeit der News-Liste.
 * Wird z.B. vom Icon-Click-Event benutzt.
 */
function toggleNewsList() {
  const list = document.getElementById('news-list');
  const icon = document.getElementById('news-toggle-icon');
  if (!list || !icon) {
    addDebug('toggleNewsList: news-list oder news-toggle-icon nicht gefunden!');
    return;
  }
  if (list.style.display === 'none') {
    list.style.display = '';
    icon.style.transform = 'rotate(0deg)';
  } else {
    list.style.display = 'none';
    icon.style.transform = 'rotate(-90deg)';
  }
}

/**
 * Waehlt die passende URL: auf GitHub Pages die absolute Website-URL,
 * lokal (bzw. bei file://) den lokalen relativen Pfad.
 * @param {string} websiteUrl Absolute GitHub-Pages-URL aus WEBSITE_URLS
 * @param {string} lokalUrl Relativer lokaler Pfad
 * @returns {string} Die zur aktuellen Umgebung passende URL
 */
function getLokalOderGitURL(websiteUrl, lokalUrl) {
  const currentUrl = window.location.href;
  // GITHUB_USER wird in js/config.js als globale Konstante definiert.
  // Der typeof-Check verhindert einen ReferenceError, falls config.js fehlt.
  const githubUser = (typeof GITHUB_USER !== 'undefined') ? GITHUB_USER : null;
  const isGitHubPages = githubUser
    ? currentUrl.includes('https://' + githubUser + '.github.io/')
    : currentUrl.includes('.github.io/');
  return isGitHubPages ? websiteUrl : lokalUrl;
}

function getPlayerUrl(playerId) {
  const currentUrl = window.location.href;
  const baseUrl = (currentUrl.includes('htmlpreview.github.io') || currentUrl.includes('github.com') || currentUrl.includes('githubusercontent.com'))
    ? WEBSITE_URLS.playerUrl + encodeURIComponent(playerId)
    : `player.html?id=${encodeURIComponent(playerId)}`;
  const target = new URL(baseUrl, window.location.href);
  target.searchParams.set('id', String(playerId));
  // Den aktiven Community- und Finanzzugriff bei jedem internen Spielerlink erhalten.
  const currentParams = new URLSearchParams(window.location.search);
  const communityId = (typeof COMMUNITY_ID !== 'undefined' && COMMUNITY_ID)
    ? COMMUNITY_ID
    : currentParams.get('communityId');
  if (communityId) target.searchParams.set('communityId', communityId);
  else target.searchParams.delete('communityId');

  if (currentParams.get('access') === (window.ACCESS_KEY || 'torresbig')) {
    target.searchParams.set('access', window.ACCESS_KEY || 'torresbig');
  } else {
    target.searchParams.delete('access');
  }
  return target.href;
}

function getValueTrend(value, lastValue) {
  if (lastValue === null || lastValue === undefined || lastValue === '') return '';
  const current = Number(value);
  const previous = Number(lastValue);
  if (!Number.isFinite(current) || !Number.isFinite(previous)) return '';
  if (current > previous) return 'up';
  if (current < previous) return 'down';
  return 'eq';
}

function getPlayerValueTrend(player) {
  return getValueTrend(player?.data?.wert, player?.data?.lastWert);
}

function unicodeTrend(trend) {
  if (trend === "up") return '<span class="trend-mini trend-up" title="Wert gestiegen">&uarr;</span>';
  if (trend === "down") return '<span class="trend-mini trend-down" title="Wert gefallen">&darr;</span>';
  if (trend === "eq") return '<span class="trend-mini trend-eq" title="Wert gleichbleibend">&#8226;</span>';
  return "";
}

// Hilfsfunktion innerhalb von renderNews oder global verfügbar
function linkPlayer(playerId, playerName) {
    if (!playerId) {
    return `<span class="player-link">${playerName}</span>`;
    }
    const url = getPlayerUrl(playerId);
  return `<a class="player-link" href="${url}">${playerName}</a>`;
}


function getLogoFileName(clubId) {
  if (!clubId) return "unbestimmt.png";
  const mapping = {
    "3": "gladbach",
    "21": "freiburg",
    "18": "mainz",
    "92": "leipzig",
    "1": "bayern",
    "6": "werderBremen",
    "12": "wolfsburg",
    "5": "dortmund",
    "8": "leverkusen",
    "13": "koeln",
    "14": "stuttgart",
    "62": "hoffenheim",
    "68": "augsburg",
    "9": "frankfurt",
    "109": "unionBerlin",
    "110": "heidenheim",
    "25": "stpauli",
    "4": "hamburg",
    "81": "paderborn",
    "10": "schalke",
    "118": "elversberg",
  };
  return (mapping[clubId] || "unbestimmt") + ".png";
}

function getLogoPositionFilename(pos) {
  if (!pos) return "unbestimmt.png";
  const mapping = {
    "STURM": "sts",
    "MITTELFELD": "mits",
    "ABWEHR": "defs",
    "TORHÜTER": "tors",
  };
  return (mapping[pos] || "ubs") + ".png";
}


function getStatusIndicator(status) {
  switch (status) {
    case 'AKTIV': return '👍';
    case 'VERLETZT': return '🚨';
    case 'REHA': return '🔄';
    case 'AUFBAUTRAINING': return '🏋️';
    case 'NICHT_IN_LIGA': return '❌';
    case 'FUENFTE_GELBE_KARTE': return '5x🟨';
    case 'GELBROTE_KARTE': return '🟨🟥';
    case 'ROTE_KARTE': return '🟥';
    case 'NICHT_IM_KADER': return '🚫';
    case 'GESPERRT': return '🚫';
    default: return '❓';
  }
}

function getStatusDisplayName(status) {
  const statusMap = {
    'AKTIV': 'Aktiv',
    'VERLETZT': 'Verletzt',
    'REHA': 'Reha',
    'AUFBAUTRAINING': 'Aufbautraining',
    'NICHT_IM_KADER': 'Nicht im Kader',
    'ROTE_KARTE': 'Rote Karte',
    'GELBROTE_KARTE': 'Gelbrote Karte',
    'FUENFTE_GELBE_KARTE': '5. gelbe Karte',
    'NICHT_IN_LIGA': 'Nicht in Liga',
    'GESPERRT': 'Gesperrt',
    'UNBEKANNT': 'Unbekannt'
  };
  return statusMap[status] || status || 'Unbekannt';
}

/**
 * Alle bekannten Spielerstatus-Werte (InjuriesDB und NewsDB).
 * @returns {string[]}
 */
function getKnownInjuryStatuses() {
  return [
    'AKTIV',
    'VERLETZT',
    'REHA',
    'AUFBAUTRAINING',
    'NICHT_IN_LIGA',
    'NICHT_IM_KADER',
    'ROTE_KARTE',
    'GELBROTE_KARTE',
    'FUENFTE_GELBE_KARTE',
    'GESPERRT'
  ];
}

/**
 * Prüft, ob ein Status ein bekannter Spielerstatus ist.
 * @param {string} status
 * @returns {boolean}
 */
function isKnownInjuryStatus(status) {
  if (!status) return false;
  return getKnownInjuryStatuses().includes(String(status).toUpperCase());
}

/**
 * Zerlegt den Text einer SPIELERSTATUS-News der NewsDB.
 * Unterstützte Formate (echte Beispiele aus der NewsDB):
 *   "Statuswechsel: Xaver Schlager (33420) ist jetzt VERLETZT"
 *   "Statuswechsel: Tim Breithaupt (33808) ist jetzt AUFBAUTRAINING"
 *   "Statuswechsel: M. Kohr (33567) ist jetzt geperrt (GESPERRT)"
 *   "Statuswechsel:  (33296) ist wieder AKTIV"      <- Spielername kann fehlen
 * Der Spielername ist optional und wird vom Aufrufer ggf. nachgeladen.
 * @param {string} text Roh-Text der News
 * @returns {{playerId: string, playerName: string, changeWord: string, status: string, statusDetail: string}|null}
 */
function parseSpielerstatusNewsText(text) {
  if (!text || typeof text !== 'string') return null;
  const match = /^Statuswechsel:\s*(.*?)\s*\((\d+)\)\s*ist\s*(wieder|jetzt)\s*(.+?)\s*$/i.exec(text);
  if (!match) return null;

  const playerName = (match[1] || '').trim();
  const playerId = match[2] || '';
  const changeWord = (match[3] || '').toLowerCase();
  let statusText = match[4] || '';
  let statusDetail = '';

  // Optionaler Zusatz in Klammern, z.B. "VERLETZT (unbekannte Verletzung)"
  const detailMatch = /^(.*?)\s*\((.+)\)$/.exec(statusText);
  if (detailMatch) {
    statusText = (detailMatch[1] || '').trim();
    statusDetail = (detailMatch[2] || '').trim();
  }

  let status = statusText.toUpperCase().replace(/\s+/g, '_');
  if (!isKnownInjuryStatus(status) && statusDetail) {
    // z.B. "geperrt (GESPERRT)": Status aus der Klammer übernehmen
    const detailStatus = statusDetail.toUpperCase().replace(/\s+/g, '_');
    if (isKnownInjuryStatus(detailStatus)) {
      status = detailStatus;
      statusDetail = '';
    }
  }

  return { playerId, playerName, changeWord, status, statusDetail };
}



async function fetchJSON(url) {
  // Community-Dateien sind im öffentlichen Modus bewusst nicht konfiguriert.
  if (!url) return [];
  addDebug(`Lade Datei: ${url}`);
  const cacheBusterUrl = url + '?t=' + new Date().getTime();
  try {
    const response = await fetch(cacheBusterUrl);
    if (!response.ok) {
      addDebug(`Fehler beim Laden: HTTP ${response.status}`);
      throw new Error(`HTTP ${response.status} für ${url}`);
    }
    const text = await response.text();
    if (!text.trim()) {
      addDebug("Warnung: Datei ist leer!");
      throw new Error("Leere Datei: " + url);
    }
    addDebug("Datei geladen, versuche JSON zu parsen...");
    const data = JSON.parse(text);
    addDebug(`Erfolgreich geparst: ${data.length || Object.keys(data).length} Einträge`);
    return data;
  } catch (error) {
    addDebug("Fehler beim Laden/JSON-Parsen: " + error.message);
    throw error;
  }
}

// Cache für Benutzerdaten
let userMapCache = null;
let userDataPromise = null;

async function getUserString(userId) {
  if (!DATA_URLS.users) return `Unbekannt (${userId})`;
  try {
    // Wenn wir bereits Daten laden, warten wir auf diese
    if (userDataPromise) {
      await userDataPromise;
    }
    
    // Wenn wir einen Cache haben, nutzen wir diesen
    if (userMapCache) {
      return userMapCache.get(userId) || `Unbekannt (${userId})`;
    }
    
    // Ersten Ladevorgang starten
    userDataPromise = fetchJSON(DATA_URLS.users);
    const usersData = await userDataPromise;
    
    // Cache erstellen
    userMapCache = new Map();
    usersData.forEach(user => {
      userMapCache.set(user.user.id, `${user.user.firstName} ${user.user.lastName || ''}`);
    });
    
    return userMapCache.get(userId) || `Unbekannt (${userId})`;
  } catch (error) {
    console.error('Fehler beim Laden der Benutzerdaten:', error);
    return `Unbekannt (${userId})`;
  } finally {
    userDataPromise = null;
  }
}

/**
 * Generiert die URL zur Userübersichtsseite mit dem Usernamen als Parameter.
 * @param {string} username - Vorname des Users
 * @returns {string} URL zur Userübersicht mit ?username=...&withMenue=true/false
 */
function getUseruebersichtUrl(username) {
  if (!username) return '';
  // Falls der Name Leerzeichen enthält, nimm nur den ersten Teil (Vorname)
  const firstName = username.split(' ')[0];
  let baseUrl;
  if (typeof ACTIVE_WEBSITE_URLS !== 'undefined' && ACTIVE_WEBSITE_URLS.useruebersichtUrl) {
    baseUrl = ACTIVE_WEBSITE_URLS.useruebersichtUrl;
  } else if (typeof WEBSITE_URLS !== 'undefined' && WEBSITE_URLS.useruebersichtUrl) {
    baseUrl = getLokalOderGitURL(WEBSITE_URLS.useruebersichtUrl, 'useruebersicht.html');
  } else {
    baseUrl = 'useruebersicht.html';
  }
  const currentParams = new URLSearchParams(window.location.search);
  const withMenue = currentParams.get('withMenue') !== 'false';
  const target = new URL(baseUrl, window.location.href);
  target.searchParams.set('username', firstName);
  target.searchParams.set('withMenue', String(withMenue));
  if (typeof COMMUNITY_ID !== 'undefined' && COMMUNITY_ID) target.searchParams.set('communityId', COMMUNITY_ID);
  if (currentParams.has('access')) target.searchParams.set('access', currentParams.get('access'));
  return target.href;
}

/**
 * Erzeugt einen anklickbaren Link zur Userübersicht für eine userId.
 * @param {string|number} userId
 * @returns {Promise<string>} HTML-Link oder nur Name bei Computer
 */
async function getUserLink(userId) {
  if (!userId || userId == 1) {
    const name = await getUserString(userId);
    return name || 'Computer';
  }
  const name = await getUserString(userId);
  if (!name) return `Unbekannt (${userId})`;
  const firstName = name.split(' ')[0];
  const url = getUseruebersichtUrl(firstName);
  return `<a href="${url}" style="color:#00c; text-decoration:underline;">${name.trim()}</a>`;
}

// Cache / Promise für Points-DB
let pointsDbCache = null;
let pointsDbPromise = null;

/**
 * Lädt die Points-DB (DATA_URLS.points) und cached sie (ein einziger Request).
 * Format: { lastProcessedMatchday, pointsMap: { "<playerId>": { "<spieltag>": { key, points, status, ... } } } }
 * Die Spieltagseinträge liegen flach vor (kein "stats"-Unterobjekt mehr).
 * @returns {Promise<Object>} Points-DB (leeres Objekt bei Fehler)
 */
async function getPointsDb() {
  if (pointsDbCache) return pointsDbCache;
  if (!pointsDbPromise) pointsDbPromise = loadPointsDb();
  try {
    await pointsDbPromise;
  } catch (err) {
    addDebug('Fehler beim Laden der Points-DB: ' + (err.message || err), 'error');
    pointsDbPromise = null;
    return pointsDbCache || {};
  }
  return pointsDbCache || {};
}

/**
 * Interner Ladevorgang inkl. Fallback-URL (falls config falsch war).
 * @returns {Promise<Object>}
 */
async function loadPointsDb() {
  let data = null;
  try {
    data = await fetchJSON(DATA_URLS.points);
  } catch (errPrimary) {
    addDebug('Primärer Points-URL-Load fehlgeschlagen: ' + (errPrimary.message || errPrimary), 'warn');
    const fallbackUrl = `https://raw.githubusercontent.com/${GITHUB_USER}/${GITHUB_REPO_Data}/main/data/PointsDB.json`;
    addDebug('Versuche Fallback-URL für Points-DB: ' + fallbackUrl, 'info');
    data = await fetchJSON(fallbackUrl);
  }
  pointsDbCache = data || {};
  return pointsDbCache;
}

/**
 * Spieltagseinträge eines Spielers aus einer geladenen Points-DB.
 * Lookup robust für number/string-IDs.
 * @param {Object} db Ergebnis von getPointsDb()
 * @param {string|number} playerId
 * @returns {any[]} Einträge oder leeres Array
 */
function getPointsEntriesForPlayer(db, playerId) {
  if (playerId === null || playerId === undefined || playerId === '') return [];
  if (!db || typeof db !== 'object') return [];
  // Neues Format: Spieler hängen unter db.pointsMap; der Spieltags-Key steht eine
  // Ebene höher (Key der Spieltags-Map des Spielers) und wird hier in den Eintrag übernommen.
  const pointsMap = db.pointsMap && typeof db.pointsMap === 'object' ? db.pointsMap : db;
  const found = pointsMap[playerId] ?? pointsMap[String(playerId)] ?? pointsMap[Number(playerId)];
  // Kompatibilität zum alten Format: Array von Einträgen mit eigenem "key".
  if (Array.isArray(found)) return found;
  if (!found || typeof found !== 'object') return [];
  return Object.entries(found)
    .filter(([, entry]) => entry && typeof entry === 'object')
    .map(([matchday, entry]) => (entry.key === null || entry.key === undefined ? { ...entry, key: matchday } : entry));
}

/**
 * Liefert lastProcessedMatchday aus dem Root der Points-DB (neues Format).
 * @param {Object} db Ergebnis von getPointsDb()
 * @returns {number|null} Spieltagsnummer oder null (kein Wert)
 */
function getPointsLastProcessedMatchday(db) {
  const raw = db && typeof db === 'object' ? db.lastProcessedMatchday : null;
  if (raw === null || raw === undefined || raw === '' || isNaN(Number(raw))) return null;
  return Number(raw);
}

/**
 * Liefert die Spieltagspunkte für einen Spieler aus der externen Points-DB (DATA_URLS.points).
 * Die Points-DB wird einmal geladen und dann gecached.
 * @param {string|number} playerId
 * @returns {Promise<any[]>} Spieltagspunkte oder leeres Array bei Fehler/fehlen.
 */
async function getPlayerSpieltagspunkte(playerId) {
  if (!playerId && playerId !== 0) return [];
  const db = await getPointsDb();
  return getPointsEntriesForPlayer(db, playerId);
}

  // Cache / Promise für die Spielerdatenbank (nur für Namens-Lookups)
  let playerDbCache = null;
  let playerDbPromise = null;

  /**
   * Lädt die Spielerdatenbank (DATA_URLS.players) einmalig und cached sie.
   * Wird u.a. genutzt, um fehlende Spielernamen (z.B. in Statusnews) zu ermitteln.
   * @returns {Promise<Array>} playerDB-Array (leer bei Fehler)
   */
  async function getPlayerDb() {
    if (playerDbCache) return playerDbCache;
    if (!playerDbPromise) {
      playerDbPromise = fetchJSON(DATA_URLS.players)
        .then(data => {
          playerDbCache = (data && Array.isArray(data.playerDB)) ? data.playerDB : [];
          addDebug(`Spielerdatenbank geladen: ${playerDbCache.length} Spieler`);
          return playerDbCache;
        })
        .catch(err => {
          addDebug('Fehler beim Laden der Spielerdatenbank: ' + (err.message || err), 'error');
          playerDbCache = [];
          return playerDbCache;
        })
        .finally(() => { playerDbPromise = null; });
    }
    return playerDbPromise;
  }

  /**
   * Ermittelt den Spielernamen anhand der comunioPlayerId.
   * @param {string|number} playerId
   * @returns {Promise<string>} Name oder '' (wenn nicht gefunden)
   */
  async function getPlayerNameById(playerId) {
    if (playerId === null || playerId === undefined || playerId === '') return '';
    const players = await getPlayerDb();
    const entry = players.find(p => String(p.id) === String(playerId));
    if (entry?.name) return entry.name;

    // Fallback: Spieler steht nur noch in der NotInLigaDB
    if (!window.notInLigaMap && typeof loadNotInLigaMap === 'function') {
      try { await loadNotInLigaMap(); } catch (err) { /* wird intern geloggt */ }
    }
    return getNotInLigaEntry(playerId)?.name || '';
  }

  // Cache / Promise für Injuries-DB
  let injuriesDbCache = null;
  let injuriesDbPromise = null;

  /**
   * Bekannte Zweige der InjuriesDB, die die aktiven Ausfälle enthalten.
   * Aktuell: "injuriedAndBannedPlayer" (Achtung: Schreibweise des Datenlieferanten).
   * Die weiteren Varianten bleiben aus Tippfehler-/Kompatibilitätsgründen erhalten,
   * "injuries" stammt aus dem alten Format.
   */
  const INJURIES_PAYLOAD_KEYS = [
    'injuriedAndBannedPlayer',
    'injuredAndBannedPlayer',
    'injuredAndBannedPlayers',
    'injuries'
  ];

  /**
   * Prüft, ob ein Objekt direkt Status-Einträge enthält, also
   * { "<comunioPlayerId>": { status: "VERLETZT", ... } }.
   * Listen (z.B. die "history" der InjuriesDB) liefern false.
   * @param {any} branch
   * @returns {boolean}
   */
  function hasStatusEntries(branch) {
    if (!branch || typeof branch !== 'object' || Array.isArray(branch)) return false;
    return Object.values(branch).some(
      value => value && typeof value === 'object' && !Array.isArray(value) && 'status' in value
    );
  }

  /**
   * Ermittelt aus den Rohdaten der InjuriesDB den Zweig mit den aktiven Ausfällen
   * { "<comunioPlayerId>": {status, reason, ...} }.
   * Unterstützte Formate:
   *   neu:  { "lastUpdate": "2026-09-26T13:14:28Z",
   *           "injuriedAndBannedPlayer": { "<id>": {...} },
   *           "history": { "<id>": [ {...} ] } }
   *   alt:  { "<playerId>": {status, grund, ...} }
   * Wichtig: Es wird nie das Root-Objekt zurückgegeben, damit Metadaten
   * ("lastUpdate") und die "history" nicht als Status interpretiert werden.
   * @param {any} data Rohdaten aus DATA_URLS.injuries
   * @returns {Object|null} Objekt mit Player-Keys oder null (kein passender Zweig)
   */
  function extractInjuriesPayload(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;

    // 1. Bekannte Zweige (mehrfach verschachtelt, falls sich das Format erneut ändert)
    let payload = data;
    for (let depth = 0; depth < 3; depth++) {
      const key = INJURIES_PAYLOAD_KEYS.find(
        k => payload[k] && typeof payload[k] === 'object' && !Array.isArray(payload[k])
      );
      if (!key) break;
      payload = payload[key];
    }
    if (payload !== data) return payload;

    // 2. Legacy: flaches Format { "<playerId>": { status, grund, ... } }
    if (hasStatusEntries(data)) return data;

    // 3. Fallback: Zweig wurde umbenannt -> erstes Objekt mit Status-Einträgen
    const fallbackKey = Object.keys(data).find(k => hasStatusEntries(data[k]));
    return fallbackKey ? data[fallbackKey] : null;
  }

  /**
   * Vereinheitlicht einen Eintrag aus der InjuriesDB ("injuriedAndBannedPlayer").
   * Alle Felder des Datenlieferanten bleiben erhalten, die bekannten Felder werden
   * zusätzlich explizit gesetzt (leerer String statt undefined).
   * Bekannte Felder: comunioPlayerId, status, reason, sinceString, sinceTimestamp,
   * statusChangeString, statusChangeTimestamp, lastNewsText, lastNewsLink,
   * playerName, playerLink, club, quelle, ligainsiderPlayerId.
   * @param {Object} raw Eintrag aus der InjuriesDB
   * @param {string} [fallbackId] Objekt-Key, falls comunioPlayerId fehlt
   * @returns {Object} normalisierter Status-Eintrag
   */
  function normalizeInjuryEntry(raw, fallbackId) {
    const entry = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? { ...raw } : {};
    const comunioPlayerId = entry.comunioPlayerId ?? entry.comunioId ?? entry.playerId ?? fallbackId;
    return {
      ...entry,
      comunioPlayerId: (comunioPlayerId !== null && comunioPlayerId !== undefined) ? String(comunioPlayerId) : '',
      status: entry.status || '',
      reason: entry.reason || '',
      sinceString: entry.sinceString || '',
      sinceTimestamp: entry.sinceTimestamp || '',
      statusChangeString: entry.statusChangeString || '',
      statusChangeTimestamp: entry.statusChangeTimestamp || '',
      lastNewsText: entry.lastNewsText || '',
      lastNewsLink: entry.lastNewsLink || '',
      playerName: entry.playerName || '',
      playerLink: entry.playerLink || '',
      club: entry.club || '',
      quelle: entry.quelle || '',
      ligainsiderPlayerId: entry.ligainsiderPlayerId ? String(entry.ligainsiderPlayerId) : ''
    };
  }

  /**
   * Baut aus den Injuries-Rohdaten die Map (comunioPlayerId -> Status-Objekt).
   * Es wird ausschließlich der Zweig "injuriedAndBannedPlayer" verwendet, die
   * "history" wird bewusst ignoriert. Einträge ohne Status werden übersprungen
   * (kein Eintrag = AKTIV).
   * @param {any} data Rohdaten aus DATA_URLS.injuries
   * @returns {Map<string, Object>} Map mit Status-Objekten (Key: comunioPlayerId)
   */
  function buildInjuriesMap(data) {
    const map = new Map();
    const payload = extractInjuriesPayload(data);
    if (!payload) return map;
    Object.entries(payload).forEach(([playerId, rawEntry]) => {
      if (!rawEntry || typeof rawEntry !== 'object' || Array.isArray(rawEntry)) return;
      const entry = normalizeInjuryEntry(rawEntry, playerId);
      if (!entry.status) return; // ohne Status ist der Spieler aktiv
      map.set(String(entry.comunioPlayerId || playerId), entry);
    });
    return map;
  }

  /**
   * Liefert den Status-Eintrag (aus window.injuriesMap) für eine comunioPlayerId.
   * Der Lookup ist robust für String- und Number-IDs.
   * @param {string|number} playerId comunioPlayerId des Spielers
   * @returns {Object|null} Status-Eintrag oder null (wenn kein Ausfall vorliegt)
   */
  function getInjuryStatusEntry(playerId) {
    if (playerId === null || playerId === undefined || playerId === '') return null;
    const map = window.injuriesMap;
    if (!map || typeof map.get !== 'function') return null;
    return map.get(String(playerId)) || map.get(Number(playerId)) || null;
  }

  /**
   * Baut den Tooltip-Text für einen Status-Eintrag der InjuriesDB.
   * Verwendet die Felder der aktuellen Struktur (reason, sinceString,
   * statusChangeString, lastNewsText).
   * @param {Object|null} entry Status-Eintrag aus getInjuryStatusEntry()
   * @param {string} [status] Status-Fallback (z.B. 'AKTIV')
   * @returns {string} Tooltip-Text
   */
  function buildInjuryStatusTooltip(entry, status) {
    const statusValue = (entry && entry.status) || status || 'AKTIV';
    const parts = [getStatusDisplayName(statusValue)];
    if (!entry) return parts[0];
    if (entry.reason) parts.push(entry.reason);
    if (entry.sinceString) parts.push('seit ' + entry.sinceString);
    else if (entry.statusChangeString) parts.push('seit ' + entry.statusChangeString);
    if (entry.statusChangeString) parts.push('Änderung: ' + entry.statusChangeString);
    if (entry.lastNewsText) parts.push(entry.lastNewsText);
    return parts.join(' | ');
  }

  /**
   * Liest den optionalen Zeitstempel des Datenstands aus den Injuries-Rohdaten.
   * @param {any} data Rohdaten aus DATA_URLS.injuries
   * @returns {number|string|null} Zeitstempel oder null
   */
  function getInjuriesLastUpdate(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    const candidates = [data.lastUpdate, data.updatedAt, data.meta && data.meta.lastUpdate];
    for (const candidate of candidates) {
      if (candidate !== null && candidate !== undefined && candidate !== '') return candidate;
    }
    return null;
  }

  /**
   * Formatiert den optionalen "lastUpdate"-Zeitstempel der InjuriesDB lesbar.
   * Akzeptiert ISO-Strings (z.B. "2026-09-26T13:14:28.123456789Z"),
   * Millisekunden-/Sekunden-Epochs sowie bereits lesbare Strings.
   * @param {number|string|null|undefined} lastUpdate
   * @returns {string} Lesbarer Zeitstempel oder '' (wenn nicht vorhanden)
   */
  function formatInjuriesLastUpdate(lastUpdate) {
    if (lastUpdate === null || lastUpdate === undefined || lastUpdate === '') return '';
    if (typeof lastUpdate === 'string') {
      // ISO-Zeitstempel: mehr als 3 Nachkommastellen auf Millisekunden kürzen,
      // damit Date.parse den Wert zuverlässig versteht
      const isoLike = lastUpdate.replace(/(\.\d{3})\d+/, '$1');
      const parsed = new Date(isoLike);
      if (!Number.isNaN(parsed.getTime())) return parsed.toLocaleString('de-DE');
      const numeric = Number(lastUpdate);
      if (Number.isFinite(numeric)) return formatInjuriesLastUpdate(numeric);
      return lastUpdate;
    }
    const num = Number(lastUpdate);
    if (!Number.isFinite(num)) return String(lastUpdate);
    // Sekunden-Epochs (10-stellig) auf Millisekunden hochrechnen
    const ms = num < 1e11 ? num * 1000 : num;
    return new Date(ms).toLocaleString('de-DE');
  }

  /**
   * Lädt die InjuriesDB und cached sie als Map (comunioPlayerId -> Status-Objekt).
   * Aktuelles Format:
   *   { "lastUpdate": "2026-09-26T13:14:28Z",
   *     "injuriedAndBannedPlayer": { "<comunioPlayerId>": {...} },
   *     "history": { "<comunioPlayerId>": [ {...} ] } }
   * Es wird nur "injuriedAndBannedPlayer" verwendet (history folgt später).
   * Unterstützt zusätzlich das alte flache Format { playerId: {...} }.
   * Speichert das Ergebnis in window.injuriesMap für globalen Zugriff,
   * die Rohdaten in window.injuriesRawData und den Zeitstempel (falls
   * vorhanden) in window.injuriesLastUpdate.
   * Gibt die Map zurück.
   */
  async function loadInjuriesMap() {
    try {
      if (injuriesDbPromise) await injuriesDbPromise;
    
      if (injuriesDbCache) {
        window.injuriesMap = injuriesDbCache;
        return injuriesDbCache;
      }
    
      injuriesDbPromise = fetchJSON(DATA_URLS.injuries);
      const data = await injuriesDbPromise;
    
      // Rohdaten global verfügbar machen (z.B. für die spätere "history"-Auswertung)
      window.injuriesRawData = data;

      // Optionaler Datenstand des Gesamtdatensatzes (ISO-String oder Epoch)
      const lastUpdate = getInjuriesLastUpdate(data);
      if (lastUpdate !== null) {
        window.injuriesLastUpdate = lastUpdate;
      }
    
      // Nur der Zweig "injuriedAndBannedPlayer" wird zur Map verarbeitet
      // (Key: comunioPlayerId). Die "history" wird bewusst ignoriert.
      injuriesDbCache = buildInjuriesMap(data);
      if (extractInjuriesPayload(data)) {
        const stand = formatInjuriesLastUpdate(lastUpdate);
        addDebug(`InjuriesDB geladen: ${injuriesDbCache.size} Einträge${stand ? ` (Stand: ${stand})` : ''}`);
      } else {
        addDebug("InjuriesData ist kein Objekt oder leer!", "warn");
      }
    
      window.injuriesMap = injuriesDbCache;
      return injuriesDbCache;
    } catch (err) {
      addDebug('Fehler beim Laden der Injuries-DB: ' + (err.message || err), 'error');
      window.injuriesMap = new Map();
      return window.injuriesMap;
    } finally {
      injuriesDbPromise = null;
    }
  }

// ---------------------------------------------------------------------------
// NotInLigaDB: Spieler, die nicht (mehr) in der Spielerdatenbank stehen, aber
// weiterhin Usern zugeordnet sein koennen. Sie verlieren dadurch nicht ihren
// Besitzer und werden mit dem Status NICHT_IN_LIGA angezeigt.
// Rohdaten-Format: { lastUpdate, db: { id: { data, name, id } } }
// ---------------------------------------------------------------------------

// Cache / Promise fuer die NotInLiga-DB
let notInLigaCache = null;
let notInLigaPromise = null;

/**
 * Normalisiert einen Eintrag der NotInLigaDB auf die Struktur der
 * Spielerdatenbank ({ id, name, data }) und ergaenzt die Flags
 * notInLiga / retired / unknownRetired.
 * @param {Object} rawEntry Eintrag aus NotInLigaDB.db
 * @param {string} [fallbackId] Objekt-Key, falls entry.id fehlt
 * @returns {Object} Eintrag im Format der Spielerdatenbank
 */
function normalizeNotInLigaEntry(rawEntry, fallbackId) {
  const entry = (rawEntry && typeof rawEntry === 'object') ? rawEntry : {};
  const data = (entry.data && typeof entry.data === 'object' && !Array.isArray(entry.data)) ? entry.data : {};
  const id = (entry.id !== undefined && entry.id !== null && entry.id !== '') ? String(entry.id) : String(fallbackId || '');
  return {
    id,
    name: entry.name || ('Spieler ' + id),
    data,
    notInLiga: true,
    retired: data.retired === true,
    unknownRetired: !('retired' in data)
  };
}

/**
 * Baut aus den Rohdaten der NotInLigaDB die Map (comunioPlayerId -> Eintrag).
 * Unterstuetzt zusaetzlich ein flaches Format { id: {...} }.
 * @param {any} data Rohdaten aus DATA_URLS.notInLiga
 * @returns {Map<string, Object>} Map im Format der Spielerdatenbank
 */
function buildNotInLigaMap(data) {
  const map = new Map();
  if (!data || typeof data !== 'object' || Array.isArray(data)) return map;
  const payload = (data.db && typeof data.db === 'object' && !Array.isArray(data.db)) ? data.db : data;
  Object.entries(payload).forEach(([playerId, rawEntry]) => {
    if (!rawEntry || typeof rawEntry !== 'object' || Array.isArray(rawEntry)) return;
    const entry = normalizeNotInLigaEntry(rawEntry, playerId);
    if (!entry.id) return;
    map.set(entry.id, entry);
  });
  return map;
}

/**
 * Laedt die NotInLigaDB einmalig und cached sie als Map
 * (comunioPlayerId -> Eintrag). Speichert zusaetzlich window.notInLigaMap,
 * window.notInLigaRawData und window.notInLigaLastUpdate.
 * @returns {Promise<Map<string, Object>>} Map (leer bei Fehler)
 */
async function loadNotInLigaMap() {
  try {
    if (notInLigaPromise) await notInLigaPromise;

    if (notInLigaCache) {
      window.notInLigaMap = notInLigaCache;
      return notInLigaCache;
    }

    notInLigaPromise = fetchJSON(DATA_URLS.notInLiga);
    const data = await notInLigaPromise;

    // Rohdaten global verfuegbar machen (z.B. fuer den Datenstand)
    window.notInLigaRawData = data;
    if (data && data.lastUpdate) window.notInLigaLastUpdate = data.lastUpdate;

    notInLigaCache = buildNotInLigaMap(data);
    if (notInLigaCache.size > 0) {
      const stand = (data && data.lastUpdate) ? (' (Stand: ' + data.lastUpdate + ')') : '';
      addDebug('NotInLigaDB geladen: ' + notInLigaCache.size + ' Spieler' + stand);
    } else {
      addDebug('NotInLigaDB enthaelt keine Eintraege oder ist leer!', 'warn');
    }

    window.notInLigaMap = notInLigaCache;
    return notInLigaCache;
  } catch (err) {
    addDebug('Fehler beim Laden der NotInLiga-DB: ' + (err.message || err), 'error');
    window.notInLigaMap = new Map();
    return window.notInLigaMap;
  } finally {
    notInLigaPromise = null;
  }
}

/**
 * Liefert den NotInLiga-Eintrag (Format der Spielerdatenbank) zu einer ID.
 * Lookup robust fuer String- und Number-IDs.
 * @param {string|number} playerId comunioPlayerId
 * @returns {Object|null} Eintrag oder null
 */
function getNotInLigaEntry(playerId) {
  if (playerId === null || playerId === undefined || playerId === '') return null;
  const map = window.notInLigaMap;
  if (!map || typeof map.get !== 'function') return null;
  return map.get(String(playerId)) || map.get(Number(playerId)) || null;
}

/**
 * Prueft, ob ein Spieler in der NotInLigaDB steht (nicht mehr in der Liga).
 * @param {string|number} playerId
 * @returns {boolean}
 */
function isNotInLigaPlayer(playerId) {
  return getNotInLigaEntry(playerId) !== null;
}

/**
 * Alle Spieler der NotInLigaDB als Array (Format der Spielerdatenbank).
 * @returns {Array<Object>} Array (leer, wenn die DB nicht geladen ist)
 */
function getNotInLigaPlayers() {
  const map = window.notInLigaMap;
  if (!map || typeof map.values !== 'function') return [];
  return Array.from(map.values());
}

/**
 * Tooltip-Text fuer einen Nicht-in-Liga-Spieler.
 * @param {Object|null} entry Status- oder NotInLiga-Eintrag
 * @returns {string} Tooltip-Text
 */
function buildNotInLigaTooltip(entry) {
  const parts = [getStatusDisplayName('NICHT_IN_LIGA')];
  if (entry && entry.retired) parts.push('Karriere beendet');
  else if (entry && entry.unknownRetired) parts.push('Noch kein retired-Flag in der Datenbank');
  if (window.notInLigaLastUpdate) parts.push('Stand: ' + window.notInLigaLastUpdate);
  return parts.join(' | ');
}

/**
 * Status-Eintrag eines Spielers - zentrale Quelle fuer alle Status-Spalten.
 * Reihenfolge: NotInLigaDB (NICHT_IN_LIGA) vor InjuriesDB (Fallback: aktiv).
 * @param {string|number} playerId comunioPlayerId
 * @param {{unknown?: boolean}} [options] options.unknown = Spieler fehlt in allen Datenbanken
 * @returns {Object|null} Status-Eintrag oder null (= aktiv)
 */
function getPlayerStatusEntry(playerId, options = {}) {
  if (options && options.unknown) {
    return { status: 'UNBEKANNT', unknown: true, reason: 'Spieler ist in keiner Datenbank vorhanden' };
  }
  const notInLigaEntry = getNotInLigaEntry(playerId);
  if (notInLigaEntry) {
    return {
      status: 'NICHT_IN_LIGA',
      notInLiga: true,
      retired: notInLigaEntry.retired === true,
      unknownRetired: notInLigaEntry.unknownRetired === true,
      reason: notInLigaEntry.retired ? 'Karriere beendet' : 'Nicht mehr in der Liga',
      sinceString: window.notInLigaLastUpdate || ''
    };
  }
  return getInjuryStatusEntry(playerId);
}

/**
 * Statuswert eines Spielers ('NICHT_IN_LIGA', 'VERLETZT', ... oder 'AKTIV').
 * @param {string|number} playerId
 * @param {{unknown?: boolean}} [options]
 * @returns {string}
 */
function getPlayerStatus(playerId, options = {}) {
  const entry = getPlayerStatusEntry(playerId, options);
  return (entry && entry.status) ? entry.status : 'AKTIV';
}

/**
 * CSS-Klasse fuer einen Statuswert (Sammelstelle fuer alle Seiten).
 * @param {string} status Statuswert
 * @returns {string} z.B. 'status-nichtliga' oder '' (kein Status)
 */
function getStatusClass(status) {
  const value = String(status || '').toUpperCase();
  if (!value) return '';
  if (value.includes('NICHT_IN_LIGA') || value.includes('NICHT_IM_KADER')) return 'status-nichtliga';
  if (value.includes('AKTIV')) return 'status-aktiv';
  if (value.includes('VERLETZT')) return 'status-verletzt';
  if (value.includes('AUFBAU') || value.includes('REHA')) return 'status-reha';
  if (value.includes('ROTE_KARTE') || value.includes('GELBROTE_KARTE') || value.includes('FUENFTE_GELBE_KARTE') || value.includes('GESPERRT')) return 'status-gesperrt';
  return '';
}

/**
 * Merged Spielerdatenbank und NotInLigaDB zu einem Pool (ohne Duplikate).
 * Eintraege der Spielerdatenbank haben Vorrang.
 * @param {Array<Object>} playerDb Array aus DATA_URLS.players (Feld playerDB)
 * @returns {Array<Object>} gemergter Pool (NotInLiga-Eintraege mit notInLiga: true)
 */
function getMergedPlayerPool(playerDb) {
  const pool = [];
  const seen = new Set();
  const addPlayers = (players) => {
    (Array.isArray(players) ? players : []).forEach(player => {
      if (!player || player.id === undefined || player.id === null) return;
      const id = String(player.id);
      if (seen.has(id)) return;
      seen.add(id);
      pool.push(player);
    });
  };
  addPlayers(playerDb);
  addPlayers(getNotInLigaPlayers());
  return pool;
}

// ===== Globals für andere Skripte (news.js, useruebersicht.js, playerPage.js etc.) =====
window.getPointsDb = getPointsDb;
window.getPointsEntriesForPlayer = getPointsEntriesForPlayer;
window.getPointsLastProcessedMatchday = getPointsLastProcessedMatchday;
window.getPlayerSpieltagspunkte = getPlayerSpieltagspunkte;
window.getPlayerDb = getPlayerDb;
window.getPlayerNameById = getPlayerNameById;
window.getMergedPlayerPool = getMergedPlayerPool;
window.getNotInLigaPlayers = getNotInLigaPlayers;
window.getPlayerStatus = getPlayerStatus;
window.getPlayerStatusEntry = getPlayerStatusEntry;
window.getStatusClass = getStatusClass;
window.getLogoFileName = getLogoFileName;

async function renderTableSparklines(players, container = document) {
    try {
        const db = await getPointsDb();
        const pointsMap = db && db.pointsMap ? db.pointsMap : db;
        players.forEach(player => {
            const cell = container.querySelector(`.sparkline-cell[data-player-id="${player.id}"]`);
            if (!cell) return;
            const found = pointsMap[String(player.id)] ?? pointsMap[player.id] ?? pointsMap[Number(player.id)];
            const entries = Array.isArray(found) ? found : (found ? Object.entries(found).map(([key, v]) => ({ ...v, key })) : []);
            if (entries.length === 0) {
                cell.innerHTML = '<span class="muted" style="font-size: var(--fs-2xs);">—</span>';
                return;
            }
            entries.sort((a, b) => Number(a.key) - Number(b.key));
            const last10 = entries.slice(-10);
            const values = last10.map(e => Number(e.points) || 0);
            const maxV = Math.max(...values, 1);
            const minV = Math.min(...values, 0);
            const range = Math.max(maxV - minV, 1);
            const barCount = last10.length;
            const barGap = 6;
            // Dynamische Balkenbreite: füllt ~176px (200px Zelle minus Padding), egal ob 5 oder 10 Spieltage
            const availableWidth = 176;
            const barWidth = Math.max(6, Math.floor((availableWidth - (barCount - 1) * barGap) / barCount));
            const totalWidth = barCount * barWidth + (barCount - 1) * barGap;
            // Eindeutige SVG-Gradient-ID je Spieler verhindert Kollisionen zwischen Tabellen.
            const gradientId = 'tableTrendGradient-' + String(player.id).replace(/[^a-zA-Z0-9_-]/g, '');
            const barsHtml = values.map((v, i) => {
                const h = Math.max(4, (v - minV) / range * 34);
                const x = i * (barWidth + barGap);
                const tip = `${last10[i].key}. Spieltag - ${v} Punkte`;
                return `<rect class="table-trend-bar" x="${x}" y="${40 - h}" width="${barWidth}" height="${h}" fill="url(#${gradientId})" rx="2"><title>${tip}</title></rect>`;
            }).join('');
            const labelsHtml = last10.map((e, i) => {
                const x = i * (barWidth + barGap) + barWidth / 2;
                return `<text x="${x}" y="50" text-anchor="middle" font-size="8px" fill="var(--muted)" font-family="Urbanist, sans-serif">${Number(e.points) || 0}</text>`;
            }).join('');
            cell.innerHTML = `<svg class="table-trend-chart" width="${totalWidth}" height="48" viewBox="0 0 ${totalWidth} 48" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="${gradientId}" x1="0%" y1="100%" x2="0%" y2="0%"><stop offset="0%" stop-color="var(--chart-bar-start)"/><stop offset="100%" stop-color="var(--chart-bar-end)"/></linearGradient></defs>${barsHtml}${labelsHtml}</svg>`;
        });
    } catch (e) {
        addDebug('Sparkline-Fehler: ' + e.message);
        players.forEach(player => {
            const cell = container.querySelector(`.sparkline-cell[data-player-id="${player.id}"]`);
            if (cell) cell.innerHTML = '<span class="muted" style="font-size: var(--fs-2xs);">—</span>';
        });
    }
}

