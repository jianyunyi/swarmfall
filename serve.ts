import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), 'game');
const port = 8080;
const contentTypes: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

const server = createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(404).end('Not found');
    return;
  }

  let pathname: string;
  try {
    pathname = decodeURIComponent(new URL(request.url ?? '/', `http://localhost:${port}`).pathname);
  } catch {
    response.writeHead(404).end('Not found');
    return;
  }
  if (pathname.includes('\0') || pathname.includes('\\')) {
    response.writeHead(404).end('Not found');
    return;
  }
  if (pathname === '/') pathname = '/index.html';

  const target = resolve(root, `.${pathname}`);
  const fromRoot = relative(root, target);
  if (fromRoot === '..' || fromRoot.startsWith(`..${sep}`) || fromRoot.startsWith(sep)) {
    response.writeHead(404).end('Not found');
    return;
  }
  const type = contentTypes[extname(target).toLowerCase()];
  if (!type) {
    response.writeHead(404).end('Not found');
    return;
  }

  try {
    const info = await stat(target);
    if (!info.isFile()) throw new Error('not a file');
    const body = await readFile(target);
    response.writeHead(200, { 'Content-Type': type, 'Content-Length': body.length });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch {
    response.writeHead(404).end('Not found');
  }
});

server.listen(port, () => {
  process.stdout.write(`SWARMFALL dev server: http://localhost:${port}\n`);
});
