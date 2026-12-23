const $ = (id) => document.getElementById(id);
const picker = $('picker');

let siteKey;
let settings;

function element(tag, props = {}, ...children) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children);
  return el;
}

function moodOption(mood) {
  const swatch = element('span', { className: 'swatch', textContent: 'Aa', ariaHidden: 'true' });
  swatch.style.background = mood.bg;
  swatch.style.color = mood.fg;
  if (mood.font) swatch.style.fontFamily = `"${mood.font}"`;

  return element('label', {},
    element('input', { type: 'radio', name: 'mood', value: mood.id }),
    element('span', { className: 'mood' },
      swatch,
      element('span', {},
        element('b', { textContent: mood.name }),
        element('em', { textContent: mood.about }))));
}

function buildPicker() {
  $('categories').append(...MOOD_CATEGORIES.map((category) =>
    element('fieldset', { className: 'category' },
      element('legend', {}, category.name, element('small', { textContent: category.hint })),
      element('div', { className: 'moods' }, ...category.moods.map(moodOption)))));
}

function render() {
  const id = moodIdFor(settings, siteKey);
  const mood = MOODS.get(id);
  $('current').textContent = mood?.name ?? 'No mood';
  $('clear').hidden = !mood;
  for (const input of picker.querySelectorAll('[name="mood"]')) input.checked = input.value === id;

  const rootStyle = document.documentElement.style;
  if (mood) rootStyle.setProperty('--ring', mood.color);
  else rootStyle.removeProperty('--ring');
}

async function choose(id) {
  if (picker.elements.scope.value === 'everywhere') {
    settings.everywhere = id;
    delete settings.sites[siteKey]; // so the choice shows here too
  } else if (id === settings.everywhere) {
    delete settings.sites[siteKey];
  } else {
    settings.sites[siteKey] = id;
  }
  render();
  await chrome.storage.local.set(settings);
}

// Tabs opened before the extension was installed have no content script yet.
async function connect(tabId) {
  try {
    await chrome.tabs.sendMessage(tabId, { type: 'ping' });
  } catch {
    await chrome.scripting.insertCSS({ target: { tabId }, files: ['moods.css'] });
    await chrome.scripting.executeScript({ target: { tabId }, files: ['moods.js', 'content.js'] });
  }
}

async function start() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  try {
    await connect(tab.id);
    siteKey = siteKeyFor(tab.url);
  } catch {
    $('blocked').hidden = false;
    return;
  }

  settings = await loadSettings();
  $('site').textContent = siteKey;
  buildPicker();
  const usesEverywhere = !Object.hasOwn(settings.sites, siteKey) && settings.everywhere !== NO_MOOD;
  picker.elements.scope.value = usesEverywhere ? 'everywhere' : 'site';
  render();
  picker.hidden = false;
}

picker.addEventListener('change', (event) => {
  if (event.target.name === 'mood') choose(event.target.value);
});
$('clear').addEventListener('click', () => choose(NO_MOOD));

start();
