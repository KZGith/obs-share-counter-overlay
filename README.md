# OBS Share Counter

A small, dependency-free share counter for OBS Studio. It uses one slim gaming-style overlay, fills a progress bar, and plays a bright green **ROOM UNLOCKED!** effect when the count reaches 30.

The left badge automatically fades between the Facebook and YouTube logos every three seconds.

## Features

- Transparent 900 × 240 OBS Browser Source
- Animated progress bar and 30-share unlock effect
- One-time unlock sound when the count crosses 30
- Facebook and YouTube platform indicator rotation
- OBS dock controls for +1, −1, manual set, and reset
- Persistent local count with no cloud account required
- Silent Stream Deck actions for +1, −1, reset, and instant unlock
- Automatic Facebook Share counting through Streamlabs real-time events

## Files

- `overlay.html` — the transparent 900 × 240 overlay for OBS
- `START SHARE COUNTER.vbs` — reliable launcher for Stream Deck and Windows
- `START SHARE COUNTER.bat` — starts the small local connection used by OBS
- `share-counter-server.ps1` — keeps the overlay and controller synchronized
- `Stream Deck Buttons` — silent Stream Deck action files
- `styles.css` and `counter.js` — shared design and behavior

The count is saved in `count.txt`, so closing and reopening OBS does not reset it.

## Windows / OBS Studio setup

1. Extract the ZIP to a permanent folder. Do not move individual files out of the folder.
2. Double-click **START SHARE COUNTER.vbs** and keep its small window open while using OBS. Pressing Start again is safe: it reuses the running counter instead of opening a duplicate.
3. In OBS, under **Sources**, click **+** → **Browser**.
4. Name it `Share Counter`, leave **Local file** off, and enter `http://127.0.0.1:8913/overlay.html`.
5. Set **Width** to `900` and **Height** to `240`, then click **OK**.
6. Resize and position the source on your stream as needed.

## Open the controls

For the most reliable live syncing, open the controller inside OBS:

1. In OBS, choose **Docks** → **Custom Browser Docks**.
2. Name the dock `Share Counter Controls`.
3. Enter `http://127.0.0.1:8913/overlay.html#control`.
4. Click **Apply**, then keep the new dock beside your OBS controls.

Use **+1**, **−1**, **Set**, or **Reset**. The controller also supports keyboard shortcuts when it is focused: **Up/+** adds, **Down/−** subtracts, and **0** resets.

## Stream Deck buttons

In Stream Deck, drag a **System → Open** action onto a key, then choose one of the silent files inside `Stream Deck Buttons`:

- `START SHARE COUNTER.vbs` (in the main project folder)
- `SHARES +1.vbs`
- `SHARES -1.vbs`
- `SHARES RESET.vbs`
- `ROOM UNLOCK.vbs`

These actions work without bringing OBS or the control dock into focus. Launch `START SHARE COUNTER.vbs` first.

The launcher is single-instance. Repeated Stream Deck presses will not start duplicate servers or duplicate Streamlabs listeners, so one share cannot be counted twice.

## Automatic Facebook shares

When `streamlabs-token.txt` contains your private Streamlabs Socket API token, `START SHARE COUNTER.bat` also starts the real-time connector. Every Facebook Share event received by Streamlabs adds one to the counter automatically. The token and event log are ignored by Git and must never be published.

YouTube share events are not provided through this Streamlabs connection.

## Unlock sound

Place an MP3 named `unlock-sound.mp3` in the main project folder. The overlay plays it once whenever the counter moves from below 30 to 30 or higher. The controls page stays silent so the sound does not play twice.

The audio file is intentionally excluded from GitHub; only use audio you have permission to stream.

## Notes

- The counter is capped between 0 and 999.
- The unlock goal is fixed at 30 in `counter.js` (`const GOAL = 30`).
- No internet connection, plugin, account, or installation is required.
- The Facebook and YouTube marks are simple platform indicators and rotate every three seconds.

## Technology

HTML, CSS, JavaScript, PowerShell, and VBScript. No third-party packages or build step are required.

## License

MIT
