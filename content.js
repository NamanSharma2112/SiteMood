(() => {
  if (!(document instanceof HTMLDocument) || globalThis.siteMoodLoaded) return;
  globalThis.siteMoodLoaded = true;

  const root = document.documentElement;
  const siteKey = siteKeyFor(location.href);
  let mood = null;
  let paused = false;

  // ---- Page tone -----------------------------------------------------------

  const probe = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });

  // Painting the colour lets the browser parse every CSS colour format for us.
  function readColor(css) {
    probe.clearRect(0, 0, 1, 1);
    probe.fillStyle = css;
    probe.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data;
    return { opaque: a > 127, dark: 0.2126 * r + 0.7152 * g + 0.0722 * b < 110 };
  }

  function canvasIsDark() {
    const scheme = getComputedStyle(root).colorScheme;
    if (!scheme.includes('dark')) return false;
    return !scheme.includes('light') || matchMedia('(prefers-color-scheme: dark)').matches;
  }

  function isDarkAt(x, y) {
    for (let el = document.elementFromPoint(x, y); el; el = el.parentElement) {
      const color = readColor(getComputedStyle(el).backgroundColor);
      if (color.opaque) return color.dark;
    }
    return canvasIsDark();
  }

  // Many sites paint their background on a wrapper rather than <body>, so
  // sample a grid of points and go with the majority.
  function measureTone() {
    const flipped = root.getAttribute('data-sm-flip');
    root.removeAttribute('data-sm-flip'); // our own backdrop must not count
    const steps = [0.1, 0.5, 0.9];
    const samples = steps.flatMap((x) => steps.map((y) => isDarkAt(innerWidth * x, innerHeight * y)));
    if (flipped) root.setAttribute('data-sm-flip', flipped);
    return samples.filter(Boolean).length > samples.length / 2 ? 'dark' : 'light';
  }

  // data-sm-flip holds the page's own tone, and is present only when the mood
  // needs the opposite one.
  function updateFlip() {
    const tone = mood?.tone && measureTone();
    if (tone && tone !== mood.tone) root.setAttribute('data-sm-flip', tone);
    else root.removeAttribute('data-sm-flip');
  }

  let flipTimer;
  function updateFlipSoon() {
    if (!mood?.tone) return;
    clearTimeout(flipTimer);
    flipTimer = setTimeout(updateFlip, 250);
  }

  // Catches sites with their own dark-mode switch.
  const toneObserver = new MutationObserver(updateFlipSoon);
  function watchTone() {
    const options = { attributes: true, attributeFilter: ['class', 'style', 'data-theme', 'data-color-mode'] };
    toneObserver.observe(root, options);
    if (document.body) toneObserver.observe(document.body, options);
  }

  // ---- Site stylesheets off ------------------------------------------------

  const disabledSheets = new Set();

  // The extension's own CSS isn't listed in document.styleSheets, so it stays.
  function disableSheets() {
    for (const sheet of [...document.styleSheets, ...document.adoptedStyleSheets]) {
      if (sheet.disabled) continue;
      sheet.disabled = true;
      disabledSheets.add(sheet);
    }
  }

  const sheetObserver = new MutationObserver(disableSheets);

  function startNoCss() {
    disableSheets();
    sheetObserver.observe(root, { childList: true, subtree: true });
    document.addEventListener('load', disableSheets, true); // late <link>s
  }

  function stopNoCss() {
    sheetObserver.disconnect();
    document.removeEventListener('load', disableSheets, true);
    for (const sheet of disabledSheets) sheet.disabled = false;
    disabledSheets.clear();
  }

  // ---- Autoplay off --------------------------------------------------------

  // Once the visitor has used the page, only silent clips count as uninvited;
  // otherwise a playlist couldn't move on to its next track.
  function pauseIfUninvited({ target }) {
    if (!(target instanceof HTMLMediaElement)) return;
    const { isActive, hasBeenActive } = navigator.userActivation;
    if (!hasBeenActive || (target.muted && !isActive)) target.pause();
  }

  function startNoAutoplay() {
    document.addEventListener('play', pauseIfUninvited, true);
    // Leave anything with sound alone: the visitor is probably listening to it.
    for (const video of document.querySelectorAll('video')) if (video.muted) video.pause();
  }

  function stopNoAutoplay() {
    document.removeEventListener('play', pauseIfUninvited, true);
  }

  // ---- Reading ruler -------------------------------------------------------

  function moveRuler(event) {
    let y = event.clientY;
    if (event.type === 'focusin') {
      const box = event.target.getBoundingClientRect();
      y = box.top + Math.min(box.height, innerHeight) / 2;
    }
    root.style.setProperty('--sm-ruler-y', `${y}px`);
  }

  function startRuler() {
    document.addEventListener('mousemove', moveRuler, { passive: true });
    document.addEventListener('focusin', moveRuler);
  }

  function stopRuler() {
    document.removeEventListener('mousemove', moveRuler);
    document.removeEventListener('focusin', moveRuler);
    root.style.removeProperty('--sm-ruler-y');
  }

  // ---- SVG filters ---------------------------------------------------------

  // Machado et al. (2009) simulation matrices at full severity, linear RGB.
  const SIMULATE = {
    protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
    deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
    tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
  };
  // Where to move the information the viewer would otherwise lose.
  const RED_GREEN_SHIFT = [[0, 0, 0], [0.7, 1, 0], [0.7, 0, 1]];
  const BLUE_SHIFT = [[1, 0, 0.7], [0, 1, 0.7], [0, 0, 0]];

  // Daltonization: corrected = colour + shift × (colour − simulated colour).
  function colorShiftMatrix(id) {
    const shift = id === 'tritan' ? BLUE_SHIFT : RED_GREEN_SHIFT;
    const identity = (row, col) => (row === col ? 1 : 0);
    const rows = [0, 1, 2].map((row) => {
      const cells = [0, 1, 2].map((col) => {
        const moved = [0, 1, 2].reduce(
          (sum, k) => sum + shift[row][k] * (identity(k, col) - SIMULATE[id][k][col]),
          0,
        );
        return (identity(row, col) + moved).toFixed(5);
      });
      return [...cells, 0, 0].join(' ');
    });
    return [...rows, '0 0 0 1 0'].join(' ');
  }

  function svg(name, attributes = {}, ...children) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value);
    el.append(...children);
    return el;
  }

  const FILTERS = {
    'color-shift': () => [
      svg('filter', { id: 'sm-color-shift', 'color-interpolation-filters': 'linearRGB' },
        svg('feColorMatrix', { type: 'matrix', values: colorShiftMatrix(mood.id) })),
    ],
    filters: () => [
      // Samples one dot per 10px cell, then grows each dot to fill its cell.
      svg('filter', { id: 'sm-pixelate', x: 0, y: 0, width: 1, height: 1, 'color-interpolation-filters': 'sRGB' },
        svg('feFlood', { x: 4, y: 4, width: 2, height: 2 }),
        svg('feComposite', { width: 10, height: 10 }),
        svg('feTile', { result: 'grid' }),
        svg('feComposite', { in: 'SourceGraphic', in2: 'grid', operator: 'in' }),
        svg('feMorphology', { operator: 'dilate', radius: 5 })),
      // Dark edges over a faint grey wash, slightly wobbled.
      svg('filter', { id: 'sm-sketch', x: 0, y: 0, width: 1, height: 1, 'color-interpolation-filters': 'sRGB' },
        svg('feColorMatrix', { in: 'SourceGraphic', type: 'saturate', values: 0, result: 'gray' }),
        svg('feConvolveMatrix', { in: 'gray', order: 3, kernelMatrix: '-1 -1 -1 -1 8 -1 -1 -1 -1', preserveAlpha: 'true' }),
        svg('feComponentTransfer', { result: 'lines' },
          ...['R', 'G', 'B'].map((c) => svg(`feFunc${c}`, { type: 'linear', slope: -2.5, intercept: 1 }))),
        svg('feComponentTransfer', { in: 'gray', result: 'wash' },
          ...['R', 'G', 'B'].map((c) => svg(`feFunc${c}`, { type: 'linear', slope: 0.45, intercept: 0.55 }))),
        svg('feBlend', { in: 'lines', in2: 'wash', mode: 'multiply', result: 'drawing' }),
        svg('feTurbulence', { type: 'fractalNoise', baseFrequency: 0.03, numOctaves: 2, result: 'noise' }),
        svg('feDisplacementMap', { in: 'drawing', in2: 'noise', scale: 4, xChannelSelector: 'R', yChannelSelector: 'G' })),
    ],
  };

  // One click-through element carries each mood's overlay and SVG filters.
  function addLayer() {
    document.getElementById('site-mood-layer')?.remove();
    if (!mood) return;
    const layer = document.createElement('div');
    layer.id = 'site-mood-layer';
    layer.setAttribute('aria-hidden', 'true');
    const filters = (mood.effects ?? []).flatMap((effect) => FILTERS[effect]?.() ?? []);
    if (filters.length) layer.append(svg('svg', { width: 0, height: 0 }, ...filters));
    root.append(layer);
  }

  // ---- Applying a mood -----------------------------------------------------

  const EFFECTS = {
    'no-css': [startNoCss, stopNoCss],
    'no-autoplay': [startNoAutoplay, stopNoAutoplay],
    ruler: [startRuler, stopRuler],
  };

  function setMood(id) {
    if (id === (mood?.id ?? NO_MOOD)) return;

    for (const effect of mood?.effects ?? []) EFFECTS[effect]?.[1]();
    toneObserver.disconnect();
    clearTimeout(flipTimer);

    mood = MOODS.get(id) ?? null;
    if (mood) root.setAttribute('data-site-mood', mood.id);
    else root.removeAttribute('data-site-mood');

    for (const effect of mood?.effects ?? []) EFFECTS[effect]?.[0]();
    updateFlip();
    if (mood?.tone) watchTone();
    if (document.readyState !== 'loading') addLayer();

    chrome.runtime.sendMessage({ type: 'mood-applied', id }).catch(() => {});
  }

  async function sync() {
    const settings = await loadSettings();
    setMood(paused ? NO_MOOD : moodIdFor(settings, siteKey));
  }

  // The page takes shape in stages, so look again at each one.
  function settle() {
    if (!mood) return;
    if (!document.getElementById('site-mood-layer')) addLayer();
    updateFlip();
    if (mood.tone) watchTone();
  }
  document.addEventListener('DOMContentLoaded', settle);
  addEventListener('load', () => {
    settle();
    setTimeout(settle, 1500);
  });
  addEventListener('pageshow', (event) => {
    if (event.persisted) sync(); // back/forward cache may have missed a change
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    paused = false;
    sync();
  });

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'toggle') {
      paused = !paused;
      sync();
    }
    if (message.type === 'ping') sendResponse(true);
  });

  sync();
})();
