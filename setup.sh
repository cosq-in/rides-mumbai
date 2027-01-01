#!/bin/bash
# Puts Rides Mumbai on a fresh Ubuntu server (Hostinger VPS or any other), with https.
#   First time:  bash setup.sh play.cosq.in
#   New version: unzip the new files and run the same line again. Riders and leaderboards are kept.
set -euo pipefail
SITE="${1:-}"; APP=/opt/mumbai; DATA=/var/lib/mumbai; HERE="$(cd "$(dirname "$0")" && pwd)"
stop() { echo; echo "STOPPED: $1"; exit 1; }
[[ "$SITE" =~ ^([a-z0-9-]+\.)+[a-z]{2,}$ ]] || stop "Add your game's address, like this:  bash setup.sh play.cosq.in"
[ "$(id -u)" = 0 ] || stop "Run this as root."
[ -f "$HERE/server.js" ] || stop "Run this from inside the rides-mumbai folder."

echo "1/5 Installing Node.js and the Caddy web server (a few minutes)..."
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq && apt-get install -y -qq nodejs npm caddy cron curl >/dev/null || stop "Could not install the programs. Choose plain Ubuntu 24.04 for the server."
node -e 'process.exit(+process.versions.node.split(".")[0] >= 18 ? 0 : 1)' || stop "Node.js is too old. Choose plain Ubuntu 24.04 for the server."

echo "2/5 Copying the game..."
id mumbai >/dev/null 2>&1 || useradd --system --home "$DATA" --shell /usr/sbin/nologin mumbai
mkdir -p "$APP" "$DATA/backups"
rm -rf "$APP/public"; cp -r "$HERE/public" "$HERE/server.js" "$HERE/package.json" "$HERE/package-lock.json" "$APP/"
(cd "$APP" && npm ci --omit=dev --silent) || stop "Could not install the game's one library. Run the same line again."
chown -R mumbai:mumbai "$DATA"; chmod 750 "$DATA"

echo "3/5 Starting the game, now and after every restart..."
cat > /etc/systemd/system/mumbai.service <<U
[Unit]
Description=Rides Mumbai game server
After=network.target
[Service]
User=mumbai
WorkingDirectory=$APP
Environment=NODE_ENV=production PORT=3000 HOST=127.0.0.1 TRUST_PROXY=1 DATA_DIR=$DATA
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=2
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
ReadWritePaths=$DATA
[Install]
WantedBy=multi-user.target
U
systemctl daemon-reload; systemctl enable -q mumbai; systemctl restart mumbai

echo "4/5 Setting up https and a daily backup..."
[ ! -f /etc/caddy/Caddyfile ] || [ -f /etc/caddy/Caddyfile.before-mumbai ] || cp /etc/caddy/Caddyfile /etc/caddy/Caddyfile.before-mumbai
printf '%s {\n\treverse_proxy 127.0.0.1:3000\n}\n' "$SITE" > /etc/caddy/Caddyfile
systemctl enable -q caddy; systemctl restart caddy
cat > /etc/cron.d/mumbai <<C
30 4 * * * mumbai cp $DATA/leaderboard.json $DATA/backups/leaderboard-\$(date +\%u).json 2>/dev/null
C

echo "5/5 Checking..."
ok=; for i in $(seq 15); do curl -fs http://127.0.0.1:3000/health >/dev/null && ok=1 && break; sleep 1; done
[ -n "$ok" ] || { journalctl -u mumbai -n 15 --no-pager; stop "The game did not start. Send the lines above to Claude."; }
IP="$(curl -4fs --max-time 8 https://api.ipify.org || hostname -I | cut -d' ' -f1)"; for i in $(seq 20); do curl -fs --max-time 5 "https://$SITE/health" >/dev/null && ok=2 && break; sleep 3; done
if [ "$ok" = 2 ]; then echo; echo "DONE. Your game is live at https://$SITE"
else echo; echo "The game is running, but https://$SITE does not open yet."; echo "In your domain's DNS, the A record for '${SITE%%.*}' must point to $IP"; echo "New DNS records can take a while. Try the address again later; you do not need to run this again."; fi
