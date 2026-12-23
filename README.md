# Site Mood Ring

A Chrome extension that changes the mood of any website: calmer for focus, easier on your eyes, or just more fun. Your choice is remembered per site, or you can use one mood everywhere.

## Install

1. Download or clone this repository.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose this folder.
4. Pin Site Mood Ring from the puzzle-piece menu, open a website and pick a mood.

Needs Chrome 120 or newer. There is nothing to build.

## Moods

| Category | Moods |
| --- | --- |
| **Focus** | Plain page (site CSS off), Hold still (animations and autoplay off), Reading room, Grayscale, Reading ruler |
| **Vision and comfort** | Midnight, Soft light, High contrast, Large text, Dyslexia-friendly, and colour shifts for protanopia, deuteranopia and tritanopia |
| **Playful** | Block world, Pencil sketch, Comic book, Old terminal, Vaporwave, Newspaper |

The vision moods are comfort aids, not medical treatment.

## Shortcuts

- `Alt+Shift+R` opens the picker.
- `Alt+Shift+M` pauses or resumes the mood on the current page.

Change them at `chrome://extensions/shortcuts`.

## Limits

- Chrome blocks extensions on its own pages (`chrome://`) and the Chrome Web Store.
- Hold still can't stop animated GIFs, or motion drawn by a site's own scripts.
- Dark and light moods flip the whole page, so a dark header on a light site turns light in Midnight.
- Block world makes small images that contain text, such as badges, unreadable.
- Embedded frames and web components pick up colour changes, but not fonts or layout changes.

## Privacy

Moods are stored on your computer. The extension makes no network requests.

## Adding a mood

Add an entry to `moods.js` and a matching `html[data-site-mood="your-id"]` block to `moods.css`. The popup picks it up by itself.

## Credits

Fonts are bundled under the SIL Open Font License: VT323, Patrick Hand, Bangers and OpenDyslexic. Licences are in `fonts/`. Colour-vision matrices are from Machado, Oliveira and Fernandes (2009).
