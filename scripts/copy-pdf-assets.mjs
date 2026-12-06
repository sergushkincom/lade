import { cp, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const root = path.dirname(require.resolve("pdfjs-dist/package.json"));
const dest = path.join(process.cwd(), "public", "pdfjs");

await mkdir(dest, { recursive: true });
await cp(path.join(root, "build", "pdf.worker.min.mjs"), path.join(dest, "pdf.worker.min.mjs"));
await cp(path.join(root, "standard_fonts"), path.join(dest, "standard_fonts"), { recursive: true });
await cp(path.join(root, "cmaps"), path.join(dest, "cmaps"), { recursive: true });
