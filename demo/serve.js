// Builds the static demo and serves it the way Netlify does: dummy scans, no model, no cost.
// `yarn demo` → http://localhost:4316
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from './build.js';
import { live } from './ideas.js';

export const DEMO_PORT = Number(process.env.PORT || 4316);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json',
};

// out: where to build (default dist/); tests build somewhere temporary.
export async function serveDemo({ port = DEMO_PORT, out, quiet = false } = {}) {
  const dist = await build({ out, quiet });
  const server = createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
    // Like the _redirects rule: anything that isn't a file is the app.
    const file = extname(path) ? join(dist, path) : join(dist, 'index.html');
    if (!file.startsWith(dist)) return res.writeHead(400).end();
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
    } catch {
      res.writeHead(404).end('not found');
    }
  });
  await new Promise((resolve, reject) => server.once('error', reject).listen(port, '127.0.0.1', resolve));
  return { url: `http://localhost:${port}`, live, stop: () => server.close() };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { url } = await serveDemo().catch((err) => {
    if (err.code === 'EADDRINUSE') console.error(`Port ${DEMO_PORT} is already in use. Start on another port: PORT=4330 yarn demo`);
    else console.error(err);
    process.exit(1);
  });
  console.log(`wheelcheck demo → ${url}  (dummy data, no model; starting a scan replays “${live.report.title}”)`);
}
