import { transform } from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));
const banner = `/*! Neo Slider v${pkg.version} | MIT License | https://github.com/AslamSnippets/neo-slider */`;

await mkdir(path.join(root, "dist"), { recursive: true });

// Neo Slider ships as a single, dependency-free browser script, so the source
// is transformed (not bundled) to keep the global IIFE intact.
const js = await readFile(path.join(root, "src/neo-slider.js"), "utf8");
const jsPlain = await transform(js, { loader: "js", target: ["es2018"] });
const jsMin = await transform(js, {
  loader: "js",
  minify: true,
  target: ["es2018"],
  legalComments: "none",
  lineLimit: 160
});

await writeFile(path.join(root, "dist/neo-slider.js"), `${banner}\n${jsPlain.code}`);
await writeFile(path.join(root, "dist/neo-slider.min.js"), `${banner}\n${jsMin.code}`);

const css = await readFile(path.join(root, "src/neo-slider.css"), "utf8");
const cssMin = await transform(css, { loader: "css", minify: true, legalComments: "none", lineLimit: 160 });

await writeFile(path.join(root, "dist/neo-slider.css"), `${banner}\n${css}`);
await writeFile(path.join(root, "dist/neo-slider.min.css"), `${banner}\n${cssMin.code}`);

console.log("Built dist/neo-slider.js, dist/neo-slider.min.js, dist/neo-slider.css, dist/neo-slider.min.css");
