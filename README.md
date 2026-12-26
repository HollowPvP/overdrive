# OVERDRIVE

A third-person 3D mech survival shooter that runs in a browser tab. Everything (geometry, textures, sound, music) is generated in code, so there are no downloaded assets, accounts or paid services.

**Players** need desktop Chrome, Edge or Opera GX, and a keyboard and mouse or a controller. They open the link and click Deploy.

- Five mechs, each with its own body, starting weapons, strengths, weaknesses and special move:

| Mech | Class | Special | Good at | Bad at |
| --- | --- | --- | --- | --- |
| Vanguard | Commander | GODFALL | Escort drone, recharging shield | No range bonus, reactor charges slower |
| Ronin | Blademaster | VOID CLEAVER | Blades +50% and they repair the hull | Everything else deals 45% less |
| Longbow | Artillery | STARBREAKER | Up to +50% damage far away, bigger blasts | Up to -35% up close, slow, thin armor |
| Lynx | Skirmisher | PHANTOM ARRAY | Speed, two air dashes, critical hits | Least hull and armor |
| Bastion | Juggernaut | WORLD ENDER | Most hull and armor, heavy slams | Slowest, poor in the air |

- Six arm weapons, three shoulder weapons, nine paint jobs. Any mech can carry any of them, and each remembers its own setup. Some are earned; Records lists what each one needs.
- Two zones: the Foundry District and the Frozen Shipyard, where vents under the ice throw anything standing on them.
- Bosses every fifth wave: Moloch on 5, 15, 25 and Vesper on 10, 20, 30.
- A daily challenge with the same waves, loadout and upgrade offers for everyone that UTC day, and a score card to paste into a chat.
- Photo mode, from the pause menu.

Progress is stored in the player's own browser. There is no game server.

## Controls

| Keyboard and mouse | Controller | Action |
| --- | --- | --- |
| WASD | Left stick | Move |
| Mouse | Right stick | Aim |
| Shift | LB | Dash (ground or air), hold to boost |
| Space | A | Jump, hold for jump jets |
| C | B | Slam, while airborne |
| Left / right mouse | RT / LT | Right arm / left arm weapon |
| Q / E | X / Y | Left / right shoulder weapon (hold missiles to build locks, release to fire) |
| 1 to 6, or wheel | D-pad right | Swap right arm weapon |
| X | D-pad left | Swap left arm weapon |
| R | D-pad down | Reload |
| F | R3 | Overdrive, when the reactor is full |
| V | RB | Your mech's special move |
| B | D-pad up | Ronin only: bring the VOID CLEAVER straight down |
| Esc or P | Start | Pause |

## Put it online

`npm run build` writes one self-contained file, `dist/index.html`. Any static host can serve it. Pick one of these; each gives you a public URL to send to friends.

**Cloudflare Pages, no Git needed (fastest)**
1. Run `npm install`, then `npm run build`.
2. Go to dash.cloudflare.com, then Workers & Pages, Create, Pages, Upload assets.
3. Drag in the `dist` folder and deploy. Your link is `https://<name>.pages.dev`.

**GitHub Pages**
1. Create a GitHub repository and push this folder to its `main` branch.
2. In the repository open Settings, Pages, and set Source to **GitHub Actions**.
3. Open the Actions tab and run "Deploy to GitHub Pages" (later pushes deploy by themselves). Your link is `https://<user>.github.io/<repo>/`.

**Vercel or Cloudflare from Git**
Import the repository. Framework: Vite. Build command: `npm run build`. Output folder: `dist`.

**itch.io**
Upload `dist/index.html` as an HTML game, tick "This file will be played in the browser", and enable the fullscreen button.

## Work on it locally

This only runs on your own machine; nobody else can open the link it prints.

```
npm install
npm run dev
```

`http://localhost:5199/?dev` adds `window.od`, a playtest harness: `od.bot(true)` turns on an autopilot, `await od.run(1, 300)` plays a run at speed and returns a per-wave log. It is not needed to play.

## If it runs slowly

Settings has Low, Medium, High and Ultra, a resolution scale, and dynamic resolution (on by default). Check that hardware acceleration is enabled in the browser's system settings.

## Leaderboard

Scores live in a free Firebase project (Cloud Firestore, Spark plan). The project id is in `src/board.js`; set it to an empty string to switch the leaderboard off. `firestore.rules` decides what can be written, and is published in the Firebase console under Firestore, Rules. Players can add scores but never edit or delete them. To remove an entry, open Firestore, Data, `boards/all/scores` (or `boards/d<number>/scores` for a daily) and delete the document.

## Co-op

Two players, browser to browser. One hosts and sends a link or a six-character code; the other joins. The host's browser runs the enemies and waves, and each browser decides what hits its own pilot. A downed player can be repaired by standing next to them, or gets back up when the wave ends. If either player drops out, the other carries on alone.

Game traffic goes straight between the players over WebRTC, so they can see each other's IP address. The Firebase project only passes the two connection messages, in `rooms/<code>`. A room can be opened by its code but not listed, can't be read after 20 minutes, and is deleted once the players connect. There is no relay server, so some strict networks (offices, schools, some mobile carriers) can't connect.

The code is in `src/net.js` (connection) and `src/coop.js` (everything shared). To test on one machine, open two copies with `?dev&rooms=local`. Co-op scores don't go on the leaderboard or into personal bests, but kills count towards unlocks.
