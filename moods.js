// The mood catalogue, shared by the popup, the content script and the
// background worker. How each mood looks lives in moods.css, matched by id.
//
// tone:    'dark' or 'light' makes the page that tone, flipping its colours
//          only when the page isn't already that way. Omit to leave it alone.
// effects: behaviour CSS can't do by itself (see content.js).
// color:   the ring colour. bg/fg: the swatch in the popup.

const MOOD_CATEGORIES = [
  {
    name: 'Focus',
    hint: 'Less noise, more reading',
    moods: [
      { id: 'plain', name: 'Plain page', about: 'Turns the site’s styling off', color: '#8a8f98', bg: '#ffffff', fg: '#1a1a1a', effects: ['no-css'] },
      { id: 'still', name: 'Hold still', about: 'Stops animations and autoplay', color: '#5b8def', bg: '#e4ecfb', fg: '#1d3a72', effects: ['no-autoplay'] },
      { id: 'reader', name: 'Reading room', about: 'Hides menus and sidebars', color: '#b98a4e', bg: '#f6efe2', fg: '#43331f' },
      { id: 'gray', name: 'Grayscale', about: 'Takes the pull out of colour', color: '#6d6d6d', bg: '#d5d5d5', fg: '#2b2b2b' },
      { id: 'ruler', name: 'Reading ruler', about: 'Dims all but the line you’re on', color: '#2f9e8f', bg: '#d6efeb', fg: '#0f4a42', effects: ['ruler'] },
    ],
  },
  {
    name: 'Vision and comfort',
    hint: 'Easier on your eyes',
    moods: [
      { id: 'midnight', name: 'Midnight', about: 'Dark, for bright-light discomfort', color: '#3d4a7a', bg: '#171a24', fg: '#d5d9e6', tone: 'dark' },
      { id: 'soft', name: 'Soft light', about: 'Warm, dim and motion-free', color: '#e0a458', bg: '#f0dfc0', fg: '#5a452a', effects: ['no-autoplay'] },
      { id: 'contrast', name: 'High contrast', about: 'Bright text on black', color: '#111111', bg: '#000000', fg: '#ffffff', tone: 'dark' },
      { id: 'large', name: 'Large text', about: 'Bigger, bolder, roomier', color: '#c2553d', bg: '#fbe3dc', fg: '#6b2413' },
      { id: 'dyslexia', name: 'Dyslexia-friendly', about: 'OpenDyslexic with wider spacing', color: '#4f9d69', bg: '#fbf6dd', fg: '#23412d' },
      { id: 'protan', name: 'Red-weak', about: 'Colour shift for protanopia', color: '#0072b2', bg: '#d5e9f5', fg: '#003f63', effects: ['color-shift'] },
      { id: 'deutan', name: 'Green-weak', about: 'Colour shift for deuteranopia', color: '#cc79a7', bg: '#f7e3ee', fg: '#6a2a4d', effects: ['color-shift'] },
      { id: 'tritan', name: 'Blue-weak', about: 'Colour shift for tritanopia', color: '#d55e00', bg: '#fae2d1', fg: '#6e3000', effects: ['color-shift'] },
    ],
  },
  {
    name: 'Playful',
    hint: 'Just because',
    moods: [
      { id: 'blocks', name: 'Block world', about: 'Chunky pixels, grass underfoot', color: '#5d9b3a', bg: '#79553a', fg: '#ffffff', font: 'VT323', effects: ['filters'] },
      { id: 'pencil', name: 'Pencil sketch', about: 'Hand-drawn on notebook paper', color: '#55585e', bg: '#fafaf5', fg: '#3b3d42', font: 'Patrick Hand', tone: 'light', effects: ['filters'] },
      { id: 'comic', name: 'Comic book', about: 'Ink outlines and halftone dots', color: '#e5322d', bg: '#ffd91a', fg: '#111111', font: 'Bangers', tone: 'light' },
      { id: 'terminal', name: 'Old terminal', about: 'Green phosphor and scanlines', color: '#2fd15b', bg: '#04140a', fg: '#4bf07c', font: 'VT323', tone: 'dark' },
      { id: 'vapor', name: 'Vaporwave', about: 'Neon sunset, 1980-something', color: '#e056c1', bg: '#3b1a63', fg: '#ff9be8', tone: 'dark' },
      { id: 'newspaper', name: 'Newspaper', about: 'Ink, newsprint and serifs', color: '#a39678', bg: '#ece5d3', fg: '#26221a', tone: 'light' },
    ],
  },
];

const MOODS = new Map(
  MOOD_CATEGORIES.flatMap((category) => category.moods).map((mood) => [mood.id, mood]),
);

// Stored as { everywhere: id, sites: { [siteKey]: id } }. A site can be set to
// NO_MOOD to opt out of the "everywhere" mood.
const NO_MOOD = 'none';

function siteKeyFor(url) {
  const { hostname, protocol } = new URL(url);
  return hostname.replace(/^www\./, '') || protocol;
}

async function loadSettings() {
  const { everywhere = NO_MOOD, sites = {} } = await chrome.storage.local.get(['everywhere', 'sites']);
  return { everywhere, sites };
}

function moodIdFor(settings, siteKey) {
  const id = Object.hasOwn(settings.sites, siteKey) ? settings.sites[siteKey] : settings.everywhere;
  return MOODS.has(id) ? id : NO_MOOD;
}
