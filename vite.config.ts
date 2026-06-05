// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - tanstackStart, viteReact, tailwindcss, tsConfigPaths, cloudflare (build-only),
//     componentTagger (dev-only), VITE_* env injection, @ path alias, React/TanStack dedupe,
//     error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... } }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

const browserBufferPath = fileURLToPath(new URL("./node_modules/buffer/index.js", import.meta.url));

// Force `buffer` (and `buffer/`) to resolve to the feross/buffer npm package
// in the client build. Without this, Vite/Rollup treats it as a Node built-in
// and replaces it with an empty `__vite-browser-external` stub, so
// `Buffer.alloc` is undefined at runtime in production. A resolveId plugin
// runs before the built-in externalizer; aliases alone get dropped when the
// base config's alias is merged.
function forceBrowserBuffer(): Plugin {
  return {
    name: "force-browser-buffer",
    enforce: "pre",
    resolveId(source) {
      if (source === "buffer" || source === "buffer/") {
        return browserBufferPath;
      }
      return null;
    },
  };
}

export default defineConfig({
  tanstackStart: {
    server: { entry: "server" },
  },
  vite: {
    plugins: [forceBrowserBuffer()],
    optimizeDeps: {
      include: ["buffer"],
    },
    ssr: {
      noExternal: ["buffer"],
    },
  },
});
