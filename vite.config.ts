import { defineConfig } from "vite";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const host = process.env.TAURI_DEV_HOST;
const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig(() => ({
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      ignored: ["**/src-tauri/**"],
    },
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(root, "index.html"),
        overlay: resolve(root, "overlay.html"),
        arrival: resolve(root, "arrival.html"),
        threat: resolve(root, "threat.html"),
        board: resolve(root, "board.html"),
        door: resolve(root, "door.html"),
        diet: resolve(root, "diet.html"),
        wheel: resolve(root, "wheel.html"),
      },
    },
  },
}));
