import { existsSync, readFileSync } from "node:fs";

const config = readFileSync(new URL("../next.config.ts", import.meta.url), "utf8");
if (!/output:\s*["']export["']/.test(config)) {
  console.error("next.config.ts must keep output: 'export'.");
  process.exit(1);
}

if (!existsSync("out/index.html")) {
  console.error("Static build did not write out/index.html.");
  process.exit(1);
}

for (const entry of ["out/functions", "out/_worker.js", "functions", "_worker.js"]) {
  if (existsSync(new URL(`../${entry}`, import.meta.url))) {
    console.error(`Refusing a Worker bundle at ${entry}.`);
    process.exit(1);
  }
}

console.log("Static export ok.");
