// Servidor só para desenvolvimento: imita a Vercel (cabeçalhos e URLs sem .html).
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
const base = fileURLToPath(new URL("..", import.meta.url));
const rules = JSON.parse(await readFile(join(base, "vercel.json"), "utf8")).headers;
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };
const port = process.env.PORT || 4173;
createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/\\/g, "/");
  const file = path === "/" ? "/index.html" : extname(path) ? path : path + ".html";
  try {
    const body = await readFile(join(base, "public", file));
    for (const r of rules) if (new RegExp(`^${r.source}$`).test(path)) for (const x of r.headers) res.setHeader(x.key, x.value);
    res.writeHead(200, { "Content-Type": types[extname(file)] || "application/octet-stream", "Cache-Control": "no-store" }).end(body);
  } catch { res.writeHead(404).end("404"); }
}).listen(port, "127.0.0.1", () => console.log(`http://localhost:${port}`));
