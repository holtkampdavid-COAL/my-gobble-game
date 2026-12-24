# Gobble Town

Choose the IC Cowboy, St. Juliana Trojan, Queens Saint or SMOW Knight. Your phone remembers your choice. The other three schools join a solo round as computer players.

![Cowboy, Trojan, Saint and Knight in Norwood Park](img/school-holes.webp)

Choose a school **area** separately. Start on Talcott Avenue and follow the IC arrow back to the school and church as you grow. The sticker book tracks 31 landmarks, including the moving Metra train. The school picker also previews St. Juliana, Queen of All Saints and St. Mary of the Woods. No wins are needed to choose a school.

![The IC campus in Gobble Town](img/ic-campus.webp)

![Norwood Park School and its playground in Gobble Town](img/norwood-school.webp)

[Map data and attribution](MAP-SOURCES.md)

## Running it

It's plain web files with no build step. Serve the folder with any web server and open `index.html`.

## Play with friends (up to 4 phones)

1. Everyone opens the game on their phone. Any Wi-Fi or cell network works.
2. On the home server, tap **Multiplayer**, pick a hole and join matchmaking. For a private game, open **Play with a friend using a code** and choose **Host a game**. Friends scan the QR code, tap **Send invite link**, or type the 4-letter code.
3. Everyone else picks their hole, enters the room code and taps **Join**. An invitation link fills in the code automatically.
4. The host picks the round settings on the menu, then taps **Start**.

Each phone shows its own chosen mascot. When friends choose the same one, the other players appear as the remaining schools on that phone.

Phones connect directly to each other over WebRTC when they can. Phones on different networks (for example two cell plans) go through free relay (TURN) servers instead: PeerJS's own and Open Relay's. The free PeerJS service (`0.peerjs.com`) is used so phones can find each other by code. The game must be served over HTTPS (for example GitHub Pages) for phones to connect.

How it works: the host phone runs the clock, the SUPER STAR and the computer players. Each phone moves its own hole, keeps its own score, and sends both out 15 times a second (`net.js`, and the multiplayer section of `game.js`). Every phone builds the same city from a shared seed.

For local testing, run a PeerJS server and add `?peer=127.0.0.1:9000` to the URL.

## Releasing an update

Phones keep old copies of the page for a few minutes. For each release, raise the version number by one in all of these places:
`version.json`, `window.APP_V` in `index.html`, and every `?v=` in `index.html` and in the imports at the top of `game.js`.
An open page that finds a newer `version.json` reloads itself.

## Home server (davidsbrainrotgames.com)

The game can also run from a Mac that saves everyone's progress and scores and remembers returning players. See [server/README.md](server/README.md).
