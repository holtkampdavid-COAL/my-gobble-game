# David's Gobble Town

Steer a hungry hole through six cities, swallow everything, and grow.

## Running it

It's plain web files with no build step. Serve the folder with any web server and open `index.html`.

## Play with friends (up to 4 phones)

1. Everyone opens the game on the same Wi-Fi.
2. One person taps **Play with friends → Host a game** and reads out the 4-letter code.
3. Everyone else taps **Play with friends**, types the code and taps **Join**.
4. The host picks the city and settings on the menu, then taps **Start**.

Phones connect directly to each other over WebRTC. The free PeerJS service (`0.peerjs.com`) is only used so phones can find each other by code, so the phones need internet as well as Wi-Fi. The game must be served over HTTPS (for example GitHub Pages) for phones to connect.

How it works: the host phone runs the clock, the SUPER STAR and the computer players. Each phone moves its own hole, keeps its own score, and sends both out 15 times a second (`net.js`, and the multiplayer section of `game.js`). Every phone builds the same city from a shared seed.

For local testing, run a PeerJS server and add `?peer=127.0.0.1:9000` to the URL.

## Releasing an update

Phones keep old copies of the page for a few minutes. For each release, raise the version number by one in all of these places:
`version.json`, `window.APP_V` in `index.html`, and every `?v=` in `index.html` and in the imports at the top of `game.js`.
An open page that finds a newer `version.json` reloads itself.
