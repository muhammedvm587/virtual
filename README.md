# CampusLive

Explore Darul Falah Islamic Academy in a browser. The project includes the campus model, Three.js client, Malayalam stage film and local Node server.

## Run locally

Install Node.js 22 or newer. Download and extract the repository. From the project root run `node server/local.mjs` or open **Start Campus.cmd** on Windows. Visit http://127.0.0.1:8061/ in Chrome or Edge. No package install is needed for local play.

Enter a nickname and choose **Create room**, **Join room**, **Public** or **Explore solo**. Create a room and share the 12-character code shown in the game. Other players must connect to the same server. Public means the shared server lobby.

## Communication

Text chat uses T. In a room select **Join voice** to enable your microphone, and **Leave voice** to disconnect. Voice uses direct WebRTC audio with room-scoped signaling. Use localhost or HTTPS and allow microphone access. Plain HTTP LAN pages support text only. No TURN relay is included, so separated networks may fail to connect. Use trusted rooms and headphones.

## Hosting

The Windows shared launcher is for a private 192.168.18.x network. Keep the generated admin-key.txt, .stage-data and .quiz-data private. The stage controller is host-only. See START HERE.txt for controls. GitHub stores the source and assets. GitHub Pages alone cannot run the multiplayer server.

The included campus artwork, branding and film are provided as project assets. Third-party licensing information is in site/vendor/LICENSE.


## Vercel hosting

Connect a private Vercel Blob store with OIDC and set STAGE_ADMIN_KEY as a sensitive production variable. Use /admin.html to manage the screen. Do not commit a key. The stage manifest, video pieces, room parking checkpoints, race winners and quiz records use private storage. Scores use the browser profile, nickname and room. Retain the same browser storage to keep your identity.

For shared live sessions across instances, connect Upstash Redis with KV_REST_API_URL and KV_REST_API_TOKEN or UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN. Redeploy after connecting. Without Redis, live sessions are instance-local. Disconnected players expire after 8 seconds and inactive Redis rooms after 30 minutes. Text messages expire after 15 minutes.
