# Plex Float

A Chrome/Brave extension (Manifest V3) that pops Plex video into the browser's native picture-in-picture window. Version 1.0.0.

Made by greybord. Not affiliated with Plex or Brave.

## Install

1. Open `brave://extensions` or `chrome://extensions`
2. Turn on Developer mode
3. Click **Load unpacked** and choose this folder
4. Refresh Plex, start playback, and move the mouse: a Float button appears in the top-right of the page

You can also use the toolbar icon or `Alt+Shift+P`.

## Privacy

No tracking, network requests, or remote code. The content script runs on Plex web app URLs (`app.plex.tv` and `/web/` on local or remote Plex servers). Permissions are `activeTab` and `scripting` so the toolbar button can toggle picture-in-picture in the tab you choose.

## Files

- `manifest.json` — extension manifest
- `pip.js` — picture-in-picture controller
- `content.js` and `player.css` — on-page Float button
- `background.js` — toolbar / shortcut
- `activate.js` — toolbar entry point
- `icons/` — extension icons
