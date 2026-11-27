"use strict";

/**
 * DataParser – zentrale Daten-Normalisierung für alle Comunio-Seiten.
 * Wandelt heterogene JSON-Quellen in ein konsistentes Format um.
 */
window.DataParser = (function () {

  /**
   * Parse News-Daten.
   * @param {object} raw – rohes JSON
   * @returns {{ news: Array, lastUpdate: string|null }}
   */
  function parseNews(raw) {
    if (!raw) return { news: [], lastUpdate: null };

    // Variante 1: { newsDB: [...], lastUpdate: "..." }
    if (Array.isArray(raw.newsDB)) {
      const news = raw.newsDB.flatMap(day =>
        (day.news || []).map(item => ({
          art: item.art || item.type || 'News',
          date: item.date || item.datum || '',
          text: item.text || item.message || '',
          url: item.url || item.link || null,
        }))
      );
      return { news, lastUpdate: raw.lastUpdate || null };
    }

    // Variante 2: { news: [...] }
    if (Array.isArray(raw.news)) {
      const news = raw.news.map(item => ({
        art: item.art || item.type || 'News',
        date: item.date || item.datum || '',
        text: item.text || item.message || '',
        url: item.url || item.link || null,
      }));
      return { news, lastUpdate: raw.lastUpdate || null };
    }

    // Variante 3: direktes Array
    if (Array.isArray(raw)) {
      const news = raw.map(item => ({
        art: item.art || item.type || 'News',
        date: item.date || item.datum || '',
        text: item.text || item.message || '',
        url: item.url || item.link || null,
      }));
      return { news, lastUpdate: null };
    }

    console.warn('[DataParser] news: unerkennbares Format', Object.keys(raw));
    return { news: [], lastUpdate: null };
  }

  /**
   * Parse Spielerdaten.
   * @param {object} raw – rohes JSON
   * @returns {Array}
   */
  function parsePlayers(raw) {
    if (!raw) return [];
    if (Array.isArray(raw.playerDB)) return raw.playerDB;
    if (Array.isArray(raw)) return raw;
    if (Array.isArray(raw.players)) return raw.players;
    console.warn('[DataParser] players: unerkennbares Format', Object.keys(raw));
    return [];
  }

  /**
   * Parse Punkte-Daten.
   * @param {object} raw – rohes JSON
   * @returns {{ pointsMap: object, lastProcessedMatchday: number|null }}
   */
  function parsePoints(raw) {
    if (!raw) return { pointsMap: {}, lastProcessedMatchday: null };
    const pointsMap = raw.pointsMap || (typeof raw === 'object' && !Array.isArray(raw) ? raw : {});
    return { pointsMap, lastProcessedMatchday: raw.lastProcessedMatchday || null };
  }

  /**
   * Parse Transfermarkt-Daten.
   * @param {object} raw – rohes JSON
   * @returns {Array}
   */
  function parseTransfermarkt(raw) {
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    if (Array.isArray(raw.transfermarktMap)) return raw.transfermarktMap;
    if (Array.isArray(raw.players)) return raw.players;
    console.warn('[DataParser] transfermarkt: unerkennbares Format', Object.keys(raw));
    return [];
  }

  /**
   * Parse User-Daten.
   * @param {object} raw – rohes JSON
   * @returns {Array}
   */
  function parseUsers(raw) {
    if (!raw) return [];
    if (Array.isArray(raw.users)) return raw.users;
    if (Array.isArray(raw)) return raw;
    console.warn('[DataParser] users: unerkennbares Format', Object.keys(raw));
    return [];
  }

  /**
   * Parse Club-Daten.
   * @param {object} raw – rohes JSON
   * @returns {Array}
   */
  function parseClubs(raw) {
    if (!raw) return [];
    if (Array.isArray(raw.clubs)) return raw.clubs;
    if (Array.isArray(raw)) return raw;
    console.warn('[DataParser] clubs: unerkennbares Format', Object.keys(raw));
    return [];
  }

  /**
   * Parse Verletzungsdaten.
   * @param {object} raw – rohes JSON
   * @returns {Array}
   */
  function parseInjuries(raw) {
    if (!raw) return [];
    if (Array.isArray(raw.injuries)) return raw.injuries;
    if (Array.isArray(raw)) return raw;
    console.warn('[DataParser] injuries: unerkennbares Format', Object.keys(raw));
    return [];
  }

  /**
   * Parse Aufstellungsdaten.
   * @param {object} raw – rohes JSON
   * @returns {Array}
   */
  function parseLineups(raw) {
    if (!raw) return [];
    if (Array.isArray(raw.lineups)) return raw.lineups;
    if (Array.isArray(raw)) return raw;
    console.warn('[DataParser] lineups: unerkennbares Format', Object.keys(raw));
    return [];
  }

  /**
   * Parse voraussichtliche Aufstellungen.
   * @param {object} raw – rohes JSON
   * @returns {Array}
   */
  function parsePossibleLineups(raw) {
    if (!raw) return [];
    if (Array.isArray(raw.possibleLineups)) return raw.possibleLineups;
    if (Array.isArray(raw.lineups)) return raw.lineups;
    if (Array.isArray(raw)) return raw;
    console.warn('[DataParser] possibleLineups: unerkennbares Format', Object.keys(raw));
    return [];
  }

  /**
   * Parse "nicht in Liga"-Daten.
   * @param {object} raw – rohes JSON
   * @returns {Array}
   */
  function parseNotInLiga(raw) {
    if (!raw) return [];
    if (Array.isArray(raw.notInLiga)) return raw.notInLiga;
    if (Array.isArray(raw)) return raw;
    console.warn('[DataParser] notInLiga: unerkennbares Format', Object.keys(raw));
    return [];
  }

  /**
   * Parse Spieler-zu-User-Map.
   * @param {object} raw – rohes JSON
   * @returns {Map}
   */
  function parsePlayerToUser(raw) {
    if (!raw) return new Map();
    if (raw instanceof Map) return raw;
    if (typeof raw === 'object' && !Array.isArray(raw)) return new Map(Object.entries(raw));
    if (Array.isArray(raw)) return new Map(raw.map(item => [item.player || item.name, item]));
    console.warn('[DataParser] playerToUser: unerkennbares Format', Object.keys(raw));
    return new Map();
  }

  /**
   * Parse Marktwert-Daten.
   * @param {object} raw – rohes JSON
   * @returns {Array}
   */
  function parseMarktwerte(raw) {
    if (!raw) return [];
    if (Array.isArray(raw.marktwerte)) return raw.marktwerte;
    if (Array.isArray(raw)) return raw;
    console.warn('[DataParser] marktwerte: unerkennbares Format', Object.keys(raw));
    return [];
  }

  /**
   * Parse Transfer-Daten.
   * @param {object} raw – rohes JSON
   * @returns {Array}
   */
  function parseTransfers(raw) {
    if (!raw) return [];
    if (Array.isArray(raw.transfers)) return raw.transfers;
    if (Array.isArray(raw)) return raw;
    if (Array.isArray(raw.newsDB)) {
      return raw.newsDB.flatMap(day =>
        (day.news || []).filter(item => item.art === 'Transfer' || item.art === 'Kauf' || item.art === 'Verkauf')
      );
    }
    console.warn('[DataParser] transfers: unerkennbares Format', Object.keys(raw));
    return [];
  }

  return {
    news: parseNews,
    players: parsePlayers,
    points: parsePoints,
    transfermarkt: parseTransfermarkt,
    users: parseUsers,
    clubs: parseClubs,
    injuries: parseInjuries,
    lineups: parseLineups,
    possibleLineups: parsePossibleLineups,
    notInLiga: parseNotInLiga,
    playerToUser: parsePlayerToUser,
    marktwerte: parseMarktwerte,
    transfers: parseTransfers,
  };
})();
