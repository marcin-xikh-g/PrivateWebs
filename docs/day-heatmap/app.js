'use strict';
(() => {
  const { START, DAY_MS, parseHigz, dateKey, colorForHours, formatHours, gridSize } = DayHeatmap;
  const grid = document.getElementById('calendar');
  const tooltip = document.getElementById('tooltip');
  const monthLabel = document.getElementById('month');
  const dateLabel = document.getElementById('date');
  const hoursLabel = document.getElementById('hours');
  const swatch = document.getElementById('swatch');
  const noteLabel = document.getElementById('note');
  const status = document.getElementById('status');
  const monthFormat = new Intl.DateTimeFormat('pl-PL', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const dateFormat = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  let entries = new Map();
  let cells = [];
  let columns = 1;
  let focusIndex = 0;
  let active = null;
  let pinned = false;
  let frame = 0;
  let loadVersion = 0;

  function setStatus(message = '') {
    status.textContent = message;
    status.hidden = !message;
  }

  function hideTooltip() {
    active?.classList.remove('is-active');
    if (active) active.removeAttribute('aria-describedby');
    active = null;
    pinned = false;
    tooltip.hidden = true;
    tooltip.classList.remove('pinned');
  }

  function showTooltip(cell, pin = false) {
    if (!cell) return;
    if (active !== cell) hideTooltip();
    active = cell;
    pinned = pin;
    cell.classList.add('is-active');
    cell.setAttribute('aria-describedby', 'tooltip');
    const day = cell.dataset.date;
    const timestamp = START + Number(cell.dataset.index) * DAY_MS;
    const entry = entries.get(day);
    monthLabel.textContent = monthFormat.format(timestamp);
    dateLabel.textContent = dateFormat.format(timestamp);
    hoursLabel.textContent = formatHours(entry?.hours ?? 0);
    swatch.style.backgroundColor = colorForHours(entry?.hours ?? 0);
    noteLabel.textContent = entry?.note || 'Brak notatki';
    noteLabel.classList.toggle('empty', !entry?.note);
    tooltip.hidden = false;
    tooltip.classList.toggle('pinned', pin);
    positionTooltip();
  }

  function positionTooltip() {
    if (!active || tooltip.hidden) return;
    const rect = active.getBoundingClientRect();
    const { innerWidth: w, innerHeight: h } = window;
    if (rect.bottom < 0 || rect.top > h || rect.right < 0 || rect.left > w) {
      hideTooltip();
      return;
    }
    const { offsetWidth: tw, offsetHeight: th } = tooltip;
    const x = Math.max(8, Math.min(rect.left + rect.width / 2 - tw / 2, w - tw - 8));
    let y = rect.bottom + 12;
    if (y + th + 8 > h) y = rect.top - th - 12;
    y = Math.max(8, Math.min(y, h - th - 8));
    tooltip.style.left = x + 'px';
    tooltip.style.top = y + 'px';
  }

  function render() {
    hideTooltip();
    const hadFocus = grid.contains(document.activeElement);
    const size = gridSize(document.documentElement.clientWidth, document.documentElement.clientHeight, entries);
    columns = size.columns;
    focusIndex = Math.max(0, Math.min(focusIndex, size.count - 1));
    grid.style.gridTemplateColumns = 'repeat(' + columns + ', 10px)';
    const fragment = document.createDocumentFragment();
    let monthGroup;
    let previousMonth = '';
    cells = [];
    for (let i = 0; i < size.count; i++) {
      const timestamp = START + i * DAY_MS;
      const date = dateKey(timestamp);
      const month = date.slice(0, 7);
      const startOfMonth = month !== previousMonth;
      if (startOfMonth) {
        monthGroup = document.createElement('section');
        monthGroup.className = 'month-group';
        monthGroup.dataset.month = month;
        monthGroup.setAttribute('aria-label', monthFormat.format(timestamp));
        fragment.append(monthGroup);
        previousMonth = month;
      }
      const entry = entries.get(date);
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'day' + (startOfMonth ? ' month-start' : '');
      cell.style.setProperty('--day-color', colorForHours(entry?.hours ?? 0));
      cell.dataset.date = date;
      cell.dataset.index = String(i);
      cell.setAttribute('aria-label', date + ', ' + formatHours(entry?.hours ?? 0));
      cell.tabIndex = i === focusIndex ? 0 : -1;
      monthGroup.append(cell);
      cells.push(cell);
    }
    grid.replaceChildren(fragment);
    if (hadFocus) cells[focusIndex]?.focus({ preventScroll: true });
  }

  function cellOf(event) {
    return event.target instanceof Element ? event.target.closest('.day') : null;
  }

  function setFocusIndex(index) {
    if (cells[focusIndex]) cells[focusIndex].tabIndex = -1;
    focusIndex = index;
    if (cells[focusIndex]) cells[focusIndex].tabIndex = 0;
  }

  grid.addEventListener('pointerover', event => {
    const cell = cellOf(event);
    if (cell && event.pointerType !== 'touch' && (!pinned || active !== cell)) showTooltip(cell);
  });
  grid.addEventListener('pointerout', event => {
    if (!pinned && cellOf(event) === active && event.relatedTarget !== active) hideTooltip();
  });
  grid.addEventListener('pointerleave', () => { if (!pinned) hideTooltip(); });
  grid.addEventListener('focusin', event => {
    const cell = cellOf(event);
    if (!cell) return;
    setFocusIndex(Number(cell.dataset.index));
    if (cell.matches(':focus-visible')) showTooltip(cell);
  });
  grid.addEventListener('focusout', event => {
    if (!pinned && cellOf(event) === active) hideTooltip();
  });
  grid.addEventListener('click', event => {
    const cell = cellOf(event);
    if (!cell) return;
    if (pinned && active === cell) hideTooltip();
    else showTooltip(cell, true);
  });
  document.addEventListener('pointerdown', event => {
    if (!cellOf(event) && !tooltip.contains(event.target)) hideTooltip();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') { hideTooltip(); return; }
    const cell = cellOf(event);
    if (!cell) return;
    const offsets = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns };
    const delta = offsets[event.key];
    if (delta === undefined) return;
    event.preventDefault();
    const next = Math.max(0, Math.min(cells.length - 1, Number(cell.dataset.index) + delta));
    setFocusIndex(next);
    cells[next].focus();
    showTooltip(cells[next]);
  });

  window.addEventListener('scroll', positionTooltip, { passive: true });
  window.addEventListener('resize', () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(render);
  });

  function applyData(source) {
    const parsed = parseHigz(source);
    entries = parsed;
    setStatus();
    render();
  }

  // Optional private, local-only data source: drop a .higz or .json file onto the grid.
  document.addEventListener('dragover', event => {
    if (Array.from(event.dataTransfer?.types || []).includes('Files')) event.preventDefault();
  });
  document.addEventListener('drop', async event => {
    const file = event.dataTransfer?.files[0];
    if (!file) return;
    event.preventDefault();
    const version = ++loadVersion;
    try {
      if (!/\.(?:higz|json)$/i.test(file.name)) throw new Error('Wybierz plik .higz lub .json.');
      const source = await file.text();
      if (version === loadVersion) applyData(source);
    } catch (error) {
      if (version === loadVersion) setStatus('Nie można odczytać pliku: ' + error.message);
    }
  });

  render();
  (async () => {
    const version = ++loadVersion;
    try {
      const response = await fetch('./days.higz', { cache: 'no-store' });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const source = await response.text();
      if (version === loadVersion) applyData(source);
    } catch (error) {
      if (version === loadVersion) setStatus('Nie można odczytać days.higz: ' + error.message + '. Możesz przeciągnąć plik .higz na siatkę.');
    }
  })();
})();
