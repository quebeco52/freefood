#!/usr/bin/env node
/**
 * Zero-dependency static file server for Freefood frontend.
 * Binds 0.0.0.0 so LAN access works even when something else
 * (e.g. Cursor) intercepts 127.0.0.1 / localhost on the same port.
 *
 * Env:
 *   PORT      — frontend listen port (default 5500)
 *   HOST      — bind address (default 0.0.0.0)
 *   API_PORT  — backend port baked into /runtime-config.js (default 3000)
 *   API_URL   — full API base URL override (wins over API_PORT)
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const PORT = Number(process.env.PORT || 5500);
const HOST = process.env.HOST || '0.0.0.0';
const API_URL = process.env.API_URL ? String(process.env.API_URL).replace(/\/$/, '') : '';
const API_PORT = String(process.env.API_PORT || '3000');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.map': 'application/json',
};

function lanIPv4() {
  const nets = os.networkInterfaces();
  for (const entries of Object.values(nets)) {
    for (const net of entries || []) {
      if (net.family === 'IPv4' && !net.internal) return net.address;
    }
  }
  return null;
}

function safeJoin(root, urlPath) {
  const decoded = decodeURIComponent((urlPath || '/').split('?')[0]);
  const rel = decoded === '/' ? '/index.html' : decoded;
  const resolved = path.normalize(path.join(root, rel));
  if (!resolved.startsWith(root)) return null;
  return resolved;
}

function runtimeConfigJs() {
  if (API_URL) {
    return `window.FREEFOOD_API_BASE_URL = ${JSON.stringify(API_URL)};\n`;
  }
  return `window.FREEFOOD_API_PORT = ${JSON.stringify(API_PORT)};\n`;
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/runtime-config.js') {
    res.writeHead(200, {
      'Content-Type': 'text/javascript; charset=utf-8',
      'Cache-Control': 'no-cache',
    });
    res.end(runtimeConfigJs());
    return;
  }

  const filePath = safeJoin(ROOT, req.url || '/');
  if (!filePath) {
    res.writeHead(403).end('Forbidden');
    return;
  }

  fs.stat(filePath, (err, stat) => {
    const finalPath =
      !err && stat.isDirectory()
        ? path.join(filePath, 'index.html')
        : filePath;

    fs.readFile(finalPath, (readErr, data) => {
      if (readErr) {
        if (readErr.code === 'ENOENT') {
          fs.readFile(path.join(ROOT, 'index.html'), (htmlErr, html) => {
            if (htmlErr) {
              res.writeHead(404).end('Not found');
              return;
            }
            res.writeHead(200, { 'Content-Type': MIME['.html'] });
            res.end(html);
          });
          return;
        }
        res.writeHead(500).end('Server error');
        return;
      }

      const ext = path.extname(finalPath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=60',
      });
      res.end(data);
    });
  });
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Free it, then retry.`);
    process.exit(1);
  }
  console.error(err);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  const lan = lanIPv4();
  const apiHint = API_URL || `http://${lan || 'localhost'}:${API_PORT}`;
  console.log('');
  console.log('Freefood frontend is running.');
  console.log(`  Open:     http://${lan || '127.0.0.1'}:${PORT}/`);
  console.log(`  Loopback: http://127.0.0.1:${PORT}/  (may fail if another app intercepts it)`);
  console.log(`  Bound:    ${HOST}:${PORT}`);
  console.log(`  API:      ${apiHint}`);
  console.log('');
});
