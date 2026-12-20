(function (global) {
  'use strict';
  const DAY_MS = 86400000;
  const START = Date.UTC(2026, 11, 13);
  const CELL = 10;
  const GAP = 1;
  const WORK_DAY_HOURS = 8;
  const colorStops = [
    [0, [255, 255, 255]],
    [1, [255, 182, 193]],
    [5, [255, 0, 0]],
    [8, [38, 0, 0]],
    [10, [0, 0, 0]]
  ];

  function dateKey(milliseconds) {
    return new Date(milliseconds).toISOString().slice(0, 10);
  }

  function parseDate(value) {
    const input = String(value).trim();
    const short = /^x(\d{2})(\d{2})(\d{2})$/i.exec(input);
    const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input);
    if (!short && !iso) throw new Error('Niepoprawna data: ' + input);
    const [year, month, day] = short
      ? [2000 + Number(short[1]), Number(short[2]), Number(short[3])]
      : iso.slice(1).map(Number);
    const key = String(year).padStart(4, '0') + '-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0');
    const milliseconds = Date.parse(key + 'T00:00:00Z');
    if (!Number.isFinite(milliseconds) || dateKey(milliseconds) !== key) throw new Error('Niepoprawna data: ' + input);
    return key;
  }

  function parseHours(value) {
    if (typeof value === 'number') {
      if (Number.isFinite(value) && value >= 0) return value;
      throw new Error('Niepoprawny czas: ' + value);
    }
    const input = String(value).trim().toLowerCase();
    if (!input) throw new Error('Brak czasu');
    if (/^\d+(?:[.,]\d+)?$/.test(input)) return parseHours(Number(input.replace(',', '.')));
    const token = /\s*(\d+(?:[.,]\d+)?|[.,]\d+)\s*([dhm])\s*/y;
    const units = { d: WORK_DAY_HOURS, h: 1, m: 1 / 60 };
    let position = 0;
    let hours = 0;
    while (position < input.length) {
      token.lastIndex = position;
      const match = token.exec(input);
      if (!match) throw new Error('Niepoprawny czas: ' + value);
      hours += Number(match[1].replace(',', '.')) * units[match[2]];
      position = token.lastIndex;
    }
    if (!Number.isFinite(hours)) throw new Error('Niepoprawny czas: ' + value);
    return hours;
  }

  function formatHours(hours) {
    const minutes = Math.round(hours * 60);
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return h + 'h' + (m ? ' ' + m + 'm' : '');
  }

  function colorForHours(hours) {
    const clamped = Math.max(0, Math.min(10, hours));
    const right = colorStops.findIndex(stop => stop[0] >= clamped);
    if (right <= 0) return '#ffffff';
    const [leftValue, leftColor] = colorStops[right - 1];
    const [rightValue, rightColor] = colorStops[right];
    const t = (clamped - leftValue) / (rightValue - leftValue);
    return '#' + leftColor.map((channel, i) =>
      Math.round(channel + (rightColor[i] - channel) * t).toString(16).padStart(2, '0')
    ).join('');
  }

  function parseHigz(source) {
    const input = String(source).replace(/^\uFEFF/, '').trim();
    const result = new Map();
    function add(date, note, duration) {
      const key = parseDate(date);
      if (result.has(key)) throw new Error('Powtórzona data: ' + key);
      if (note != null && typeof note !== 'string') throw new Error('Notatka musi być tekstem: ' + key);
      result.set(key, { note: note || '', hours: parseHours(duration) });
    }
    function parseText(text) {
      const lines = String(text).replace(/\r\n?/g, '\n').split('\n');
      let i = 0;
      while (i < lines.length) {
        if (!lines[i].trim()) { i++; continue; }
        if (i + 2 >= lines.length) throw new Error('Niepełny wpis w linii ' + (i + 1));
        add(lines[i], lines[i + 1], lines[i + 2]);
        i += 3;
      }
    }
    if (!input) return result;
    if (/^[{["]/.test(input)) {
      const json = JSON.parse(input);
      const days = json && typeof json === 'object' && !Array.isArray(json) && Object.hasOwn(json, 'days') ? json.days : json;
      if (typeof days === 'string') {
        parseText(days);
      } else if (Array.isArray(days)) {
        for (const entry of days) {
          if (!entry || typeof entry !== 'object') throw new Error('Niepoprawny wpis JSON');
          add(entry.date, entry.note, entry.hours);
        }
      } else if (days && typeof days === 'object') {
        for (const [date, entry] of Object.entries(days)) {
          if (!entry || typeof entry !== 'object') throw new Error('Niepoprawny wpis JSON: ' + date);
          add(date, entry.note, entry.hours);
        }
      } else {
        throw new Error('JSON musi zawierać listę lub mapę dni.');
      }
    } else {
      parseText(input);
    }
    return result;
  }

  function gridSize(width, height, entries = new Map()) {
    const columns = Math.max(1, Math.floor((width + GAP) / (CELL + GAP)));
    const rows = Math.max(1, Math.floor((height + GAP) / (CELL + GAP)));
    let required = columns * rows;
    for (const date of entries.keys()) {
      required = Math.max(required, Math.floor((Date.parse(date + 'T00:00:00Z') - START) / DAY_MS) + 1);
    }
    // Complete the last row, including when a distant entry requires scrolling.
    return { columns, count: Math.ceil(required / columns) * columns };
  }

  const api = { DAY_MS, START, CELL, GAP, dateKey, parseDate, parseHours, formatHours, colorForHours, parseHigz, gridSize };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.DayHeatmap = api;
})(globalThis);
