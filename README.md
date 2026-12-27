# BG FPV

FPV drone simulator over 15 Bulgarian cities, Belgrade, Athens, Bucharest, Milan, Rome and Paris, flying Google's photorealistic 3D map in the browser.

**Play:** https://aasenov89.github.io/bg-fpv/

- Needs desktop Chrome or Edge and your own Google Maps JavaScript API key. The key stays in your browser.
- Keyboard, gamepad, ELRS/EdgeTX radios over USB, and DJI remotes.
- Fly with others: on by default, switch it off with "Виждай другите в града" in the menu. Each city has one shared room (up to 8 players, extra players go to a second one). Players connect only to a small relay server (see `relay/`), so they never see each other's IP address.
- Link straight to a city: `https://aasenov89.github.io/bg-fpv/#varna`
- New to FPV? Pick the mode called "Лесен" (Easy) first.

Everything is in `index.html`; there is no build step.
