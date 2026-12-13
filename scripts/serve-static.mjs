import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, sep } from "node:path";

const root = join(process.cwd(), "out");
const port = Number(process.env.PORT || 3000);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon",
  ".mjs": "text/javascript; charset=utf-8",
};

const server = createServer((request, response) => {
  const url = new URL(request.url || "/", "http://127.0.0.1");
  const pathname = decodeURIComponent(url.pathname);
  const file = normalize(join(root, pathname));
  if (file !== root && !file.startsWith(root + sep)) {
    response.writeHead(403);
    response.end();
    return;
  }
  const directoryIndex = existsSync(file) && statSync(file).isDirectory() ? join(file, "index.html") : "";
  const hit = [directoryIndex, file, `${file}.html`].find((candidate) => candidate && existsSync(candidate) && statSync(candidate).isFile());
  if (!hit) {
    response.writeHead(404, { "content-type": "text/html; charset=utf-8" });
    const missing = join(root, "404.html");
    if (existsSync(missing)) createReadStream(missing).pipe(response);
    else response.end("Not found");
    return;
  }
  response.writeHead(200, { "content-type": types[extname(hit)] || "application/octet-stream" });
  createReadStream(hit).pipe(response);
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Serving out on http://127.0.0.1:${port}`);
});
