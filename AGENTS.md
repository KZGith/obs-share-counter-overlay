# Project Guide

## Structure

- `overlay.html`: OBS-facing transparent display.
- `control.html`: interactive controller and embedded preview.
- `styles.css`: complete visual system for both pages.
- `counter.js`: shared state, persistence, syncing, and controls.
- `share-counter-server.ps1`: local HTTP server and count API.
- `START SHARE COUNTER.vbs`: Stream Deck-safe launcher for the local server.
- `Stream Deck Buttons/`: silent Stream Deck actions.
- `streamlabs-connector.js`: Streamlabs Socket.IO listener for Facebook Share events.

## Conventions

- Keep the project dependency-free and usable through the local HTTP server.
- Keep the OBS overlay canvas at 900 × 240 pixels.
- Persist the shared count in the ignored runtime file `count.txt`.
- Never commit `streamlabs-token.txt`, `streamlabs-events.log`, or user-supplied `unlock-sound.mp3`.
- Avoid external fonts, remote assets, copyrighted logos, and game artwork.

## Verification

- Start `share-counter-server.ps1` and load the overlay and control URLs.
- Verify +1, −1, manual set, reset, keyboard controls, persistence, Stream Deck actions, and the 30-share unlocked state.
- Confirm the overlay body remains transparent and no content clips at 900 × 240.
