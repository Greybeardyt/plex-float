# Plex Float

A Chrome/Brave extension (Manifest V3) that pops Plex video into the browser's native picture-in-picture window, with a playback speed control next to the Float button. Version 1.1.1.

Made by greybord. Not affiliated with Plex or Brave.

## Install

1. Open `brave://extensions` or `chrome://extensions`
2. Turn on Developer mode
3. Click **Load unpacked** and choose this folder
4. Refresh Plex, start playback, and move the mouse: a speed button and the Float button appear in the top-right of the page

You can also use the toolbar icon or `Alt+Shift+P`.

To update an installed copy, open the extensions page, click **Reload** on Plex Float, then refresh Plex.

## Playback speed

A speed button (it shows the current rate, e.g. `1×` or `1.25×`) sits just left of the Float button. Click it and pick `0.5×`, `0.75×`, `1×`, `1.25×`, `1.5×`, `1.75×`, `2×`, `2.5×` or `3×`. The choice is saved and reapplied when Plex starts the next video. Pitch correction stays on. There are no keyboard shortcuts, and the popped-out window plays at the same speed.

Safety notes:

- At `1×` (the default) the extension never touches the video's playback rate, so Plex behaves exactly as it does without the speed feature.
- The extension ignores changes to its own buttons, updates at most 4 times a second, and limits how often it writes the playback rate. If Plex keeps changing the rate back, it stops fighting and leaves Plex in control until you pick a speed again. If something makes it loop anyway, it switches the speed control off and leaves just the Float button.
- Version 1.1.0 froze Plex for some users because it reapplied the rate every time Plex changed it. 1.1.1 fixes that.

## Privacy

No tracking, network requests, or remote code. The content script runs on Plex web app URLs (`app.plex.tv` and `/web/` on local or remote Plex servers). Permissions are `activeTab` and `scripting` so the toolbar button can toggle picture-in-picture in the tab you choose, and `storage` so your chosen speed is saved locally in the browser.

## Files

- `manifest.json` — extension manifest
- `pip.js` — picture-in-picture controller
- `content.js` and `player.css` — on-page Float button and speed control
- `background.js` — toolbar / shortcut
- `activate.js` — toolbar entry point
- `icons/` — extension icons
