# Rides Mumbai

Multiplayer delivery racing for Cosq.in.

## Try it on a computer
1. Install Node.js 18 or newer from nodejs.org.
2. In this folder run `npm install --omit=dev`, then `npm start`.
3. Open http://localhost:3000 in two tabs to see two riders.

## Put it on a Hostinger VPS
Hostinger's web and cloud plans do not accept the live connections (inbound WebSockets) that multiplayer needs, so use a VPS with plain **Ubuntu 24.04**.
1. In the DNS of cosq.in add an A record: name `play`, value = the VPS IP address.
2. Copy the zip over. On a Windows PC, in PowerShell: `scp "$HOME\Downloads\rides-mumbai.zip" root@YOUR_VPS_IP:`
3. In the VPS terminal: `apt update && apt install -y unzip && unzip -oq rides-mumbai.zip && cd rides-mumbai && bash setup.sh play.cosq.in`

To update the game later, repeat steps 2 and 3. Riders are kept in `/var/lib/mumbai`, with a backup for each of the last 7 days. Restart: `systemctl restart mumbai`. Messages: `journalctl -u mumbai -n 50`. Meant for a server used only for this game: it replaces the Caddy web server's settings.

## Put it online somewhere else
The game needs a small always-on server so players can see each other. Ordinary PHP or static hosting, and serverless functions, cannot do that part.

1. Put this folder on a Node host (Render, Railway, Fly.io or any VPS). Build: `npm install --omit=dev`. Start: `npm start`. The host sets `PORT`.
2. Attach a **persistent disk** and set `DATA_DIR` to its path (for example `/data`). Without one, leaderboards are wiped each time the host restarts.
3. In your domain's DNS add a CNAME `play` pointing to the address the host gives you. The game is then at `https://play.cosq.in`.
4. Link to it from Cosq.in.

Run one copy of the server only. Players on separate copies would not see each other.

**Page on Cosq.in, server elsewhere:** upload the `public` folder to Cosq.in, put `wss://play.cosq.in` in `config.js`, and set `ALLOWED_ORIGINS=https://cosq.in,https://www.cosq.in` on the server.

| Setting | Default | Meaning |
|---|---|---|
| `PORT` | 3000 | Port |
| `HOST` | all | Set to `127.0.0.1` when a web server on the same machine sits in front |
| `DATA_DIR` | `./data` | Where leaderboards are saved |
| `ROOM_SIZE` | 50 | Players per lobby; a new lobby opens when one is full |
| `MAX_ROOMS` | 20 | Rooms before "every street is full" |
| `TRUST_PROXY` | off | Set to `1` on Render, Railway, Fly.io or behind nginx, so sign-in limits count each visitor separately |
| `ALLOWED_ORIGINS` | the game's own address | Other sites allowed to connect |
| `FRAME_SITES` | cosq.in and www.cosq.in | Sites that may show the game inside their own page |
| `MAX_PER_IP` | 40 | Players at once from one internet address. On Render and similar hosts set it to `1000`, because everyone can appear to share one address there. `tools/load.mjs` needs it raised too |

Behind nginx, pass WebSocket upgrades (`proxy_http_version 1.1`, `Upgrade` and `Connection` headers).

**Live setup:** Vercel serves the page at https://rides-mumbai.vercel.app (`vercel.json` publishes only `public`), and a free Render server in Singapore (https://rides-mumbai.onrender.com) runs multiplayer. Both update on a push to `main`. Vercel previews play solo. To add another address for the page, put it in `public/config.js` and in `ALLOWED_ORIGINS` on Render. The free server sleeps after 15 minutes without players and **loses accounts and leaderboards** whenever it sleeps or restarts; a paid instance with a disk and `DATA_DIR` keeps them.

## On a home NAS (Ubuntu, Docker)
Needs Docker with the Compose plugin, about 100 MB of memory, and a domain on Cloudflare.
1. `git clone https://github.com/cosq-in/rides-mumbai && cd rides-mumbai`
2. `docker compose up -d --build`, then `curl http://127.0.0.1:3000/health` should answer `"ok":true`.
3. In the Cloudflare dashboard create a tunnel, choose Docker, and copy its token. Add a public hostname such as `play.cosq.in` with the service `http://game:3000`.
4. Save the token in a file named `.env` next to `compose.yaml`, as `TUNNEL_TOKEN=...`, and run `chmod 600 .env`. Git ignores this file. Keep the token private.
5. `docker compose --profile tunnel up -d`. The game is now at `https://play.cosq.in`; no router ports are opened.
6. To move the Vercel page over from Render, put `wss://play.cosq.in` in `public/config.js`.

- Update: `git pull && docker compose --profile tunnel up -d --build`. Messages: `docker compose logs -f game`.
- Back up accounts and scores: `docker compose cp game:/data/leaderboard.json ./leaderboard-backup.json`. `docker compose down` keeps them; `docker compose down -v` **deletes them**.
- Do not add the NAS admin page to this tunnel.

## Accounts and saved progress
- Everyone starts as a guest, remembered by a random key in their browser. Guests unused for 90 days are removed.
- An account is a username and password. No email, phone or real name is asked for. A recovery code, shown once, resets a lost password.
- Passwords, recovery codes and browser keys are stored only as hashes. Players can delete their account and record from My profile.
- Everything is in `leaderboard.json` inside `DATA_DIR`. **Back that file up.** One file suits thousands of players; beyond roughly 20,000, move to a database.
- Serve the game over https (hosts do this for you), because players type passwords. Tell players what you store in a short privacy note on Cosq.in.

