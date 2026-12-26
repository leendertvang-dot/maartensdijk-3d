import { context } from 'esbuild';
import { fileURLToPath } from 'node:url';

const bouw = await context({
  absWorkingDir: fileURLToPath(new URL('../', import.meta.url)),
  entryPoints: { 'dev/werkplaats': 'dev/app.js', 'dev/index': 'dev/index.html' },
  loader: { '.html': 'copy' },
  outdir: 'public',
  bundle: true,
  write: false,
  target: 'es2022',
});
const { port } = await bouw.serve({
  host: '127.0.0.1',
  port: Number(process.env.DEV_POORT || 8081),
  servedir: 'public',
});
console.log('Werkplaats op http://127.0.0.1:' + port + '/dev/');
