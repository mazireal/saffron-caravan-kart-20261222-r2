# Saffron Caravan Kart — 4 tracks · 8 racers · 9 items · 3 cups

[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/mazireal/saffron-caravan-kart-20261222-r2/rank.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/mazireal/saffron-caravan-kart-20261222-r2/reward.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)

An original top-down kart racer along Iranian caravan roads. Eight drivers —
Yasaman the saffron picker, Babak the tea master, Rostam the caravan guard and
five more — race four tracks (Qanat Oasis Run, Bazaar Rooftop Dash, Salt Flat
Mirage, Alborz Pass Climb), each with a named shortcut, item-box rows and boost
pads. Nine comeback items (Saffron Boost, Tea Turbo ×3, Date Peel, Pomegranate
Bomb, Cardamom Shield, Carpet Glide, Sandstorm Jar, Mirage Mirror, Golden
Samovar) are weighted by position, so last place really can come back.
Three-stage drift boost, readable rival AI states (CRUISE / CHASE / ITEM-HUNT /
DEFEND / SHORTCUT / RECOVER), minimap, position tower and cup points across
three cups.

## Play

Open `game/index.html` in a desktop browser, or serve the folder:

    npx serve game

Controls: W/↑ drive, A/D steer, S brake, SHIFT/Space drift, E use item,
←/→ choose cup, ENTER start, M mute. Mouse: click a cup card, click to use item.

## Hand in

    mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`.
The game is static files with no network requests and no build step.
