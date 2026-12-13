import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const config = readFileSync(join(root, "next.config.ts"), "utf8");

if (!/output:\s*["']export["']/.test(config)) {
  console.error("next.config.ts must keep output: 'export'.");
  process.exit(1);
}

if (!existsSync(join(root, "out", "index.html"))) {
  console.error("Static export did not write out/index.html.");
  process.exit(1);
}

const banned = ["functions", "_worker.js", join("out", "functions"), join("out", "_worker.js")];
for (const relative of banned) {
  const path = join(root, relative);
  if (!existsSync(path)) continue;
  const kind = statSync(path).isDirectory() ? "directory" : "file";
  console.error(`Refusing server output (${kind}) at ${relative}.`);
  process.exit(1);
}

console.log("Static export ok.");
