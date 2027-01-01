// What a release carries besides the page: the game server, the credits and the licences. Runs at the end of `npm run build`.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
if (existsSync("dist")) {
  mkdirSync("dist/server", { recursive: true }); mkdirSync("dist/LICENSES", { recursive: true });
  copyFileSync("server/room.js", "dist/server/room.js"); copyFileSync("CREDITS.md", "dist/CREDITS.md");
  for (const [from, to] of [["three", "three.js"], ["@fontsource/lilita-one", "lilita-one"], ["@fontsource/baloo-2", "baloo-2"]]) copyFileSync(`node_modules/${from}/LICENSE`, `dist/LICENSES/${to}.txt`);
}