Load test: `node tools/load.mjs ws://localhost:3000 55 20`.

## Quick switches
All in `public/shared/settings.js`; change a value and restart the server.
- `ATTACKS = false` removes tricks between players: shop tab, buttons, traps and bots using them. Nothing else changes, and saved tricks simply sit unused.
- `FINE` and `CATCH_CHANCE` set the red light challan. `EVENTS` and `WEIRD_ORDERS` turn those off.

To delete the attack code for good after switching it off: remove `public/attacks.js` and `public/shared/attacks.js`, delete the lines marked `// ATTACKS` in `public/shared/room.js`, then follow the names `tricks` and `AT` in `public/game.js`.

## Phones
Works in Chrome, Safari, Samsung Internet and other current phone browsers, upright or sideways. Riders can pick "goes by itself" or "hold Go", and arrows or a thumb slider. `public/app.webmanifest` and the `icon-*.png` files let people add the game to their home screen; that and keeping the screen awake need https.

## City-wide leaderboard
The start menu shows riders, missions, companies and open lobbies across the whole server (`world` in `server.js`, `world()` in `public/shared/room.js`), refreshed every 10 seconds. If you ever run more than one server, each has its own.

## Graphics
- `public/look.js`: baked light, procedural surfaces, shine and glow. Materials of vehicle parts are in `FX`.
- `public/light.webp`: the baked light. After changing buildings, trees or street lamps, run `npm install` and `node tools/bake.mjs` (needs Chrome: `npx playwright install chromium`, or set `CHROME`).
- `tools/citydata.py`: packs the map grids and pictures; used by the other map tools.
- `tools/tidy.py`: removes stray islets left by the map tracing; run after `trace.py`, then bake again.
- `public/beasts.js`: the animals. Groups of birds in the city: `GULLS` and `STREET` in `public/wildlife.js`.
- Knocking over bikes, cycles and thelas: `KNOCK` and `DOWN` (seconds on the ground) in `public/game.js`. Signal poles: `poleAt` in `public/shared/map.js`; bake again after moving them.
- Camera lag: the `LAG` line in `public/game.js`. `trafficModels` in `public/ride.js`: the vehicles. Building fronts: `FACE` in `public/world.js`.

## Keeping it light
- City shapes are stored compactly (`Batch` in `public/world.js`) and handed over to the graphics chip; only tiles near the rider are drawn. View distances are in `spread`, `lay` and the line that builds the chunks.
- `EASE` in `public/game.js` lists the quality steps the game takes by itself on a slow device.
- `public/vendor/three.js` holds only the parts of Three.js that are used. If you use a new `T.Something`, add it to `tools/three-entry.mjs`, then: `npm install` and `npx esbuild tools/three-entry.mjs --bundle --minify --format=esm --legal-comments=eof --outfile=public/vendor/three.js`

## Where to change things
- Shop items, prices, daily missions and weird orders: `public/shared/shop.js`. Trick prices and strength: `public/shared/attacks.js` (`REACH` is how far you can throw, `WAIT` the seconds between throws)
- Goat, hawaldar, cricket, baraat and flood visuals: `public/fun.js`
- The Creta of Worli: `TUNE` at the top of `public/shared/creta.js` (speed, turning, how long he chases), looks and lines in `public/creta.js`. `CRETA = false` in `public/shared/settings.js` removes him. Each rider has their own Creta; others do not see it
- Bhusu: bump into cows ten times and the tenth becomes him. `TUNE` at the top of `public/shared/bhusu.js` (how many cows, speed, charges), looks and lines in `public/bhusu.js`. `BHUSU = false` in `public/shared/settings.js` removes him. Each rider has their own
- Tarzan: turns up at random and runs after you; stop and he does the 6 7 and tells you about Scroll Bae. Timing in `TUNE` at the top of `public/shared/tarzan.js`, looks and lines in `public/tarzan.js`. `TARZAN = false` in `public/shared/settings.js` removes him
- Company names, slogans, colours, shift length, bots: `public/shared/room.js`
- Kitchens, foods, addresses, traffic, rain: `public/shared/map.js`
- Vehicle handling: `RIDES` at the top of `public/game.js`
- Building styles by neighbourhood (`STYLE`), shop signs (`SHOPS`), billboards and film posters (`ADS`), street stalls and landmarks: `public/world.js`
- Riders, vehicles, traffic models and company logos: `public/ride.js`
- Pedestrians: `public/people.js`. Dolphins, whales and birds: `public/wildlife.js`
- Traffic lights: the `signals` block in `public/shared/map.js` (`green` is the seconds of green, `135` the minimum distance between lit junctions)
- Traffic density and speeds: the `lane(...)` lines in `public/shared/map.js` (third number is speed, fourth is spacing, lower is busier). Speed breakers and potholes are just above, and move to new random places every day.
- Roads and railway: node list in `tools/trace.py` (it merges overlapping roads into single junctions), then rerun it on the metro map picture

Checks: `node tools/check.mjs`, `node tools/rules.mjs`, `node tools/creta.mjs`, `node tools/bhusu.mjs` and `node tools/tarzan.mjs`.

Three.js (MIT) and the Baloo 2 font (OFL) are included with their licences.
