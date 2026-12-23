// Gedeeld door de tests: kleine webserver voor public/ en een browser zonder venster.
import { chromium } from 'playwright';
import esbuild from 'esbuild';
import fs from 'fs';
import http from 'http';
import path from 'path';

export const WORTEL = path.resolve(import.meta.dirname, '..');
export const WERK = path.join(WORTEL, 'werk');
fs.mkdirSync(WERK, { recursive: true });
const soort = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.webp': 'image/webp',
  '.json': 'application/json',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
};

/** Server op een vrije poort. app.js en test.js worden vers uit src/ gebouwd, dus eerst bouwen hoeft niet. */
export async function server(map = path.join(WORTEL, 'public')) {
  const maak = async (bestand) =>
    (
      await esbuild.build({
        entryPoints: [path.join(WORTEL, bestand)],
        bundle: true,
        write: false,
        format: 'iife',
        target: 'es2022',
      })
    ).outputFiles[0].contents;
  const eigen = map === path.join(WORTEL, 'public');
  const vast = eigen
    ? {
        '/app.js': await maak('src/app.js'),
        '/test.js': await maak('test/test.js'),
        '/test.html': fs.readFileSync(path.join(WORTEL, 'test', 'test.html')),
      }
    : {};
  const s = http.createServer((vraag, antwoord) => {
    const pad = decodeURIComponent(vraag.url.split('?')[0]).replace(/\/$/, '/index.html');
    const stuur = (d) => {
      antwoord.writeHead(200, { 'content-type': soort[path.extname(pad)] || 'application/octet-stream' });
      antwoord.end(d);
    };
    if (vast[pad]) return stuur(vast[pad]);
    fs.readFile(path.join(map, pad), (e, d) => {
      if (!e) return stuur(d);
      console.log('404', pad);
      antwoord.writeHead(404);
      antwoord.end();
    });
  });
  await new Promise((k) => s.listen(0, k));
  return { url: `http://localhost:${s.address().port}/`, stop: () => s.close() };
}

/** Browser zonder venster. Rekent standaard op de processor; zet GPU=1 om de videokaart te gebruiken. */
export async function browser() {
  const vlaggen = process.env.GPU
    ? ['--ignore-gpu-blocklist', '--enable-gpu']
    : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'];
  return chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: vlaggen });
}

export function luister(p) {
  let n = 0;
  p.on('console', (m) => {
    if (n < 14 && !/GPU stall|GL Driver Message|Performance/.test(m.text())) {
      n++;
      console.log(`[${m.type()}]`, m.text().slice(0, 900));
    }
  });
  p.on('pageerror', (e) => console.log('FOUT', e.message.slice(0, 600)));
}
