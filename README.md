# Don't Wake the Giant

Tiny thieves rob an enormous sleeping giant. A browser game for 1-4 players, made for patch.gg.

![Four frozen thieves on a giant whose eye has just opened](store/cover.png)

    npm install
    npm run dev                # http://localhost:5180
    npm run build              # dist/ and server/room.js, Patch's game server
    npm test                   # rules, nights, economy, saves, rooms, shortcuts, and that every piece of loot can be reached
    node test/play.mjs first|blown|shop|tricks|camp|modes|fps   # real key presses; needs the dev server
    node test/together.mjs play|drop|host|crown                 # two windows in one room; needs `pch dev` on dist-dev
    node tools/economy.ts      # how many rounds 600 levels take at 0.6x, 1x and 1.5x pay
    node test/marathon.mjs 4   # nights in a row from an empty save, played with real keys
    node test/slow.mjs 4 <url> # start and frames on a slowed processor; node test/sound.mjs measures loudness
    node tools/progress.ts 3 8 careless   # pay with the gear a player has by then; node tools/fit.ts refits the late giants
    node tools/measure.ts 0 10 light                            # what the bot earns on a giant, by card

- `shared/config.ts`, `shared/economy.ts` every number that shapes the game
- `shared/rules.ts` noise, the eye, loot, wishes, dreams: plain data, runs on the page and in Patch's game server
- `shared/cards.ts` the nights to choose from; `shared/camp.ts` what the crew builds on a giant
- `src/body.ts` the giants as distance functions: meshes (`tools/bake.ts`) and collisions both come from them
- `src/paint.ts` the painted look: brush strokes, ink lines, glow
- F8 and F9 give coins and the next giant in the dev build only
