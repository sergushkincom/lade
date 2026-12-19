import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];

const edgeFiles = [
  "middleware.ts",
  "middleware.js",
  "middleware.mjs",
  "middleware.cjs",
  "proxy.ts",
  "proxy.js",
  "proxy.mjs",
  "proxy.cjs",
  "src/middleware.ts",
  "src/middleware.js",
  "src/middleware.mjs",
  "src/middleware.cjs",
  "src/proxy.ts",
  "src/proxy.js",
  "src/proxy.mjs",
  "src/proxy.cjs",
];

for (const file of edgeFiles) {
  if (existsSync(join(root, file))) {
    failures.push(`${file} would run on the edge for every matching request. This demo stays static.`);
  }
}

const skipDirs = new Set([".git", ".next", "node_modules", "out", "public"]);
const sourceExt = /\.(?:[cm]?[jt]sx?)$/;

function walk(dir, files = []) {
  for (const entry of readdirSync(dir)) {
    if (skipDirs.has(entry)) continue;
    const path = join(dir, entry);
    const stat = statSync(path);
    if (stat.isDirectory()) walk(path, files);
    else files.push(path);
  }
  return files;
}

const sources = walk(root);
const forceDynamic = /(?:export\s+)?(?:const|let|var)\s+dynamic\s*=\s*['"]force-dynamic['"]|dynamic\s*:\s*['"]force-dynamic['"]/;
const nextImage = /from\s+['"]next\/image['"]|require\(\s*['"]next\/image['"]\s*\)/;

for (const file of sources) {
  if (!sourceExt.test(file) && !file.endsWith("next.config.ts") && !file.endsWith("next.config.js") && !file.endsWith("next.config.mjs")) {
    continue;
  }
  const text = readFileSync(file, "utf8");
  const rel = relative(root, file);
  if (forceDynamic.test(text)) {
    failures.push(`${rel} sets force-dynamic SSR. Pages must stay static.`);
  }
  if (nextImage.test(text)) {
    failures.push(`${rel} imports next/image. Use a plain img, or keep the optimizer off.`);
  }
}

const configPath = ["next.config.ts", "next.config.js", "next.config.mjs"].map((name) => join(root, name)).find((path) => existsSync(path));
if (!configPath) {
  failures.push("next.config is missing, so image optimization cannot be checked.");
} else {
  const config = readFileSync(configPath, "utf8");
  const unoptimized = /unoptimized\s*:\s*true/.test(config);
  if (!unoptimized) {
    failures.push("Image optimization is unguarded. Set images.unoptimized to true for this static demo.");
    if (!/minimumCacheTTL\s*:/.test(config)) {
      failures.push("If the optimizer stays on, set images.minimumCacheTTL.");
    }
    if (/remotePatterns[\s\S]*hostname\s*:\s*['"][^'"]*\*/.test(config) || /domains\s*:\s*\[[^\]]*['"][^'"]*\*/.test(config)) {
      failures.push("Image remotePatterns or domains must not use wildcards.");
    }
  }
}

if (failures.length > 0) {
  for (const failure of failures) console.error(failure);
  process.exit(1);
}

console.log("Cost guard ok.");
