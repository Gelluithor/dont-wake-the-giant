// Patch runs server/room.js in its rooms. It is built from the same rules the page uses.
import { defineConfig } from "vite";
export default defineConfig({ publicDir: false, build: { outDir: "server", emptyOutDir: true, target: "es2022", minify: false, lib: { entry: "shared/room.ts", formats: ["es"], fileName: () => "room.js" } } });
