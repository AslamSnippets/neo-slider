import { readFile, stat } from "node:fs/promises";
import { gzipSync, brotliCompressSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const files = [
  "dist/neo-slider.min.js",
  "dist/neo-slider.min.css"
];

let totalRaw = 0;
let totalGzip = 0;
let totalBrotli = 0;

console.log("File                          Raw       Gzip      Brotli");
console.log("-----------------------------------------------------------");

for (const file of files) {
  const buffer = await readFile(path.join(root, file));
  const gzip = gzipSync(buffer, { level: 9 }).length;
  const brotli = brotliCompressSync(buffer).length;
  totalRaw += buffer.length;
  totalGzip += gzip;
  totalBrotli += brotli;
  console.log(
    `${file.padEnd(28)} ${String(buffer.length).padStart(7)} B ${String(gzip).padStart(8)} B ${String(brotli).padStart(9)} B`
  );
}

console.log("-----------------------------------------------------------");
console.log(
  `${"Total".padEnd(28)} ${String(totalRaw).padStart(7)} B ${String(totalGzip).padStart(8)} B ${String(totalBrotli).padStart(9)} B`
);

try {
  await stat(path.join(root, "dist/neo-slider.min.js"));
} catch {
  console.error("dist files are missing. Run `npm run build` first.");
  process.exit(1);
}
