# Don't Wake the Giant

Tiny thieves rob an enormous sleeping giant. A browser game for 1-4 players, made for patch.gg.

    npm install
    npm run dev      # http://localhost:5180
    npm test         # rules, and that every piece of loot can be reached and carried home
    node test/play.mjs lesson|heavy|blow|head|end|mouse|fps   # real key presses, needs the dev server

- `shared/config.ts` every number that shapes the game
- `shared/rules.ts` noise, the eye and loot: plain data, runs on the page and later in patch's game server
- `src/giant.ts` the giant as one distance function: the mesh and the collisions both come from it

Phase 1 of 6: grey solo prototype.
