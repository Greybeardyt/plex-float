# Plex Float

A Chrome/Brave extension (Manifest V3) that pops Plex video into the browser's native picture-in-picture window, and lets you change playback speed. Version 1.1.0.

Made by greybord. Not affiliated with Plex or Brave.

## Install

1. Open `brave://extensions` or `chrome://extensions`
2. Turn on Developer mode
3. Click **Load unpacked** and choose this folder
4. Refresh Plex, start playback, and move the mouse: a Float button and a speed control appear in the top-right of the page

You can also use the toolbar icon or `Alt+Shift+P` to pop the video out (or return it to the tab).

To update an already-installed copy, open the extensions page and click **Reload** on Plex Float, then refresh Plex.

## Playback speed

A speed button sits next to the Float toggle and shows the current rate (for example `1.25×`). Click it and pick `0.5×`, `0.75×`, `1×`, `1.25×`, `1.5×`, `1.75×`, `2×`, `2.5×`, or `3×`. The choice is remembered and reapplied when Plex starts the next episode, swaps the player, or resets the rate. Pitch correction stays on.

The same rate applies when the video is in the picture-in-picture window (the speed button stays on the Plex page, since the system PiP window cannot show custom controls).

## Privacy

No tracking, network requests, or remote code. The content script runs on Plex web app URLs (`app.plex.tv` and `/web/` on local or remote Plex servers). Permissions are `activeTab` and `scripting` so the toolbar button can toggle picture-in-picture in the tab you choose, and `storage` so your playback speed is saved locally.

## Files

- `manifest.json` — extension manifest
- `pip.js` — picture-in-picture controller
- `content.js` and `player.css` — on-page Float button and speed control
- `background.js` — toolbar / shortcut
- `activate.js` — toolbar entry point
- `icons/` — extension icons
