// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - tanstackStart, viteReact, tailwindcss, tsConfigPaths, cloudflare (build-only),
//     componentTagger (dev-only), VITE_* env injection, @ path alias, React/TanStack dedupe,
//     error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... } }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import { nodePolyfills } from "vite-plugin-node-polyfills";

const browserBufferPath = fileURLToPath(new URL("./node_modules/buffer/index.js", import.meta.url));

// Force `buffer` / `buffer/` to resolve to the feross/buffer npm package
// instead of being treated as a Node built-in (which Vite replaces with an
// empty `__vite-browser-external` stub, leaving `Buffer.alloc` undefined).
// We register the alias via the `config` hook so it lands in the merged
// resolve.alias as an array entry (highest priority) AND still flows through
// the dep optimizer, which converts buffer's CommonJS to ESM. Returning the
// path directly from resolveId would skip the optimizer and serve raw CJS,
// triggering "require is not defined" in the browser.
function forceBrowserBuffer(): Plugin {
  return {
    name: "force-browser-buffer",
    enforce: "pre",
    config(cfg) {
      cfg.resolve ??= {};
      const existing = cfg.resolve.alias;
      const entry = { find: /^buffer\/?$/, replacement: browserBufferPath };
      if (Array.isArray(existing)) {
        existing.unshift(entry);
      } else if (existing && typeof existing === "object") {
        cfg.resolve.alias = [
          entry,
          ...Object.entries(existing).map(([find, replacement]) => ({
            find,
            replacement: replacement as string,
          })),
        ];
      } else {
        cfg.resolve.alias = [entry];
      }
    },
  };
}

export default defineConfig({
  tanstackStart: {
    server: { entry: "server" },
  },
  vite: {
    plugins: [
      forceBrowserBuffer(),
      nodePolyfills({
        include: ["buffer"],
        globals: {
          Buffer: true,
          global: true,
          process: false,
        },
        protocolImports: true,
      }),
    ],
    optimizeDeps: {
      include: ["buffer", "vite-plugin-node-polyfills/shims/buffer"],
    },
    ssr: {
      noExternal: ["buffer"],
    },
  },
});
