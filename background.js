importScripts('moods.js');

const IDLE_RING = ['#2f9e8f', '#7a5cc9', '#e0a458', '#2f9e8f'];

// The toolbar icon is a ring that takes on the colour of the tab's mood.
function drawRing(size, color) {
  const ctx = new OffscreenCanvas(size, size).getContext('2d');
  const center = size / 2;
  if (color) {
    ctx.strokeStyle = color;
  } else {
    const gradient = ctx.createConicGradient(0, center, center);
    IDLE_RING.forEach((stop, i) => gradient.addColorStop(i / (IDLE_RING.length - 1), stop));
    ctx.strokeStyle = gradient;
  }
  // A pale halo keeps dark rings visible on a dark toolbar.
  const ring = ctx.strokeStyle;
  ctx.beginPath();
  ctx.arc(center, center, size * 0.34, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgb(255 255 255 / 0.85)';
  ctx.lineWidth = size * 0.32;
  ctx.stroke();
  ctx.strokeStyle = ring;
  ctx.lineWidth = size * 0.22;
  ctx.stroke();
  return ctx.getImageData(0, 0, size, size);
}

function setIcon(color, tabId) {
  const imageData = { 16: drawRing(16, color), 32: drawRing(32, color) };
  // The tab may have closed in the meantime; nothing to do then.
  chrome.action.setIcon({ imageData, tabId }).catch(() => {});
}

setIcon();

chrome.runtime.onMessage.addListener((message, sender) => {
  if (message.type === 'mood-applied' && sender.tab) {
    setIcon(MOODS.get(message.id)?.color, sender.tab.id);
  }
});

chrome.commands.onCommand.addListener((command, tab) => {
  if (command === 'toggle-mood' && tab?.id !== undefined) {
    // Rejects on pages where extensions can't run.
    chrome.tabs.sendMessage(tab.id, { type: 'toggle' }).catch(() => {});
  }
});
