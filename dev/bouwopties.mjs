import { fileURLToPath } from 'node:url';

export const bouwopties = {
  absWorkingDir: fileURLToPath(new URL('../', import.meta.url)),
  entryPoints: { 'dev/werkplaats': 'dev/app.js', 'dev/index': 'dev/index.html' },
  loader: { '.html': 'copy' },
  outdir: 'public',
  bundle: true,
  write: false,
  target: 'es2022',
};
