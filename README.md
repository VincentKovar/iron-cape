# Iron Cape

<img width="1295" height="1027" alt="Screenshot 2026-12-19 at 9 37 54 AM" src="https://github.com/user-attachments/assets/b65f15f8-d50b-483d-87bc-5fc6b415cb47" />

A fast-paced collectible card game inspired by classic (~2014) Hearthstone but reimagined with public domain Golden Age superheroes in a world of 1930s dieselpunk. Come aboard a dirigible command deck with punchy card slams, floating damage popups, brass mana gears, and synthesized Web Audio sound effects.

## Quick Start: How to Play

1. **Pick a Hero** on the **Play** screen (each comes with a ready-to-play 20-card Starter Squad and a unique Hero Power).
2. **Choose a Mode**:
   - **Play Ranked Match** — Climb from **Bronze 5 to Legend** against live opponents via real-time WebSocket matchmaking.
   - **Quick PvP / Private Room** — Queue for casual online duels, or click **Create Room** to share a 6-letter duel code with a friend.
   - **Solo Sparring** — Practice fast turns immediately against the AI (works even before signing in).
   - **Guild Raid Duel** — Join or found a guild in the **Guilds** tab and battle the weekly cooperative raid boss.
3. **Play Your Turn** (45-second turn fuse):
   - You start with **25 Health** and **2 Brass** (gaining +1 per turn, up to 10). Player 2 receives a bonus card and a **0-cost Reserve Cell** (+1 Brass for one turn).
   - Cards you can afford glow **emerald**. Click an untargeted card to slam it directly onto the board; click a targeted card (or Hero Power), then click a glowing target to resolve.
   - Ready units glow and gently bob. Click a unit (or your hero when buffed with Attack), then click an enemy unit or the enemy hero to strike. **Guard** units must be attacked first.
   - Press **End Turn** (or **`E`**) when finished. Press **`Esc`** or right-click to cancel targeting.
4. **Win the Match**: Reduce your opponent's Health to **0**. Running out of cards triggers escalating **Fatigue** damage each draw.

---

<img width="1296" height="1064" alt="Screenshot 2026-12-19 at 10 21 45 AM" src="https://github.com/user-attachments/assets/e263b49e-86ba-4a85-8c23-45c6d1fda9e0" />

## Heroes & Signature Powers

| Hero | Role | Origin | Hero Power (2 Brass) |
| :--- | :--- | :---: | :--- |
| **Stardust** | Tesla Arcanist | 1939 | **Arc Pulse** — Deal 2 damage to any target. |
| **Fantomah** | Dread Aviatrix | 1940 | **Dread Volley** — Deal 1 damage to an enemy (hero or unit). |
| **Black Terror** | Foundry Brawler | 1941 | **Steam Plate** — Gain 2 Armor and +1 Attack this turn. |
| **Miss Fury** | Noir Striker | 1941 | **Alley Scout** — Summon a 1/1 Noir Drone with Rush. |

---

## Combat Keywords

| Keyword | Effect |
| :--- | :--- |
| **Guard** | Enemies must attack this unit before other targets or the hero. |
| **Blitz** | Can attack enemy units or the enemy hero immediately when played. |
| **Rush** | Can attack enemy units immediately on the turn it enters play. |
| **Shield** | Blocks the first instance of damage completely. |
| **Overload** | Can attack twice each turn. |
| **Surge** | Triggers a bonus effect immediately when played from hand. |
| **Revenge** | Triggers an effect when destroyed. |
| **Siphon** | Damage dealt by this unit heals your hero. |
| **Overclock** | Triggers a bonus effect if playing this card leaves you at **0 Brass**. |

---

## Features

- **Deck Builder (`Decks`)** — Build and save **20-card squads** (max 2 copies per card, 1 per Legendary). Includes instant search (by hero name, keyword, effect, lore, or debut year), filters for Brass cost, class, expansion, rarity, card type, and keyword, plus a live Brass mana curve. Guest decks save to `localStorage`; signed-in decks sync to Firestore.
- **Weekly Card Expansions (`Expansions`)** — Four themed rotations cycle automatically by ISO calendar week:
  - *Skyship Siege* · *Foundry Noir* · *Atomic Frontiers* · *Midnight Syndicate*
  - Core **1938 Charter** cards stay legal across every rotation.
- **Ranked Ladder & Daily Quests (`Ladder`)** — Track live MMR standings, tier divisions (Bronze 5 → Legend), win streaks, recent match history, and daily quests that award **Gold** and **Guild XP**.
- **Cooperative Guilds (`Guilds`)** — Charter or join a guild, contribute XP from daily quests and wins, and chip down the shared weekly raid boss HP together while logging strikes to the live Squad Feed.
- **Authentic Controls & Audio** — Web Audio API sound effects (card draw, slam, impact scaling, Tesla cast, shield shatter, turn chime, brass fanfare, fuse ticks) plus **optional 1930s adventure music** (*Airship Hangar*, *Skyline Duel*, and *Iron Dreadnought*) with mute, volume slider, and theme selection persisted across sessions, plus an Emote wheel and `E` / `Esc` shortcuts.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide icons, custom 1930s dieselpunk pixel-art portraits and SVG illustrations
- **Realtime Multiplayer**: Node.js, Express, and `ws` WebSocket server (server-authoritative state, hidden-hand redaction, matchmaking queues, private room codes, 45s server turn timers, and auto-reconnection)
- **Persistence & Auth**: Firebase Authentication (Google Sign-In) & Cloud Firestore (profiles, private PII isolation, saved decks, daily quests, ranked leaderboard, match history, and cooperative guilds)

---

## Local Development

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (copy .env.example as needed)
cp .env.example .env

# 3. Run the Express + WebSocket + Vite dev server on port 3000
npm run dev
```

Useful scripts:

```bash
npm run lint     # Type-check with TypeScript (tsc --noEmit)
npm run build    # Build production frontend bundle to dist/
npm start        # Start the production server (server.ts)
```

---

## Architecture Notes

- `server.ts` — Express server + `/ws` WebSocket endpoint handling matchmaking, private rooms, presence counts, and authoritative match state.
- `src/shared/` — Pure TypeScript rules engine (`gameEngine.ts`), card catalog (`cards.ts`), weekly expansion scheduler (`expansions.ts`), and ranked/quest math (`progression.ts`), shared identically between browser and server.
- `src/components/` — `BattleArena`, `DeckBuilder`, `GuildPanel`, `LadderQuestsPanel`, `CardView`, `PixelSprite`, and `ErrorBoundary`.
- `src/lib/` — Firebase initialization (`firebase.ts`), Firestore CRUD helpers (`firestoreService.ts`), WebSocket client (`multiplayer.ts`), and Web Audio synthesizer (`audio.ts`).
- `firestore.rules` & `firebase-blueprint.json` — Firestore schema blueprint and hardened security rules (review and adjust rules before deploying publicly).

---

*Inspired by classic golden-age public domain heroes from the Public Domain Super Heroes wiki.*
