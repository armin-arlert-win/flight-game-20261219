# Pos Senja — Kepulauan Mail Run

[![Best Flight Game](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![Rank](https://make.fun/badge/best-flight-game-20261219-1200/armin-arlert-win/flight-game-20261219/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![Reward](https://make.fun/badge/best-flight-game-20261219-1200/armin-arlert-win/flight-game-20261219/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

An original bush-plane mail run over an Indonesian archipelago at dusk.
You fly a small prop plane from Pulau Merpati, thread the golden ring over
three islands to deliver their mail, then land on the sunset airfield —
Bandara Senja — before the tank runs dry.

## How to play

- **Take off:** hold **W** (or **Shift**) to throttle up, then pull **↑**
  once the wheels are fast enough. The plane lifts off around 95 km/h.
- **Fly:** **↑ / ↓** pitch the nose, **← / →** (or **A / D**) bank and turn.
  The compass tape and the gold beacon show the way to the next ring.
- **Deliver:** fly through a golden ring to drop the mail — each delivery
  refuels the tank by 12%.
- **Land:** throttle down with **S** (or **Ctrl**), hold **Space** to flare
  and brake, and touch down slow and straight on the runway. A hard
  landing damages the plane; the sea and the hillsides do not forgive.
- **Fuel is the decision:** full throttle burns the tank fast. Cruise,
  plan your turns, and let the rings top you up.

Win by landing on the Bandara Senja runway with all three letters
delivered. Crash into the sea or the terrain, or run out of fuel over open
water, and the run is over.

## Controls

- **Keyboard:** `↑↓` pitch, `←→` / `A D` bank, `W` / `Shift` throttle up,
  `S` / `Ctrl` throttle down, `Space` flare & brake, `P` pause, `R` restart,
  `Enter` start.
- **Mouse:** click to start, resume, or fly again.
- **Screenshots:** `?shot=start`, `?shot=play`, `?shot=ring`,
  `?shot=win`, `?shot=lose` (with `&seed=N`) stage each scene
  deterministically.

Sounds are tiny WebAudio synth — an engine hum that follows the throttle,
a chime for each delivery, a chord for a good landing. No audio files, no
network, no external assets. Vanilla JavaScript, no libraries.

## Play it

Serve `game/` with any static server (for example `node serve.ts`, then
open http://localhost:8080) and click or press Enter to fly.

Built for the [make.fun best flight game bounty](https://make.fun/bounty/best-flight-game-20261219-1200).
