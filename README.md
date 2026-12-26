# OVERDRIVE

A third-person 3D mech survival shooter that runs in a browser tab. Everything (geometry, textures, sound, music) is generated in code, so there are no downloaded assets, accounts or paid services.

**Players** need desktop Chrome, Edge or Opera GX, and a keyboard and mouse or a controller. They open the link and click Deploy.

- Five mechs. Each has two attacks and an ultimate:

| Mech | Class | Primary | Secondary | Ultimate |
| --- | --- | --- | --- | --- |
| Vanguard | Commander | Twin vulcans | Homing missiles | GODFALL |
| Ronin | Blademaster | Twin blades | Grapple | VOID CLEAVER |
| Longbow | Artillery | Plasma cannon | Rail volley | STARBREAKER |
| Lynx | Skirmisher | Twin shotguns | Rocket burst | PHANTOM ARRAY |
| Bastion | Juggernaut | Siege vulcans | Ground slam | WORLD ENDER |

- Damage charges the ultimate. Using it also starts Overdrive: eight seconds of extra speed, damage and fire rate. It keeps charging in Overdrive, more slowly, and can be fired again.
- More than 110 upgrades between waves. Every card lists what it synchronizes with on your mech, and lights up the partners you already own. Conversions rebuild a weapon outright (beams, saws, black holes, thrown blades, a teleport), others only fit one mech or fire by themselves. The unusual ones live in `src/mods.js`. Paint jobs are earned; Leaderboards, Your runs, lists what each one needs.
- Fourteen battlefields, almost everything in them destructible. Killing the boss every fifth wave moves you to the next one, in a shuffled order with no repeats until you have seen them all: Leviathan Deep (fought gliding on open water), Foundry District, Frozen Shipyard, Buried Kings, Neon Sprawl, Drowned Temple, The Caldera, Crystal Hollow, Orbital Ring, Mirror Flats, Cathedral of Iron, Redline Canyon, The Last Carnival and Blossom Shrine. They are defined in `src/maps1.js`, `src/maps2.js` and `src/themes.js`.
- Rounds grow without end: tougher, faster machines each time, and more of them on the field at once. They lead their shots, so flying a steady circle gets you hit.
- Blackout rounds cut the power and switch you to night vision. Horde rounds send a swarm of one kind of machine. Finishing either earns a free upgrade.
- Support machines change what you shoot first: Warden (a shield dome over the others), Mender (repairs them), Stalker (a laser sniper) and Brood (a flying hangar full of mites). They live in `src/foes3.js`.
- After every boss wave, and every five levels in endless mode, two pits open (`src/sunder.js`). Each shows its battlefield, a twist and a reward (`src/routes.js`). Jump into the one you want; in co-op the most jumps win.
- The story: you fly for the Line, the last defenders, against Abaddon's Legion. Cain, a pilot who went over to the Legion, invades on the round before every boss, learns a new attack each time, and speaks through the browser's own voices (`src/rival.js`, `src/story.js`). Voices can be turned off in Settings.
- Evolutions: ten pairs of upgrades, two for each mech, combine into a new way to fight (`src/evo.js`). Cards show what they are part of.
- Danger levels 1 to 10, chosen on the Deploy screen (`src/danger.js`). Beating Abaddon opens the next one, and each adds a rule on top of the last.
- Endless mode after Abaddon: no more rounds, the threat level climbs every 45 seconds, and bosses keep arriving, up to three at once. Press E to buy upgrades with salvage while you fight. Any boss still alive follows you between maps.
- Mech Mastery (`src/mastery.js`): each mech earns its own experience and unlocks starting weapons, a second ultimate, paint and starting salvage over ten levels.
- A boss every fifth wave, never alone, drawn from six in a shuffled order, the ones you have never met first: Moloch the walking fortress, Vesper the strike carrier, Ixion, Asura, Seraph and Typhon. They live in `src/bosses.js`.
- Every boss, Abaddon included, arrives in its own short cutscene (`src/cine.js`), except in endless mode. Hold Space to skip; in co-op every player has to.
- Breaking armor (`src/breaks.js`): heavy machines, elites, Cain and bosses carry a yellow gauge. The right button fills it fastest. When it is full the machine is stunned and takes far more damage. Bosses lose hull at a limited rate until they are broken, so no build ends a boss fight in seconds.
- Dashing through an attack is a perfect dodge: it readies the right button and boosts your damage for a moment, once every five seconds.
- Hull comes back mainly from green repair cells, dropped by the bigger machines, and from repairs bought with salvage between waves. Salvage itself does not heal.
- Machines with a job are labelled over their heads (SHIELD, REPAIR, SNIPER, MORTAR, HEAVY, SIEGE, HATCHERY), and arrows at the edge of the screen point at the dangerous ones behind you. With three or fewer left, the distance to the nearest is shown at the top.
- Abaddon on wave 25: a horned giant with four health bars who gains attacks as he loses them, under a black sun. He lives in `src/abaddon.js`. Endless mode starts once he falls.
- A score card to paste into a chat.
- Photo mode, from the pause menu.

Progress is stored in the player's own browser. There is no game server.

## Controls

| Keyboard and mouse | Controller | Action |
| --- | --- | --- |
| WASD | Left stick | Move |
| Mouse | Right stick | Aim |
| Left mouse | RT | Primary attack |
| Right mouse | LT | Secondary attack. Longbow: Rail Volley, a railgun beam through the five machines nearest your aim |
| Space | A | Jump, hold to fly |
| Shift | LB | Dash (ground or air), hold to boost |
| Q | D-pad down | Mark a machine or a spot for the team (co-op) |
| E, then 1 2 3 | D-pad up, then X Y B | Buy upgrades (endless mode) |
| R | RB | Ultimate, when it is charged |
| Esc | Start | Pause |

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

## Leaderboards

The page has two tabs. Everyone shows scores players chose to post. Your runs shows this browser's ten best runs, personal bests and paint unlocks.

Scores live in a free Firebase project (Cloud Firestore, Spark plan). The project id is in `src/board.js`; set it to an empty string to switch the leaderboard off. `firestore.rules` decides what can be written, and is published in the Firebase console under Firestore, Rules. Players can add scores but never edit or delete them. To remove an entry, open Firestore, Data, `boards/all/scores` and delete the document.

## Co-op

Up to four players, browser to browser. One hosts and sends a link or a six-character code; the others join. Empty seats can be filled with bot pilots (`src/bots.js`), and a bot takes over for anyone who leaves. The host's browser runs the enemies and waves, and each browser decides what hits its own pilot. A downed player can be repaired by standing next to them, or gets back up when the wave ends. If either player drops out, the other carries on alone.

Game traffic goes straight between the players over WebRTC, so they can see each other's IP address. The Firebase project only passes the two connection messages, in `rooms/<code>`. A room can be opened by its code but not listed, can't be read after 20 minutes, and is deleted once the players connect. There is no relay server, so some strict networks (offices, schools, some mobile carriers) can't connect.

The code is in `src/net.js` (connection) and `src/coop.js` (everything shared). To test on one machine, open two copies with `?dev&rooms=local`. Co-op scores don't go on the leaderboard or into personal bests, but kills count towards unlocks.
