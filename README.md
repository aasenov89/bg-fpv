# BG FPV

FPV drone simulator over 15 Bulgarian cities, flying Google's photorealistic 3D map in the browser.

**Play:** https://aasenov89.github.io/bg-fpv/

- Needs desktop Chrome or Edge and your own Google Maps JavaScript API key. The key stays in your browser.
- Keyboard, gamepad, ELRS/EdgeTX radios over USB, and DJI remotes.
- Fly with friends: open "Летене с приятели" in the menu, create a room and share the link (up to 6 players). Browsers connect directly to each other through WebRTC, so players can see each other's IP addresses. [PeerJS](https://peerjs.com) introduces them.
- New to FPV? Pick the mode called "Лесен" (Easy) first.

Everything is in `index.html`; there is no build step.
