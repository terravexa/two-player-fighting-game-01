[![Ember Clash on make.fun](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![Rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/terravexa/two-player-fighting-game-01/rank.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![Reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/terravexa/two-player-fighting-game-01/reward.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)

# Ember Clash

A two-player fighting game that runs in a desktop browser from plain static
files — no build step, no network requests, no libraries. Two original
fighters, Kira the Ember Fox and Bram the Stone Warden, meet in a dusk arena
for a best-of-3 match: health bars, a 60-second round timer, round pips, and a
special meter that charges as you fight.

## How to play

Open `game/index.html` from any static server (or run `node serve.ts` and open
http://localhost:8080). Both players share one keyboard; the title screen's
**START FIGHT** button also works with the mouse, and **REMATCH** restarts a
finished match.

| | Player 1 — Kira | Player 2 — Bram |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | S (hold) | ↓ (hold) |
| Jab — fast, short | F | , |
| Heavy — slow, long | G | . |
| Kick — knockback | H | / |
| Special — full meter | R | M |

## The fight

- **Jab** is quick and short; **heavy** is slow, reaches far and hits hard;
  **kick** sits between them and shoves the opponent back. Every move has its
  own startup, active and recovery frames, so timing and spacing matter.
- **Block** (hold S / ↓ while facing your opponent) soaks a hit for 1 chip
  damage instead of the full blow.
- Landing hits builds your **special meter**; at full meter, press R (P1) or
  M (P2) for the Ember Burst — a long-reaching, heavy strike.
- Hits freeze the action for a few frames (hit-stop), burst into sparks, and
  shake the screen. First to 2 round wins takes the match.

## The fighters

- **Kira, the Ember Fox** — quick on her feet, shorter reach, faster recovery.
- **Bram, the Stone Warden** — slower and heavier, longer reach, harder hits.

Learn the match-up: Kira wins by getting in close and staying there; Bram
wins by keeping her at the end of his heavy attacks.

## Files

- `game/index.html` — the page; loads the game from `game/src/`.
- `game/src/main.js` — the loop and match flow (title → rounds → winner).
- `game/src/fighters.js` — fighter bodies, stats and physics.
- `game/src/combat.js` — the move table, hitboxes and damage rules.
- `game/src/input.js` — keyboard and mouse input for both players.
- `game/src/render.js` — canvas drawing: fighters, HUD, sparks, screens.
- `game/src/stages.js` — the dusk arena backdrop.
- `game/src/audio.js` — synthesized WebAudio sound effects (no audio files).
- `game/src/shots.js` — posed states used to take the entry's screenshots.
- `main.ts` — the make.fun entrypoint: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the kit's library.
- `serve.ts` — a tiny static server for local play-testing.
- `screenshots/` — three screenshots of the game itself: the fight, the
  title screen, and the knockout.

## Entry

This repository is an entry in the make.fun competition
[Make the best two-player fighting game](https://make.fun/c/best-two-player-fighting-game-20261129-1200).
All art, sound, names and code are original, drawn and synthesized in code.
